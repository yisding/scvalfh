/**
 * scval.com's two schedule-grid PDFs → each division's official fixtures and its roster line: the authority for who
 * plays in which division and for the league's fixture list. They print no scores.
 *
 * How a grid is read:
 *   - It is column-major with three date columns a band, so a matchup belongs to the column its character offset falls
 *     in; read line by line, three dates interleave.
 *   - `AWAY @ HOME`: the first name is away. The matchup pattern reads all 56 rows of both PDFs; splitting on runs of
 *     spaces does not, since the `@` is itself spaced out.
 *   - The last column's crossovers (`DE ANZA #4 VS EL CAMINO #4`) have no `@`, and so are not fixtures.
 *   - A school the league config lists as withdrawn is left out without a warning.
 * Matching the fixtures to games is src/ingest/official/match.ts. Held by
 * tests/ingest/sources/scval/schedule-grid.test.ts.
 */

import { getDivision, leagueOfDivision } from '../../../catalog/leagues/leagues';
import { seasonStartYear } from '../../../catalog/sports/all-seasons';
import { isWithdrawnSchool, resolveOfficialName } from '../../../catalog/teams/resolve-team';
import { officialFixtureId } from '../../../domain/games/official-fixture-id';
import type { OfficialFixture } from '../../../model/game';
import type { DivisionId, TeamSlug } from '../../../model/ids';

/**
 * The year of the grids' dates, which print none: the league plays in September and October of the year the season
 * starts in (DATA-SOURCES §1.3).
 */
export const SCVAL_GRID_YEAR = seasonStartYear('field-hockey');

const MONTHS: Record<string, number> = {
  JANUARY: 1, FEBRUARY: 2, MARCH: 3, APRIL: 4, MAY: 5, JUNE: 6,
  JULY: 7, AUGUST: 8, SEPTEMBER: 9, OCTOBER: 10, NOVEMBER: 11, DECEMBER: 12,
};

/** Matched GLOBALLY on a line — up to three hits, one per date column. */
const DAY_HEADER_RE =
  /(MONDAY|TUESDAY|WEDNESDAY|THURSDAY|FRIDAY|SATURDAY|SUNDAY)[, ]+([A-Z]+)\s+(\d{1,2})\b/g;

/** Group 1 = AWAY, group 2 = HOME. Verified 56/56 rows, 0 bad rows, on both PDFs. */
const MATCHUP_RE = /([A-Z][A-Z. ]*?[A-Z.])\s{1,}@\s{1,}([A-Z][A-Z. ]*?[A-Z.])(?=\s{2,}|\s*$)/g;

/** `Teams: Cupertino, Fremont, …` — the official roster line. */
const TEAMS_LINE_RE = /^\s*Teams:\s*(.+)$/;

/** `DE ANZA DIVISION`, `EL CAMINO DIVISION` — built from the division's config label. */
function divisionHeaderRe(division: DivisionId): RegExp {
  const words = getDivision(division).label.split(/\s+/).map((w) => w.replace(/[.*+?^${}()|[\]\\]/g, '\\$&'));
  return new RegExp(`${words.join('\\s+')}\\s+DIVISION`, 'i');
}

export interface OfficialSchedule {
  division: DivisionId;
  /** "2026 - 2027" from the page header, when present. */
  yearLabel: string | null;
  /** The `Teams:` line, verbatim entries, less any school not fielding a team. */
  officialTeamNames: string[];
  /** Those names resolved through the alias table; null = unknown to the registry. */
  officialTeamSlugs: Array<TeamSlug | null>;
  fixtures: OfficialFixture[];
  /** The Friday crossover / play-in column, when the grid has one. */
  crossoverDate: string | null;
  warnings: string[];
}

function toDateKey(monthWord: string, day: string, warnings: string[]): string | null {
  const month = MONTHS[monthWord.toUpperCase()];
  if (!month) {
    warnings.push(`unknown month "${monthWord}" in a day header`);
    return null;
  }
  return `${SCVAL_GRID_YEAR}-${String(month).padStart(2, '0')}-${day.padStart(2, '0')}`;
}

/** Assign a character offset to one of the (up to three) date columns. */
function columnFor(offset: number, headerOffsets: readonly number[]): number {
  for (let i = 1; i < headerOffsets.length; i += 1) {
    const boundary = (headerOffsets[i - 1] + headerOffsets[i]) / 2;
    if (offset < boundary) return i - 1;
  }
  return headerOffsets.length - 1;
}

