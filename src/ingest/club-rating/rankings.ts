/**
 * What /rankings shows of a season's rating (DESIGN §78): every club ranked at an age group, with its place in each of the
 * page's lists this season and last, where it is, and the age groups it is not in; and the clubs ranked last season alone,
 * with where they stood. Pure: from the rating as built, its draws, the games, the registry
 * (data/field-hockey/national-clubs.json) and the clubs' places (data/field-hockey/club-places.json). `pnpm
 * build-club-rating` writes it, one club a line, to data/field-hockey/club-rankings.json beside the season's file, once
 * the season is one to show (`takesOver`).
 */

import { compareNames } from '../../core/name-order';
import type { ClubPlace, ClubPlacesFile } from '../../domain/club-rating/club-places-schema';
import { OPEN_AGES, RATING_AGES, type RatingAge } from '../../domain/club-rating/rated-event';
import { previousSeason } from '../../domain/club-rating/rated-events';
import {
  ClubRankingsSchema,
  RANKING_VIEWS,
  type AgeStanding,
  type ClubRankings,
  type ClubStanding,
  type RankingsClub,
  type RankingView,
  type WaitingClub,
} from '../../domain/club-rating/rankings-schema';
import { milesBetween, project } from '../../domain/club-rating/us-projection';
import { CANADA, PROVINCE_NAMES, US_STATE_NAMES } from '../../core/us-states';
import type { NationalClub, NationalClubsFile } from '../../domain/tournaments/national-clubs-schema';
import { outdoorClubs, seasonRatings, type RatedSeason } from './build';
import type { RatedGame } from './games';
import { makeResolver, type Resolver } from './identity';
import { clubsOutdoors, overallPlaces, overallRanksIn, type OverallView } from './overall';
import { likelyPlaces, placesOf, type AgeRatings } from './rank-draws';

export const PLACES_FILE = 'data/field-hockey/club-places.json';

/** The overall places a new season needs before /rankings moves on to it. Its first small events give a list of none. */
export const MIN_OVERALL_PLACES = 40;

/** Whether the rankings of `season`, with `overall` places, are written over the file of the season `shown`: a rebuild of that season always is. */
export const takesOver = (season: string, overall: number, shown: string): boolean =>
  season === shown || (season > shown && overall >= MIN_OVERALL_PLACES);

/** How many clubs have an overall place in a season. */
export const countOverall = ({ file, ratings }: Pick<RatedSeason, 'file' | 'ratings'>, games: readonly RatedGame[], identity: NationalClubsFile): number =>
  overallPlaces(ratings, 'overall', outdoorClubs(games, makeResolver(identity), file.season)).size;

type Places = Record<RankingView, ReadonlyMap<string, number>>;

/** Every list's places: an age group's as rated, and those over several age groups among the clubs that have played `outdoors`. */
const allPlaces = (ratings: AgeRatings, outdoors: ReadonlySet<string>): Places => ({
  overall: overallPlaces(ratings, 'overall', outdoors),
  hs: overallPlaces(ratings, 'hs', outdoors),
  u14: placesOf(ratings.u14),
  u16: placesOf(ratings.u16),
  u19: placesOf(ratings.u19),
});

const countsOf = (places: Places) => Object.fromEntries(RANKING_VIEWS.map((v) => [v, places[v].size])) as Record<RankingView, number>;

const isRanked = (places: Places, club: string) => RATING_AGES.some((age) => places[age].has(club));

const words = (name: string) => name.toLowerCase().split(/[^a-z0-9]+/).filter(Boolean);

const LONG_TAIL = / (?:Field Hockey(?: (?:Club|Academy))?|FHC|FHA|FH)$/;

/** Slug → what the map writes: the club's `short`, or its name without a bracket and its "Field Hockey Club", whole where two would share one. */
function shortNames(clubs: readonly NationalClub[]): Map<string, string> {
  const shorts = clubs.map((c) => c.short ?? c.name.replace(/ *\([^)]*\)/g, '').replace(LONG_TAIL, '').trim());
  return new Map(clubs.map((c, i) => [c.slug, shorts.filter((s) => s === shorts[i]).length > 1 ? c.name : shorts[i]!]));
}

/** The names a club is also found by, a joint squad by its `members`' too: those with a word that its `name`, and the ones before, have not. */
function otherNames(club: NationalClub, members: readonly NationalClub[]): string[] {
  const known = new Set(words(club.name));
  const named = [...(club.alsoNamed ?? []), ...(club.usafh ?? []), ...members.flatMap((m) => [m.name, ...(m.alsoNamed ?? []), ...(m.usafh ?? [])])];
  return named.flatMap((name) => {
    if (words(name).every((w) => known.has(w))) return [];
    words(name).forEach((w) => known.add(w));
    return [name.trim()];
  });
}

