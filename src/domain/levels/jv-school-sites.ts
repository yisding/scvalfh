/**
 * JV and freshman results published by a school itself: the third JV source after MaxPreps and si.com, applied by
 * src/store/levels/jv.ts after the si.com merge (./jv-merge.ts) and on the same terms, and the freshman level's second
 * after MaxPreps (src/store/levels/freshman.ts).
 *
 * The rows are in ./school-sites/, one file per sport (./school-sites/shape.ts). They are transcribed, not fetched on
 * each run: a re-read would add a scraper for a handful of pages. Each row is one game from the page's school's side,
 * and each school's entry says how its page compares with MaxPreps.
 *
 * Pure: no I/O, no clock.
 */

import { dayDiff, toLocalTimestamp } from '../../core/dates';
import { byDateThenId } from '../games/game-order';
import { getTeamBySlug } from '../../catalog/teams/teams';
import type { ContestId, TeamSlug } from '../../model/ids';
import type { Game, GameSide, Outcome } from '../../model/game';
import { bySport } from '../../catalog/sports/current';
import { BASKETBALL_FRESHMAN_SCHOOL_SITES, BASKETBALL_JV_SCHOOL_SITES } from './school-sites/basketball';
import { FIELD_HOCKEY_JV_SCHOOL_SITES } from './school-sites/field-hockey';
import type { JvSchoolSite, JvSchoolSiteGame, OutsideOpponent } from './school-sites/shape';
import { SOCCER_JV_SCHOOL_SITES } from './school-sites/soccer';
import { VOLLEYBALL_JV_SCHOOL_SITES } from './school-sites/volleyball';

export type { JvSchoolSite, JvSchoolSiteGame };

/** This build's schools with a JV results page. */
export const JV_SCHOOL_SITES: readonly JvSchoolSite[] = bySport<readonly JvSchoolSite[]>({
  'field-hockey': FIELD_HOCKEY_JV_SCHOOL_SITES,
  soccer: SOCCER_JV_SCHOOL_SITES,
  basketball: BASKETBALL_JV_SCHOOL_SITES,
  volleyball: VOLLEYBALL_JV_SCHOOL_SITES,
  'val-soccer': [],
});

/** This build's schools with a freshman results page. */
export const FRESHMAN_SCHOOL_SITES: readonly JvSchoolSite[] = bySport<readonly JvSchoolSite[]>({
  'field-hockey': [],
  soccer: [],
  basketball: BASKETBALL_FRESHMAN_SCHOOL_SITES,
  volleyball: [],
  'val-soccer': [],
});

/** Rule 2: a school-site game within this many days of a JV game of the pair matches it. */
export const JV_SCHOOL_SITE_DATE_TOLERANCE_DAYS = 1;
/** Rule 3 precondition: no JV game of the pair within this many days. */
export const JV_SCHOOL_SITE_PAIR_WINDOW_DAYS = 14;

/** One game as the school pages give it, both sides named, from host's side. */
export interface JvSchoolSiteResult {
  key: string;
  dateKey: string;
  /** HH:MM; null where no page gives the start. */
  time: string | null;
  home: SchoolSiteSide;
  away: SchoolSiteSide;
  /** Both null for a game the page lists with no score. */
  homeScore: number | null;
  awayScore: number | null;
  forfeitBy: 'home' | 'away' | null;
  sites: JvSchoolSite[];
}

/** A side as a result names it: `key` is the registry slug, or an outside school's MaxPreps team id. */
export interface SchoolSiteSide {
  key: string;
  slug: TeamSlug | null;
  name: string;
}

export type JvSchoolSiteUnusedReason = 'pages-disagree' | 'ambiguous' | 'pair-nearby' | 'not-needed' | 'outside-opponent';

export interface JvSchoolSiteMergeResult {
  games: Game[];
  filled: ContestId[];
  added: ContestId[];
  /** Finals the school's page scores differently: the game, and the sentence shown under it. */
  differs: Array<{ contestId: ContestId; note: string }>;
  unused: Array<{ key: string; reason: JvSchoolSiteUnusedReason }>;
}

