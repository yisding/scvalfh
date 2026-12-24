/**
 * The rows of a squad's lists in one shape, whoever's list it is, and grouped into entries: the rows of one list that are
 * one person are one line (MaxPreps lists some rosters twice).
 */

import { nameKey } from '../../../domain/names/name-compare';
import { isPlaceholderName, isPlaceholderRow } from '../../../domain/names/placeholder-name';
import type { RosterListSource, SquadLevel } from '../../../domain/players/team-rosters-schema';
import type { SchoolList, SchoolListLevel } from '../school-lists';
import type { CaptureRow } from './inputs';
import type { Placed, TeamPeople } from './people';

export interface ListRow {
  source: RosterListSource;
  /** `row:` and this is the key of a row that is nobody's: the list, the level and the row's own id or place. */
  rowKey: string;
  name: string;
  firstName: string | null;
  lastName: string | null;
  jersey: string | null;
  grade: number | null;
  positions: string[];
  height: string | null;
  captain: boolean;
  /** MaxPreps' ids for the row; null for a school list's row. */
  maxpreps: { athleteId: string | null; careerId: string | null; careerProfileId: string | null; careerUrl: string | null } | null;
  /** MaxPreps' stand-in for a bare number ("Player #11"), which names nobody. */
  placeholder: boolean;
  placed: Placed | null;
  /** A school's freshman list only: the name of the team it is of, where the school fields more than one. */
  squadName?: string;
  /** A list put together here only: the page that places this player (../school-lists.ts SchoolListRow `url`). */
  url?: string | null;
}

/** The rows of a list that are one person, the one the line is named and numbered by first. */
export type Entry = ListRow[];

const HEIGHT = /^\d'\d{1,2}"$/;

/** A height as the site shows one (5'7"); null for anything else a page puts there. */
export const heightOf = (value: string | null | undefined): string | null => (value != null && HEIGHT.test(value) ? value : null);

/** Whether a MaxPreps row is its "Player #11" stand-in, which an older roster read spelled "null Player #11". */
export const isStandIn = (row: CaptureRow): boolean => isPlaceholderRow(row) || isPlaceholderName(row.fullName.replace(/^null\s+/, ''));

export function captureRow(row: CaptureRow, level: SquadLevel, placed: Placed | null): ListRow {
  return {
    source: 'maxpreps',
    rowKey: `maxpreps:${level}:${row.athleteId ?? nameKey(row.fullName)}`,
    name: row.fullName,
    firstName: row.firstName,
    lastName: row.lastName,
    jersey: row.jersey,
    grade: row.grade,
    positions: [...row.positions],
    height: heightOf(row.height),
    captain: row.isCaptain,
    maxpreps: { athleteId: row.athleteId, careerId: row.careerId, careerProfileId: row.careerProfileId, careerUrl: row.careerUrl ?? null },
    placeholder: isStandIn(row),
    placed,
  };
}

/**
 * A school's own list as rows: each is whoever the registry knows by its name at that level, and nobody's when the list
 * gives the name to two players. `squadName` is the team's, where the school fields more than one at the level.
 */
export function schoolRows(list: SchoolList<SchoolListLevel>, people: TeamPeople, squadName: string | null = null): ListRow[] {
  const listKey = squadName === null ? `school:${list.level}` : `school:${list.level}:${nameKey(squadName).replace(/ /g, '-')}`;
  return list.rows.map((p) => ({
    source: 'school',
    rowKey: `${listKey}:${p.index}`,
    name: p.name,
    firstName: p.firstName,
    lastName: p.lastName ?? lastWord(p.name),
    jersey: p.jersey,
    grade: p.grade,
    positions: p.position !== null ? [p.position] : [],
    height: p.height,
    captain: p.captain,
    maxpreps: null,
    placeholder: false,
    placed: p.identifies ? people.byName(list.level, p.name) : null,
    ...(squadName !== null ? { squadName } : {}),
    ...(list.assembled ? { url: p.url } : {}),
  }));
}

/** The last word of a name, for a list that gives no last name; null for a one-word name. */
export function lastWord(name: string): string | null {
  const words = name.trim().split(/\s+/);
  return words.length > 1 ? words[words.length - 1] : null;
}

/**
 * A list's rows as its entries, in the order each person is first met. Of a person's rows the one under her official name
 * comes first (as she spells it, then as it folds), a row that gives a number before one that does not (MaxPreps' copy of
 * a row has none), else the first.
 */
export function entriesOf(rows: readonly ListRow[]): Entry[] {
  return byPerson(rows).map((entry) => {
    if (entry.length < 2) return entry;
    const official = entry[0].placed?.player.name ?? '';
    const rank = (r: ListRow) => (r.name === official ? 0 : nameKey(r.name) === nameKey(official) ? 2 : 4) + (r.jersey !== null ? 0 : 1);
    return [...entry].sort((a, b) => rank(a) - rank(b));
  });
}

function byPerson(rows: readonly ListRow[]): Entry[] {
  const entries = new Map<string | ListRow, Entry>();
  for (const row of rows) {
    const key = row.placed?.player.id ?? row;
    const entry = entries.get(key);
    if (entry) entry.push(row);
    else entries.set(key, [row]);
  }
  return [...entries.values()];
}

/** The keys an entry can be found on another list by: the person, and each spelling of the name. */
export function entryKeys(entry: Entry): string[] {
  const id = entry[0].placed?.player.id;
  return [...(id ? [personKey(id)] : []), ...entry.map((r) => spellingKey(r.name)).filter((k) => k !== spellingKey(''))];
}

export const personKey = (playerId: string) => `p:${playerId}`;
export const spellingKey = (name: string) => `n:${nameKey(name)}`;
