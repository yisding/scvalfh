/**
 * The SCVAL girls volleyball schedules → their bundled fixtures (data/volleyball/official/scval-2026.json).
 *
 * A column head names the day with no comma ("THURSDAY SEPTEMBER 10"). A division with seven teams opens each column with
 * the team that sits out ("BYE - CUPERTINO"): no match, and checked, since a team on a bye plays nobody that day.
 *
 * Every match has its JV match the same day at the same site, a double round robin at both levels (By-Laws, Article III
 * §3.4). The times are each document's "Starting Times" line and Article IV §3.1.1.
 */

import { seasonStartYear } from '../../../catalog/sports/all-seasons';
import type { DivisionId } from '../../../model/ids';
import type { BundleFixture, OfficialBundle } from '../official-schema';
import { transcribeBundle } from './bundle';
import { SCHOOL_NAME, WEEKDAY, assertWeekday, fixtureOf, parseScvalGrid, twoDigits, type GridColumn, type GridFormat } from './scval-grid';
import { readSourceText, type SourceDocument } from './source-texts';

const TRANSCRIBED_ON = '2026-11-14';

const DOCUMENTS: readonly SourceDocument[] = [
  { division: 'de-anza', file: 'scval-volleyball-girls-de-anza-2026.txt', sha256: '89c48a6f9a6cbc3b326fd9d38bffe948a0084113ac5acfa4e84c4da4922f15b8' },
  { division: 'el-camino', file: 'scval-volleyball-girls-el-camino-2026.txt', sha256: '2e552d95a3e029ac4100bdf171c0108593421a94763105cb4274ca4342df4148' },
];

const YEAR = seasonStartYear('volleyball');
const MONTHS: Readonly<Record<string, number>> = { SEPTEMBER: 9, OCTOBER: 10 };

/** "Starting Times 5:30 pm (JV) 6:45 pm (V)". */
const TIMES = { varsity: '18:45', jv: '17:30' } as const;

interface Column extends GridColumn {
  bye: string | null;
}

const FORMAT: GridFormat<Column> = {
  head: new RegExp(`${WEEKDAY} +(SEPTEMBER|OCTOBER) +(\\d{1,2})`, 'g'),
  columnOf([, weekday, month, day]) {
    const head = `${weekday} ${month} ${day}`;
    const dateKey = `${YEAR}-${twoDigits(MONTHS[month])}-${twoDigits(Number(day))}`;
    assertWeekday(head, weekday, dateKey);
    return { head, dateKey, bye: null, games: [] };
  },
  cell: new RegExp(`(?:(BYE)\\s+-\\s+(${SCHOOL_NAME}))|(?:(${SCHOOL_NAME})\\s+@\\s+(${SCHOOL_NAME}))`, 'g'),
  addCell(column, [, bye, resting, away, home]) {
    if (bye !== 'BYE') {
      column.games.push({ away, home });
      return;
    }
    if (column.bye !== null) throw new Error(`"${column.head}" names two teams on a bye`);
    column.bye = resting;
  },
  cells: 'cells',
  hasPreamble: true,
};

export const parseGrid = (text: string): Column[] => parseScvalGrid(text, FORMAT);

/** The division's fixtures: every column's matches, each with its JV match. */
export function fixturesOf(division: DivisionId, text: string): BundleFixture[] {
  return parseGrid(text).flatMap((column) =>
    column.games.map((game) => {
      if (column.bye !== null && (game.away === column.bye || game.home === column.bye)) {
        throw new Error(`${division} ${column.head}: ${column.bye} is on a bye and plays ${game.away} @ ${game.home}`);
      }
      return fixtureOf(division, column, game, { varsity: TIMES.varsity, jv: { date: column.dateKey, time: TIMES.jv } });
    }),
  );
}

export const buildBundle = (readSource = readSourceText): OfficialBundle =>
  transcribeBundle(
    {
      league: 'scval',
      source: 'scval-pdf',
      transcribedOn: TRANSCRIBED_ON,
      documents: DOCUMENTS,
      documentUrl: 'schedule',
      checksConfiguredHash: true,
      read: ({ division }, text) => ({ fixtures: fixturesOf(division, text), revisedOn: null }),
    },
    readSource,
  );
