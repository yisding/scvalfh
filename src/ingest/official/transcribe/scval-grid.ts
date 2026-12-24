/**
 * The grid the SCVAL prints a division's schedule as: a row of up to three date heads, and under each head that day's
 * games ("HOMESTEAD @ LOS GATOS"), one line of the text holding one cell of each column. The sports share the shape and
 * differ in what a head and a cell can say, which each gives as a `GridFormat` (scval-basketball.ts, scval-volleyball.ts).
 *
 * Anything the shape does not explain throws: a line with more or fewer cells than there are heads, a date whose weekday is
 * not the one printed beside it. A misread schedule is caught by a person, never published.
 */

import { officialFixtureId } from '../../../domain/games/official-fixture-id';
import { resolveOfficialName } from '../../../catalog/teams/resolve-team';
import type { DivisionId } from '../../../model/ids';
import type { BundleFixture } from '../official-schema';

export interface GridGame {
  away: string;
  home: string;
}

export interface GridColumn {
  /** The head as the document prints it. */
  head: string;
  dateKey: string;
  games: GridGame[];
}

/** A school's name in the grid's capitals: "ST. IGNATIUS", "LOS GATOS". */
export const SCHOOL_NAME = '[A-Z][A-Z.]*(?: [A-Z][A-Z.]*)*';

export interface GridFormat<Column extends GridColumn> {
  /** A date head, anywhere on a line of them. */
  head: RegExp;
  columnOf(head: RegExpMatchArray): Column;
  /** One column's cell on a line of them. */
  cell: RegExp;
  addCell(column: Column, cell: RegExpMatchArray): void;
  /** What an error calls a cell: "games" where every cell is one. */
  cells: 'games' | 'cells';
  /** Whether lines before the first heads may hold what looks like a cell (volleyball's list of teams). */
  hasPreamble: boolean;
}

/** The grid's columns in reading order, each with its games. */
export function parseScvalGrid<Column extends GridColumn>(text: string, format: GridFormat<Column>): Column[] {
  const columns: Column[] = [];
  let row: Column[] = [];
  for (const line of text.split('\n')) {
    const heads = [...line.matchAll(format.head)];
    if (heads.length > 0) {
      row = heads.map(format.columnOf);
      columns.push(...row);
      continue;
    }
    if (row.length === 0 && format.hasPreamble) continue;
    const cells = [...line.matchAll(format.cell)];
    if (cells.length === 0) continue;
    if (cells.length !== row.length) {
      throw new Error(`a line has ${cells.length} ${format.cells} under ${row.length} column heads: "${line.trim()}"`);
    }
    cells.forEach((cell, i) => format.addCell(row[i], cell));
  }
  return columns;
}

const WEEKDAYS = ['SUNDAY', 'MONDAY', 'TUESDAY', 'WEDNESDAY', 'THURSDAY', 'FRIDAY', 'SATURDAY'];
export const WEEKDAY = `(${WEEKDAYS.join('|')})`;

export const twoDigits = (n: number): string => String(n).padStart(2, '0');

/** Refuses a head whose printed weekday is not its date's; `advice` says what to do about it. */
export function assertWeekday(head: string, weekday: string, dateKey: string, advice = ''): void {
  const actual = WEEKDAYS[new Date(`${dateKey}T12:00:00Z`).getUTCDay()];
  if (actual !== weekday) throw new Error(`"${head}": ${dateKey} is a ${actual}${advice}`);
}

/** One game as a bundled fixture, each side resolved by the SCVAL's own names. */
export function fixtureOf(
  division: DivisionId,
  column: GridColumn,
  game: GridGame,
  times: { varsity: string; jv: NonNullable<BundleFixture['jv']> },
): BundleFixture {
  const away = resolveOfficialName('scval', game.away);
  const home = resolveOfficialName('scval', game.home);
  if (!away || !home) throw new Error(`${division} ${column.head}: cannot resolve "${game.away}" @ "${game.home}"`);
  return {
    id: officialFixtureId(division, column.dateKey, { slug: away.slug, name: away.name }, { slug: home.slug, name: home.name }),
    division,
    date: column.dateKey,
    originalDate: null,
    time: times.varsity,
    away: game.away,
    home: game.home,
    awayName: away.name,
    homeName: home.name,
    jv: times.jv,
  };
}
