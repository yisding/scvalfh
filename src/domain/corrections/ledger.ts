/**
 * This build's corrections ledger (./shape.ts has its shape and its words), checked at import, and the one module that
 * knows how to read it: a step that merges a source into the record asks for the slice it works on, keyed the way the
 * step meets the game. `LedgerView` says what each slice is and who reads it.
 *
 * The pipeline reads the ledger once, as the editor's claims (src/ingest/claims/editor.ts), and passes their slices
 * (`ledgerView` of those claims, the same as LEDGER_VIEW) to every rule it calls. LEDGER_VIEW itself is what those
 * rules' parameters default to, for the snapshot loader, the site, the JV script and the tests.
 *
 * `ledgerProblems` is the other direction: the ledger checked against the games the sources gave, so a fixture whose
 * linked contest is another pair, another day or another host than it states is reported, never applied. Held by
 * tests/domain/corrections/ledger.test.ts.
 */

import { isCrossLevelGame } from '../games/cross-level';
import { sideSlug } from '../games/game-slug';
import { DATA_QUALITY } from '../../catalog/leagues/config/data-quality';
import { findDivision, getSection, leagueOfDivision } from '../../catalog/leagues/leagues';
import { SECTIONS } from '../../catalog/leagues/config/sections';
import { isCalendarDate } from '../../core/schema-primitives';
import { getTeamBySlug } from '../../catalog/teams/teams';
import type { AddedGame, Game, ResultCorrection } from '../../model/game';
import type { ContestId, TeamSlug } from '../../model/ids';
import type { CanonicalFixture, FixtureCitation, FixtureLedger } from './shape';
import { LEDGER, duplicateContests } from './sport-ledger';

export { EMPTY_LEDGER, LEDGER } from './sport-ledger';

/**
 * A fixture's day, and its start ('HH:MM', Pacific) where one is cited, where its MaxPreps contest has others, and the
 * citation.
 */
export interface DateCorrection { dateKey: string; time?: string; from?: string; source: string }
/**
 * A fixture's host where its MaxPreps contest lists the other school or a neutral site, and the citation; with
 * `neutral`, the game was played at neither school and `home` is the side MaxPreps lists as host.
 */
export interface HostCorrection extends FixtureCitation { home: TeamSlug; neutral?: true }
/** The day and host of a fixture linked to a league fixture that the league's document dates or places otherwise. */
export interface FixtureMove { dateKey: string; home: TeamSlug; source: string }

export type DateCorrections = Readonly<Record<ContestId, DateCorrection>>;
export type HostCorrections = Readonly<Record<ContestId, HostCorrection>>;
export type ResultCorrections = Readonly<Record<ContestId, ResultCorrection>>;
export type FixtureMoves = Readonly<Record<string, FixtureMove>>;

/**
 * The ledger as the steps read it. Each slice names its reader in the pipeline, then who reads it by default
 * (LEDGER_VIEW).
 */