function pairKey(a: string, b: string): string {
  return [a, b].sort().join('~');
}

const pairOfResult = (r: JvSchoolSiteResult): string => pairKey(r.home.key, r.away.key);

/** A game's pair as a result's is written; null for a game with a side no feed identifies, or two outside schools. */
function pairOfGame(g: Game): string | null {
  if (!g.home.slug && !g.away.slug) return null;
  const [home, away] = [g.home.slug ?? g.home.teamId, g.away.slug ?? g.away.teamId];
  return home && away ? pairKey(home, away) : null;
}

function sideNamed(opponent: TeamSlug | OutsideOpponent): SchoolSiteSide {
  if (typeof opponent !== 'string') return { key: opponent.teamId, slug: null, name: opponent.name };
  return { key: opponent, slug: opponent, name: getTeamBySlug(opponent)?.shortName ?? opponent };
}

function outcome(mine: number, theirs: number): Outcome {
  return mine > theirs ? 'W' : mine < theirs ? 'L' : 'T';
}

function pacificToUtc(dateLocal: string): string {
  for (const hours of [7, 8]) {
    const iso = new Date(Date.parse(`${dateLocal}Z`) + hours * 3_600_000).toISOString().replace('.000Z', 'Z');
    if (toLocalTimestamp(iso) === dateLocal) return iso;
  }
  throw new Error(`jv-school-sites: no Pacific instant for ${dateLocal}`);
}

/** Every page's games as host-side results; a game two pages list is one result, or none when they disagree. */
export function schoolSiteResults(sites: readonly JvSchoolSite[] = JV_SCHOOL_SITES): {
  results: JvSchoolSiteResult[];
  disagree: string[];
} {
  const byKey = new Map<string, JvSchoolSiteResult>();
  const disagree = new Set<string>();
  for (const site of sites) {
    for (const g of site.games) {
      const [home, away] = g.home ? [sideNamed(site.school), sideNamed(g.opponent)] : [sideNamed(g.opponent), sideNamed(site.school)];
      const [mine, theirs] = g.score ?? [null, null];
      const r: JvSchoolSiteResult = {
        key: `${g.dateKey}:${away.key}@${home.key}`,
        dateKey: g.dateKey,
        time: g.time,
        home,
        away,
        homeScore: g.home ? mine : theirs,
        awayScore: g.home ? theirs : mine,
        forfeitBy: g.opponentForfeit ? (g.home ? 'away' : 'home') : null,
        sites: [site],
      };
      const prev = byKey.get(r.key);
      if (!prev) byKey.set(r.key, r);
      else if (prev.homeScore === r.homeScore && prev.awayScore === r.awayScore && prev.forfeitBy === r.forfeitBy) {
        prev.sites.push(site);
        prev.time ??= r.time;
      } else disagree.add(r.key);
    }
  }
  return { results: [...byKey.values()].filter((r) => !disagree.has(r.key)), disagree: [...disagree] };
}

function sitesWords(r: JvSchoolSiteResult): string {
  return r.sites.map((s) => s.label).join(' and ');
}

/** The sentence under a final a school's page scores differently. */
function differsNote(r: JvSchoolSiteResult): string {
  const [cap, ...rest] = sitesWords(r);
  return `${cap.toUpperCase()}${rest.join('')} has ${r.away.name} ${r.awayScore}, ${r.home.name} ${r.homeScore}; MaxPreps’ score is shown.`;
}

/** Whether the game has the result's visitor as its host. */
const isFlipped = (g: Game, r: JvSchoolSiteResult): boolean => (g.home.slug ?? g.home.teamId) !== r.home.key;

