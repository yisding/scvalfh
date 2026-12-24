/**
 * The roster table a MaxPreps page shows its readers, and the check that the rows decoded from the page's data say the
 * same thing. A positional row can shift without failing a type, so this is what proves it was read correctly.
 */

import type { RosterPlayer } from '../../../domain/players/roster-capture-schema';
import { htmlUnescape } from '../http';
import { MaxPrepsError } from './error';

/** The table header the cross-check expects, in order. Anything else is a redesign: stop. */
export const ROSTER_TABLE_HEADERS = ['#', 'Player', 'Grade', 'Position', 'Height'] as const;

/**
 * A sixth column some sports' roster tables carry after Height (boys basketball: Lynbrook and Los Altos,
 * read 2026-11-10). It is accepted and never read: this site does not publish a student's weight.
 */
export const ROSTER_TABLE_OPTIONAL_HEADER = 'Weight';

/** One row of the server-rendered table, used only for the cross-check. */
export interface RosterTableRow {
  jersey: string | null;
  name: string;
  href: string | null;
  /**
   * Whether the name carries the "Claimed profile" badge (an icon and a visually hidden " Claimed profile"
   * after the name, inside its link; build 9db88398, read 2026-11-13). The name above never includes it.
   */
  claimed: boolean;
  gradeClass: string | null;
  position: string | null;
  height: string | null;
}

const collapse = (s: string): string =>
  htmlUnescape(s.replace(/<[^>]+>/g, ' ')).replace(/\s+/g, ' ').trim();

/** The table's own empty markers: "" for a blank jersey / position, "-" for an unknown grade / height. */
const cell = (s: string): string | null => {
  const v = collapse(s);
  return v === '' || v === '-' ? null : v;
};

/**
 * A jersey cell or athleteData value, or null for what a coach types to mean "no number": any text with no letter or
 * digit in it (the table's own "-" for a blank one; ".", "#" and "-!" on Mills boys basketball JV, 2026-11) and a
 * spelled-out n/a ("n/a" and "na" on Lincoln boys basketball, "N/A" on Santa Cruz's JV, 2026-11), which the team page
 * would otherwise announce as "Number n/a". Applied to both sides of the table cross-check alike, so it still compares
 * what the coach typed. A number of three digits or more is none either: no shirt in these sports has one ("252" on
 * Monta Vista volleyball; "100" to "102" on Mission girls soccer, three players entered the same day, 2026-12).
 * Every real number stays as typed: "00", "21/88", "#12", "GK", "Sub".
 */
export function jerseyOf(v: string | null): string | null {
  if (v === null) return null;
  // "Unknown", which MaxPreps' five-character jersey field keeps as "Unkno" (Priory boys basketball's stat-entry
  // "Player #Unknown", 2026-12-12), is no number either.
  return !/[\p{L}\p{N}]/u.test(v) || /^n\s*\.?\s*\/?\s*a\s*\.?$/i.test(v) || /^unkno(wn?)?$/i.test(v.trim()) || /^\d{3,}$/.test(v.trim()) ? null : v;
}

/**
 * The table's height cell against the player's heightFeet/heightInches. The table prints `5'7"`, but a
 * whole number of feet comes out as `6'0` with no inch mark (Mitty girls soccer, 2026-11-21: Layla
 * Tucakovic, heightFeet 6, heightInches 0), so the mark is optional when the inches are 0 and
 * required otherwise; feet and inches must still agree exactly.
 */
export function sameHeight(cell: string | null, p: Pick<RosterPlayer, 'height'>): boolean {
  if (cell === p.height) return true;
  // The inches as athleteData gives them, never derived from the total: 5'12" is not 6'0.
  if (cell === null || p.height === null || !/^\d+'0"$/.test(p.height)) return false;
  return cell === p.height.slice(0, -1);
}

/**
 * The page's server-rendered roster table. Selectors are structural only (`th`, `td`, and the
 * `name` anchor class) — never the styled-components hashes (DATA-SOURCES §1.1i).
 *
 * Returns null when the page has no table at all, which is what an empty roster renders.
 */
export function parseRosterTable(html: string): RosterTableRow[] | null {
  const table = /<table[\s>][\s\S]*?<\/table>/.exec(html);
  if (!table) return null;
  const headers = [...table[0].matchAll(/<th[^>]*>([\s\S]*?)<\/th>/g)].map((m) => collapse(m[1]));
  const withWeight = headers.length === ROSTER_TABLE_HEADERS.length + 1 && headers[headers.length - 1] === ROSTER_TABLE_OPTIONAL_HEADER;
  const columns = withWeight ? headers.slice(0, -1) : headers;
  if (columns.join('|') !== ROSTER_TABLE_HEADERS.join('|')) {
    throw new MaxPrepsError(
      `roster table headers changed: [${headers.join(', ')}] — expected [${ROSTER_TABLE_HEADERS.join(', ')}]`,
      { url: 'roster-table' },
    );
  }
  const body = /<tbody[^>]*>([\s\S]*?)<\/tbody>/.exec(table[0]);
  const rows: RosterTableRow[] = [];
  for (const tr of (body ? body[1] : table[0]).matchAll(/<tr[^>]*>([\s\S]*?)<\/tr>/g)) {
    const tds = [...tr[1].matchAll(/<td[^>]*>([\s\S]*?)<\/td>/g)].map((m) => m[1]);
    if (tds.length === 0) continue; // the header row, when there is no <tbody>
    if (tds.length !== headers.length) {
      throw new MaxPrepsError(
        `roster table row has ${tds.length} cells, expected ${headers.length}`,
        { url: 'roster-table' },
      );
    }
    const anchor = /<a[^>]*class="[^"]*\bname\b[^"]*"[^>]*href="([^"]*)"[^>]*>([\s\S]*?)<\/a>/.exec(tds[1]);
    const inner = anchor ? anchor[2] : tds[1];
    // The badge is its own span whose whole text is "Claimed profile": cut exactly that span, never text.
    const badge = /<span[^>]*>\s*Claimed profile\s*<\/span>/;
    const claimed = badge.test(inner);
    rows.push({
      jersey: jerseyOf(cell(tds[0])),
      name: collapse(claimed ? inner.replace(badge, ' ') : inner),
      href: anchor ? htmlUnescape(anchor[1]) : null,
      claimed,
      gradeClass: cell(tds[2]),
      position: cell(tds[3]),
      height: cell(tds[4]),
    });
  }
  return rows;
}