export interface LedgerView {
  /**
   * The fixture a MaxPreps contest is, by contest id.
   * Pipeline: results-step.ts (`ledgerProblems`); src/ingest/claims/from-snapshot.ts maxprepsBaseId, which names a
   * linked contest's claims fixture after this one.
   */
  byContest: ReadonlyMap<ContestId, CanonicalFixture>;
  /**
   * MaxPreps contests that are not games, or are a fixture's duplicate rows: dropped (`rejectionOf`).
   * Pipeline: src/ingest/claims/sources/maxpreps-claims.ts matchMaxpreps (applyExclusions, through exclusionsOf).
   * Default: EXCLUSIONS below, for a stored file (src/domain/snapshot/migrations/recorded-results.ts). Also
   * src/domain/players/duplicate-games.ts, which takes a rejected contest's box score off the season's stats.
   */
  rejected: Readonly<Record<ContestId, string>>;
  /** MaxPreps contests dropped while a side of them is a stand-in for a team (`rejectionOf`). Read where `rejected` is, but for the players' stats. */
  standIns: Readonly<Record<ContestId, string>>;
  /**
   * The contest a fixture keeps, by each of its duplicate rows (which `rejected` drops).
   * Not the pipeline's. src/domain/snapshot/migrations/recorded-results.ts gives the kept game a dropped row's
   * addresses by it, scripts/refresh/fetch-player-stats.ts reads a duplicate's box score, and
   * src/domain/players/duplicate-games.ts takes that box score back off the season's stats.
   */
  duplicates: Readonly<Record<ContestId, ContestId>>;
  /**
   * The day of a fixture whose MaxPreps contest is dated otherwise, or the start of one it gives another, by contest.
   * Pipeline: src/ingest/claims/resolve.ts resolveMaxprepsClaim (applyDateCorrection).
   * Default: src/ingest/sources/maxpreps/games.ts normalizeGames (the JV script and tests), and a stored file.
   */
  dates: DateCorrections;
  /**
   * The host of a fixture whose MaxPreps contest lists the other school or a neutral site, or a neutral site where it
   * lists either school, by contest.
   * Pipeline: src/ingest/claims/resolve.ts resolveMaxprepsClaim (applyHostCorrection).
   * Default: ./host-correction.ts, for normalizeGames and a stored file.
   */
  hosts: HostCorrections;
  /**
   * The result of a fixture a better source records, by contest.
   * Pipeline: src/ingest/claims/resolve.ts stage `results` (finalizeResult), results-step.ts (correctionProblems),
   * guards-step.ts (the finals count).
   * Default: src/domain/results/result-correction.ts, for a stored file.
   */
  results: ResultCorrections;
  /**
   * The fixtures no feed lists, as games to put on the schedule.
   * Pipeline: results-step.ts decideResults (decideAddedGames), guards-step.ts.
   * Default: src/domain/results/added-games.ts withAddedGames, for a stored file; src/store/levels/jv.ts.
   */
  listed: readonly AddedGame[];
  /**
   * The day and host of a fixture linked to a league fixture, by league fixture id.
   * Pipeline: official-step.ts, sblive-step.ts (playedFixture), assemble-step.ts (fixtureGame).
   * Default: src/ingest/crosscheck/backfill/fixture-moves.ts playedFixture; src/domain/results/fixture-games.ts
   * fixtureGame, for the site (src/store/season/snapshot.ts).
   */
  moves: FixtureMoves;
}

/** This site's own name for a fixture: its day and sides, as a game's slug is built (src/domain/games/game-slug.ts). */
export function fixtureKey(f: Pick<CanonicalFixture, 'dateKey' | 'home' | 'away'>): string {
  return `${f.dateKey}-${f.away}-at-${f.home}`;
}

/** The ledger as each step reads it. */
export function ledgerView(ledger: FixtureLedger): LedgerView {
  const byContest = new Map<ContestId, CanonicalFixture>();
  const rejected: Record<ContestId, string> = { ...ledger.rejected };
  const dates: Record<ContestId, DateCorrection> = {};
  const hosts: Record<ContestId, HostCorrection> = {};
  const results: Record<ContestId, ResultCorrection> = {};
  const listed: AddedGame[] = [];
  const moves: Record<string, FixtureMove> = {};
  for (const f of ledger.fixtures) {
    const id = f.sources.maxpreps;
    if (id !== undefined) {
      byContest.set(id, f);
      if (f.date) dates[id] = { dateKey: f.dateKey, ...(f.date.time !== undefined ? { time: f.date.time } : {}), ...(f.date.from !== undefined ? { from: f.date.from } : {}), source: f.date.source };
      if (f.host) hosts[id] = { home: f.home, source: f.host.source, url: f.host.url };
      if (f.neutral) hosts[id] = { home: f.home, neutral: true, source: f.neutral.source, url: f.neutral.url };
      if (f.result) results[id] = f.result;
    }
    Object.assign(rejected, f.sources.maxprepsDuplicates ?? {});
    if (f.listing) listed.push({ dateKey: f.dateKey, home: f.home, away: f.away, ...f.listing, ...(f.sources.official !== undefined ? { official: f.sources.official } : {}) });
    if (f.sources.official !== undefined && f.date) moves[f.sources.official] = { dateKey: f.dateKey, home: f.home, source: f.date.source };
  }
  return { byContest, rejected, standIns: ledger.standIns ?? {}, duplicates: duplicateContests(ledger), dates, hosts, results, listed, moves };
}

const SLUG_RE = /^[a-z0-9]+(?:-[a-z0-9]+)*$/;
const GUID_RE = /^[0-9a-f]{8}-[0-9a-f]{4}-[0-9a-f]{4}-[0-9a-f]{4}-[0-9a-f]{12}$/;
const CLOCK_RE = /^(?:[01]\d|2[0-3]):[0-5]\d$/;
const OFFICIAL_FIXTURE_RE = /^([a-z0-9-]+):(\d{4}-\d{2}-\d{2}):([a-z0-9-]+)@([a-z0-9-]+)$/;

