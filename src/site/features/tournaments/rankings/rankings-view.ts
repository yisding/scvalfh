import { compareNames } from '../../../../core/name-order';
import { EM_DASH, MINUS, listWords, ordinal, plural } from '../../../../core/words';
import type { RankingView, RankingsClub, WaitingClub } from '../../../../domain/club-rating/rankings-schema';
import { clubWords, findsClub } from '../clubs/club-find';
import { LABEL, at, places } from './map-words';

/**
 * The rows of /rankings (DESIGN §78): their order, their figures and the words in them, for each of the page's five views.
 * Pure. The server writes the Overall list with it (RankingsPage.tsx, RankingRow.tsx) and the browser rewrites the same
 * rows for the other views, so nothing here may import what a client module may not
 * (tests/architecture/client-boundary.test.ts).
 */

export type RankingAge = Extract<RankingView, 'u14' | 'u16' | 'u19'>;

/** The switch's views, in its order. */
export const VIEWS: readonly RankingView[] = ['overall', 'hs', 'u14', 'u16', 'u19'];
export const AGES: readonly RankingAge[] = ['u14', 'u16', 'u19'];

/** A club's place in a view, as the rows and the map need it. `goals` is an age group's alone. */
export interface PageStanding {
  rank: number;
  range: readonly [number, number];
  goals?: number;
}

/**
 * A club as the browser has it: the data file's club without what only an open row says, which the server writes. One that
 * is waiting (ranked last season, at no age group yet in this one) has `last` and no place in any view.
 */
export interface PageClub extends Pick<RankingsClub, 'slug' | 'name' | 'short' | 'state' | 'place' | 'kinds' | 'absent'> {
  find: readonly string[];
  at: readonly [number, number] | null;
  views: { readonly [V in RankingView]?: PageStanding };
  /** A joint squad's other spots: a member's name, and where. */
  also?: ReadonlyArray<{ name: string; at: readonly [number, number] }>;
  /** A joint squad's members, by slug: each one's address opens the squad. */
  members?: readonly string[];
  last?: WaitingClub['last'];
  /** Its games so far this season, too few for a rank. */
  games?: number;
}

/** A state on the map: its box (left, top, right, bottom) and where its name goes, in map units (us-states.ts). */
export interface PageState {
  name: string;
  box: readonly [number, number, number, number];
  label: readonly [number, number];
}

/** What a page of rankings is made of. The data file with us-states.ts beside it is one, and so is what `unpack` gives. */
export interface PageRankings {
  clubs: readonly PageClub[];
  counts: Readonly<Record<RankingView, number>>;
  /** How many clubs last season's places are out of. */
  lastCounts: Readonly<Record<RankingView, number>>;
  minGames: number;
  championships: boolean;
  states: Readonly<Record<string, PageState>>;
}

/** Rank, the likely range's two ends, goals; 0 where the club has no place. */
type StandingTuple = readonly [rank: number, low: number, high: number, goals?: number] | 0;
export type ClubTuple = readonly [
  slug: string,
  name: string,
  short: string,
  find: readonly string[],
  state: string | null,
  place: string,
  at: readonly [number, number] | null,
  kinds: RankingsClub['kinds'],
  absent: RankingsClub['absent'],
  /** In the order of VIEWS. */
  views: readonly StandingTuple[],
  /** What few clubs have: a joint squad's, and a waiting club's. */
  few?: Pick<PageClub, 'also' | 'members' | 'last' | 'games'>,
];

/** What the page hands its client component: `PageRankings` with each club as a tuple, a third of the size. */
export interface RankingsData extends Omit<PageRankings, 'clubs'> {
  clubs: readonly ClubTuple[];
}

export function pack({ clubs, counts, lastCounts, minGames, championships, states }: PageRankings): RankingsData {
  return {
    counts,
    lastCounts,
    minGames,
    championships,
    states,
    clubs: clubs.map((c): ClubTuple => {
      const views = VIEWS.map((v): StandingTuple => {
        const s = c.views[v];
        if (!s) return 0;
        return s.goals === undefined ? [s.rank, ...s.range] : [s.rank, ...s.range, s.goals];
      });
      const club = [c.slug, c.name, c.short, c.find, c.state, c.place, c.at, c.kinds, c.absent, views] as const;
      const { members, last, games } = c;
      const also = c.also?.map(({ name, at: spot }) => ({ name, at: spot }));
      return also || members || last ? [...club, { also, members, last, games }] : club;
    }),
  };
}

export function unpack(data: RankingsData): PageRankings {
  return {
    ...data,
    clubs: data.clubs.map(([slug, name, short, find, state, place, spot, kinds, absent, standings, few]) => {
      const views: { [V in RankingView]?: PageStanding } = {};
      standings.forEach((s, i) => {
        if (s) views[VIEWS[i]!] = { rank: s[0], range: [s[1], s[2]], goals: s[3] };
      });
      return { slug, name, short, find, state, place, at: spot, kinds, absent, views, ...few };
    }),
  };
}