/** 'RUSH and VCRD, Encinitas and Moorpark, Calif.'; 'Alpha and Empower, Ellicott City, Md., and Newark, Del.' */
function squadPlace(members: readonly { name: string; place: string }[]): string {
  const names = members.map((m) => m.name).join(' and ');
  const states = new Set(members.map((m) => m.place.split(', ').at(-1)!));
  if (states.size > 1) return `${names}, ${members.map((m) => m.place).join(', and ')}`;
  return `${names}, ${members.map((m) => m.place.split(', ')[0]).join(' and ')}, ${[...states][0]}`;
}

/** Every spot of a club, under the club's own slug: a joint squad's clubs' too. */
type Homes = ReadonlyArray<{ slug: string; lonlat: ClubPlace['lonlat'] }>;

/** The nearest of the other clubs' `spots` to any of a club's `homes`, in whole miles; a tie goes by slug. Null for a club without a spot. */
function nearest(homes: Homes, spots: Homes): RankingsClub['near'] {
  const [first] = homes
    .flatMap((home) => spots.filter((s) => s.slug !== home.slug).map((s) => ({ slug: s.slug, miles: milesBetween(home.lonlat, s.lonlat) })))
    .sort((a, b) => a.miles - b.miles || (a.slug < b.slug ? -1 : 1));
  return first ? { slug: first.slug, miles: Math.round(first.miles) } : null;
}

const HOME_NAMES: Readonly<Record<string, string>> = { ...US_STATE_NAMES, ...PROVINCE_NAMES };

/**
 * The state or province a club is counted in: its spot's own, else the registry's; null where neither knows. The registry
 * has a Canadian club's country, so its row in club-places.json has to give its province.
 */
function stateOf(club: NationalClub, spot: ClubPlace | undefined): string | null {
  const state = spot?.state ?? (club.state === CANADA ? null : (club.state ?? null));
  if (state === null ? spot : !(state in HOME_NAMES)) {
    throw new Error(`club rankings: ${club.slug} is in ${state ?? club.state ?? 'no known state'}: its row in ${PLACES_FILE} needs the postal code of its state or province as \`state\``);
  }
  return state;
}

const spotOnMap = (at: ClubPlace['lonlat']) => project(at).map((x) => Math.round(x * 10) / 10) as [number, number];

/** Club → the age groups it has a game at in one of `seasons`, of any kind. */
function agesPlayed(games: readonly RatedGame[], seasons: readonly string[], resolver: Resolver): ReadonlyMap<string, ReadonlySet<RatingAge>> {
  const played = new Map<string, Set<RatingAge>>();
  for (const g of games) {
    if (!seasons.includes(g.season)) continue;
    for (const team of g.teams) {
      const { club } = resolver.resolve(team, g.event);
      if (club === null) continue;
      const ages = played.get(club) ?? played.set(club, new Set()).get(club)!;
      for (const age of g.age === 'open' ? OPEN_AGES : [g.age]) ages.add(age);
    }
  }
  return played;
}

const present = <T extends object>(views: T) => Object.fromEntries(Object.entries(views).filter(([, v]) => v !== undefined)) as T;

/** Who each club of the file is and where, and the club of the file nearest to it. `last` is last season's places. */
function cardsOf(everyone: readonly NationalClub[], registry: ReadonlyMap<string, NationalClub>, spots: ReadonlyMap<string, ClubPlace>, last: Places) {
  const shorts = shortNames(everyone);
  const squadOf = (club: NationalClub) => (club.joint?.together ? club.joint.members : []);
  const homesOf = (club: NationalClub): Homes =>
    [club.slug, ...squadOf(club)].flatMap((slug) => (spots.has(slug) ? [{ slug: club.slug, lonlat: spots.get(slug)!.lonlat }] : []));
  const everySpot = everyone.flatMap(homesOf);

  return (club: NationalClub) => {
    const spot = spots.get(club.slug);
    const state = stateOf(club, spot);
    const members = squadOf(club).map((slug) => registry.get(slug)!);
    const homes = members.flatMap(({ slug, name }) => {
      const home = spots.get(slug);
      return home ? [{ slug, name, place: home.place, at: spotOnMap(home.lonlat) }] : [];
    });
    const at = spot ? spotOnMap(spot.lonlat) : null;
    const also = at ? homes.filter((m) => m.at[0] !== at[0] || m.at[1] !== at[1]) : [];
    return {
      slug: club.slug,
      name: club.name,
      short: shorts.get(club.slug)!,
      find: [...otherNames(club, members), ...(club.state === CANADA ? [CANADA] : [])],
      state,
      place:
        also.length > 0 && homes.length === members.length
          ? squadPlace(homes)
          : (spot?.place ?? club.region ?? (state === null ? (club.state ?? 'State not known') : HOME_NAMES[state]!)),
      at,
      precision: spot?.precision ?? (state === null ? ('none' as const) : ('state' as const)),
      ...(also.length > 0 ? { also } : {}),
      last: present(Object.fromEntries(RANKING_VIEWS.map((view) => [view, last[view].get(club.slug)]))),
      near: spot ? nearest(homesOf(club), everySpot) : null,
    };
  };
}

