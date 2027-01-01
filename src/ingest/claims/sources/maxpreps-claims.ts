/**
 * MaxPreps (stage `primary`): COLLECT the team feeds' rows as one claim per contest, and MATCH them against
 * the stored claims. Step 06 (src/ingest/pipeline/steps/normalize-step.ts) publishes the view this returns, resolved.
 *
 * COLLECT is normalize with no ledger fact: the contest exactly as toGame builds it. MATCH applies the editor's day and
 * host (resolve), drops the editor's rejected rows, its duplicate rows while the contest they repeat is listed, and the
 * ghost teams' contests, dedupes phantom pairs, and carries a stored claim forward only while a side's feed was not read
 * this run. A carried contest, and an editor's listing the last run published that touches an unread feed, is folded
 * from its fixture's stored claims (src/ingest/claims/resolve.ts resolveCarriedClaims), which hold what the last
 * publication showed from each source: it is the game the previous run published, classification cleared, and keeps what
 * the other sources added to it then while its feed is not read.
 */

import { rejectionOf } from '../../../domain/corrections/ledger';
import { GUID_RE, isOfficialContestId } from '../../../domain/games/game-id';
import { byDateThenId } from '../../../domain/games/game-order';
import type { Game } from '../../../model/game';
import type { ContestId, TeamId, TeamSlug } from '../../../model/ids';
import type { DroppedContest } from '../../../model/run-report';
import { normalizeGames, type NormalizeResult } from '../../sources/maxpreps/games';
import type { ScheduleRow } from '../../sources/maxpreps/payload';
import { exclusionsOf, type EditorView } from '../editor';
import { applyExclusions } from '../exclusions';
import { byDateKeyThenRef, maxprepsBaseId, maxprepsClaimFromGame } from '../from-snapshot';
import { dedupePhantomPairs } from '../phantom-pairs';
import { resolveCarriedClaims, resolveMaxprepsClaim } from '../resolve';
import type { ClaimStore } from '../store';
import type { FeedRead, Fixture, FixtureDecisions, FixtureId, MaxprepsClaim, MaxprepsGame } from '../types';

/** MaxPreps' columns of a side's score by period (a volleyball side's points in each set). */
const PERIODS = Array.from({ length: 30 }, (_, i) => `b${i + 1}`);

/** Each contest's score by period, the sides in team id order, as one string. A contest with none entered is absent. */
export function periodScoresOf(rows: readonly ScheduleRow[]): Map<ContestId, string> {
  const out = new Map<ContestId, string>();
  for (const { contest } of rows) {
    const sides = contest.teams.map((t) => ({ id: t.teamId ?? '', periods: PERIODS.map((k) => (typeof t[k] === 'number' ? t[k] : '')) }));
    if (sides.length !== 2 || sides.some((s) => s.periods.every((p) => p === ''))) continue;
    sides.sort((a, b) => (a.id < b.id ? -1 : 1));
    out.set(contest.contestId, sides.map((s) => `${s.id}:${s.periods.join(',')}`).join('|'));
  }
  return out;
}

/**
 * The contests the feeds read this run, as claims stamped `fetchedAt`, normalize's result (warnings, stats, TBA drops)
 * and the contests' scores by period.
 */
export function collectMaxprepsClaims(
  rows: readonly ScheduleRow[],
  fetchedAt: string,
): { claims: MaxprepsClaim[]; norm: NormalizeResult; periodScores: ReadonlyMap<ContestId, string> } {
  const norm = normalizeGames(rows, { fetchedAt, dates: {}, hosts: {} });
  const claims = norm.games.map((g): MaxprepsClaim => ({ ref: g.contestId, seenAt: fetchedAt, game: g as MaxprepsGame }));
  return { claims, norm, periodScores: periodScoresOf(rows) };
}

/** The team ids whose feed this run did not read: failed, or its league not in the run. */
function missingTeams(feeds: ReadonlyMap<TeamSlug, FeedRead>): Set<TeamId> {
  return new Set([...feeds.values()].filter((f) => f.status === 'failed' || f.status === 'not-fetched').map((f) => f.teamId));
}

/** Whether a stored claim's scope was read this run: neither side's team feed failed or went unfetched. */
function maxprepsReadScope(feeds: ReadonlyMap<TeamSlug, FeedRead>): (claim: MaxprepsClaim) => boolean {
  const missing = missingTeams(feeds);
  return (claim) => {
    const { home, away } = claim.game;
    return !((home.teamId !== null && missing.has(home.teamId)) || (away.teamId !== null && missing.has(away.teamId)));
  };
}

