/**
 * One season's college results from the NCAA's boards (src/ingest/sources/ncaa.ts), a board a division and a day: each
 * finished game once, and the division and conference each school played in.
 */

import { DIVISIONS, type Division } from '../../domain/college-rating/divisions';
import { SHOOTOUT, type NcaaContest } from '../sources/ncaa';
import type { CollegeCorrection } from './corrections-schema';
import type { CollegeResults, ResultGame } from './results-schema';

/** The days a season is played on: from before the first weekend to after Division II's title game in December. */
export function seasonDays(season: number): string[] {
  const out: string[] = [];
  for (let t = Date.UTC(season, 7, 22); t <= Date.UTC(season, 11, 12); t += 86_400_000) out.push(new Date(t).toISOString().slice(0, 10));
  return out;
}

/** Rounds of a national championship that are played at a site chosen beforehand: one of the sides' own now and then, by chance. */
const NEUTRAL = new Set(['Semifinals', 'Championship']);

type Counts<T extends string> = Map<string, Map<T, number>>;

/** What a school was counted with most often; of several, `first` if it is one, else the first by name. */
function most<T extends string>(counts: Counts<T>, slug: string, first?: T): T {
  return [...counts.get(slug)!].sort((a, b) => b[1] - a[1] || Number(b[0] === first) - Number(a[0] === first) || (a[0] < b[0] ? -1 : 1))[0]![0];
}

function count<T extends string>(counts: Counts<T>, slug: string, what: T): void {
  const own = counts.get(slug) ?? new Map<T, number>();
  counts.set(slug, own.set(what, (own.get(what) ?? 0) + 1));
}

export interface SeasonRead {
  results: CollegeResults;
  /** What was left out, for the script to print. */
  skipped: string[];
}

/**
 * - A game between two divisions is on both boards under one id, and counts once.
 * - A championship game can be listed again under another id, with the two sides swapped: of two games of one pairing on
 *   one day, the championship's own row is kept.
 * - The boards list a school under the division it is in on the day they are read, whatever the season. Read in the season
 *   itself, or before the next July, that is its division: the board most of its games are on.
 * - Read later, a school that has moved since is on the wrong board. Few of its opponents have, and a school plays nearly all of
 *   its games within its division, so it is that of most of its opponents, by their boards.
 * - A school's conference, likewise, is the one it is in on the day the boards are read.
 * - `corrections` are the games the boards have wrong or without a score, by hand (corrections-schema.ts). Throws on one of
 *   a day until `capturedOn` that is not on the boards, or is there between two other schools.
 */
