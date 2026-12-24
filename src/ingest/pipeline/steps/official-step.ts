/**
 * Step 07, official: the leagues' own schedules, matched to the games.
 *
 * Reads   per league in the run: the live grid PDFs (./official/live-pdf-league.ts, the SCVAL) or the bundled file and
 *         its revision checks (./official/bundled-league.ts, the BVAL, PCAL and MCAL). A league that publishes no
 *         schedule (official mode 'none', the EAL) has nothing here; its league games are MaxPreps' league flag (step
 *         10).
 * Decides which contest each fixture is (src/ingest/official/match.ts, called by ./official/match-league.ts), applied
 *         game by game.
 * Writes  its decisions by contest, the unmatched fixtures, the divisions read, carried, degraded and revised upstream,
 *         and source rows. The run keeps the rows as claims.
 * Fails   never the run, and never another division: a division not read gets the last publication's stamps back from
 *         the official claims.
 *
 * Only leagues in the run are touched; a frozen one is the guards' (step 11). `--no-official` skips every request, but
 * a bundled file is local and classification depends on it, so it is loaded all the same. A context with no claim store
 * (a test's own) carries from its previous snapshot, which is what claims seeded from that snapshot hold. Held by
 * tests/ingest/pipeline/official-step.test.ts and tests/ingest/official/official-match.test.ts.
 */

import { LEAGUES } from '../../../catalog/leagues/leagues';
import { hasOfficialDocument } from '../../../catalog/leagues/official-documents';
import type { LeagueId } from '../../../model/ids';
import { storedOfficialFromSnapshot, storedOfficialOf } from '../../claims/sources/official-claims';
import type { OfficialStep, OfficialStepResult } from '../contract';
import { runBundledLeague } from './official/bundled-league';
import { runLivePdfLeague } from './official/live-pdf-league';
import type { StepState } from './official/match-league';
import { carryDivision } from './official/match-league';

export const stepOfficial: OfficialStep = async (ctx, games) => {
  const inRun = new Set<LeagueId>(ctx.leaguesInRun());
  const state: StepState = {
    games: [...games],
    unmatched: [],
    degradedDivisions: new Set(),
    revisedUpstream: new Set(),
    carriedDivisions: new Set(),
    officialStandingsPdfUrl: undefined,
    stored: ctx.claims ? storedOfficialOf(ctx.claims) : storedOfficialFromSnapshot(ctx.previous),
    decisions: new Map(),
    fixtures: [],
    readDivisions: new Set(),
  };

  const alone = ctx.claimsAlone === true;
  for (const league of LEAGUES) {
    // A league the run does not read is the guards' (frozen to the previous snapshot's games); with the claims file
    // alone, its divisions are carried from the official claims as a division not read is, with the notes each stamp
    // came with, since a frozen league publishes its games as last published.
    if (!inRun.has(league.id)) {
      if (alone) for (const d of league.divisions.filter(hasOfficialDocument)) carryDivision(ctx, state, league.id, d.id, true);
      continue;
    }
    // A mode-'none' division (EAL) has no document: it is in neither list and is classified by
    // MaxPreps' league flag (classify step), with no fixtures and no revision check.
    const documented = league.divisions.filter(hasOfficialDocument);
    const live = documented.filter((d) => d.official.mode === 'live-pdf');
    const bundled = documented.filter((d) => d.official.mode === 'bundled');
    if (live.length > 0) await runLivePdfLeague(ctx, league, live, state);
    if (bundled.length > 0) await runBundledLeague(ctx, league, bundled, state);
  }

  const result: OfficialStepResult = {
    games: state.games,
    unmatched: state.unmatched,
    degradedDivisions: state.degradedDivisions,
    revisedUpstream: state.revisedUpstream,
    carriedDivisions: state.carriedDivisions,
    fixtures: state.fixtures,
    readDivisions: state.readDivisions,
    decisions: state.decisions,
    ...(state.officialStandingsPdfUrl !== undefined ? { officialStandingsPdfUrl: state.officialStandingsPdfUrl } : {}),
  };
  return result;
};