export function parseSchedulePdfText(text: string, division: DivisionId): OfficialSchedule {
  const warnings: string[] = [];
  const leagueId = leagueOfDivision(division).id;
  const lines = text.replace(/\r\n?/g, '\n').split('\n');

  if (!lines.some((l) => divisionHeaderRe(division).test(l))) {
    warnings.push(`the PDF text has no "${division}" division header — is this the right file?`);
  }

  const yearLine = lines.find((l) => /\d{4}\s*-\s*\d{4}\s*-\s*FIELD HOCKEY/i.test(l)) ?? null;
  const yearLabel = yearLine
    ? (/(\d{4}\s*-\s*\d{4})/.exec(yearLine)?.[1].replace(/\s+/g, ' ') ?? null)
    : null;

  const teamsLine = lines.find((l) => TEAMS_LINE_RE.test(l));
  const officialTeamNames = teamsLine
    ? (TEAMS_LINE_RE.exec(teamsLine)?.[1] ?? '')
        .split(',')
        .map((s) => s.trim())
        .filter((s) => s && !isWithdrawnSchool(s, leagueId))
    : [];
  if (officialTeamNames.length === 0) warnings.push('no "Teams:" roster line found');

  const fixtures: OfficialFixture[] = [];
  let headerDates: Array<{ dateKey: string | null; offset: number; weekday: string }> = [];
  let crossoverDate: string | null = null;

  for (const line of lines) {
    DAY_HEADER_RE.lastIndex = 0;
    const headers: Array<{ dateKey: string | null; offset: number; weekday: string }> = [];
    let hm: RegExpExecArray | null;
    while ((hm = DAY_HEADER_RE.exec(line)) !== null) {
      headers.push({ dateKey: toDateKey(hm[2], hm[3], warnings), offset: hm.index, weekday: hm[1] });
    }
    if (headers.length > 0) {
      headerDates = headers;
      for (const h of headers) {
        // The crossover / play-in block is the one Friday column (docs/BYLAWS-2026-27.md, Article VII §2).
        if (h.weekday === 'FRIDAY' && h.dateKey) crossoverDate = h.dateKey;
      }
      continue;
    }

    MATCHUP_RE.lastIndex = 0;
    const offsets = headerDates.map((h) => h.offset);
    let mm: RegExpExecArray | null;
    while ((mm = MATCHUP_RE.exec(line)) !== null) {
      if (headerDates.length === 0) {
        warnings.push(`matchup "${mm[1].trim()} @ ${mm[2].trim()}" appeared before any day header`);
        continue;
      }
      const col = headerDates[columnFor(mm.index, offsets)];
      if (!col.dateKey) continue;
      const awayName = mm[1].trim();
      const homeName = mm[2].trim();
      // A school that is not fielding a team plays none of its grid fixtures.
      if (isWithdrawnSchool(awayName, leagueId) || isWithdrawnSchool(homeName, leagueId)) continue;
      const away = resolveOfficialName(leagueId, awayName);
      const home = resolveOfficialName(leagueId, homeName);
      if (!away) warnings.push(`official grid name "${awayName}" resolves to no registry team`);
      if (!home) warnings.push(`official grid name "${homeName}" resolves to no registry team`);
      const awaySlug = away?.slug ?? null;
      const homeSlug = home?.slug ?? null;
      fixtures.push({
        id: officialFixtureId(division, col.dateKey, { slug: awaySlug, name: awayName }, { slug: homeSlug, name: homeName }),
        league: leagueId,
        division,
        dateKey: col.dateKey,
        // The grid prints only a footer "Varsity 4:00", never a per-game time.
        time: null,
        awayName,
        homeName,
        awaySlug,
        homeSlug,
        source: 'scval-pdf',
      });
    }
  }

  fixtures.sort((a, b) =>
    a.dateKey === b.dateKey
      ? `${a.awayName}@${a.homeName}`.localeCompare(`${b.awayName}@${b.homeName}`)
      : a.dateKey.localeCompare(b.dateKey),
  );

  return {
    division,
    yearLabel,
    officialTeamNames,
    officialTeamSlugs: officialTeamNames.map((n) => resolveOfficialName(leagueId, n)?.slug ?? null),
    fixtures,
    crossoverDate,
    warnings,
  };
}
