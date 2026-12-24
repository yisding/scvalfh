/**
 * The published MaxPreps cross-check (DESIGN §9, DATA-SOURCES §2): the per-row mismatch the engine
 * (src/domain/standings/engine.ts computeDivision) stores on every Standing, the field-by-field rows for
 * /about#cross-check, and why a division has no comparison at all.
 */

import { HAS_MAXPREPS } from '../../catalog/sports/current';
import { SPORT } from '../../catalog/sports/current';
import { recordString } from '../games/record-words';
import { getDivision, getLeague, leagueStandingsUrl } from '../../catalog/leagues/leagues';
import type { ComputedRecord, ReportedRecord, Standing } from '../../model/standings';
import type { CrossCheckRow } from '../../model/run-report';
import type { DivisionId } from '../../model/ids';

export function compareToReported(
  computed: ComputedRecord,
  overall: ComputedRecord,
  reported: ReportedRecord | null,
): { mismatch: boolean; detail?: string } {
  if (!reported) return { mismatch: false };
  const diffs: string[] = [];
  const ours = recordString(computed);
  const theirs = recordString({
    w: reported.conferenceWins,
    l: reported.conferenceLosses,
    t: reported.conferenceTies,
  });
  if (ours !== theirs) diffs.push(`league record ${ours} vs MaxPreps ${theirs}`);

  const oursOverall = recordString(overall);
  const theirsOverall = recordString({
    w: reported.overallWins,
    l: reported.overallLosses,
    t: reported.overallTies,
  });
  if (oursOverall !== theirsOverall) {
    diffs.push(`overall record ${oursOverall} vs MaxPreps ${theirsOverall}`);
  }
  if (computed.gf !== reported.conferencePoints || computed.ga !== reported.conferencePointsAgainst) {
    diffs.push(
      `league ${SPORT.scoring.units} ${computed.gf}-${computed.ga} vs MaxPreps ` +
        `${reported.conferencePoints}-${reported.conferencePointsAgainst}`,
    );
  }
  // Place is deliberately NOT a mismatch: MaxPreps orders on win percentage while the by-laws
  // order on points (Article VI §2), so a place difference is a rules difference, not an
  // arithmetic error. It is still published as a cross-check row.
  return diffs.length ? { mismatch: true, detail: diffs.join('; ') } : { mismatch: false };
}

/**
 * Why a division has no MaxPreps comparison at all: MaxPreps publishes no table for it (the San Diego
 * Section's Valley, whose six teams all carry MaxPreps' zero-GUID "no league"; DivisionConfig.maxprepsLeagueId
 * null). The same words as the pipeline's DivisionHealth reason (src/ingest/pipeline/steps/league-meta-step.ts
 * NO_MAXPREPS_TABLE_REASON), so /about and the health card say one thing. null for every other division.
 */
export function crossCheckSkipReason(division: DivisionId): string | null {
  if (leagueStandingsUrl(division) !== null) return null;
  // A build read from the league's own site (the VAL): MaxPreps carries none of its schools, and the league's own
  // table is read with its schedule but not compared yet (src/ingest/pipeline/steps/teamsideline-step.ts).
  return HAS_MAXPREPS
    ? 'MaxPreps publishes no table for this division'
    : 'MaxPreps carries none of these schools, and the league’s own table is not compared here yet';
}

/**
 * Field-by-field cross-check rows for /about#cross-check (DESIGN §9), by the division's
 * `reportedTrust` (DATA-SOURCES §2): 'full' = all six fields; 'records-only' = records and league
 * goals; 'informational' = league record only. Rows of a division with a known cause carry it.
 * A division with no MaxPreps table (`crossCheckSkipReason`) is skipped: it has no reported rows
 * and no page to link, so no row is ever built for it.
 */
export function buildCrossCheck(standings: readonly Standing[]): CrossCheckRow[] {
  const rows: CrossCheckRow[] = [];
  for (const s of standings) {
    const r = s.reported;
    if (!r) continue;
    const div = getDivision(s.division);
    const trust = div.reportedTrust;
    const url = leagueStandingsUrl(s.division);
    if (url === null) continue;
    const push = (field: string, ours: string, theirs: string) => {
      if (ours === theirs) return;
      rows.push({
        slug: s.slug,
        field,
        ours,
        theirs,
        url,
        ...(div.knownCause ? { knownCause: div.knownCause } : {}),
      });
    };
    push(
      'league record',
      recordString(s.computed),
      recordString({ w: r.conferenceWins, l: r.conferenceLosses, t: r.conferenceTies }),
    );
    if (trust === 'informational') continue;
    push(
      'overall record',
      recordString(s.overall),
      recordString({ w: r.overallWins, l: r.overallLosses, t: r.overallTies }),
    );
    push('league goals for', String(s.computed.gf), String(r.conferencePoints));
    push('league goals against', String(s.computed.ga), String(r.conferencePointsAgainst));
    if (trust === 'records-only') continue;
    // Before a team's first league game neither table has a place for it (ours shows it unranked, MaxPreps lists
    // every team first), so places and the rest of the ordering fields are not compared yet.
    if (s.computed.gp === 0 && r.conferenceContestsPlayed === 0) continue;
    const { rules } = getLeague(div.leagueId);
    push(
      // A league ordered on its league record orders as MaxPreps does until teams are level; then the
      // league's own tiebreaks decide here and MaxPreps' order of the level teams is its own.
      rules.orderBy === 'win-pct'
        ? `place (we order on league record, ${rules.citations.pointsShort}, then its tiebreaks; MaxPreps’ order of level teams is its own)`
        : `place (we order on points, ${rules.citations.pointsShort}; MaxPreps orders on win pct)`,
      String(s.computed.place),
      r.conferenceStandingPlacement === null ? '—' : String(r.conferenceStandingPlacement),
    );
    push(
      'win pct',
      s.computed.winPct.toFixed(3),
      r.conferenceWinningPercentage.toFixed(3),
    );
  }
  return rows;
}
