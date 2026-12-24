/**
 * The addresses of scval.com's documents: each division's schedule grid (from config), last season's PDFs, and the
 * standings index, on which this season's PDF is looked for by name because its address is not known until it is
 * posted.
 */

import { ALL_DIVISIONS } from '../../../catalog/leagues/leagues';
import { officialDocumentOf } from '../../../catalog/leagues/official-documents';
import { seasonSpan, SPORT_SEASONS } from '../../../catalog/sports/all-seasons';
import type { DivisionId } from '../../../model/ids';

/**
 * The divisions whose official schedule is a live scval.com grid PDF (config: `official.source`
 * 'scval-pdf', mode 'live-pdf'), config order. Every loop in this module and in the official step
 * iterates these ONLY, so a bundled BVAL/PCAL/MCAL division can never be counted as a missing grid.
 */
export function scvalPdfDivisions(): DivisionId[] {
  return ALL_DIVISIONS.filter((d) => d.official.mode === 'live-pdf' && d.official.source === 'scval-pdf').map((d) => d.id);
}

/** The grid PDF of a division, from config (`getDivision(d).official.scheduleUrl`; throws for a division with no schedule document). */
export function scvalScheduleUrl(division: DivisionId): string {
  return officialDocumentOf(division).scheduleUrl;
}

export const SCVAL_STANDINGS_INDEX = 'https://www.scval.com/standings/';

/**
 * The 2025-26 end-of-season PDFs — the only source of prior-season data, because MaxPreps' league
 * URL year segment is cosmetic and always serves the CURRENT table (DATA-SOURCES §1.1h gotcha).
 * Published once a year; `scripts/season/build-history.ts` turns them into data/field-hockey/history-2025-26.json.
 */
export const SCVAL_HISTORY_PDFS = {
  standings: 'https://www.scval.com/standings/2025-26%20Field%20Hockey%20standings.pdf',
  allLeague: 'https://www.scval.com/standings/SCVAL%202025-26%20Field%20Hockey%20all%20league.pdf',
} as const;

export interface StandingsPdfLink {
  href: string;
  url: string;
}

/**
 * Poll https://www.scval.com/standings/ for the season's field hockey standings PDF (2026-27's by default: the
 * season object's years, src/catalog/sports/all-seasons.ts). There is none as
 * of 2026-09-29 (zero hrefs match 26-27), so the URL is discovered, never hardcoded (DATA-SOURCES §1.3).
 * Filenames carry literal spaces and apostrophes and must be percent-encoded per segment.
 */
export function findStandingsPdfLink(
  html: string,
  season: { start: string; alt: string } = { start: seasonSpan('field-hockey'), alt: SPORT_SEASONS['field-hockey'].year },
): StandingsPdfLink | null {
  const hrefs = [...html.matchAll(/href="([^"]*)"/g)].map((m) => m[1]);
  for (const href of hrefs) {
    if (!/\.pdf$/i.test(href)) continue;
    if (!/field\s*hockey/i.test(href)) continue;
    if (!href.includes(season.start) && !href.includes(season.alt)) continue;
    if (!/standings/i.test(href)) continue;
    return { href, url: SCVAL_STANDINGS_INDEX + encodeURIComponent(href) };
  }
  return null;
}

/** Every field-hockey href on the standings index, for the log. */
export function listFieldHockeyLinks(html: string): string[] {
  return [...html.matchAll(/href="([^"]*)"/g)]
    .map((m) => m[1])
    .filter((h) => /field\s*hockey/i.test(h));
}
