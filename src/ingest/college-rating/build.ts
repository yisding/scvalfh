/**
 * From the fit (fit.ts) to the file /college-rankings shows (DESIGN §83): who has a place, in what
 * order, how sure each place is, and the rating as Elo.
 */

import { compareNames } from '../../core/name-order';
import { project } from '../../domain/club-rating/us-projection';
import { DIVISIONS, DIVISION_LABEL, type Division } from '../../domain/college-rating/divisions';
import type { CollegeRankings, CollegeStanding, CollegeTeam, CollegeView } from '../../domain/college-rating/rankings-schema';
import { likelyPlaces, placesOf } from '../club-rating/rank-draws';
import { CONFERENCES, CONFERENCE_ALSO } from './conferences';
import { fitCollege, type Solution, type Strength } from './fit';
import { COLLEGE_PARAMS, type CollegeParams } from './params';
import { crossovers, isComplete } from './results';
import type { CollegeResults } from './results-schema';
import type { CollegeSchool } from './schools-schema';

export interface BuildOptions {
  /** A team has a place once it has played this many games in the season. */
  minGames: number;
  /** How many draws the likely places are read from. */
  draws: number;
  seed: number;
  params: CollegeParams;
}

export const DEFAULT_BUILD: BuildOptions = { minGames: 5, draws: 1000, seed: 2026, params: COLLEGE_PARAMS };

/** What 1500 stands for: the average of every team of the season, with a place or without, so that it holds still while the first games are played. */
const ELO_BASE = 1500;

const mean = (xs: readonly number[]): number => xs.reduce((a, b) => a + b, 0) / xs.length;
const round = (x: number, digits: number): number => Number(x.toFixed(digits)) + 0;

/** Won, lost and tied, by school: a shootout is won or lost here, as it is in the NCAA's records. */
function records({ schools, games }: CollegeResults): Map<string, [won: number, lost: number, tied: number]> {
  const out = new Map(schools.map(([slug]): [string, [number, number, number]] => [slug, [0, 0, 0]]));
  for (const [, home, away, h, a] of games) {
    out.get(home)![h > a ? 0 : h < a ? 1 : 2] += 1;
    out.get(away)![a > h ? 0 : a < h ? 1 : 2] += 1;
  }
  return out;
}

const played = ([won, lost, tied]: readonly [number, number, number]): number => won + lost + tied;

/** The places of a solution's teams, overall and in each division: school → place. */
export function placesIn({ teams }: Solution, ranked: ReadonlySet<string>): Record<CollegeView, Map<string, number>> {
  const of = (these: readonly Strength[]) => placesOf(new Map(these.map((t) => [t.slug, t.strength])));
  const all = teams.filter((t) => ranked.has(t.slug));
  return {
    overall: of(all),
    ...(Object.fromEntries(DIVISIONS.map((d) => [d, of(all.filter((t) => t.division === d))])) as Record<Division, Map<string, number>>),
  };
}

/** The teams with enough games in the last of the seasons, and the fit of them all. */
function rankedFit(seasons: readonly CollegeResults[], { minGames, params }: BuildOptions) {
  const record = records(seasons.at(-1)!);
  const ranked = new Set([...record].filter(([, r]) => played(r) >= minGames).map(([slug]) => slug));
  const fit = fitCollege(seasons, params);
  return { record, ranked, fit, at: placesIn(fit, ranked) };
}

/** Each team's likely places in each list it has a place in. */
export function likelyStandings(seasons: readonly CollegeResults[], options: BuildOptions = DEFAULT_BUILD): Map<string, { overall: CollegeStanding; own: CollegeStanding; division: Division }> {
  const { ranked, fit, at } = rankedFit(seasons, options);
  const drawn = new Map([...ranked].map((slug) => [slug, { overall: [] as number[], own: [] as number[] }]));
  const division = new Map(fit.teams.map((t) => [t.slug, t.division]));
  for (const draw of fit.draws(options.draws, options.seed)) {
    const now = placesIn(draw, ranked);
    for (const [slug, kept] of drawn) {
      kept.overall.push(now.overall.get(slug)!);
      kept.own.push(now[division.get(slug)!].get(slug)!);
    }
  }
  const standing = (ranks: readonly number[], rank: number): CollegeStanding => ({ rank, range: likelyPlaces(ranks, rank) });
  return new Map(
    [...drawn].map(([slug, { overall, own }]) => {
      const d = division.get(slug)!;
      return [slug, { overall: standing(overall, at.overall.get(slug)!), own: standing(own, at[d].get(slug)!), division: d }];
    }),
  );
}

/** The share of each division's teams that need a place before a season's list is shown. */
const ENOUGH = 0.5;

/**
 * The seasons to rank: all of them, or without the last while fewer than half of a division's teams have a place in it. Until
 * then the finished season is the list to show: the new one is of a few teams, and a division may have none.
 */