export function seasonResults(season: number, boards: Iterable<readonly [Division, readonly NcaaContest[]]>, capturedOn: string, corrections: readonly CollegeCorrection[] = []): SeasonRead {
  const contests = new Map<number, NcaaContest>();
  const listed: Counts<Division> = new Map();
  for (const [division, board] of boards) {
    for (const contest of board) {
      contests.set(contest.contestId, contest);
      for (const team of contest.teams) count(listed, team.seoname, division);
    }
  }

  for (const { contestId, date, home, away, score, shootout } of corrections) {
    if (!date.startsWith(String(season)) || date > capturedOn) continue;
    const contest = contests.get(contestId);
    const sides = [home, away].map((slug) => contest?.teams.find((t) => t.seoname === slug));
    if (!contest || !sides[0] || !sides[1]) throw new Error(`college results: no game ${contestId} between ${home} and ${away} on the boards of ${season}`);
    const [year, month, day] = date.split('-');
    const currentPeriod = shootout ? SHOOTOUT : contest.currentPeriod;
    contests.set(contestId, { ...contest, gameState: 'F', currentPeriod, startDate: `${month}/${day}/${year}`, teams: sides.map((t, i) => ({ ...t!, isHome: i === 0, score: score[i]! })) });
  }

  const current = capturedOn < `${season + 1}-07-01`;
  const skipped: string[] = [];
  const names: Counts<string> = new Map();
  const conferences: Counts<string> = new Map();
  const divisions: Counts<Division> = new Map();
  const games = new Map<string, ResultGame>();
  for (const c of [...contests.values()].sort((a, b) => Number(b.isChampionship) - Number(a.isChampionship) || a.contestId - b.contestId)) {
    const [month, day, year] = c.startDate.split('/');
    const date = `${year}-${month}-${day}`;
    const home = c.teams.find((t) => t.isHome);
    const away = c.teams.find((t) => !t.isHome);
    const label = `${date} ${c.teams.map((t) => `${t.nameShort} ${t.score ?? ''}`.trim()).join(', ')} (${c.contestId})`;
    if (c.gameState !== 'F' || !home || !away || home.score === null || away.score === null) {
      skipped.push(`not finished, or no score: ${label}`);
      continue;
    }
    const pairing = `${date} ${[home.seoname, away.seoname].sort().join(' ')}`;
    if (games.has(pairing)) {
      skipped.push(`listed twice: ${label}`);
      continue;
    }
    count(divisions, home.seoname, most(listed, away.seoname));
    count(divisions, away.seoname, most(listed, home.seoname));
    for (const team of [home, away]) {
      count(names, team.seoname, team.nameShort);
      // One id has a space in it.
      if (team.conferenceSeo) count(conferences, team.seoname, team.conferenceSeo.replaceAll(' ', '-'));
    }
    const game: ResultGame = [date, home.seoname, away.seoname, home.score, away.score, c.isChampionship && NEUTRAL.has(c.roundDescription ?? '') ? 1 : 0];
    if (c.currentPeriod === SHOOTOUT) game[6] = 1;
    games.set(pairing, game);
  }

  return {
    skipped,
    results: {
      season,
      source: 'https://www.ncaa.com/scoreboard/fieldhockey',
      capturedOn,
      schools: [...names.keys()].sort().map((slug) => [slug, most(names, slug), current ? most(listed, slug) : most(divisions, slug, most(listed, slug)), conferences.has(slug) ? most(conferences, slug) : null]),
      games: [...games.values()].sort((a, b) => (`${a[0]} ${a[1]} ${a[2]}` < `${b[0]} ${b[1]} ${b[2]}` ? -1 : 1)),
    },
  };
}

/** Division I's conference tournaments begin in the first days of November. */
const TOURNAMENTS = '11-01';

/**
 * Whether the home side of a game is at home. A national semifinal or final has no host, and from November on neither has a
 * game of Division I: each conference plays its tournament at one school's field, and so does each group of the national
 * championship, whichever two sides meet there. The boards call one of them the home side all the same (DESIGN §83.2).
 */
export const hasHost = ([date, , , , , neutral]: ResultGame, home: Division): boolean => !neutral && !(home === 'd1' && date.slice(5) >= TOURNAMENTS);

/**
 * The home side's goals more than the visitors' in play. A shootout is none of it: two sides that go to one were level, and the
 * better of them wins it little more often than not (DESIGN §83.2).
 */
export const marginOf = ([, , , home, away, , shootout]: ResultGame): number => (shootout ? 0 : home - away);

/** Whether every division has had its championship's two semifinals and its final. */
export function isComplete({ schools, games }: Pick<CollegeResults, 'schools' | 'games'>): boolean {
  const division = new Map(schools.map(([slug, , d]) => [slug, d]));
  return DIVISIONS.every((d) => games.filter(([, home, , , , neutral]) => neutral && division.get(home) === d).length === 3);
}

/** A season's games between two divisions. */
export function crossovers({ schools, games }: Pick<CollegeResults, 'schools' | 'games'>): ResultGame[] {
  const division = new Map(schools.map(([slug, , d]) => [slug, d]));
  return games.filter(([, home, away]) => division.get(home) !== division.get(away));
}