export interface MaxprepsMatch {
  /** byDateThenId order of the corrected games (the legacy order after step 06). */
  view: FixtureId[];
  /** Exclusions, dedupe, carry-dedupe; plus TBA rows not published. In step 06's ctx.drop order. */
  dropped: DroppedContest[];
  unusedExclusions: ContestId[];
  /** The ledger's duplicate rows published because MaxPreps no longer lists the contest they repeat. */
  loneDuplicates: ContestId[];
  /** How many of this run's contests the exclusions and the phantom dedupe dropped (step 06's log line). */
  droppedByConfig: number;
  /** Contest ids carried forward this run (a side's feed not read): stored contests, and editor listings last published. */
  carried: ContestId[];
  /** The carried fixtures' decisions (each is folded from its claims). Every other view fixture is its claim's. */
  decisions: Map<FixtureId, FixtureDecisions>;
  /** Each view fixture's game at this stage, in view order. */
  games: Game[];
}

/**
 * MATCH for MaxPreps: the store updated with this run's read (fresh claims attached by stored ref, else to a
 * new fixture; dropped and vanished contests detached; claims of unread feeds kept), and the view order of the
 * contests published at this stage.
 */
export function matchMaxpreps(input: {
  store: ClaimStore;
  fresh: readonly MaxprepsClaim[];
  /** The fresh contests' scores by period (`periodScoresOf`): what tells a pair's two tournament matches of one day from one match listed twice. */
  periodScores: ReadonlyMap<ContestId, string>;
  editor: EditorView;
  feeds: ReadonlyMap<TeamSlug, FeedRead>;
  deletedThisRun: ReadonlySet<ContestId>;
  tbaDropped: readonly DroppedContest[];
  normDropped: readonly DroppedContest[];
  /** The fetchedAt of the run that wrote the claims read (null: none read): the run a listing was last published by. */
  lastRun: string | null;
}): MaxprepsMatch {
  const { store, fresh, periodScores, editor } = input;
  const freshRefs = new Set(fresh.map((c) => c.ref));

  // Fresh claims through the editor's day and host, in normalize's order.
  const view1 = fresh.map((c) => resolveMaxprepsClaim(c, editor)).sort(byDateThenId);
  // The stored contests of an unread feed that no other feed reported deleted: the ones the carry below may bring back.
  const readScope = maxprepsReadScope(input.feeds);
  const unread = store.claimsOf('maxpreps').map(({ claim }) => claim).filter((c) => !readScope(c) && !input.deletedThisRun.has(c.ref));
  const excluded = applyExclusions(view1, exclusionsOf(editor), unread.map((c) => c.ref));
  const differentScores = (a: Game, b: Game): boolean => {
    const [x, y] = [periodScores.get(a.contestId), periodScores.get(b.contestId)];
    return x !== undefined && y !== undefined && x !== y;
  };
  const deduped = dedupePhantomPairs(excluded.games, { playedTwice: differentScores });
  const dropped: DroppedContest[] = [];
  // A TBA row whose contest another feed published with both sides named is not a dropped contest.
  for (const row of [...input.tbaDropped, ...input.normDropped]) if (!freshRefs.has(row.contestId)) dropped.push(row);
  dropped.push(...excluded.dropped, ...deduped.dropped);

  // Carry: stored claims of an unread feed that this run neither has, dropped nor saw deleted.
  const missing = missingTeams(input.feeds);
  const kept = new Set(deduped.games.map((g) => g.contestId));
  const droppedIds = new Set([...excluded.dropped, ...deduped.dropped].map((d) => d.contestId));
  // A stored contest the editor has since rejected (or whose side is a ghost team) is not in this run's feeds to be
  // dropped above, so it is refused here: a feed that fails must not bring a rejected row back into the games.
  const listed = new Set([...freshRefs, ...unread.map((c) => c.ref)]);
  const candidates = unread.filter((c) => !kept.has(c.ref) && !droppedIds.has(c.ref) && !isExcludedNow(c, editor, listed));
  const fold = (id: FixtureId) => resolveCarriedClaims(store.get(id) as Fixture, editor);
  const carriedGames = new Map<ContestId, { id: FixtureId; game: Game }>();
  for (const c of candidates) {
    const id = store.fixtureOf('maxpreps', c.ref) as FixtureId;
    carriedGames.set(c.ref, { id, game: fold(id) as Game });
  }
  // An editor's listing the last run published (its fixture's history says so) that touches an unread feed is
  // carried the same way, rebuilt from the editor's listing and folded from its fixture's claims.
  const touchesMissing = (g: Game) => (g.home.teamId !== null && missing.has(g.home.teamId)) || (g.away.teamId !== null && missing.has(g.away.teamId));
  for (const id of missing.size === 0 || input.lastRun === null ? [] : store.ids()) {
    const f = store.get(id) as Fixture;
    if (f.claims.maxpreps || !(f.published ?? []).some((p) => isOfficialContestId(p.contestId) && p.seenAt === input.lastRun)) continue;
    const g = fold(id);
    if (!g || !touchesMissing(g) || droppedIds.has(g.contestId) || input.deletedThisRun.has(g.contestId)) continue;
    carriedGames.set(g.contestId, { id, game: g });
  }
  // By day, then id: the previous publication's order (src/ingest/pipeline/steps/assemble-step.ts), its games being these.
  const candidateGames = [...carriedGames.values()].map(({ game }) => game).sort(byDateThenId);
  // Two carried contests of one pair were both published by the last run, which had read their scores.
  const merged = dedupePhantomPairs([...deduped.games, ...candidateGames], {
    preferred: (g) => freshRefs.has(g.contestId),
    playedTwice: (a, b) => (carriedGames.has(a.contestId) && carriedGames.has(b.contestId)) || differentScores(a, b),
  });
  dropped.push(...merged.dropped);
  const losers = new Set(merged.dropped.map((d) => d.contestId));
  const carried = candidateGames.filter((g) => !losers.has(g.contestId));
  for (const g of carried) kept.add(g.contestId);

  // The store: fresh claims kept this run in; every other MaxPreps claim not carried out.
  const keptFresh = fresh.filter((c) => kept.has(c.ref)).sort(byDateKeyThenRef);
  store.mergeRead('maxpreps', readScope, keptFresh, (c) => store.create(maxprepsBaseId(c, editor)));
  for (const { claim } of store.claimsOf('maxpreps')) if (!kept.has(claim.ref)) store.detach('maxpreps', claim.ref);

  const games = [...deduped.games, ...carried].sort(byDateThenId);
  const decisions = new Map<FixtureId, FixtureDecisions>();
  const view = games.map((g) => {
    const carry = carriedGames.get(g.contestId);
    const id = carry?.id ?? (store.fixtureOf('maxpreps', g.contestId) as FixtureId);
    if (carry) decisions.set(id, { from: 'primary', carried: true });
    return id;
  });
  return { view, decisions, dropped, unusedExclusions: excluded.unused, loneDuplicates: excluded.lone.filter((id) => kept.has(id)), droppedByConfig: excluded.dropped.length + deduped.dropped.length, carried: carried.map((g) => g.contestId), games };
}

