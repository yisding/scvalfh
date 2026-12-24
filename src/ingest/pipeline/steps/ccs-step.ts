/**
 * Step 09, CCS: the section's calendar, whether its brackets are out, and the brackets themselves (./brackets-step.ts).
 *
 * Reads   the CCS calendar and MaxPreps' tournament page, from CCS.pollFrom, while a CCS league is in the run.
 * Decides whether the calendar's key dates are config's, and which divisions' brackets are published.
 * Writes  `state.secondary` and a source row each. No game changes.
 * Fails   never the run. PER PART carry: a part not read (`--no-ccs`, no CCS league in the run, the season gate, not in
 *         the corpus, a failed request, a page readTournamentPage does not recognise) keeps the previous snapshot's
 *         value.
 *
 * So a run that never asked CCS cannot unpublish a live bracket or drop a confirmed calendar, and a page that is not
 * the bracket page (a 403 body, an interstitial, a redesign, another tournament) cannot publish one. With no previous
 * snapshot the bracket is unpublished and there is no calendar. The carry shows in the run log only. Held by
 * tests/ingest/pipeline/ccs-carry.test.ts.
 */

import { CCS, requireCcs } from '../../../catalog/leagues/config/sections';
import { getLeague } from '../../../catalog/leagues/leagues';
import type { Game } from '../../../model/game';
import type { CcsDivisionName } from '../../../model/ids';
import { CCS_ICAL_URL, ccsPollingOpen, confirmKeyDates, parseCcsIcal, readTournamentPage } from '../../sources/ccs';
import type { PipelineContext } from '../context';
import type { SecondaryStepResult } from '../contract';
import { classifyFetchError } from '../read';
import { stepBrackets } from './brackets-step';

type CcsState = Omit<SecondaryStepResult, 'games' | 'brackets'>;

type CcsBracketState = Pick<CcsState, 'bracketPublished' | 'divisionsPublished'>;

/** What this run read from CCS. A `null` part was not read: skipped, not in the corpus, failed, or (the bracket) a page not recognised. */
interface CcsRead {
  calendar: Pick<CcsState, 'ccsCalendar' | 'keyDatesConfirmed'> | null;
  bracket: CcsBracketState | null;
}

/**
 * The CCS state to publish: each part read this run as read, each part not read carried from the
 * previous snapshot (calendar and bracket independently), and with no previous snapshot today's
 * empty state (bracket not published, no calendar). `why` names what was not read, for the log.
 */
function ccsState(ctx: PipelineContext, read: CcsRead, why: string): CcsState {
  const prev = ctx.previous?.playoffs;
  const carried: string[] = [];
  let bracket: CcsBracketState = read.bracket ?? { bracketPublished: false };
  if (read.bracket === null && prev) {
    bracket = {
      bracketPublished: prev.bracketPublished,
      ...(prev.divisionsPublished ? { divisionsPublished: { ...prev.divisionsPublished } } : {}),
    };
    carried.push('bracket');
  }
  let calendar = read.calendar ?? {};
  if (read.calendar === null && prev && (prev.ccsCalendar !== undefined || prev.keyDatesConfirmed !== undefined)) {
    calendar = {
      ...(prev.ccsCalendar ? { ccsCalendar: prev.ccsCalendar.map((e) => ({ ...e })) } : {}),
      ...(prev.keyDatesConfirmed === undefined ? {} : { keyDatesConfirmed: prev.keyDatesConfirmed }),
    };
    carried.push('calendar');
  }
  if (read.calendar === null || read.bracket === null) {
    ctx.log(
      `  ccs: ${why} — ${carried.length ? `carried ${carried.join('/')} state from the previous snapshot` : 'nothing to carry'}`,
    );
  }
  return { ...calendar, ...bracket };
}

/** The CCS state, whether the CCS sources were polled at all this run, and the tournament page's body when it was read and recognised. */
interface CcsStepResult {
  state: CcsState;
  polled: boolean;
  page: string | null;
}

