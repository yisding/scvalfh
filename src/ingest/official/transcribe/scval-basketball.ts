/**
 * The SCVAL boys basketball schedules → their bundled fixtures (data/basketball/official/scval-2026.json).
 *
 * A column head names the day ("WEDNESDAY, JANUARY 6"). A `B` or `G` after a column's games marks a quad day (boys and
 * girls, JV and varsity, at one site): the letter says whose JV team plays the 3:00 game, which the By-Laws alternate week
 * by week (Article IV §5.1.2). The times are each document's "Starting Times" line and Article IV §5.1.
 *
 * The last round is split over two days: the column headed "MONDAY, FEBRUARY 15 (GJV 5:30 / BJV 7:00)" is the JV round of
 * the next day's varsity games, so it adds no varsity fixture and gives those games their JV date and time.
 */

import { seasonStartYear } from '../../../catalog/sports/all-seasons';
import type { DivisionId } from '../../../model/ids';
import type { BundleFixture, OfficialBundle } from '../official-schema';
import { transcribeBundle } from './bundle';
import {
  SCHOOL_NAME,
  WEEKDAY,
  assertWeekday,
  fixtureOf,
  parseScvalGrid,
  twoDigits,
  type GridColumn,
  type GridFormat,
  type GridGame,
} from './scval-grid';
import { readSourceText, type SourceDocument } from './source-texts';

const TRANSCRIBED_ON = '2026-11-10';

const DOCUMENTS: readonly SourceDocument[] = [
  { division: 'de-anza', file: 'scval-basketball-boys-de-anza-2026.txt', sha256: 'b539c6d11939afd4df505e704fbbcdf1d7162c492d78204d5497f40caefcbb17' },
  { division: 'el-camino', file: 'scval-basketball-boys-el-camino-2026.txt', sha256: 'c30648939f1c56fd3d39b40a8cb1e8b39f402c4129d113cb35a980419943e7fc' },
];

/** Every league game is in January or February, the year after the season's school year starts. */
const YEAR = seasonStartYear('basketball') + 1;
const MONTHS: Readonly<Record<string, number>> = { JANUARY: 1, FEBRUARY: 2 };

/**
 * A printed date whose weekday is not that date's, and what the column is read as. Both documents head a column "FRIDAY,
 * FEBRUARY 7"; February 7, 2027 is a Sunday, a day the By-Laws allow no game (Article III §1.3), and the column sits
 * between Wednesday the 3rd and Wednesday the 10th with a quad Friday's `G`, so it is Friday the 5th. The fixtures keep no
 * `originalDate`: the document never published another date.
 */
export const DATE_CORRECTIONS: Readonly<Record<string, string>> = {
  'FRIDAY, FEBRUARY 7': '2027-02-05',
};

const NIGHT = { varsity: '19:00', jv: '17:30' } as const;
const QUAD = { varsity: '19:45', jv: { B: '15:00', G: '16:30' } } as const;
/** A head that gives JV times only. */
const JV_ROUND = /^GJV [\d:]+ \/ BJV ([\d:]+)$/;

interface Column extends GridColumn {
  /** The JV start the head gives when the column is a JV round alone ('19:00'), else null. */
  jvRoundTime: string | null;
  quad: 'B' | 'G' | null;
  /** How many of its games carry the letter, and whether its head says "(QUAD)". */
  marked: number;
  saysQuad: boolean;
}

/** Every time on these schedules is an afternoon or evening start. */
function to24h(clock: string): string {
  const [h, m] = clock.split(':').map(Number);
  return `${twoDigits(h < 12 ? h + 12 : h)}:${twoDigits(m)}`;
}