/** A league fixture's id (`division:date:away@home`) read apart, or null for anything else. */
export function officialFixtureParts(id: string): { division: string; dateKey: string; away: string; home: string } | null {
  const m = OFFICIAL_FIXTURE_RE.exec(id);
  return m ? { division: m[1], dateKey: m[2], away: m[3], home: m[4] } : null;
}

/** One sentence without a final period. */
const isCitation = (s: string): boolean => s.trim() !== '' && !/\.$/.test(s.trim());

/**
 * Throws `src/domain/corrections: <message>` on the first entry of `ledger` that could not be a game of this sport's
 * registry: a fixture whose sides are not two registry teams or whose day is no date of a season; a contest,
 * league fixture or (day, pair) named twice; a fact with no citation; a start that is no time of day; a result that
 * names other teams than the fixture's, a tally that follows no level score, or a forfeit its own side does not lose.
 * What a fixture's linked contest actually holds is `ledgerProblems`' check, which needs the games.
 */
export function assertLedger(ledger: FixtureLedger): void {
  const fail = (m: string): never => {
    throw new Error(`src/domain/corrections: ${m}`);
  };
  const contests = new Set<string>();
  const claim = (id: string, what: string): void => {
    if (!GUID_RE.test(id)) fail(`${what}: ${id} is not a contest GUID`);
    if (contests.has(id)) fail(`${what}: contest ${id} is named twice in the ledger`);
    contests.add(id);
  };
  for (const [what, rows] of [['rejected', ledger.rejected], ['standIns', ledger.standIns ?? {}]] as const) {
    for (const [id, why] of Object.entries(rows)) {
      claim(id, what);
      if (!why.trim()) fail(`${what} ${id}: needs a reason`);
    }
  }
  const keys = new Set<string>();
  const officials = new Set<string>();
  for (const f of ledger.fixtures) {
    const key = fixtureKey(f);
    const pair = `${f.dateKey}|${[f.home, f.away].sort().join('~')}`;
    if (keys.has(pair)) fail(`${key}: the pair has two fixtures on ${f.dateKey}`);
    keys.add(pair);
    if (f.home === f.away) fail(`${key}: a fixture has two sides`);
    // Where a game was played is told by its sides' names, so one side of a fixture that cites it may be a school
    // outside the registry, named as the game's slug names it (src/domain/games/game-slug.ts sideSlug).
    const outside = [f.home, f.away].filter((slug) => !getTeamBySlug(slug));
    const citesSite = f.neutral !== undefined || f.host !== undefined;
    for (const slug of outside.slice(citesSite ? 1 : 0)) fail(`${key}: ${slug} is not a team of the registry`);
    if (outside.length === 1 && citesSite && !SLUG_RE.test(outside[0])) fail(`${key}: ${outside[0]} is not a slug`);
    if (!isCalendarDate(f.dateKey)) fail(`${key}: dateKey ${f.dateKey} is not a valid YYYY-MM-DD date`);
    else if (!SECTIONS.some((s) => f.dateKey >= s.seasonWindow.start && f.dateKey <= s.seasonWindow.end)) {
      fail(`${key}: ${f.dateKey} is outside every section's season window`);
    }
    const { maxpreps, maxprepsDuplicates, official } = f.sources;
    if (maxpreps === undefined && official === undefined && !f.listing) fail(`${key}: names no source's row and has no listing`);
    if (maxpreps !== undefined) claim(maxpreps, key);
    for (const [id, why] of Object.entries(maxprepsDuplicates ?? {})) {
      claim(id, `${key} duplicates`);
      if (!why.trim()) fail(`${key} duplicate ${id}: needs a reason`);
    }
    if (maxprepsDuplicates && maxpreps === undefined) fail(`${key}: duplicate rows are duplicates of a MaxPreps contest`);
    if (f.date && !f.date.source.trim()) fail(`${key}: the date needs a source`);
    if (f.date && maxpreps === undefined && official === undefined) fail(`${key}: a date is cited against a linked source's`);
    if (f.date?.time !== undefined && !CLOCK_RE.test(f.date.time)) fail(`${key}: the start ${f.date.time} is not HH:MM`);
    if (f.date?.time !== undefined && maxpreps === undefined) fail(`${key}: a start is cited against a MaxPreps contest's`);
    if (f.date?.from !== undefined && !/^\d{4}-\d{2}-\d{2}T\d{2}:\d{2}$/.test(f.date.from)) fail(`${key}: from ${f.date.from} is not YYYY-MM-DDTHH:MM`);
    if (f.host && !isCitation(f.host.source)) fail(`${key}: the host needs a source, one sentence without a final period`);
    if (f.host && maxpreps === undefined) fail(`${key}: a host is cited against a MaxPreps contest's`);
    if (f.neutral && !isCitation(f.neutral.source)) fail(`${key}: the neutral site needs a source, one sentence without a final period`);
    if (f.neutral && maxpreps === undefined) fail(`${key}: a neutral site is cited against a MaxPreps contest's host`);
    if (f.neutral && f.host) fail(`${key}: a game at a neutral site has no host to cite`);
    if (f.result && maxpreps === undefined) fail(`${key}: a result is recorded against a MaxPreps contest's; a game no feed lists carries its own in the listing`);
    if (f.listing && maxpreps !== undefined) fail(`${key}: a game MaxPreps lists needs no listing`);
    if (f.listing && !isCitation(f.listing.source)) fail(`${key}: the listing needs a source, one sentence without a final period`);
    if (f.listing?.goals && (!(f.home in f.listing.goals) || !(f.away in f.listing.goals))) fail(`${key}: the listing's goals name the fixture's two teams`);
    for (const slug of [f.listing?.winner, f.listing?.forfeitBy]) {
      if (slug && slug !== f.home && slug !== f.away) fail(`${key}: ${slug} is neither side of the fixture`);
    }

    // A linked league fixture: a fixture id of a configured division, played on another day than the league's.
    if (official !== undefined) {
      if (officials.has(official)) fail(`${key}: league fixture ${official} is named twice in the ledger`);
      officials.add(official);
      const parts = officialFixtureParts(official);
      const division = parts ? findDivision(parts.division) : undefined;
      if (!parts || !division) {
        fail(`${key}: ${official} is not an official fixture id of a configured division`);
      } else {
        const window = getSection(leagueOfDivision(division.id).sectionId).seasonWindow;
        if (f.dateKey < window.start || f.dateKey > window.end) fail(`${key}: ${f.dateKey} is outside its section's season window`);
        if (maxpreps === undefined) {
          // On the league's own day only a listing has anything to say of it: the result.
          if (f.dateKey === parts.dateKey && (!f.listing || f.date)) fail(`${key}: dateKey is the official date of ${official}`);
          if (f.dateKey !== parts.dateKey && !f.date) fail(`${key}: a league fixture played on another day needs a source`);
        }
        if (f.listing?.nonLeague) fail(`${key}: a non-league game is no league fixture`);
        if (division.official.mode === 'none') fail(`${key}: ${division.id} publishes no official schedule`);
        if (![parts.home, parts.away].includes(f.home) || ![parts.home, parts.away].includes(f.away)) fail(`${key}: its sides are not the two of ${official}`);
      }
    }

    // A result names the fixture's two teams' goals, the overtime played, a tally with a winner after a level
    // score, and its source; or, with no goals, the winner alone and its source.
    const c = f.result;
    if (!c) continue;
    if (!isCitation(c.source)) fail(`${key}: the result needs a source, one sentence without a final period`);
    if (c.fillsOnly && (c.goals === null || c.certainty !== 'reported')) fail(`${key}: only a reported score fills a missing one`);
    if (c.goals === null) {
      if (!c.winner) fail(`${key}: a result with no goals names the winner`);
      if (c.winner !== f.home && c.winner !== f.away) fail(`${key}: the winner ${c.winner} is neither side of the fixture`);
      if (c.shootout !== null || c.shootoutWinner || c.otPeriods !== 0) fail(`${key}: a result with no goals records no overtime or tiebreak`);
      if (c.forfeitBy) fail(`${key}: a forfeit is recorded with its nominal score`);
      continue;
    }
    if (c.winner) fail(`${key}: a winner is named only where no goals are given`);
    const slugs = Object.keys(c.goals);
    if (slugs.length !== 2 || !(f.home in c.goals) || !(f.away in c.goals)) fail(`${key}: the result's goals name the fixture's two teams by slug`);
    if (Object.values(c.goals).some((n) => !Number.isInteger(n) || n < 0)) fail(`${key}: goals are whole numbers`);
    if (!Number.isInteger(c.otPeriods) || c.otPeriods < 0) fail(`${key}: otPeriods is a whole number`);
    if (c.shootoutWinner && c.shootoutWinner !== f.home && c.shootoutWinner !== f.away) fail(`${key}: the tiebreak winner ${c.shootoutWinner} is neither side of the fixture`);
    if (c.shootout) {
      const tally = slugs.map((s) => c.shootout?.[s]);
      if (Object.keys(c.shootout).length !== 2 || tally.some((n) => n === undefined || !Number.isInteger(n) || n < 0)) fail(`${key}: the shootout names the same two teams`);
      if (tally[0] === tally[1]) fail(`${key}: a shootout tally has a winner`);
      if (c.goals[slugs[0]] !== c.goals[slugs[1]]) fail(`${key}: a shootout follows a level score`);
    }
    if (c.forfeitBy) {
      const winner = c.forfeitBy === f.home ? f.away : f.home;
      if (c.forfeitBy !== f.home && c.forfeitBy !== f.away) fail(`${key}: ${c.forfeitBy} is neither side of the fixture`);
      if (!(c.goals[c.forfeitBy] < c.goals[winner])) fail(`${key}: the team that forfeits loses`);
      if (c.otPeriods !== 0 || c.shootout !== null || c.shootoutWinner) fail(`${key}: a forfeit has no overtime or tiebreak`);
    }
  }
}