/** The club an address names, by its own slug or a member's of a joint squad; -1 for none. */
export function clubAt(clubs: readonly PageClub[], slug: string | null): number {
  const own = clubs.findIndex((c) => c.slug === slug);
  return own < 0 && slug !== null ? clubs.findIndex((c) => c.members?.includes(slug)) : own;
}

const isAge = (view: RankingView): view is RankingAge => view !== 'overall' && view !== 'hs';

/** The age groups a view is made of. */
const agesOf = (view: RankingView): readonly RankingAge[] => (isAge(view) ? [view] : view === 'hs' ? ['u16', 'u19'] : AGES);

export type RankingColumn = RankingAge | 'goals';

/** The columns at the right of a row: ranks by age group, or an age group's goals. */
export const columns = (view: RankingView): readonly RankingColumn[] => (isAge(view) ? ['goals'] : agesOf(view));

export const columnHead = (column: RankingColumn): string => (column === 'goals' ? 'Goals' : LABEL[column]);

/** '+3.5', '−0.4', '0.0': a rating in goals. Rounded first, so there is no '−0.0'. */
export function goals(rating: number): string {
  const figure = Math.abs(rating).toFixed(1);
  return figure === '0.0' ? figure : `${rating < 0 ? MINUS : '+'}${figure}`;
}

/** What a column says of a club, or null when it has no rank there. */
export function figure(c: PageClub, view: RankingView, column: RankingColumn): string | null {
  if (column !== 'goals') return c.views[column] ? String(c.views[column].rank) : null;
  const rating = c.views[view]?.goals;
  return rating === undefined ? null : goals(rating);
}

/** Where a waiting club stood last season: in the view, else at the view's age group it was best at, else nowhere in it. */
function lastPlace(last: NonNullable<PageClub['last']>, view: RankingView): [rank: number, view: RankingView] | null {
  if (last[view]) return [last[view], view];
  const best = agesOf(view).flatMap((age): Array<[number, RankingView]> => (last[age] ? [[last[age], age]] : []));
  return best.sort((a, b) => a[0] - b[0])[0] ?? null;
}

/** '29th last season', '52nd at U-14 last season': what a waiting club's row has where another has its figures. */
function lastWords(last: NonNullable<PageClub['last']>, view: RankingView): string {
  const place = lastPlace(last, view);
  if (!place) return `Not ranked ${at(view)} last season`;
  return `${ordinal(place[0])}${place[1] === view ? '' : ` ${at(place[1])}`} last season`;
}

/** The cells at the right of a row, one a column, null for no rank; a waiting club has one, in words. */
export const cells = (c: PageClub, view: RankingView): Array<string | null> =>
  c.last ? [lastWords(c.last, view)] : columns(view).map((column) => figure(c, view, column));

/** A likely range as the rows print it: '33–72', or '1' when both ends are the same. */
export const span = ([low, high]: readonly [number, number]): string => (low === high ? `${low}` : `${low}–${high}`);

/** Where a range's two ends and the place itself are on a line from first (0) to last (100), in percent. */
export function track({ rank, range }: PageStanding, count: number): [low: number, high: number, place: number] {
  const on = (place: number) => (count < 2 ? 0 : Number((((place - 1) / (count - 1)) * 100).toFixed(1)));
  return [on(range[0]), on(range[1]), on(rank)];
}

/**
 * The clubs of a view as indexes into `clubs`: those with a place, best first; the other clubs of this season, by name; and
 * those waiting, by last season's place.
 */
export interface RankingOrder {
  ranked: number[];
  rest: number[];
  waiting: number[];
}

/**
 * `state` (a postal code) and `q` (what is typed in "Find a club") each narrow the three lists; '' leaves them whole. A view
 * has the waiting clubs ranked last season at one of its age groups, and the open one (`sel`); a search looks through all.
 */
export function order({ clubs, states }: PageRankings, view: RankingView, { state = '', q = '', sel = -1 } = {}): RankingOrder {
  const kept = clubs.flatMap((c, i) => {
    if (state && c.state !== state) return [];
    return q && !findsClub(clubWords([c.name, ...c.find, c.place, c.state ? states[c.state]!.name : ''].join(' ')), q) ? [] : [i];
  });
  const rank = (i: number) => clubs[i]!.views[view]?.rank ?? 0;
  /** Below every place in the view, the clubs with a place only at one of its age groups. */
  const before = (i: number): number => {
    const place = lastPlace(clubs[i]!.last!, view);
    return place ? place[0] + (place[1] === view ? 0 : 1000) : 2000;
  };
  return {
    ranked: kept.filter(rank).sort((a, b) => rank(a) - rank(b)),
    rest: kept.filter((i) => !rank(i) && !clubs[i]!.last).sort((a, b) => compareNames(clubs[a]!.name, clubs[b]!.name)),
    waiting: kept.filter((i) => clubs[i]!.last && (q || i === sel || before(i) < 2000)).sort((a, b) => before(a) - before(b)),
  };
}