const urlPath = (u: string): string => u.replace(/^https?:\/\/[^/]+/i, '');

/**
 * The page's own rendered table is what a reader sees, so the decoded rows must say the same thing: any difference
 * fails the read. Rows are matched by career link, not by position: the table sorts by jersey (blanks first), so its
 * order differs from athleteData's on some teams (Mitty, 2026-10-02).
 *
 * `claimedOf` is each player's `isClaimed`, null in the 2026-10 layout, which has no such column; `renderedGradeOf`
 * is her grade as the table renders it, which is her `gradeClass` but for a grade outside 9-12.
 */
export function checkAgainstTable(
  players: readonly RosterPlayer[],
  { claimedOf, renderedGradeOf }: { claimedOf: ReadonlyMap<RosterPlayer, boolean | null>; renderedGradeOf: ReadonlyMap<RosterPlayer, string | null> },
  html: string,
  fail: (message: string) => never,
): void {
  const table = parseRosterTable(html);
  if (table === null) {
    if (players.length > 0) fail(`${players.length} athleteData rows but no rendered roster table`);
    return;
  }
  if (table.length !== players.length) {
    fail(`rendered table has ${table.length} rows, athleteData has ${players.length} undeleted rows`);
  }
  // One career link can sit on two rows: MaxPreps lists Huntington Beach's Valentina D'Angelo twice
  // (2026-10-06: one row "D'Angelo" Sr. F, one row "D'angelo" with no grade, both linking the same
  // career page, both rendered). A link therefore maps to its rows in table order, and a player takes
  // the unused one with her exact name first, else the first unused; the field checks below still
  // hold each pair to the same name, jersey, grade, position and height, and the duplicate career id
  // is reported as a warning (never merged, never dropped).
  const byHref = new Map<string, RosterTableRow[]>();
  const byName = new Map<string, RosterTableRow[]>();
  for (const t of table) {
    if (t.href) byHref.set(urlPath(t.href), [...(byHref.get(urlPath(t.href)) ?? []), t]);
    byName.set(t.name, [...(byName.get(t.name) ?? []), t]);
  }
  const used = new Set<RosterTableRow>();
  for (const p of players) {
    const linked = p.careerUrl ? (byHref.get(urlPath(p.careerUrl)) ?? []) : [];
    let t: RosterTableRow | undefined =
      linked.find((row) => !used.has(row) && row.name === p.fullName) ?? linked.find((row) => !used.has(row)) ?? linked[0];
    if (!t) t = (byName.get(p.fullName) ?? []).find((row) => !used.has(row));
    if (!t) fail(`${p.fullName} (${p.careerUrl ?? 'no link'}) is in athleteData but not in the rendered table`);
    if (used.has(t!)) fail(`${p.fullName}: two athleteData rows map to one table row`);
    used.add(t!);
    const mismatch = (what: string, a: string | null, b: string | null) =>
      fail(`${p.fullName}: ${what} is "${a}" in athleteData but "${b}" in the rendered table`);
    if (t!.name !== p.fullName) mismatch('name', p.fullName, t!.name);
    if (t!.jersey !== p.jersey) mismatch('jersey', p.jersey, t!.jersey);
    const rendered = renderedGradeOf.get(p) ?? null;
    if (t!.gradeClass !== rendered) mismatch('grade', rendered, t!.gradeClass);
    if (t!.position !== p.position) mismatch('position', p.position, t!.position);
    if (!sameHeight(t!.height, p)) mismatch('height', p.height, t!.height);
    // The badge is the rendered form of isClaimed, so it pins that column too (absent in the 2026-10 layout).
    const isClaimed = claimedOf.get(p) ?? false;
    if (t!.claimed !== isClaimed) {
      fail(`${p.fullName}: isClaimed is ${isClaimed} in athleteData but the rendered table ${t!.claimed ? 'shows' : 'has no'} a "Claimed profile" badge`);
    }
  }
}
