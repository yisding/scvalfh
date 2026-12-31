/** The JV finals si.com publishes: one JV team page per school that has one (src/domain/levels/jv-teams.ts). */

import { TEAMS } from '../../catalog/teams/teams';
import type { JvSbliveRow, JvSourceState } from '../../domain/levels/level-file-schema';
import { jvSbliveTeamId } from '../../domain/levels/jv-teams';
import type { Team } from '../../model/team';
import { combineJvCopies, isSbliveFrontPage, parseJvTeamGamesPage, type JvSbliveCopy } from '../sources/sblive/jv';
import type { LevelRun } from './jv-from-maxpreps';
import { UNAVAILABLE, failedState, readState } from './jv-source-state';

export interface SblivePages {
  copies: JvSbliveCopy[];
  states: ReadonlyMap<string, JvSourceState>;
}

/**
 * Every covered school's page, one after another; `body` fetches one, or reads its capture, and is null when si.com is not
 * read this run. `urlOf` is null for a school with no page.
 *
 * A team si.com has no page for is read as one with no games. One that has games on file is not: its page went missing.
 */
export async function readSblivePages(
  run: LevelRun,
  urlOf: (slug: string) => string | null,
  body: ((team: Team, url: string) => Promise<string>) | null,
): Promise<SblivePages> {
  const copies: JvSbliveCopy[] = [];
  const states = new Map<string, JvSourceState>();
  for (const team of run.covered) {
    const url = urlOf(team.slug);
    const id = jvSbliveTeamId(team.slug);
    const prior = run.previous?.rows.get(team.slug)?.sblive;
    const hadRows = run.previous?.sblive.some((r) => r.pages.includes(team.slug)) ?? false;
    if (!url || !id) {
      states.set(team.slug, UNAVAILABLE);
      continue;
    }
    if (!body) {
      states.set(team.slug, failedState(prior, 'si.com not read this run (--no-sblive)', hadRows || prior?.status === 'ok'));
      continue;
    }
    try {
      const html = await body(team, url);
      const rows = isSbliveFrontPage(html) && !hadRows ? [] : parseJvTeamGamesPage(html, { url, expectedTeamId: id, page: team.slug });
      copies.push(...rows);
      states.set(team.slug, readState(rows.length, run.fetchedAt));
    } catch (err) {
      const error = err instanceof Error ? err.message : String(err);
      console.warn(`WARN ${team.slug} si.com JV: ${error}`);
      states.set(team.slug, failedState(prior, error, true));
    }
  }
  return { copies, states };
}

/** This run's rows, and the previous rows of every page not read. */
export function sbliveRows({ copies, states }: SblivePages, run: LevelRun): { rows: JvSbliveRow[]; carried: number } {
  const read = combineJvCopies(copies);
  const fresh = new Set(read.map((r) => r.sbliveGameId));
  const notRead = new Set(TEAMS.filter((t) => states.get(t.slug)?.status !== 'ok' && !run.dropped.has(t.slug)).map((t) => t.slug));
  const carried = (run.previous?.sblive ?? []).filter((r) => !fresh.has(r.sbliveGameId) && r.pages.some((p) => notRead.has(p)));
  const rows = [...read, ...carried].sort((a, b) => a.dateKey.localeCompare(b.dateKey) || a.sbliveGameId.localeCompare(b.sbliveGameId));
  return { rows, carried: carried.length };
}
