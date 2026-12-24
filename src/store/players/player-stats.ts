/**
 * The read API for data/field-hockey/player-stats.json — each team's MaxPreps season player stats (SPEC §1.1k).
 *
 * Built by `scripts/refresh/fetch-player-stats.ts`; see src/domain/players/player-stats-schema.ts for what a number means
 * (a tracked 0 is a real zero, an untracked stat is null). Imported so the build bundles it, for
 * the reason src/store/players/rosters.ts gives: a Worker has no project filesystem. Validated once at module
 * scope, so a bad file fails at import time rather than half-way through a render.
 * `SCVAL_PLAYER_STATS` swaps in another file through node:fs (Node only; never set it on a Worker).
 *
 * The file holds one entry per registry team (102: all nine leagues and the five independents), so getTeamPlayerStats
 * returns undefined only for a string that is not a registry slug. A team no run has covered yet is
 * status 'pending'; one whose coach entered nothing is status 'none'.
 */

import bundledFieldHockey from '../../../data/field-hockey/player-stats.json';
import bundledBasketball from '../../../data/basketball/player-stats.json';
import bundledVolleyball from '../../../data/volleyball/player-stats.json';
import bundledSoccer from '../../../data/soccer/player-stats.json';
import bundledValSoccer from '../../../data/val-soccer/player-stats.json';
import { getSnapshot } from '../season/snapshot';
import { readOverride } from '../data-file';
import { validateData } from '../../core/schema-primitives';
import {
  noteStatsFor,
  withNoteStats,
  type NoteCredit,
  type NoteSources,
  type NotedTeamPlayerStats,
} from '../../domain/players/note-stats';
import {
  PlayerStatsFileSchema,
  type BoxScore,
  type PlayerStatsFile,
  type TeamPlayerStats,
} from '../../domain/players/player-stats-schema';
import { fold, nameKey } from '../../domain/names/name-compare';
import { getEnrichedTeamRoster, type MergedPlayer } from './rosters';
import type { TeamSlug } from '../../model/ids';

/** This build's copy (data/<sport>/: src/catalog/sports/current.ts DATA_DIR). */
const bundled = process.env.SCVAL_SPORT === 'basketball' ? bundledBasketball : process.env.SCVAL_SPORT === 'volleyball' ? bundledVolleyball : process.env.SCVAL_SPORT === 'val-soccer' ? bundledValSoccer : process.env.SCVAL_SPORT === 'soccer' ? bundledSoccer : bundledFieldHockey;

function load(): PlayerStatsFile {
  return validateData(
    'player-stats',
    PlayerStatsFileSchema,
    readOverride('src/store/players/player-stats.ts', 'SCVAL_PLAYER_STATS', bundled),
  );
}

/** "M. Meza": a stats sheet's first initial and last name, which a box-score line keeps when the stats run's join missed. */
const SHORT_LINE = /^(\p{L})\.\s*(\S.*)$/u;

/**
 * The one varsity roster player a box-score line's short form ("M. Meza", #7) names: the same last name and
 * first initial under the roster's name or the list's own spelling of it, on the same number where both give
 * one. null when the line is not a short form, or when no player or two answer to it.
 */
export function rosterPlayerOf<P extends Pick<MergedPlayer, 'fullName' | 'listedAs' | 'jersey'>>(line: { name: string; jersey: string | null }, roster: readonly P[]): P | null {
  const m = SHORT_LINE.exec(line.name.trim());
  if (!m) return null;
  const initial = fold(m[1]);
  const last = nameKey(m[2]);
  const k = m[2].trim().split(/\s+/).length;
  const answers = (name: string) => {
    const words = name.trim().split(/\s+/);
    return words.length > k && fold(words[0]).startsWith(initial) && nameKey(words.slice(-k).join(' ')) === last;
  };
  const hits = roster.filter(
    (p) => (line.jersey === null || p.jersey === null || p.jersey === line.jersey) && [p.fullName, p.listedAs].some((n) => n !== null && answers(n)),
  );
  return hits.length === 1 ? hits[0] : null;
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
 */
function withRosterNames(f: PlayerStatsFile): PlayerStatsFile {
  return {
    ...f,
    teams: f.teams.map((t) => {
      const roster = getEnrichedTeamRoster(t.slug as TeamSlug)?.players ?? [];
      if (roster.length === 0) return t;
      const byAthlete = new Map<string, MergedPlayer>();
      for (const p of roster) for (const id of p.athleteIds) byAthlete.set(id, p);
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
  return { box, unread, credits };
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
