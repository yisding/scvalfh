/** /about#health (src/site/features/about/sections/HealthSection.tsx): each league's card of what the last run read. */

import { getLeague, leagueStandingsUrl } from '../../../../catalog/leagues/leagues';
import { publishesNoSchedule } from '../../../../catalog/leagues/official-documents';
import { crossCheckSkipReason } from '../../../../domain/standings/cross-check';
import type { OfficialSourceId } from '../../../../model/ids';
import type { LeagueHealth } from '../../../../model/run-report';
import { type LeagueSummary, getLeagueHealth } from '../../../../store/season/leagues';
import { getDropped, getSources } from '../../../../store/season/source-report';
import { getAllStandings } from '../../../../store/season/standings';
import { getTeams } from '../../../../store/season/teams';
import type { AboutLeagues } from './about-leagues';

/** One division's line on a league's health card (src/site/features/about/LeagueHealthCard.tsx). */
export interface HealthDivision {
  id: string;
  /** Division heading, or null for a single-division league (no division label). */
  heading: string | null;
  /**
   * MaxPreps league standings page, or null where MaxPreps publishes no table for the division (the San
   * Diego Section's Valley: src/catalog/leagues/leagues.ts leagueStandingsUrl). The card then says so, and that the
   * cross-check is skipped, instead of linking anything.
   */
  maxprepsUrl: string | null;
  /** Why there is no table (src/domain/standings/cross-check.ts crossCheckSkipReason); null when there is one. */
  skipReason?: string | null;
  /**
   * The division's standings rows that carry MaxPreps' reported record: the member rows its table matched, read this
   * run or carried. Counted from the standings rather than taken from the stored `reportedRows`, which can count a row
   * MaxPreps lists for a school that is no member (EAL: Red Bluff).
   */
  memberRows: number;
  knownCause: string | null;
  official:
    | {
        source: OfficialSourceId;
        url: string;
        /** 'live-pdf' = read every run; 'bundled' = our transcription, sha256-checked against upstream. */
        mode: 'live-pdf' | 'bundled';
        revisedOn: string | null;
      }
    | {
        /**
         * No schedule of the league's is read: it publishes none (EAL, the Sunset, the San Diego leagues), or one this
         * site does not copy (`published`).
         */
        mode: 'none';
        /** `DivisionConfig.official.note`: where its league games come from instead. */
        note: string;
        /** True where the league publishes a schedule this site does not transcribe (soccer's WCAL and WBAL). */
        published?: boolean;
      };
}

/** One league's card. */
export interface LeagueHealthEntry {
  summary: LeagueSummary;
  health: LeagueHealth;
  healthDivisions: HealthDivision[];
  /** Contests the pipeline removed on purpose that involve this league's teams. */
  dropped: number;
  /** Source rows for this league that were stale or failed in the last run (`status` 'failed' or 'stale'). */
  problems: Array<{ label: string; status: string; error?: string }>;
}

function divisionsOf(summary: LeagueSummary): HealthDivision[] {
  const standings = getAllStandings();
  return getLeague(summary.id).divisions.map((d) => ({
    id: d.id,
    heading: summary.divisions.find((x) => x.id === d.id)?.heading ?? null,
    maxprepsUrl: leagueStandingsUrl(d.id),
    skipReason: crossCheckSkipReason(d.id),
    memberRows: (standings[d.id] ?? []).filter((s) => s.reported !== null).length,
    knownCause: d.knownCause,
    official:
      d.official.mode === 'none'
        ? { mode: 'none', note: d.official.note, published: !publishesNoSchedule(d) }
        : { source: d.official.source, url: d.official.scheduleUrl, mode: d.official.mode, revisedOn: d.official.revisedOn },
  }));
}

/** The dropped contests that name one of the league's teams, by its name or its short name. */
function droppedOf(summary: LeagueSummary): number {
  const names = new Set(
    getTeams()
      .filter((t) => t.league === summary.id)
      .flatMap((t) => [t.name.toLowerCase(), t.shortName.toLowerCase()]),
  );
  return getDropped().filter((d) => d.teams.some((n) => names.has(n.toLowerCase()))).length;
}

export function buildHealth({ leagues }: AboutLeagues): LeagueHealthEntry[] {
  return leagues.map((summary) => ({
    summary,
    health: getLeagueHealth(summary.id),
    healthDivisions: divisionsOf(summary),
    dropped: droppedOf(summary),
    problems: getSources({ league: summary.id })
      .filter((s) => s.status === 'error' || s.status === 'stale')
      .map((s) => ({ label: s.label, status: s.status === 'error' ? 'failed' : 'stale', error: s.error })),
  }));
}
