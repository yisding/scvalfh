/**
 * Junior Premier Hockey's results on AltiusLive (jph.altiusrt.com), the leagues' own scoring site (DESIGN §68.3,
 * DATA-SOURCES §1.16m). Every league division of a season is one "competition" with two pages read here:
 *
 *   - `competitions/<id>/matches`: the competition's name (`<h1>`) and one table row per game: its number, the day and
 *     time (a `data-datetimelocal…` attribute, the venue's clock), "SOU v FREE (U19 Elite)" (the teams' codes, then what
 *     the game is), the score ("4 - 2"; "0 - 0 (3 - 4 SO)" after a shoot-out; "-" before it is played), its status
 *     ("Official", "Official Forfeit", "Upcoming") and the venue.
 *   - `competitions/<id>/teams`: one row per team: its name, its code and its final standing, blank until there is one.
 *
 * Read as text with regular expressions, as the site's other HTML sources are. Anything not found where it is expected
 * throws, so a changed page fails the capture (scripts/by-hand/fetch-jph-results.ts) instead of writing a partial file.
 * No player's page, line-up or statistic is read.
 *
 * Pure, no network. Build-only (tests/architecture/build-only-boundary.test.ts).
 */

import { BASIC_NAMED, decodeEntities } from './html-entities';

const ALTIUS = 'https://jph.altiusrt.com';

/** Every competition Junior Premier Hockey has run, by season. */
export const JPH_COMPETITIONS_URL = `${ALTIUS}/competitions`;

export function altiusCompetitionUrl(id: number): string {
  return `${JPH_COMPETITIONS_URL}/${id}`;
}

export function altiusMatchesUrl(id: number): string {
  return `${altiusCompetitionUrl(id)}/matches`;
}

export function altiusTeamsUrl(id: number): string {
  return `${altiusCompetitionUrl(id)}/teams`;
}

export type AltiusStatus = 'official' | 'forfeit' | 'upcoming';

export interface AltiusGame {
  number: string;
  /** YYYY-MM-DD, and the venue's clock, HH:MM. */
  date: string;
  time: string;
  /** Each side as printed: a team's code, or a slot not filled yet ("Winner 50"). */
  sides: [string, string];
  /** What the game is, as printed: "U19 Elite", "Pool A", "Semi Final 1", "Friendly". */
  detail: string;
  /** Null before the game is played. */
  score: [number, number] | null;
  /** The shoot-out's score, when a level game had one. */
  shootout: [number, number] | null;
  status: AltiusStatus;
  venue: string;
}

export interface AltiusMatches {
  /** The competition's name: "2026 U19 JPOL Elite". */
  title: string;
  games: AltiusGame[];
}

export interface AltiusTeam {
  name: string;
  code: string;
  /** Its final standing; null while the page prints none. */
  standing: number | null;
}

const text = (html: string) =>
  decodeEntities(html.replace(/<[^>]+>/g, ' '), BASIC_NAMED)
    .replace(/\s+/g, ' ')
    .trim();

const rowsOf = (html: string) => [...html.matchAll(/<tr\b[^>]*>([\s\S]*?)<\/tr>/g)].map((m) => m[1]!);
const cellsOf = (row: string) => [...row.matchAll(/<td\b[^>]*>([\s\S]*?)<\/td>/g)].map((m) => m[1]!);

/** "Official" (or cut short), "Official Forfeit", or not played yet. Anything else is a page to look at. */
function statusOf(words: string, at: string): AltiusStatus {
  if (words === 'Official' || words === 'Official Shortened') return 'official';
  if (words === 'Official Forfeit') return 'forfeit';
  if (words === 'Upcoming') return 'upcoming';
  throw new Error(`${at}: status not read: ${words || '(blank)'}`);
}

export function parseAltiusMatches(html: string): AltiusMatches {
  const title = text(/<h1\b[^>]*>([\s\S]*?)<\/h1>/.exec(html)?.[1] ?? '');
  if (!title) throw new Error('AltiusLive matches page: no competition name');
  const games: AltiusGame[] = [];
  for (const row of rowsOf(html)) {
    const cells = cellsOf(row);
    const number = text(cells[0] ?? '');
    if (!/^\d+$/.test(number)) continue;
    const at = `${title} game ${number}`;
    if (cells.length < 6) throw new Error(`${at}: ${cells.length} cells in its row, expected at least 6`);
    const when = /data-datetimelocal\w*="(\d{4}-\d{2}-\d{2}) (\d{2}:\d{2}):\d{2}"/.exec(cells[1]!);
    if (!when) throw new Error(`${at}: no day and time`);
    const details = text(cells[2]!);
    const m = /^(.+?) v (.+?) \((.+)\)$/.exec(details);
    if (!m) throw new Error(`${at}: teams not read: ${details}`);
    const status = statusOf(text(cells[4]!), at);
    const line = text(cells[3]!);
    const s = /^(\d+) - (\d+)(?: \((\d+) - (\d+) SO\))?$/.exec(line);
    if (!s && status !== 'upcoming') throw new Error(`${at}: score not read: ${line}`);
    games.push({
      number,
      date: when[1]!,
      time: when[2]!,
      sides: [m[1]!, m[2]!],
      detail: m[3]!,
      score: s && status !== 'upcoming' ? [Number(s[1]), Number(s[2])] : null,
      shootout: s && s[3] !== undefined && status !== 'upcoming' ? [Number(s[3]), Number(s[4])] : null,
      status,
      venue: text(cells[5]!),
    });
  }
  if (games.length === 0) throw new Error(`${title}: no games`);
  return { title, games };
}

export function parseAltiusTeams(html: string): AltiusTeam[] {
  const table = /<table\b[^>]*>(?:(?!<\/table>)[\s\S])*?Final Standing[\s\S]*?<\/table>/.exec(html)?.[0];
  if (!table) throw new Error('AltiusLive teams page: no team table');
  const teams = rowsOf(table).flatMap((row): AltiusTeam[] => {
    const cells = cellsOf(row).map(text);
    // The heading row has no data cell.
    if (cells.length === 0) return [];
    if (cells.length < 3) throw new Error(`AltiusLive teams page: row not read: ${cells.join(' | ')}`);
    const [name, code, standing] = cells as [string, string, string];
    if (!name || !code || !/^\d*$/.test(standing)) throw new Error(`AltiusLive teams page: row not read: ${cells.join(' | ')}`);
    return [{ name, code, standing: standing ? Number(standing) : null }];
  });
  if (teams.length === 0) throw new Error('AltiusLive teams page: no teams');
  return teams;
}