const FORMAT: GridFormat<Column> = {
  head: new RegExp(`${WEEKDAY}, (JANUARY|FEBRUARY) +(\\d{1,2})(?: \\(([^)]*)\\))?`, 'g'),
  columnOf([, weekday, month, day, note]) {
    const head = `${weekday}, ${month} ${day}`;
    const dateKey = DATE_CORRECTIONS[head] ?? `${YEAR}-${twoDigits(MONTHS[month])}-${twoDigits(Number(day))}`;
    assertWeekday(head, weekday, dateKey, '; add it to DATE_CORRECTIONS with its evidence');
    const jvRound = note ? JV_ROUND.exec(note) : null;
    return { head, dateKey, jvRoundTime: jvRound ? to24h(jvRound[1]) : null, games: [], quad: null, marked: 0, saysQuad: note === 'QUAD' };
  },
  cell: new RegExp(`(${SCHOOL_NAME})\\s+@\\s+(${SCHOOL_NAME})(?:\\s{2,}([BG])(?![A-Z.]))?`, 'g'),
  addCell(column, [, away, home, letter]) {
    column.games.push({ away, home });
    if (letter !== 'B' && letter !== 'G') return;
    if (column.quad !== null && column.quad !== letter) throw new Error(`"${column.head}" is marked both B and G`);
    column.quad = letter;
    column.marked += 1;
  },
  cells: 'games',
  hasPreamble: false,
};

export const parseGrid = (text: string): Column[] => parseScvalGrid(text, FORMAT);

/** The division's fixtures: every varsity column's games, each with its JV game. */
export function fixturesOf(division: DivisionId, text: string): BundleFixture[] {
  const columns = parseGrid(text);
  columns.forEach((c) => assertQuadMarks(division, c));
  const jvRounds = columns.filter((c) => c.jvRoundTime !== null);
  const varsity = columns.filter((c) => c.jvRoundTime === null);
  const out = varsity.flatMap((column) => {
    const jvRound = jvRounds.find((r) => r.games.length === column.games.length && listsGamesOf(column, r));
    const jv = jvRound
      ? { date: jvRound.dateKey, time: jvRound.jvRoundTime }
      : { date: column.dateKey, time: column.quad ? QUAD.jv[column.quad] : NIGHT.jv };
    return column.games.map((game) => fixtureOf(division, column, game, { varsity: column.quad ? QUAD.varsity : NIGHT.varsity, jv }));
  });
  const unused = jvRounds.filter((r) => !varsity.some((c) => listsGamesOf(c, r)));
  if (unused.length > 0) throw new Error(`${division}: JV round ${unused.map((r) => r.head).join(', ')} matches no varsity column`);
  return out;
}

const pairing = (g: GridGame) => `${g.away}@${g.home}`;
const listsGamesOf = (column: Column, round: Column) => round.games.every((g) => column.games.some((v) => pairing(v) === pairing(g)));

/**
 * Every game of a quad column carries its letter, and a column headed "(QUAD)" has one: anything else is a misread that
 * would give a quad day a night game's times.
 */
function assertQuadMarks(division: DivisionId, c: Column): void {
  if (c.quad !== null && c.marked !== c.games.length) throw new Error(`${division} "${c.head}": ${c.marked} of ${c.games.length} games carry its ${c.quad}`);
  if (c.saysQuad && c.quad === null) throw new Error(`${division} "${c.head}" is headed QUAD and carries no B or G`);
}

/** The date a document prints under "Revised": the De Anza sheet's; El Camino's has none. */
const REVISED = /Revised\s+[^\n]*\n\s*(\d{1,2}\/\d{1,2}\/\d{4})/;

export const buildBundle = (readSource = readSourceText): OfficialBundle =>
  transcribeBundle(
    {
      league: 'scval',
      source: 'scval-pdf',
      transcribedOn: TRANSCRIBED_ON,
      documents: DOCUMENTS,
      documentUrl: 'schedule',
      checksConfiguredHash: false,
      read: ({ division }, text) => ({ fixtures: fixturesOf(division, text), revisedOn: REVISED.exec(text)?.[1] ?? null }),
    },
    readSource,
  );
