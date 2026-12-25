/**
 * /about#cross-check (src/site/features/about/sections/CrossCheckSection.tsx): where our standings disagree with
 * MaxPreps' table, by league and team, and the season's checks against si.com and cifsshome.org.
 */

import { getLeague } from '../../../../catalog/leagues/leagues';
import { getTeamBySlug } from '../../../../catalog/teams/teams';
import type { CifssCrossCheck, CrossCheckRow, SbliveCrossCheck } from '../../../../model/run-report';
import type { Team } from '../../../../model/team';
import type { LeagueSummary } from '../../../../store/season/leagues';
import { getCifssCrossCheck, getCrossCheck, getSbliveCrossCheck } from '../../../../store/season/source-report';
import { getGameById } from '../../../../store/season/games';
import { getAllStandings } from '../../../../store/season/standings';
import type { AboutLeagues } from './about-leagues';

/** One team's group in a cross-check table (src/site/features/about/CrossCheckTable.tsx). */
export interface CrossCheckGroup {
  team: Team;
  /** The one-sentence summary from `Standing.mismatchDetail`, when the snapshot carries one. */
  detail?: string;
  /** The field-by-field rows for this team from `snapshot.crossCheck`. */
  rows: CrossCheckRow[];
}

/** One league's cross-check. */
export interface LeagueCrossCheckEntry {
  summary: LeagueSummary;
  plainGroups: CrossCheckGroup[];
  /** The rows with a known cause, under the cause. */
  causeGroups: Array<{ cause: string; groups: CrossCheckGroup[] }>;
  /** Replaces the agreement sentence where agreement must not be claimed (CrossCheckTable `emptyText`). */
  emptyText: string | null;
}

export interface AboutCrossCheck {
  perLeague: LeagueCrossCheckEntry[];
  sbliveCross: SbliveCrossCheck | undefined;
  cifssCross: CifssCrossCheck | undefined;
  /**
   * The score this site shows, visitor first ("1–2"), for each game MaxPreps does not score that the ledger does
   * (src/domain/corrections/), by contest id. It can differ from the widget's row, which a school can edit later.
   */
  cifssShown: ReadonlyMap<string, string>;
}

/** One group per team with rows or a flagged standing. */
function groupsOf(rows: readonly CrossCheckRow[], flagged: ReadonlyMap<string, string | undefined>): CrossCheckGroup[] {
  const bySlug = new Map<string, CrossCheckRow[]>();
  for (const row of rows) bySlug.set(row.slug, [...(bySlug.get(row.slug) ?? []), row]);
  const slugs = new Set([...bySlug.keys(), ...flagged.keys()]);
  const out: CrossCheckGroup[] = [];
  for (const slug of slugs) {
    const team = getTeamBySlug(slug);
    if (!team) continue;
    out.push({ team, rows: bySlug.get(slug) ?? [], detail: flagged.get(slug) });
  }
  return out;
}

function leagueEntry(summary: LeagueSummary): LeagueCrossCheckEntry {
  const rows = getCrossCheck({ league: summary.id });
  const known = rows.filter((r) => r.knownCause);
  const knownSlugs = new Set(known.map((r) => r.slug));
  // A flagged standing is listed even with no row of its own, unless a known cause already lists its team.
  const flagged = new Map(
    Object.values(getAllStandings())
      .flat()
      .filter((s) => s.mismatch && summary.divisions.some((d) => d.id === s.division) && !knownSlugs.has(s.slug))
      .map((s) => [s.slug as string, s.mismatchDetail] as const),
  );
  const noClaim = getLeague(summary.id).divisions.some(
    (d) => d.reportedTrust === 'informational' || d.maxprepsMissing.length > 0 || d.knownCause !== null,
  );
  return {
    summary,
    plainGroups: groupsOf(rows.filter((r) => !r.knownCause), flagged),
    causeGroups: [...new Set(known.map((r) => r.knownCause as string))].map((cause) => ({
      cause,
      groups: groupsOf(known.filter((r) => r.knownCause === cause), new Map()),
    })),
    emptyText: noClaim
      ? `No other disagreements with MaxPreps’ ${summary.shortName} ${summary.singleDivision ? 'table' : 'tables'} in the most recent run.`
      : null,
  };
}

export function buildCrossCheck({ leagues }: AboutLeagues): AboutCrossCheck {
  const cifssCross = getCifssCrossCheck();
  const cifssShown = new Map<string, string>();
  for (const { contestId } of cifssCross?.cifssOnlyScored ?? []) {
    const game = getGameById(contestId);
    if (game?.provenance.resultCorrection) cifssShown.set(contestId, `${game.away.score}–${game.home.score}`);
  }
  return { perLeague: leagues.map(leagueEntry), sbliveCross: getSbliveCrossCheck(), cifssCross, cifssShown };
}
