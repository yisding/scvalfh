/**
 * The JV teams' box scores, for the JV game pages: MaxPreps' per-game stats table of each school, and a box score for
 * each final it counts something in.
 */

import { existsSync, readFileSync } from 'node:fs';
import path from 'node:path';
import { DATA_DIR } from '../../catalog/sports/current';
import type { JvTeam } from '../../domain/levels/level-file-schema';
import { RostersSchema } from '../../domain/players/roster-capture-schema';
import type { BoxScore } from '../../domain/players/player-stats-schema';
import type { Game } from '../../model/game';
import type { Team } from '../../model/team';
import type { MaxPrepsClient } from '../sources/maxpreps/requests';
import type { RosterJoinPlayer } from '../sources/maxpreps/player-stats-roster';
import type { BoxScoreSource } from '../team-files/box-scores';
import { OUTDATED_PER_RUN, readBoxScores, readGameRows } from '../team-files/box-scores';
import { failedState, involves, readState } from './jv-source-state';

/** What a team row holds of its JV stats: the per-game table's read, its box scores, the finals not read. */
export type TeamStats = Pick<JvTeam, 'stats' | 'boxScores' | 'unreadBoxScores'>;

/**
 * A team row's stats fields as the previous file had them (nothing, when it had none), without the box scores of a game that
 * is not among `own`, the team's games now. MaxPreps moves a game entered at the wrong level, and the JV table lists it no
 * more (Leland's freshman basketball game of 2026-12-15 was a JV one until the 23rd).
 */
function priorStats(prior: JvTeam | undefined, own: readonly Game[]): TeamStats {
  if (!prior?.stats) return {};
  const played = new Set(own.map((g) => g.contestId));
  const boxScores = prior.boxScores?.filter((b) => played.has(b.contestId)) ?? [];
  const unreadBoxScores = prior.unreadBoxScores?.filter((id) => played.has(id)) ?? [];
  return {
    stats: prior.stats,
    ...(boxScores.length ? { boxScores } : {}),
    ...(unreadBoxScores.length ? { unreadBoxScores } : {}),
  };
}

/** The players a JV box score's lines are named from: the JV roster first, then the varsity one (a player called up or down). */
function jvRosterPlayers(): (slug: string) => RosterJoinPlayer[] {
  const read = (name: string) => {
    const file = path.join(process.cwd(), DATA_DIR, name);
    return existsSync(file) ? RostersSchema.parse(JSON.parse(readFileSync(file, 'utf8')) as unknown).teams : [];
  };
  const varsity = read('rosters.json');
  const jv = read('jv-rosters.json');
  // Of the rows a line's career id and name both fit, joinToRoster takes the last, so the JV roster's spelling is the one kept.
  return (slug) => [...(varsity.find((t) => t.slug === slug)?.players ?? []), ...(jv.find((t) => t.slug === slug)?.players ?? [])];
}

/**
 * Each covered school's JV box scores (src/ingest/team-files/box-scores.ts, the varsity reader with the JV season id): its
 * per-game JV stats table, then a box score for each MaxPreps JV final of its in `games` whose row has a count above
 * zero, read again only when the row, or the reader, changed. Failures never fail the school or the run: a table that cannot be read,
 * or that lists no game where the previous file holds box scores of the school's games (a blip, not a wipe), keeps them
 * (`stats` carried-forward); a box score that cannot be read keeps the previous one, or is named in `unreadBoxScores`.
 * Offline, a school with no `jv-game-stats-<slug>.json` capture keeps what the previous file had.
 */
export async function readJvBoxScores(
  args: { fixtures: string | null; allBoxScores: boolean },
  client: MaxPrepsClient,
  capture: string | null,
  covered: readonly Team[],
  games: readonly Game[],
  priorTeam: ReadonlyMap<string, JvTeam>,
  seasonId: string,
  fetchedAt: string,
): Promise<Map<string, TeamStats>> {
  const src: BoxScoreSource = {
    client, fixtures: args.fixtures, capture, all: args.allBoxScores, outdated: { left: OUTDATED_PER_RUN }, prefix: 'jv-', sportSeasonId: seasonId,
  };
  const rosterOf = jvRosterPlayers();
  const out = new Map<string, TeamStats>();
  await Promise.all(
    covered.map(async (team) => {
      const prior = priorTeam.get(team.slug);
      const own = games.filter((g) => involves(g, team.slug));
      const kept = priorStats(prior, own);
      const read = await readGameRows(src, team.slug, team.id);
      if ('missing' in read && read.missing) {
        out.set(team.slug, kept);
        return;
      }
      const table = 'rows' in read && read.rows.length === 0 && kept.boxScores ? { error: 'the per-game JV stats table lists no game, but the previous file has box scores' } : read;
      if (!('rows' in table)) {
        console.warn(`WARN ${team.slug} JV stats: ${table.error}`);
        out.set(team.slug, { ...kept, stats: failedState(prior?.stats, table.error, true) });
        return;
      }
      const finals = new Set(own.filter((g) => g.status === 'final').map((g) => g.contestId));
      const warnings: string[] = [];
      const box = await readBoxScores(src, team.slug, team.id, table.rows, finals, rosterOf(team.slug), kept.boxScores ?? [], warnings);
      for (const w of warnings) console.warn(`WARN ${team.slug} JV ${w}`);
      const have = new Set(box.games.map((b: BoxScore) => b.contestId));
      const unread = box.failed.filter((id) => !have.has(id));
      out.set(team.slug, {
        stats: readState(table.rows.length, fetchedAt),
        ...(box.games.length ? { boxScores: box.games } : {}),
        ...(unread.length ? { unreadBoxScores: unread } : {}),
      });
    }),
  );
  return out;
}
