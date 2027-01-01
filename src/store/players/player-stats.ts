/**
 * The read API for data/<sport>/player-stats.json — each team's MaxPreps season player stats (DATA-SOURCES §1.1k).
 *
 * Built by `scripts/refresh/fetch-player-stats.ts`; see src/domain/players/player-stats-schema.ts for what a number means
 * (a tracked 0 is a real zero, an untracked stat is null). Validated once at module scope, so a bad file
 * fails at import time rather than half-way through a render.
 * `SCVAL_PLAYER_STATS` swaps in another file through node:fs (Node only; never set it on a Worker).
 *
 * The file holds one entry per registry team, the independents included, so getTeamPlayerStats
 * returns undefined only for a string that is not a registry slug. A team no run has covered yet is
 * status 'pending'; one whose coach entered nothing is status 'none'.
 */

import { validateData } from '../../core/schema-primitives';
import { LEDGER_VIEW } from '../../domain/corrections/ledger';
import { withBoxScoreFixes } from '../../domain/players/box-score-fixes';
import { withMissedGame, withoutDuplicateGames, withoutUncountedContests } from '../../domain/players/duplicate-games';
import type { NoteCredit, NoteSources, NotedTeamPlayerStats } from '../../domain/players/note-stats';
import { noteStatsFor, withNoteStats } from '../../domain/players/note-stats';
import type { BoxScore, PlayerStatsFile, TeamPlayerStats } from '../../domain/players/player-stats-schema';
import { PlayerStatsFileSchema } from '../../domain/players/player-stats-schema';
import type { MergedPlayer } from '../../domain/players/roster-row';
import { rosterPlayerOf } from '../../domain/players/short-lines';
import { withoutSplitLines } from '../../domain/players/split-lines';
import type { TeamSlug } from '../../model/ids';
import { bundledPlayerStats } from '../bundled/player-stats';
import { readOverride } from '../data-file';
import { getSnapshot } from '../season/snapshot';
import { getEnrichedTeamRoster } from './rosters';

/** `<slug>|<contest id>` of each box score that was another game's and is left out (src/domain/players/box-score-fixes.ts). */
const MISFILED = new Set<string>();

/**
 * The file, with each game counted once: the one the players' lines leave out, the ones MaxPreps lists twice and the
 * contests that are no game (src/domain/players/duplicate-games.ts), then the box scores entered under the wrong game
 * (src/domain/players/box-score-fixes.ts).
 */
function load(): PlayerStatsFile {
  const file = validateData(
    'player-stats',
    PlayerStatsFileSchema,
    readOverride('src/store/players/player-stats.ts', 'SCVAL_PLAYER_STATS', bundledPlayerStats),
  );
  // A duplicate row is the game itself once the contest it repeats is gone (src/domain/corrections/ledger.ts rejectionOf).
  const listed = new Set(getSnapshot().games.map((g) => g.contestId));
  const duplicates = Object.fromEntries(Object.entries(LEDGER_VIEW.duplicates).filter(([, kept]) => listed.has(kept)));
  const teams = file.teams.map((t) => {
    const { team, misfiled } = withBoxScoreFixes(withoutUncountedContests(withoutDuplicateGames(withMissedGame(t), duplicates)));
    for (const contestId of misfiled) MISFILED.add(`${t.slug}|${contestId}`);
    return team;
  });
  return { ...file, teams };
}

/**
 * The names the roster shows, on the stat lines and box scores. The stats run joins each line to its MaxPreps
 * roster row and keeps that row's spelling, which the roster may show another way: a MaxPreps "Player #11" a
 * source named (src/domain/names/placeholder-name.ts), or a spelling other than the player's official name. So:
 *
 *   a season line   the roster's name for the row its athlete id is (whatever list the roster is read from),
 *                   else, for a line the run did not join, the one player its short form names (rosterPlayerOf)
 *   a box-score     the roster's name for its spelling: the one the list of record writes (`listedAs`), or the one
 *   line            a season line under the same spelling joins to; else the one player its short form
 *                   ("M. Meza") names
 *
 * A spelling two of the roster's players could answer to (one's list spelling, another's name) names neither,
 * and its lines keep it.
 *
 * A player with two MaxPreps records the roster holds as one has one line, not two (src/domain/players/split-lines.ts).
 */
function withRosterNames(f: PlayerStatsFile): PlayerStatsFile {
  return {
    ...f,
    teams: f.teams.map((read) => {
      const roster = getEnrichedTeamRoster(read.slug as TeamSlug)?.players ?? [];
      if (roster.length === 0) return read;
      const byAthlete = new Map<string, MergedPlayer>();
      for (const p of roster) for (const id of p.athleteIds) byAthlete.set(id, p);
      const t = withoutSplitLines(read, (id) => byAthlete.get(id));
      /** spelling → the roster's name for it; null when two players answer to it. */
      const names = new Map<string, string | null>();
      const put = (spelling: string, shown: string) => names.set(spelling, names.has(spelling) && names.get(spelling) !== shown ? null : shown);
      for (const p of roster) put(p.fullName, p.fullName);
      // Each player's own list spelling, so two players listed alike ("Alex L") both reach put() and the spelling names neither.
      for (const p of roster) if (p.listedAs !== null) put(p.listedAs, p.fullName);
      for (const p of t.players) {
        const row = p.athleteId ? byAthlete.get(p.athleteId) : undefined;
        if (p.onRoster && row) put(p.fullName, row.fullName);
      }
      const named = (spelling: string) => names.get(spelling) ?? undefined;
      const seasonName = (p: TeamPlayerStats['players'][number]): string => {
        const row = p.athleteId ? byAthlete.get(p.athleteId) : undefined;
        if (row) return row.fullName;
        if (p.onRoster) return named(p.fullName) ?? p.fullName;
        return rosterPlayerOf({ name: p.fullName, jersey: p.jersey }, roster)?.fullName ?? p.fullName;
      };
      const lineName = (l: { name: string; jersey: string | null }) => named(l.name) ?? rosterPlayerOf(l, roster)?.fullName ?? l.name;
      return {
        ...t,
        players: t.players.map((p) => ({ ...p, fullName: seasonName(p) })),
        ...(t.games ? { games: t.games.map((g) => ({ ...g, players: g.players.map((l) => ({ ...l, name: lineName(l) })) })) } : {}),
      };
    }),
  };
}