export function rankable(seasons: readonly CollegeResults[], { minGames }: Pick<BuildOptions, 'minGames'> = DEFAULT_BUILD): readonly CollegeResults[] {
  const now = seasons.at(-1)!;
  const record = records(now);
  const enough = DIVISIONS.every((d) => {
    const own = now.schools.filter(([, , division]) => division === d);
    return own.length > 0 && own.filter(([slug]) => played(record.get(slug)!) >= minGames).length >= own.length * ENOUGH;
  });
  return enough ? seasons : seasons.slice(0, -1);
}

/** What a search finds a team by beside its name: its other names and spellings, its conference's, and its division. */
export function otherNames({ name, also = [] }: Pick<CollegeSchool, 'name' | 'also'>, division: Division, conference: string | null): string[] {
  const spelled = [name.replace(/^Saint\b/, 'St.'), name.replace(/^St\./, 'Saint'), name.replace(/^Mount\b/, 'Mt.'), name.replaceAll('&', 'and')].filter((n) => n !== name);
  const [number, label] = [division.slice(1), DIVISION_LABEL[division].slice(2)];
  return [...also, ...spelled, ...(conference && CONFERENCE_ALSO[conference] ? [CONFERENCE_ALSO[conference]] : []), `D${number}`, `Division ${number}`, `Division ${label}`];
}

const counts = (at: Record<CollegeView, Map<string, number>>): CollegeRankings['counts'] => ({ overall: at.overall.size, d1: at.d1.size, d2: at.d2.size, d3: at.d3.size });

/**
 * The ranking of the last of `seasons`. Last season's places are those this would have given on its last day, from the
 * games until then. Throws on a school of the season that `schools` does not have, or a conference without a name.
 */
export function buildCollegeRankings(seasons: readonly CollegeResults[], schools: readonly CollegeSchool[], options: BuildOptions = DEFAULT_BUILD): CollegeRankings {
  const now = seasons.at(-1)!;
  const { record, fit, at } = rankedFit(seasons, options);
  const before = seasons.length > 1 ? rankedFit(seasons.slice(0, -1), options) : null;
  const lastDivision = new Map(before?.fit.teams.map((t) => [t.slug, t.division]));
  const standings = likelyStandings(seasons, options);
  const { eloPerGoal } = options.params;
  const average = mean(fit.teams.map((t) => t.strength));
  const ownAverage = Object.fromEntries(DIVISIONS.map((d) => [d, mean(fit.teams.filter((t) => t.division === d).map((t) => t.strength))])) as Record<Division, number>;
  const bySlug = new Map(schools.map((s) => [s.slug, s]));
  const conferenceOf = new Map(now.schools.map(([slug, , , conference]) => [slug, conference]));

  const teams = fit.teams.map(({ slug, division, strength }): CollegeTeam => {
    const school = bySlug.get(slug);
    if (!school) throw new Error(`college rating: data/field-hockey/college-schools.json has no ${slug}`);
    const id = conferenceOf.get(slug) ?? null;
    const conference = id === null ? null : CONFERENCES[id];
    if (conference === undefined) throw new Error(`college rating: src/ingest/college-rating/conferences.ts has no ${id}`);
    const s = standings.get(slug);
    const last = before?.at.overall.get(slug);
    const [x, y] = project(school.lonlat);
    return {
      slug,
      name: school.name,
      short: school.short,
      find: otherNames(school, division, id),
      state: school.state,
      place: school.place,
      at: [round(x, 1), round(y, 1)],
      division,
      conference,
      record: record.get(slug)!,
      elo: Math.round(ELO_BASE + eloPerGoal * (strength - average)),
      goals: round(strength - ownAverage[division], 2),
      views: s ? { overall: s.overall, [division]: s.own } : {},
      last: last === undefined ? null : { overall: last, division: lastDivision.get(slug)!, rank: before!.at[lastDivision.get(slug)!].get(slug)! },
    };
  });
  const placeOf = (t: CollegeTeam) => t.views.overall?.rank ?? Infinity;
  teams.sort((a, b) => (placeOf(a) === placeOf(b) ? compareNames(a.name, b.name) : placeOf(a) - placeOf(b)));

  const size = (of: readonly CollegeResults[]) => of.reduce((n, s) => n + s.games.length, 0);
  const cross = (of: readonly CollegeResults[]) => of.reduce((n, s) => n + crossovers(s).length, 0);
  return {
    season: now.season,
    through: now.games.at(-1)![0],
    complete: isComplete(now),
    since: seasons[0]!.season,
    games: { season: now.games.length, all: size(seasons) },
    crossovers: { season: cross([now]), all: cross(seasons) },
    homeEdge: round(fit.homeEdge, 2),
    gaps: { d1d2: round(ownAverage.d1 - ownAverage.d2, 2), d2d3: round(ownAverage.d2 - ownAverage.d3, 2) },
    eloPerGoal,
    minGames: options.minGames,
    counts: counts(at),
    lastCounts: before ? counts(before.at) : { overall: 0, d1: 0, d2: 0, d3: 0 },
    teams,
  };
}

/** The file as it is written: a line a team. */
export function rankingsText({ teams, ...head }: CollegeRankings): string {
  return `${JSON.stringify(head, null, 2).slice(0, -2)},\n  "teams": [\n${teams.map((t) => `    ${JSON.stringify(t)}`).join(',\n')}\n  ]\n}\n`;
}
