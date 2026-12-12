/**
 * Whether a refetched kept copy of the club rosters (data/<sport>/club-rosters.json) says anything the committed one
 * does not, for the weekly roster check (.github/workflows/update-club-rosters-volleyball.yml). The fetch
 * (scripts/fetch-club-rosters-ncva.mjs) stamps the file with the time of the read (`fetchedAt`) and each league's note
 * with its date ("588 teams read on 2026-11-27"), so a week in which no roster changed still writes different bytes.
 * The content key leaves those two out (lib/stable-json.ts `contentKey`, as the festival fetch's does) and compares
 * everything else: a note's counts come from the teams, so they change only when the teams do.
 *
 * Also the one sanity check on a refetch before it is committed: a league that lost more than a tenth of its teams is
 * a feed that answered short, not a league that shrank (the 2026 league's finished roster set does not).
 *
 * Pure: it reads nothing and writes nothing. Never imported by the site's build.
 */

import { contentKey, normalizeKeys } from '../stable-json';

/** The parts of the file this module reads (the schema, lib/players/club-rosters.ts, holds the rest). */
export interface CopyShape {
  fetchedAt: string;
  notes: readonly string[];
  /** The citations the copy does not back (lib/players/moved-ties.ts): part of the content key like everything else. */
  staleCitations?: readonly unknown[] | undefined;
  teams: ReadonlyArray<{ league: string; url: string; players: readonly unknown[] }>;
}

/** A league that lost more than this share of its teams is not committed. */
export const SHRINK_LIMIT = 0.1;

/** `notes` with each "read on 2026-11-27" date left out: the one place the file dates a read besides `fetchedAt`. */
const undated = (notes: readonly string[]): string[] => notes.map((n) => n.replace(/\bread on \d{4}-\d{2}-\d{2}\b/g, 'read'));

/** The file as the weekly check compares it: everything but the read's time and its notes' dates. */
export function clubRostersContentKey(file: CopyShape): string {
  return contentKey({ ...file, notes: undated(file.notes) }, ['fetchedAt']);
}

export interface CopyChange {
  /** The content keys differ. */
  changed: boolean;
  teams: { before: number; after: number };
  players: { before: number; after: number };
  /** Citations the copy stores as not backed. */
  stale: { before: number; after: number };
  /** Rosters (by address) added, dropped, or differing in any way (their players, name, age group or classes). */
  rosters: { added: number; dropped: number; changed: number };
  /** A league that lost too many teams, as "ncva-power-2026: 588 → 12 teams"; empty for a refetch fit to commit. */
  shrunk: string[];
}

/** A team as the file holds it (its name, age group and classes as well as its players). */
const teamKey = (t: CopyShape['teams'][number]): string => JSON.stringify(normalizeKeys(t));

export function describeChange(before: CopyShape, after: CopyShape): CopyChange {
  const was = new Map(before.teams.map((t) => [t.url, t]));
  const now = new Map(after.teams.map((t) => [t.url, t]));
  const count = (file: CopyShape) => {
    const out = new Map<string, number>();
    for (const t of file.teams) out.set(t.league, (out.get(t.league) ?? 0) + 1);
    return out;
  };
  const [teamsBefore, teamsAfter] = [count(before), count(after)];
  const shrunk = [...teamsBefore]
    .filter(([league, n]) => (teamsAfter.get(league) ?? 0) < n * (1 - SHRINK_LIMIT))
    .map(([league, n]) => `${league}: ${n} → ${teamsAfter.get(league) ?? 0} teams`);
  const sum = (file: CopyShape) => file.teams.reduce((n, t) => n + t.players.length, 0);
  return {
    changed: clubRostersContentKey(before) !== clubRostersContentKey(after),
    teams: { before: before.teams.length, after: after.teams.length },
    players: { before: sum(before), after: sum(after) },
    stale: { before: before.staleCitations?.length ?? 0, after: after.staleCitations?.length ?? 0 },
    rosters: {
      added: [...now.keys()].filter((u) => !was.has(u)).length,
      dropped: [...was.keys()].filter((u) => !now.has(u)).length,
      changed: [...now].filter(([u, t]) => was.has(u) && teamKey(was.get(u)!) !== teamKey(t)).length,
    },
    shrunk,
  };
}

/** One line for the commit message and the run's summary. */
export function changeLine(c: CopyChange): string {
  const r = c.rosters;
  return `${c.teams.after} teams, ${c.players.after} players (${c.players.before} before); ${r.changed} rosters changed, ${r.added} added, ${r.dropped} dropped${c.stale.after > 0 ? `; ${c.stale.after} citations not backed` : ''}`;
}
