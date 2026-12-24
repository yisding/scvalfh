/**
 * TourneyMachine's public HTML results pages, for a tournament that is over (DESIGN §44, DATA-SOURCES §1.16c). The JSON
 * feed (./feed-event.ts) goes dark when an event ends: `TournamentResults.aspx` answered a 302 to an error page for
 * every finished tournament tried (DATA-SOURCES §1.16b). The pages a reader opens keep answering, and the block below
 * the imports says what they hold.
 *
 * Read as text with regular expressions, as the site's other HTML sources are: the pages are server-rendered ASP.NET
 * with stable class names. Anything the parse does not find where it expects it throws, so a changed page fails the
 * capture (scripts/by-hand/fetch-past-results.ts) instead of writing a partial file.
 *
 * Pure, no network. Build-only (tests/architecture/build-only-boundary.test.ts): pages read the captured file through
 * src/store/tournaments/past-results.ts.
 */

import { BASIC_NAMED, decodeEntities } from '../html-entities';

/*
 * Two of them hold a finished event whole:
 *
 *   - `Public/Results/Tournament.aspx?IDTournament=…`: the name (`<h1>`), the dates and place as printed
 *     ("Jan 23 - 25, 2026", "Orlando, FL"), and one `a.tournamentDivision` per division: its hex IDDivision, its name
 *     and, once the event is over, "Champion: <team>".
 *   - `Public/Results/Division.aspx?IDTournament=…&IDDivision=…`: the champion again (`.tournamentChampion`), one
 *     table per pool (`.tournamentResultsTitle` then a table whose header names its columns: W, L, and as the
 *     tournament is set up T, P, GD, GS, GA; rows in the order TourneyMachine ranks them), and every game, one
 *     `tr.schedule_row[data-gameid]` each: its number ("P1", "B7"), the day (a hidden "Fri 01/23/26"), the time
 *     ("8:00 AM"), the field, both sides (a `td[data-teamid]`; a bracket side's name starts with its seed, "[1] …"),
 *     both scores, and `tournamentGameWinner` on the winning side's cells. Under each game a second row holds what
 *     its scorer typed, if anything: "Shootout" and "Forfeit" are read, and the rest is not kept, as some scorers list
 *     who scored.
 */

export interface TmPageTournament {
  name: string;
  /** As printed: "Jan 23 - 25, 2026". */
  dates: string;
  /** As printed: "Orlando, FL". */
  location: string;
  divisions: Array<{ id: string; name: string; champion: string | null }>;
}

export interface TmPagePoolRow {
  teamId: string;
  name: string;
  w: number;
  l: number;
  t: number | null;
  pts: number | null;
  gd: number | null;
  gf: number | null;
  ga: number | null;
}

export interface TmPagePool {
  name: string;
  /** In TourneyMachine's order: its ranking. */
  rows: TmPagePoolRow[];
}

export interface TmPageSide {
  teamId: string | null;
  /** The name as printed, without a seed. */
  name: string;
  /** "[1] New Heights U14 Green" → 1. */
  seed: number | null;
  winner: boolean;
}

export interface TmPageGame {
  id: string;
  /** "P1", "B7". */
  number: string;
  /** The venue's day, YYYY-MM-DD. */
  date: string;
  /** The venue's clock, 24-hour HH:MM; null when the page prints none. */
  time: string | null;
  field: string | null;
  sides: [TmPageSide, TmPageSide];
  /** Null for a game with no result posted. */
  score: [number, number] | null;
  /** Where the scorer typed that a shoot-out or a forfeit settled the game. A shoot-out's winner has the goal it gave in `score`. */
  settledBy: 'shoot-out' | 'forfeit' | null;
}

export interface TmPageDivision {
  champion: string | null;
  pools: TmPagePool[];
  games: TmPageGame[];
}

/** Text content: tags dropped, entities decoded, whitespace collapsed. */
export function tmText(html: string): string {
  return decodeEntities(html.replace(/<br\s*\/?>/gi, ' ').replace(/<[^>]*>/g, ' '), BASIC_NAMED)
    .replace(/[\s  ]+/g, ' ')
    .trim();
}

function must<T>(value: T | null | undefined, what: string): T {
  if (value === null || value === undefined) throw new Error(`TourneyMachine page: ${what} not found`);
  return value;
}

