/**
 * What each source said and where two of them disagree: the run's own report, as /about prints it.
 */

import { findDivision } from '../../catalog/leagues/leagues';
import { getTeamBySlug } from '../../catalog/teams/teams';
import type {
  CifssCrossCheck,
  ContentRemoval,
  CrossCheckRow,
  DroppedContest,
  SbliveCrossCheck,
  ScoreConflictRow,
  SourceKind,
  SourceStatus,
} from '../../model/run-report';
import type { ContestId, LeagueId } from '../../model/ids';
import { snapshot } from './snapshot';

/** The league a team slug, division or league id in a source row's scope belongs to. */
function scopeLeague(scope: SourceStatus['scope']): LeagueId | null {
  if (!scope) return null;
  if (scope.league) return scope.league;
  if (scope.division) return findDivision(scope.division)?.leagueId ?? null;
  if (scope.team) return getTeamBySlug(scope.team)?.league ?? null;
  return null;
}

/** One row per request. `league` keeps rows scoped to that league; `kind` keeps one kind. */
export function getSources(filter: { league?: LeagueId; kind?: SourceKind } = {}): readonly SourceStatus[] {
  if (!filter.league && !filter.kind) return snapshot.sources;
  return snapshot.sources.filter(
    (s) =>
      (!filter.league || scopeLeague(s.scope) === filter.league) &&
      (!filter.kind || s.kind === filter.kind),
  );
}

/** Contests the pipeline removed on purpose, so nothing disappears silently. */
export function getDropped(): readonly DroppedContest[] {
  return snapshot.dropped;
}

/** The MaxPreps STANDINGS comparison (DESIGN §9), optionally for one league. */
export function getCrossCheck(filter: { league?: LeagueId } = {}): readonly CrossCheckRow[] {
  if (!filter.league) return snapshot.crossCheck;
  return snapshot.crossCheck.filter((r) => getTeamBySlug(r.slug)?.league === filter.league);
}

/**
 * A stored disagreement as the site words it. The stored note ends "MaxPreps’ score stands", which is not so of a game
 * whose result the fixture ledger records (`provenance.resultCorrection`): that one says what is shown instead.
 */
function conflictAsShown(row: ScoreConflictRow): ScoreConflictRow {
  const g = snapshot.games.find((x) => x.contestId === row.contestId);
  if (!g?.provenance.resultCorrection || g.home.score === null || g.away.score === null) return row;
  const { maxpreps, sblive } = row;
  return {
    ...row,
    note: `Sources disagree: MaxPreps lists ${maxpreps.away}-${maxpreps.home} (${g.away.name}\u2013${g.home.name}); si.com reports ${sblive.away}-${sblive.home}. We show ${g.away.score}-${g.home.score}, from the source cited on the game\u2019s page.`,
  };
}

const sbliveCrossCheck: SbliveCrossCheck | undefined = snapshot.sbliveCrossCheck && {
  ...snapshot.sbliveCrossCheck,
  conflicts: snapshot.sbliveCrossCheck.conflicts.map(conflictAsShown),
};

/**
 * The si.com SCORE cross-check. Undefined when the step was skipped. `conflicts` are plain
 * disagreements (MaxPreps stays, D2 rule 5, unless the fixture ledger records the result); `sbliveOnlyScored` are
 * si.com scores D2 did NOT publish, with the reason; `backfilled` are the si.com values D2 did publish (rules 2-4).
 */
export function getSbliveCrossCheck(): SbliveCrossCheck | undefined {
  return sbliveCrossCheck;
}

/**
 * The cifsshome.org SCORE cross-check (src/ingest/crosscheck/cifss-crosscheck.ts). Undefined until a run has read it.
 * It never changes a published score: `conflicts` keep MaxPreps' score, and the other two lists are
 * widget scores MaxPreps lacks, none of them published as results.
 */
export function getCifssCrossCheck(): CifssCrossCheck | undefined {
  return snapshot.cifssCrossCheck;
}

/** null until SCVAL publishes a 2026-27 field hockey standings PDF; undefined if never polled. */
export function getOfficialStandingsPdfUrl(): string | null | undefined {
  return snapshot.officialStandingsPdfUrl;
}

/** Contests that left a date this season (Snapshot.contentRemovals), for the sitemap's `lastmod`. */
export function getContentRemovals(): readonly ContentRemoval[] {
  return snapshot.contentRemovals ?? [];
}

/** Retired game ids a MaxPreps contest has since superseded → that contest (D2 rule 10); each is an alias of that contest's game (src/domain/games/game-urls.ts). */
export function getSupersededGames(): Readonly<Record<ContestId, ContestId>> {
  return snapshot.supersededGames;
}