function scored(g: Game, r: JvSchoolSiteResult & { homeScore: number; awayScore: number }, url: string): Game {
  const flip = isFlipped(g, r);
  const homeScore = flip ? r.awayScore : r.homeScore;
  const awayScore = flip ? r.homeScore : r.awayScore;
  const forfeitBy = r.forfeitBy === null ? null : flip ? (r.forfeitBy === 'home' ? 'away' : 'home') : r.forfeitBy;
  return {
    ...g,
    home: { ...g.home, score: homeScore, result: outcome(homeScore, awayScore) },
    away: { ...g.away, score: awayScore, result: outcome(awayScore, homeScore) },
    status: 'final',
    otPeriods: 0,
    isOt: false,
    isForfeit: forfeitBy !== null,
    forfeitBy,
    decider: forfeitBy !== null ? 'FORFEIT' : 'REG',
    shootout: null,
    urls: { ...g.urls, school: url },
    provenance: { ...g.provenance, scores: 'school-site' },
  };
}

function sideOf(slug: TeamSlug, score: number | null, other: number | null): GameSide {
  const team = getTeamBySlug(slug);
  if (!team) throw new Error(`jv-school-sites: ${slug} is not a registry team`);
  return { teamId: team.id, slug, name: team.name, score, result: score === null || other === null ? null : outcome(score, other) };
}

type RegistryPairResult = JvSchoolSiteResult & { home: { slug: TeamSlug }; away: { slug: TeamSlug } };

const isRegistryPair = (r: JvSchoolSiteResult): r is RegistryPairResult => r.home.slug !== null && r.away.slug !== null;

/** A game no feed lists, between two registry schools (mergeJvSchoolSites rule 3). */
function addedGame(r: RegistryPairResult, fetchedAt: string): Game {
  const home = getTeamBySlug(r.home.slug)!;
  const away = getTeamBySlug(r.away.slug)!;
  // A page with no start is listed at noon with the time TBA, as a league schedule's slot is (./jv-official.ts).
  const dateLocal = `${r.dateKey}T${r.time ?? '12:00'}:00`;
  const hasScore = r.homeScore !== null && r.awayScore !== null;
  return {
    contestId: `school:${r.sites[0].school}:${r.dateKey}:${r.home.slug === r.sites[0].school ? r.away.slug : r.home.slug}`,
    dateLocal,
    dateUtc: pacificToUtc(dateLocal),
    dateKey: r.dateKey,
    isDateTba: false,
    isTimeTba: r.time === null,
    home: sideOf(r.home.slug, r.homeScore, r.awayScore),
    away: sideOf(r.away.slug, r.awayScore, r.homeScore),
    site: 'home',
    // Only past games are added (mergeJvSchoolSites), so one with no score is a played game awaiting it.
    status: hasScore ? 'final' : 'score-pending',
    isLeague: false,
    leagueDivision: home.division === away.division ? home.division : null,
    contestTypes: { home: null, away: null },
    countsFor: null,
    postseason: null,
    otPeriods: 0,
    isOt: false,
    isForfeit: r.forfeitBy !== null,
    forfeitBy: r.forfeitBy,
    decider: !hasScore ? null : r.forfeitBy !== null ? 'FORFEIT' : 'REG',
    shootout: null,
    venue: { text: null },
    urls: { maxpreps: null, school: r.sites[0].url, nfhsStream: null, goFan: null },
    provenance: { scores: 'school-site', schedule: 'school-site', fetchedAt },
  };
}

/**
 * The schools' results merged into the level's games, by the si.com merge's rules (MaxPreps first):
 *   1. a game the two schools' pages both list is used only when they agree;
 *   2. matched to a game of the same two schools within ±1 day, used at most once (where the two meet twice in a day,
 *      as schools with two freshman teams do, the start must be the same too): a final with another score keeps its
 *      score and the school's is noted beside it; a past game with no score (not postponed) takes the school's, marked
 *      `provenance.scores: 'school-site'` (the †);
 *   3. a game of two registry schools with none of the pair within ±14 days is added (`school:<slug>:<date>:<opponent>`):
 *      a final, or, for a game the page lists as played with no score, a past game with no score (status
 *      'score-pending'). A game with no score never fills or contradicts one: rule 2 leaves the matched game as it is.
 *      A game against a school outside the registry is never added.
 */