/** The tournament page: its name, dates, place and divisions. */
export function parseTmTournamentPage(html: string): TmPageTournament {
  const name = tmText(must(/<h1>\s*<a[^>]*tournamentHeader1_ui_Tournament_HyperLink[^>]*>([\s\S]*?)<\/a>/.exec(html), 'tournament name')[1]);
  const dates = tmText(must(/<div class="tournamentDates">([\s\S]*?)<\/div>/.exec(html), 'tournament dates')[1]);
  const location = tmText(must(/<div class="tournamentLocation">([\s\S]*?)<\/div>/.exec(html), 'tournament location')[1]);
  const divisions: TmPageTournament['divisions'] = [];
  const re = /<a [^>]*class="well tournamentDivision" href="Division\.aspx\?IDTournament=[^"&]*&amp;IDDivision=([^"&]+)">([\s\S]*?)<\/a>/g;
  for (const m of html.matchAll(re)) {
    const body = m[2];
    const divName = tmText(must(/<div>([\s\S]*?)<\/div>/.exec(body), 'division name')[1]);
    const champ = /<strong>\s*Champion:\s*<\/strong>([\s\S]*?)<\/p>/.exec(body);
    divisions.push({ id: m[1], name: divName, champion: champ ? tmText(champ[1]) || null : null });
  }
  if (divisions.length === 0) throw new Error('TourneyMachine page: no divisions');
  return { name, dates, location, divisions };
}

const COLUMN: Record<string, keyof Omit<TmPagePoolRow, 'teamId' | 'name'>> = {
  W: 'w',
  L: 'l',
  T: 't',
  P: 'pts',
  PTS: 'pts',
  GD: 'gd',
  GS: 'gf',
  GF: 'gf',
  GA: 'ga',
};

function parsePools(html: string): TmPagePool[] {
  const start = html.indexOf('<div class="row pool-standings">');
  if (start < 0) return [];
  // The pool section ends where the schedule's first day heading starts.
  const end = html.indexOf('schedule_header_row', start);
  const section = html.slice(start, end < 0 ? undefined : end);
  const pools: TmPagePool[] = [];
  const titleRe = /<th colspan="\d+" class="tournamentResultsTitle">([\s\S]*?)<\/th>/g;
  const titles = [...section.matchAll(titleRe)];
  titles.forEach((t, i) => {
    const from = t.index! + t[0].length;
    const to = i + 1 < titles.length ? titles[i + 1].index! : section.length;
    const block = section.slice(from, to);
    const head = must(/<thead>([\s\S]*?)<\/thead>/.exec(block.slice(block.indexOf('<table', 1))), `pool ${tmText(t[1])} header`)[1];
    const cols = [...head.matchAll(/<th[^>]*>([\s\S]*?)<\/th>/g)].map((c) => tmText(c[1]).toUpperCase());
    if (cols[0] !== 'TEAM' || cols[1] !== 'W' || cols[2] !== 'L') {
      throw new Error(`TourneyMachine page: pool ${tmText(t[1])} columns ${cols.join(',')}`);
    }
    const rows: TmPagePoolRow[] = [];
    const body = must(/<tbody>([\s\S]*?)<\/tbody>/.exec(block), `pool ${tmText(t[1])} body`)[1];
    for (const tr of body.matchAll(/<tr>([\s\S]*?)<\/tr>/g)) {
      const cells = [...tr[1].matchAll(/<td[^>]*>([\s\S]*?)<\/td>/g)].map((c) => c[1]);
      if (cells.length === 0) continue;
      const link = must(/IDTeam=([^'"&]+)['"]>([\s\S]*?)<\/a>/.exec(cells[0]), 'pool row team');
      const row: TmPagePoolRow = { teamId: link[1], name: tmText(link[2]), w: 0, l: 0, t: null, pts: null, gd: null, gf: null, ga: null };
      cols.slice(1).forEach((col, j) => {
        const key = COLUMN[col];
        if (!key) return;
        const n = Number(tmText(cells[j + 1] ?? ''));
        if (!Number.isFinite(n)) throw new Error(`TourneyMachine page: ${row.name} ${col} is not a number`);
        row[key] = n;
      });
      rows.push(row);
    }
    pools.push({ name: tmText(t[1]), rows });
  });
  return pools;
}

/** "8:00 AM" → "08:00"; "12:30 PM" → "12:30". */
export function tmClock(text: string): string | null {
  const m = /^(\d{1,2}):(\d{2})\s*([AP])M$/i.exec(text.trim());
  if (!m) return null;
  let h = Number(m[1]) % 12;
  if (m[3].toUpperCase() === 'P') h += 12;
  return `${String(h).padStart(2, '0')}:${m[2]}`;
}

function parseSide(cell: { attrs: string; body: string }): TmPageSide {
  const teamId = /data-teamid='([^']*)'/.exec(cell.attrs)?.[1] || null;
  // The name is the text before the <br/>; the span under it is a slot note TourneyMachine leaves empty after an event.
  const raw = tmText(cell.body.split(/<br\s*\/?>/i)[0]);
  const seeded = /^\[(\d+)\]\s*(.*)$/.exec(raw);
  return {
    teamId,
    name: seeded ? seeded[2] : raw,
    seed: seeded ? Number(seeded[1]) : null,
    winner: /class='[^']*tournamentGameWinner/.test(cell.attrs),
  };
}

/** "Shootout", "2-2 Regular Play. Shoot-Out Win", "Forfeit"; every other note says nothing of how the game was settled. */
function settledBy(typed: string): TmPageGame['settledBy'] {
  if (/\bshoot-?\s?outs?\b/i.test(typed)) return 'shoot-out';
  return /\bforfeit(ed)?\b/i.test(typed) ? 'forfeit' : null;
}

function parseGames(html: string): TmPageGame[] {
  const games: TmPageGame[] = [];
  const rowRe = /<tr class='schedule_row date_(\d{4})(\d{2})(\d{2})[^']*'\s+data-gameid='([^']+)'[^>]*>([\s\S]*?)<\/tr>/g;
  const rows = [...html.matchAll(rowRe)];
  rows.forEach((m, i) => {
    const cells = [...m[5].matchAll(/<td([^>]*)>([\s\S]*?)<\/td>/g)].map((c) => ({ attrs: c[1], body: c[2] }));
    if (cells.length < 7) throw new Error(`TourneyMachine page: game ${m[4]} has ${cells.length} cells`);
    const number = tmText(cells[0].body);
    const timeText = tmText(cells[1].body.replace(/<div class="schedule_row_date"[\s\S]*?<\/div>/, ''));
    const field = tmText(cells[2].body) || null;
    const a = parseSide(cells[3]);
    const b = parseSide(cells[6]);
    const s1 = tmText(cells[4].body);
    const s2 = tmText(cells[5].body);
    let score: [number, number] | null = null;
    if (s1 !== '' && s2 !== '') {
      const n1 = Number(s1);
      const n2 = Number(s2);
      if (!Number.isInteger(n1) || !Number.isInteger(n2)) throw new Error(`TourneyMachine page: game ${number} score ${s1}-${s2}`);
      score = [n1, n2];
    } else if (s1 !== '' || s2 !== '') {
      throw new Error(`TourneyMachine page: game ${number} has one score`);
    }
    // The note is in the rows between this game's and the next one's, after its close button.
    const under = html.slice(m.index + m[0].length, rows[i + 1]?.index);
    const typed = /<div class="tournamentResultsGameNote">[\s\S]*?<\/button>([\s\S]*?)<\/div>/.exec(under);
    games.push({
      id: m[4],
      number,
      date: `${m[1]}-${m[2]}-${m[3]}`,
      time: tmClock(timeText),
      field,
      sides: [a, b],
      score,
      settledBy: settledBy(typed ? tmText(typed[1]) : ''),
    });
  });
  return games;
}

/** A division page: champion, pool tables, games (its name is the tournament page's). */
export function parseTmDivisionPage(html: string): TmPageDivision {
  const champBlock = /<div class="row tournamentChampion">([\s\S]*?)<p class="divisionChampion">/.exec(html);
  const champion = champBlock
    ? tmText(must(/<div class="media-heading">([\s\S]*?)<\/div>/.exec(champBlock[1]), 'champion name')[1]) || null
    : null;
  return { champion, pools: parsePools(html), games: parseGames(html) };
}

export interface TmPageBracketBox {
  /** The game's number, "B9". */
  number: string;
  /** The box's place in TourneyMachine's drawing, in pixels. */
  left: number;
  top: number;
}

/**
 * The division page's bracket drawing: one `div.game` box per placement game, absolutely placed (`left`, `top`), its
 * game named in a span's title ("B9 - Sat 12/19 7:30PM Legacy Center - Field 2"). The live NITQ (DESIGN §49) reads
 * its crossover layout from it, as the JSON feed's LP and TP give the festival's.
 */
export function parseTmBracketBoxes(html: string): TmPageBracketBox[] {
  const boxes: TmPageBracketBox[] = [];
  const re = /<div id='[^']*' class="game selectable" style='[^']*left:\s*(\d+)px;\s*top:\s*(\d+)px;?'>([\s\S]*?)(?=<div id='[^']*' class="(?:game|note) selectable"|$)/g;
  for (const m of html.matchAll(re)) {
    const title = must(/title='([A-Z]+\d+) - /.exec(m[3]), 'bracket box game number');
    boxes.push({ number: title[1], left: Number(m[1]), top: Number(m[2]) });
  }
  return boxes;
}