/** Whether the editor's ledger drops the claim's contest, one of `listed`, today, or a side of it is a ghost team (applyExclusions' rule). */
function isExcludedNow(c: MaxprepsClaim, editor: EditorView, listed: ReadonlySet<ContestId>): boolean {
  const exclusions = exclusionsOf(editor);
  return (
    rejectionOf({ contestId: c.ref, home: c.game.home, away: c.game.away }, listed, exclusions) !== undefined ||
    [c.game.home.teamId, c.game.away.teamId].some((id) => id !== null && Object.hasOwn(exclusions.ghostTeamIds, id))
  );
}

/**
 * A frozen league's MaxPreps claims (src/ingest/pipeline/steps/guards-step.ts): the league publishes its previous games, so the
 * claims of its contests (`inLeague`) are the ones the run read (`asRead`), whatever its feeds listed this run. A
 * contest this run's read added is detached, one it re-keyed or deleted gets its stored claim back, and a published
 * game (`published`, the previous snapshot's, stamped `previousFetchedAt`) the stored claims lack is seeded from that
 * game, so that every contest the run publishes under a MaxPreps id keeps a MaxPreps claim.
 */
export function keepFrozenClaims(input: {
  store: ClaimStore;
  asRead: ReadonlyMap<ContestId, { id: FixtureId; claim: MaxprepsClaim }>;
  inLeague: (game: Pick<Game, 'home' | 'away'>) => boolean;
  published: readonly Game[];
  previousFetchedAt: string;
  editor: EditorView;
}): void {
  const { store, asRead, editor } = input;
  const listed = new Set(asRead.keys());
  for (const { claim } of store.claimsOf('maxpreps')) {
    if (input.inLeague(claim.game) && !asRead.has(claim.ref)) store.detach('maxpreps', claim.ref);
  }
  for (const { id, claim } of asRead.values()) {
    if (!input.inLeague(claim.game) || isExcludedNow(claim, editor, listed)) continue;
    const home = store.get(id) !== undefined ? id : (store.fixtureOf('maxpreps', claim.ref) ?? store.create(maxprepsBaseId(claim, editor)));
    store.attach(home, 'maxpreps', structuredClone(claim));
  }
  for (const g of input.published) {
    if (!GUID_RE.test(g.contestId) || store.fixtureOf('maxpreps', g.contestId) !== undefined) continue;
    const claim = maxprepsClaimFromGame(g, input.previousFetchedAt);
    store.attach(store.create(maxprepsBaseId(claim, editor)), 'maxpreps', claim);
  }
}
