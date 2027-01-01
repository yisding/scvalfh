/** A level's games as MaxPreps publishes them: one schedule feed per school, read with the level's season id. */

import { TEAMS } from '../../catalog/teams/teams';
import type { JvSourceState } from '../../domain/levels/level-file-schema';
import { byDateThenId } from '../../domain/games/game-order';
import type { Game } from '../../model/game';
import type { Team } from '../../model/team';
import { ScheduleResponseSchema, assertFeedHasTeam, type ScheduleRow } from '../sources/maxpreps/payload';
import { splitTbaRows } from '../sources/maxpreps/tba-rows';
import { normalizeGames } from '../sources/maxpreps/games';
import { failedState, involves, readState } from './jv-source-state';
import type { PreviousJv } from './previous-jv-file';

/** One run over a level: which schools it reads, and what it may carry for those it cannot. */
export interface LevelRun {
  /** The level in log lines: 'JV' or 'freshman'. */
  label: string;
  covered: readonly Team[];
  previous: PreviousJv | null;
  /** The schools whose previous row did not validate: nothing of theirs is carried. */
  dropped: ReadonlySet<string>;
  fetchedAt: string;
}

export interface MaxprepsFeeds {
  rows: ScheduleRow[];
  /** Contests MaxPreps has deleted: never carried from the previous file. */
  deleted: ReadonlySet<string>;
  states: ReadonlyMap<string, JvSourceState>;
}

/** A schedule body → its rows, with MaxPreps' routing guard: a non-empty feed must contain the school. */
function parseSchedule(body: string, team: Team, label: string): ScheduleRow[] {
  const rows = ScheduleResponseSchema.parse(JSON.parse(body) as unknown).data;
  assertFeedHasTeam(rows, team.id, `${label} feed`);
  return rows;
}

/** Every covered school's feed; `body` fetches one, or reads its capture. */
export async function readMaxprepsFeeds(run: LevelRun, body: (team: Team) => Promise<string>): Promise<MaxprepsFeeds> {
  const { label, previous, fetchedAt } = run;
  const rows: ScheduleRow[] = [];
  const deleted = new Set<string>();
  const states = new Map<string, JvSourceState>();
  await Promise.all(
    run.covered.map(async (team) => {
      const had = previous?.games.filter((g) => involves(g, team.slug)).length ?? 0;
      try {
        const split = splitTbaRows(parseSchedule(await body(team), team, label));
        const live = split.rows.filter((r) => r.calculatedFields.contestState !== 1);
        for (const r of split.rows) if (r.calculatedFields.contestState === 1) deleted.add(r.contest.contestId);
        // The varsity rule: an answer with no rows for a school we hold games for is a blip, not a wipe. Rows MaxPreps
        // marks deleted are an answer.
        if (split.rows.length === 0 && split.dropped.length === 0 && had > 0) {
          throw new Error(`${label} feed returned no rows but the previous file has ${had} games`);
        }
        rows.push(...split.rows);
        states.set(team.slug, readState(live.length, fetchedAt));
      } catch (err) {
        const error = err instanceof Error ? err.message : String(err);
        console.warn(`WARN ${team.slug} MaxPreps ${label}: ${error}`);
        states.set(team.slug, failedState(previous?.rows.get(team.slug)?.maxpreps, error, had > 0));
      }
    }),
  );
  return { rows, deleted, states };
}

/** This run's games, and the previous games of every school whose feed was not read. */
export function levelGames({ rows, deleted, states }: MaxprepsFeeds, run: LevelRun): { games: Game[]; carried: number } {
  // level 'jv' means "not varsity", a freshman game too: the sections' shootout rules are varsity rules, so a level final
  // stays a tie whatever MaxPreps flags, and is never read as a shootout win.
  const read = normalizeGames(rows, { fetchedAt: run.fetchedAt, level: 'jv' });
  for (const w of read.warnings) console.warn(`WARN ${w}`);
  const fresh = new Set(read.games.map((g) => g.contestId));
  const notRead = TEAMS.filter((t) => states.get(t.slug)?.status !== 'ok' && !run.dropped.has(t.slug)).map((t) => t.slug);
  const carried = (run.previous?.games ?? []).filter(
    (g) => !fresh.has(g.contestId) && !deleted.has(g.contestId) && notRead.some((slug) => involves(g, slug)),
  );
  return { games: [...read.games, ...carried].sort(byDateThenId), carried: carried.length };
}