/** The labels beside a club's town, two at most: what sets its games apart, then the ages it has no rank at. */
export function tags(c: PageClub, view: RankingView): string[] {
  const out: string[] = c.kinds.map((k) => (k === 'indoor-only' ? 'Indoor only' : 'Indoor so far'));
  if (!isAge(view) && AGES.filter((a) => c.views[a]).length === 1) return [...out, 'One age group'];
  for (const age of agesOf(view)) {
    const why = c.absent[age];
    if (why) out.push(why === 'no-games' ? `No ${LABEL[age]} games` : `No ${LABEL[age]} rank yet`);
  }
  return out.slice(0, 2);
}

/** The same of a waiting club: why it has no place, and last season's at each age group, best first. */
function waitingStand(last: NonNullable<PageClub['last']>, games: number, { lastCounts, minGames }: PageRankings): [stand: string, more: string] {
  const ages = AGES.filter((age) => last[age]).sort((a, b) => last[a]! - last[b]!);
  return [
    `Not ranked yet this season: ${games === 0 ? 'no games so far' : `too few games so far, ${games} of the ${minGames} it needs`}.`,
    `Last season ${listWords(ages.map((age) => `${ordinal(last[age]!)} of ${lastCounts[age]} ${at(age)}`))}.`,
  ];
}

/** An open row's first line in two parts: where the club stands in the view, and in its state (or why it has no place). */
export function standing(c: PageClub, view: RankingView, page: PageRankings): [stand: string, more: string] {
  const { clubs, counts, championships, states } = page;
  if (c.last) return waitingStand(c.last, c.games ?? 0, page);
  const s = c.views[view];
  if (!s) {
    if (isAge(view)) return [`Not ranked ${at(view)}.`, c.absent[view] === 'no-games' ? `No ${LABEL[view]} games counted this season or last.` : ''];
    const first = view === 'overall' ? 'No overall place yet.' : 'No place at high school ages yet.';
    if (c.kinds.includes('indoor-only')) return [first, 'It has played only indoors, and a place needs an outdoor game.'];
    return [first, view === 'overall' ? 'A place needs two age groups.' : 'A place needs both U-16 and U-19.'];
  }
  const stand = `${ordinal(s.rank)} of ${counts[view]} ${at(view)}${championships ? '' : ' so far'}, most likely ${places(s.range)}.`;
  if (c.state === null) return [stand, ''];
  const home = clubs.flatMap((x) => (x.state === c.state && x.views[view] ? [x.views[view].rank] : []));
  const name = states[c.state]!.name;
  if (home.length === 1) return [stand, `The only ranked club in ${name}.`];
  return [stand, `${ordinal(home.filter((rank) => rank < s.rank).length + 1)} of ${home.length} in ${name}.`];
}

/** A row's figures as a sentence, for a screen reader: they are hidden from it, and its rank, name and town are not. */
export function sentence(c: PageClub, view: RankingView): string {
  if (c.last) return `${lastWords(c.last, view)}, not ranked yet this season.`;
  const s = c.views[view];
  if (isAge(view)) {
    if (!s) return 'Not ranked.';
    const figure = goals(s.goals ?? 0);
    const sign = figure.startsWith('+') ? 'plus ' : figure.startsWith(MINUS) ? 'minus ' : '';
    return `Likely ${places(s.range)}, ${sign}${figure.replace(/^\D/, '')} goals.`;
  }
  const ages = agesOf(view).map((a) => `${LABEL[a]} ${c.views[a] ? ordinal(c.views[a].rank) : 'not ranked'}`);
  return `${s ? `Likely ${places(s.range)}` : 'No place yet'}. ${ages.join(', ')}.`;
}

/** The heading over the clubs without a place in the view. */
export function restHeading(view: RankingView, n: number): string {
  const clubs = plural(n, 'club');
  if (view === 'overall') return `${clubs} with no overall place yet`;
  return view === 'hs' ? `${clubs} with no place at high school ages yet` : `${clubs} with no rank ${at(view)}`;
}

/** The heading over the waiting clubs, in every view. */
export const WAITING_HEADING = 'Ranked last season, not yet this season';

/**
 * The state's best waiting club, in a sentence for the map, when last season it stood above where every club of the state
 * ranked now does: at the view's own place, or overall by its best age group beside theirs. '' when none did.
 */
export function bestWaiting({ clubs }: PageRankings, view: RankingView, state: string): string {
  const home = clubs.filter((c) => c.state === state);
  const over = view === 'overall' ? AGES : [view];
  const now = Math.min(...home.flatMap((c) => over.flatMap((v) => c.views[v]?.rank ?? [])));
  const [best] = home
    .flatMap((c) => over.flatMap((v) => (c.last?.[v] ? [{ c, v, rank: c.last[v] }] : [])))
    .sort((a, b) => a.rank - b.rank);
  if (!best || best.rank >= now) return '';
  return `${best.c.name}, ${ordinal(best.rank)} ${at(best.v)} last season, have ${best.c.games ? 'too few games' : 'not played'} yet.`;
}

/** What a state's button in the tally adds to its name, for a screen reader: ', 19 clubs ranked'. */
export const tallyWords = (ranked: number): string => `, ${ranked === 0 ? 'no club' : plural(ranked, 'club')} ranked`;

/** The rank a row prints: the no-value dash for a club without a place. */
export const rankText = (c: PageClub, view: RankingView): string => String(c.views[view]?.rank ?? EM_DASH);