async function stepCcs(ctx: PipelineContext): Promise<CcsStepResult> {
  const nothingRead: CcsRead = { calendar: null, bracket: null };
  if (!ctx.args.ccs) return { state: ccsState(ctx, nothingRead, 'skipped (--no-ccs)'), polled: false, page: null };
  const calendarBase = {
    id: 'ccs-ical' as const,
    kind: 'ccs-calendar' as const,
    scope: { section: 'ccs' as const },
    label: 'ccs calendar',
    url: CCS_ICAL_URL,
    fetchedAt: ctx.fetchedAt,
  };
  const bracketBase = {
    id: 'maxpreps-html' as const,
    kind: 'ccs-bracket' as const,
    scope: { section: 'ccs' as const },
    label: 'ccs bracket',
    url: requireCcs().bracketUrl ?? requireCcs().sources.index,
    fetchedAt: ctx.fetchedAt,
  };
  // No CCS league in the run, or the season gate is closed: nothing to poll.
  const ccsInRun = ctx.leaguesInRun().some((id) => getLeague(id).sectionId === 'ccs');
  if (!ccsInRun || !ccsPollingOpen(ctx.today)) {
    const reason = !ccsInRun
      ? 'no CCS league in this run'
      : `season gate: polling opens ${requireCcs().pollFrom} (today ${ctx.today})`;
    ctx.source({ ...calendarBase, status: 'skipped', error: reason });
    ctx.source({ ...bracketBase, status: 'skipped', error: reason });
    return { state: ccsState(ctx, nothingRead, `skipped (${reason})`), polled: false, page: null };
  }

  const read: CcsRead = { calendar: null, bracket: null };
  let pageBody: string | null = null;
  const missed: string[] = [];
  try {
    const res = await ctx.transport.get({ kind: 'ccs-ical' });
    const events = parseCcsIcal(res.body);
    const check = confirmKeyDates(events);
    read.calendar = { ccsCalendar: events, keyDatesConfirmed: check.confirmed };
    for (const d of check.differences) ctx.warn(`ccs calendar: ${d}`);
    ctx.source({ ...calendarBase, status: 'ok', httpStatus: res.httpStatus, rowCount: events.length });
    ctx.log(`  ccs calendar: ${events.length} events · key dates ${check.confirmed ? 'confirmed' : 'DIFFER'}`);
  } catch (err) {
    const failed = classifyFetchError(err);
    if (failed.status === 'error') ctx.warn(`ccs calendar failed: ${failed.error}`);
    ctx.source({ ...calendarBase, ...failed });
    missed.push(failed.status === 'skipped' ? 'calendar not in corpus' : 'calendar failed');
  }
  if (requireCcs().bracketUrl === null) {
    // No MaxPreps tournament page exists for the season yet (soccer, 2026-11-06): nothing to read.
    ctx.source({ ...bracketBase, status: 'skipped', error: 'no MaxPreps CCS tournament page for this season yet' });
  } else try {
    const res = await ctx.transport.get({ kind: 'ccs-bracket' });
    const page = readTournamentPage(res.body);
    if (!page.recognised) {
      // Not the bracket page we know (a WAF body, an interstitial, a redesign, another tournament): the bracket
      // part was NOT READ. The previous state is carried, never flipped, and the row says why.
      ctx.warn(`ccs bracket: page not recognised (${page.reason})`);
      ctx.source({ ...bracketBase, status: 'error', httpStatus: res.httpStatus, error: `page not recognised: ${page.reason}` });
      ctx.log(`  ccs bracket: page not recognised (${page.reason}) — carried bracket state from the previous snapshot`);
      missed.push('bracket page not recognised');
    } else {
      // A division whose block is missing from an otherwise recognised page keeps its previous answer, else false.
      const prev = ctx.previous?.playoffs?.divisionsPublished;
      const divisionsPublished = Object.fromEntries(
        requireCcs().ccsDivisions.map((d) => [d.name, page.divisions.find((p) => p.name === d.name)?.published ?? prev?.[d.name] ?? false]),
      ) as Record<CcsDivisionName, boolean>;
      // A championship whose divisions this site does not name (CCS.ccsDivisions empty: volleyball's Open Division
      // and Divisions 1-5) is published once any of its bracket blocks is.
      const bracketPublished = requireCcs().ccsDivisions.length === 0
        ? page.divisions.some((d) => d.published)
        : Object.values(divisionsPublished).some(Boolean);
      // No per-division answer is stored where this site names no division: the schema's two keys are field hockey's.
      read.bracket = requireCcs().ccsDivisions.length === 0 ? { bracketPublished } : { bracketPublished, divisionsPublished };
      pageBody = res.body;
      ctx.source({ ...bracketBase, status: 'ok', httpStatus: res.httpStatus, rowCount: page.divisions.filter((d) => d.published).length });
      ctx.log(`  ccs bracket: ${page.reason}`);
    }
  } catch (err) {
    const failed = classifyFetchError(err);
    if (failed.status === 'error') ctx.warn(`ccs bracket page failed: ${failed.error}`);
    ctx.source({ ...bracketBase, ...failed });
    missed.push(failed.status === 'skipped' ? 'bracket not in corpus' : 'bracket page failed');
  }
  return { state: ccsState(ctx, read, missed.join(', ')), polled: true, page: pageBody };
}

/** Step 09's CCS part: the calendar and bracket state, then the brackets read whole over `games` (the view through VNN). */
export async function stepCcsBrackets(ctx: PipelineContext, games: readonly Game[]): Promise<Omit<SecondaryStepResult, 'games'>> {
  // A build with no CCS block (the VAL: no league in a CIF section) has no CCS source to read and no bracket.
  if (CCS === null) return { bracketPublished: false };
  const polled = await stepCcs(ctx);
  const brackets = await stepBrackets(ctx, games, polled.polled, polled.page);
  return { ...polled.state, ...(brackets ? { brackets } : {}) };
}