const file = withRosterNames(load());

const BY_SLUG = new Map<string, TeamPlayerStats>(file.teams.map((t) => [t.slug, t]));

/** contest id → team slug → that team's box score for the game. */
const BOX_SCORES = new Map<string, Map<string, BoxScore>>();

for (const t of file.teams) {
  for (const box of t.games ?? []) {
    const bySlug = BOX_SCORES.get(box.contestId) ?? new Map<string, BoxScore>();
    bySlug.set(t.slug, box);
    BOX_SCORES.set(box.contestId, bySlug);
  }
}

export function getPlayerStats(): PlayerStatsFile {
  return file;
}

export function getTeamPlayerStats(slug: TeamSlug): TeamPlayerStats | undefined {
  return BY_SLUG.get(slug);
}

/**
 * `slug`'s box score for the game `contestId`, as its coach entered it on MaxPreps (the game page's
 * Game stats section), or undefined when the file has none.
 */
export function getBoxScore(contestId: string, slug: TeamSlug): BoxScore | undefined {
  return BOX_SCORES.get(contestId)?.get(slug);
}

/** What the file can say about one side of one game: its box score, or why there is none. */
export interface GameStatsEntry {
  box: BoxScore | undefined;
  /**
   * No box score, and none can be claimed absent: the team's latest read failed or has not run
   * (status carried-forward, error or pending), or its per-game table or this game's box score
   * could not be read (a warning names it). Otherwise no box score means the coach entered none.
   */
  unread: boolean;
  /** No box score because the one entered is another game's (src/domain/corrections/box-scores.ts), not because none was. */
  misfiled?: true;
  /**
   * What the game's note credits this side's players with and the team page counts too: the
   * credits src/domain/players/note-stats.ts keeps after every guard (one roster only, no more goals than scored,
   * nothing the coach also entered for the game, nothing unverifiable). Empty when there are none.
   */
  credits: NoteCredit[];
}

/** Each team's note credits, by contest id, built once per team (a game page asks for two sides). */
const CREDITS = new Map<string, Map<string, NoteCredit[]>>();

function noteCreditsFor(contestId: string, slug: TeamSlug): NoteCredit[] {
  let byGame = CREDITS.get(slug);
  if (!byGame) {
    byGame = new Map();
    for (const c of getTeamPlayerStatsWithNotes(slug)?.noteCredits ?? []) {
      byGame.set(c.contestId, [...(byGame.get(c.contestId) ?? []), c]);
    }
    CREDITS.set(slug, byGame);
  }
  return byGame.get(contestId) ?? [];
}

export function getGameStatsEntry(contestId: string, slug: TeamSlug): GameStatsEntry {
  const credits = noteCreditsFor(contestId, slug);
  const box = getBoxScore(contestId, slug);
  if (box) return { box, unread: false, credits };
  const team = BY_SLUG.get(slug);
  if (!team) return { box, unread: true, credits };
  if (team.status !== 'ok' && team.status !== 'none') return { box, unread: true, credits };
  const unread = team.warnings.some(
    (w) => w.startsWith('box scores: per-game table not read') || w.startsWith(`box score ${contestId} not read`),
  );
  return { box, unread, ...(MISFILED.has(`${slug}|${contestId}`) ? { misfiled: true as const } : {}), credits };
}

/** The committed snapshot's games and rosters, for src/domain/players/note-stats.ts. */
function noteSources(): NoteSources {
  return { games: getSnapshot().games, roster: (slug) => getEnrichedTeamRoster(slug)?.players };
}

/**
 * `slug`'s MaxPreps stats with the goals, assists and saves its coach wrote in game notes added
 * (src/domain/players/note-stats.ts): what the team page shows. undefined for a slug that is no team.
 */
export function getTeamPlayerStatsWithNotes(slug: TeamSlug): NotedTeamPlayerStats | undefined {
  const team = BY_SLUG.get(slug);
  return team ? withNoteStats(team, noteStatsFor(slug, noteSources())) : undefined;
}

/** Every team's stats with its game notes added, in the file's order: what /leaders ranks. */
export function getAllPlayerStatsWithNotes(): NotedTeamPlayerStats[] {
  const sources = noteSources();
  return file.teams.map((t) => withNoteStats(t, noteStatsFor(t.slug, sources)));
}