assertLedger(LEDGER);

/** This build's sport's ledger, as each step reads it. */
export const LEDGER_VIEW: LedgerView = ledgerView(LEDGER);

/**
 * Every contest the pipeline drops on sight: a ghost team's (DATA_QUALITY), the ledger's rejected and duplicate rows,
 * and its stand-ins.
 */
export const EXCLUSIONS = {
  ghostTeamIds: DATA_QUALITY.ghostTeamIds, rejected: LEDGER_VIEW.rejected, duplicates: LEDGER_VIEW.duplicates, standIns: LEDGER_VIEW.standIns,
};

/**
 * Why the ledger drops `game`, one of the contests `listed`, or undefined: it is a rejected or duplicate row, or a
 * stand-in with a side not named yet. A duplicate row is dropped only beside the contest its fixture keeps: MaxPreps can
 * delete that one and leave the duplicate, which is then the game.
 */
export function rejectionOf(
  game: Pick<Game, 'contestId' | 'home' | 'away'>,
  listed: ReadonlySet<ContestId>,
  ex: Pick<LedgerView, 'rejected'> & Partial<Pick<LedgerView, 'duplicates' | 'standIns'>> = EXCLUSIONS,
): string | undefined {
  const kept = ex.duplicates?.[game.contestId];
  if (kept !== undefined && !listed.has(kept)) return undefined;
  return ex.rejected[game.contestId] ?? (isCrossLevelGame(game) ? ex.standIns?.[game.contestId] : undefined);
}