export function mergeJvSchoolSites(input: {
  games: readonly Game[];
  sites?: readonly JvSchoolSite[];
  /** YYYY-MM-DD, Pacific: the level file's fetchedAt date. */
  today: string;
  /** Stamped on an added game's provenance: when the transcription was read. */
  fetchedAt: string;
}): JvSchoolSiteMergeResult {
  const { results, disagree } = schoolSiteResults(input.sites);
  const unused: JvSchoolSiteMergeResult['unused'] = disagree.map((key) => ({ key, reason: 'pages-disagree' as const }));
  const used = new Set<string>();
  const filled: ContestId[] = [];
  const differs: JvSchoolSiteMergeResult['differs'] = [];

  const meetings = new Map<string, number>();
  const meetingOf = (g: Game, pair: string) => `${g.dateKey} ${pair}`;
  for (const g of input.games) {
    const pair = pairOfGame(g);
    if (pair) meetings.set(meetingOf(g, pair), (meetings.get(meetingOf(g, pair)) ?? 0) + 1);
  }

  const games = input.games.map((g) => {
    const pair = pairOfGame(g);
    if (!pair) return g;
    const twiceToday = (meetings.get(meetingOf(g, pair)) ?? 0) > 1;
    const near = results
      .filter((r) => !used.has(r.key) && pairOfResult(r) === pair)
      .filter((r) => !twiceToday || g.dateLocal.slice(11, 16) === r.time)
      .map((r) => ({ r, d: Math.abs(dayDiff(g.dateKey, r.dateKey)) }))
      .filter(({ d }) => d <= JV_SCHOOL_SITE_DATE_TOLERANCE_DAYS)
      .sort((a, b) => a.d - b.d);
    if (near.length === 0) return g;
    if (near.length > 1 && near[0].d === near[1].d) {
      for (const { r } of near) {
        used.add(r.key);
        unused.push({ key: r.key, reason: 'ambiguous' });
      }
      return g;
    }
    const r = near[0].r;
    used.add(r.key);
    if (r.homeScore === null || r.awayScore === null) {
      unused.push({ key: r.key, reason: 'not-needed' });
      return g;
    }
    const flip = isFlipped(g, r);
    const homeScore = flip ? r.awayScore : r.homeScore;
    const awayScore = flip ? r.homeScore : r.awayScore;
    if (g.status === 'final') {
      if (g.home.score !== homeScore || g.away.score !== awayScore) differs.push({ contestId: g.contestId, note: differsNote(r) });
      else unused.push({ key: r.key, reason: 'not-needed' });
      return g;
    }
    if (g.status === 'postponed' || g.dateKey > input.today) {
      unused.push({ key: r.key, reason: 'not-needed' });
      return g;
    }
    filled.push(g.contestId);
    return scored(g, { ...r, homeScore: r.homeScore, awayScore: r.awayScore }, r.sites[0].url);
  });

  const added: Game[] = [];
  for (const r of results) {
    if (used.has(r.key)) continue;
    if (!isRegistryPair(r)) {
      unused.push({ key: r.key, reason: 'outside-opponent' });
      continue;
    }
    const pair = pairOfResult(r);
    const nearby = games.some(
      (g) => pairOfGame(g) === pair && Math.abs(dayDiff(g.dateKey, r.dateKey)) <= JV_SCHOOL_SITE_PAIR_WINDOW_DAYS,
    );
    if (nearby || r.dateKey > input.today) {
      unused.push({ key: r.key, reason: nearby ? 'pair-nearby' : 'not-needed' });
      continue;
    }
    added.push(addedGame(r, input.fetchedAt));
  }

  return {
    games: [...games, ...added].sort(byDateThenId),
    filled,
    added: added.map((g) => g.contestId),
    differs,
    unused: unused.sort((a, b) => a.key.localeCompare(b.key)),
  };
}