/** Orders by place, best first and none last: 0 for two without one. */
const lowerFirst = (a: number | undefined, b: number | undefined) => (a === b ? 0 : (a ?? Infinity) - (b ?? Infinity));

export function buildRankings(
  rated: RatedSeason,
  games: readonly RatedGame[],
  identity: NationalClubsFile,
  placesFile: ClubPlacesFile,
): ClubRankings {
  const { file, ratings, drawn, params } = rated;
  const { season } = file;
  const lastSeason = previousSeason(season);
  const resolver = makeResolver(identity);
  const registry = new Map(identity.clubs.map((c) => [c.slug, c]));
  const spots = new Map(placesFile.clubs.map((c) => [c.slug, c]));

  const outdoors = outdoorClubs(games, resolver, season);
  const outdoorsNow = clubsOutdoors(games.filter((g) => g.season === season), resolver);
  const now = allPlaces(ratings, outdoors);
  const last = allPlaces(seasonRatings(games, resolver, lastSeason, params), outdoorClubs(games, resolver, lastSeason));

  const played = agesPlayed(games, [season, lastSeason], resolver);
  const ranks = { overall: overallRanksIn(drawn, 'overall', outdoors), hs: overallRanksIn(drawn, 'hs', outdoors) };
  const over = (view: OverallView, club: string): ClubStanding | undefined => {
    const rank = now[view].get(club);
    return rank === undefined ? undefined : { rank, range: likelyPlaces(ranks[view].get(club)!, rank) };
  };
  const at = (age: RatingAge, club: string): AgeStanding | undefined => {
    const c = file.ages[age].clubs.find((x) => x.club === club);
    return c && { rank: c.rank, range: c.range, goals: c.rating, events: c.events.length };
  };

  const listed = identity.clubs.filter((c) => isRanked(now, c.slug));
  const lastAlone = identity.clubs.filter((c) => isRanked(last, c.slug) && !isRanked(now, c.slug));
  const card = cardsOf([...listed, ...lastAlone], registry, spots, last);

  const clubs = listed.map((club): RankingsClub => {
    const { slug } = club;
    const { near, ...who } = card(club);
    const missing = RATING_AGES.filter((age) => !now[age].has(slug));
    const flags = RATING_AGES.flatMap((age) => file.ages[age].clubs.filter((c) => c.club === slug).map((c) => ({ age, flags: c.flags })));
    return {
      ...who,
      kinds: !outdoors.has(slug) ? ['indoor-only'] : !outdoorsNow.has(slug) ? ['indoor-so-far'] : [],
      views: present({ overall: over('overall', slug), hs: over('hs', slug), u14: at('u14', slug), u16: at('u16', slug), u19: at('u19', slug) }),
      absent: Object.fromEntries(missing.map((age) => [age, played.get(slug)?.has(age) ? 'not-yet' : 'no-games'])),
      notes: [
        ...(club.state === CANADA ? (['canada'] as const) : []),
        ...(flags.some((f) => f.flags.includes('west')) ? (['west'] as const) : []),
        ...flags.flatMap((f) => (f.flags.includes('7v7') ? [`7v7-${f.age}` as const] : [])),
      ],
      near,
    };
  });

  const waiting = lastAlone.map((club): WaitingClub => {
    const { near, ...who } = card(club);
    const seen = RATING_AGES.flatMap((age) => file.ages[age].unranked.filter((c) => c.club === club.slug));
    const most = Math.max(0, ...seen.map((c) => c.games + c.smallGames));
    return {
      ...who,
      games: most,
      ...(most === 0 && seen.some((c) => c.openGames + c.coedGames > 0) ? { uncounted: true as const } : {}),
      ...(near ? { near } : {}),
    };
  });
  const bestLast = (c: WaitingClub) => Math.min(...RATING_AGES.map((age) => c.last[age] ?? Infinity));

  return ClubRankingsSchema.parse({
    season,
    asOf: file.asOf,
    championships: file.championships,
    lastSeason,
    counts: countsOf(now),
    lastCounts: countsOf(last),
    minGames: params.minGames,
    clubs: clubs.sort((a, b) => lowerFirst(a.views.overall?.rank, b.views.overall?.rank) || compareNames(a.name, b.name)),
    waiting: waiting.sort((a, b) => lowerFirst(a.last.overall, b.last.overall) || bestLast(a) - bestLast(b) || compareNames(a.name, b.name)),
  });
}

/** The file's text: a line for each club, so a rebuild's diff names the clubs that changed. */
export function rankingsText({ clubs, waiting, ...head }: ClubRankings): string {
  const lines = Object.entries(head).map(([key, value]) => `  ${JSON.stringify(key)}: ${JSON.stringify(value)},`);
  const list = (rows: readonly object[]) => `[\n${rows.map((c) => `    ${JSON.stringify(c)}`).join(',\n')}\n  ]`;
  return `{\n${lines.join('\n')}\n  "clubs": ${list(clubs)},\n  "waiting": ${list(waiting)}\n}\n`;
}