/**
 * The fixtures whose linked MaxPreps contest, among `games` as published (after the ledger's date and host are
 * applied), is not the game the fixture states: other teams, another day, or the other school at home. One line
 * each, for the run log and a test over a finished season's snapshot (tests/domain/corrections/ledger.test.ts). A
 * fixture whose contest is not among `games` says nothing here (another league's run, or a contest MaxPreps has since
 * removed, whose duplicate row the normalize step warns of).
 */
export function ledgerProblems(games: readonly Game[], view: Pick<LedgerView, 'byContest'> = LEDGER_VIEW): string[] {
  const out: string[] = [];
  for (const g of games) {
    const f = view.byContest.get(g.contestId);
    if (!f) continue;
    const key = fixtureKey(f);
    const sides = [sideSlug(g.home), sideSlug(g.away)];
    if (!sides.includes(f.home) || !sides.includes(f.away)) {
      out.push(`fixture ${key}: contest ${g.contestId} is ${g.away.name} at ${g.home.name}`);
      continue;
    }
    if (g.dateKey !== f.dateKey) out.push(`fixture ${key}: contest ${g.contestId} is dated ${g.dateKey}, and the fixture cites no source for its own day`);
    if (f.neutral && g.site !== 'neutral') out.push(`fixture ${key}: contest ${g.contestId} is at ${g.home.name}, and the fixture cites a neutral site`);
    else if (g.site === 'home' && sides[0] !== f.home) out.push(`fixture ${key}: contest ${g.contestId} is at ${g.home.name}, and the fixture cites no source for its own host`);
  }
  return out;
}
