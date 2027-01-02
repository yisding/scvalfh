import { compareNames } from '../../../../core/name-order';
import { MINUS } from '../../../../core/words';
import { clubWords, findsClub } from '../clubs/club-find';

/**
 * A ranked list beside a map, whatever it lists: the clubs of /rankings (rankings-view.ts, DESIGN §78) and the college teams
 * of /college-rankings (src/site/features/college/). The list (rankings-list.ts), the map (rankings-map.ts) and the frame
 * they stand in (RankingsFrame.tsx) know their entries by this file alone; what an entry's figures are, and every word about
 * them, is the kind's. Pure, and in the browser's first script.
 */

/** A place in a view. `goals` is an age group's alone. */
export interface PageStanding {
  rank: number;
  range: readonly [number, number];
  goals?: number;
}

/** One line of the list, and its dot on the map. `V` are the list's views: what it can be ranked by. */
export interface Entry<V extends string> {
  slug: string;
  name: string;
  /** Its name on the map. */
  short: string;
  /** Other words a search finds it by. */
  find: readonly string[];
  /** A state's or province's postal code; null when it is not known. */
  state: string | null;
  place: string;
  at: readonly [number, number] | null;
  views: { readonly [K in V]?: PageStanding };
  /** Other spots of the same entry: a name, and where. */
  also?: ReadonlyArray<{ name: string; at: readonly [number, number] }>;
  /** Slugs that open it beside its own. */
  members?: readonly string[];
  /** Last season's places, of one that has none in any view yet. No other entry has it. */
  was?: { readonly [K in V]?: number };
  /** The views that list it, where not all do. A search finds it in every view. */
  only?: readonly V[];
}

/** A state on the map: its box (left, top, right, bottom) and where its name goes, in map units (us-states.ts). */
export interface PageState {
  name: string;
  /** Of a province alone. */
  country?: string;
  box: readonly [number, number, number, number];
  label: readonly [number, number];
}

/** What a page of rankings is made of. */
export interface Page<V extends string, E extends Entry<V>> {
  clubs: readonly E[];
  counts: Readonly<Record<V, number>>;
  states: Readonly<Record<string, PageState>>;
}

/**
 * The entries of a view as indexes into the page's: those with a place, best first; the others, by name; and those waiting,
 * by last season's place.
 */
export interface RankingOrder {
  ranked: number[];
  rest: number[];
  waiting: number[];
  /** What Enter in the search opens: the nearest of them all (`nearness`), and of those as near the best placed. */
  best?: number;
}

/** What narrows a list: a state's postal code, what is typed in the search, and the open entry. */
export interface Narrowed {
  state?: string;
  q?: string;
  sel?: number;
}

/** What a list calls its entries and views, and how it reads one. `P` is its page. */
export interface RankingsKind<V extends string, E extends Entry<V>, P extends Page<V, E> = Page<V, E>> {
  /** In the switch's order; the page starts with the first. */
  views: readonly [V, ...V[]];
  /** What the address calls a view: `?age=u19`. */
  param: string;
  /** 'club': an entry, in words and in the address. */
  one: string;
  /** The whole map: in the state select, on the way back to it from a state, and in the status line. */
  everywhere: string;
  /** 'overall', 'at U-14': where a place is. */
  at: (view: V) => string;
  order: (page: P, view: V, narrowed?: Narrowed) => RankingOrder;
  /** The heads of the columns at the right of a row, and a row's own figures there; null for none. */
  columns: (view: V) => string[];
  cells: (entry: E, view: V) => Array<string | null>;
  /** The labels beside its town. */
  tags: (entry: E, view: V) => string[];
  /** The figures as a sentence, for a screen reader. */
  sentence: (entry: E, view: V) => string;
  /** An open row's first line, in two parts. */
  standing: (entry: E, view: V, page: P) => [stand: string, more: string];
  /** The heading over those without a place in the view. */
  restHeading: (view: V, n: number) => string;
}

/** Whether a view lists an entry. */
export const listedIn = <V extends string>({ only }: Pick<Entry<V>, 'only'>, view: V): boolean => !only || only.includes(view);

/** A state in the select, with how many entries the view lists there: 'Pennsylvania (38)'. */
export const stateOption = <V extends string>({ clubs, states }: Pick<Page<V, Entry<V>>, 'clubs' | 'states'>, view: V, code: string): string =>
  `${states[code]!.name} (${clubs.filter((c) => c.state === code && listedIn(c, view)).length})`;

/** The entry an address names, by its own slug or that of a member ranked with its joint squad; -1 for none. */
export function clubAt(clubs: readonly Entry<string>[], slug: string | null): number {
  const own = clubs.findIndex((c) => c.slug === slug);
  return own < 0 && slug !== null ? clubs.findIndex((c) => c.members?.includes(slug)) : own;
}

/** Words of a full name that the list leaves out: 'University of Maryland'. */
const LEFT_OUT = /\b(uni\w*|college|of|the|and|at)\b/g;

/** How near a search comes to an entry: 0 is its name or another of them, 1 a part of its name, 2 its town, state or conference. */
export function nearness({ name, short, find }: Pick<Entry<string>, 'name' | 'short' | 'find'>, q: string): number {
  return [name, short, ...find].some((n) => clubWords(n) === clubWords(q)) ? 0 : findsClub(clubWords(name), q) ? 1 : 2;
}

/**
 * A view's list. `state` and `q` each narrow its three parts; '' leaves them whole. A search has the nearest first, and where
 * nothing has every word of it, it goes without those a list of short names leaves out. `waits` is where a waiting entry goes
 * among the others of its kind, and below `shown` a view has it unasked: a search looks through all of them, and a state has
 * all of its own, or one with no other club would list nothing.
 */
export function orderOf<V extends string, E extends Entry<V>>(
  { clubs, states }: Pick<Page<V, E>, 'clubs' | 'states'>,
  view: V,
  { state = '', q = '', sel = -1 }: Narrowed = {},
  waits: (entry: E) => number = () => 0,
  shown = Infinity,
): RankingOrder {
  const having = (words: string) =>
    clubs.flatMap((c, i) => {
      if ((state && c.state !== state) || !(q || listedIn(c, view))) return [];
      return words && !findsClub(clubWords([c.name, ...c.find, c.place, c.state ? states[c.state]!.name : ''].join(' ')), words) ? [] : [i];
    });
  let kept = having(q);
  const less = clubWords(q).replace(LEFT_OUT, '').trim();
  if (less && !kept.length) kept = having((q = less));
  const near = clubs.map((c) => (q ? nearness(c, q) : 0));
  const rank = (i: number) => clubs[i]!.views[view]?.rank ?? Infinity;
  const before = (i: number) => (clubs[i]!.was ? waits(clubs[i]!) : -1);
  // Two without a place have no difference in rank (NaN), and the next of these decides.
  kept.sort((a, b) => near[a]! - near[b]! || rank(a) - rank(b) || before(a) - before(b) || compareNames(clubs[a]!.name, clubs[b]!.name));
  return {
    ranked: kept.filter((i) => rank(i) < Infinity),
    rest: kept.filter((i) => rank(i) === Infinity && before(i) < 0),
    waiting: kept.filter((i) => before(i) >= 0 && (q || state || i === sel || before(i) < shown)),
    best: kept[0],
  };
}

/** Whether an entry stands within another's likely places: what the list marks when that one is open, and the map draws solid. */
export const inRange = (s: PageStanding | undefined, range: PageStanding['range'] | undefined): boolean => !!s && !!range && s.rank >= range[0] && s.rank <= range[1];

/** A likely range as the rows print it: '33–72', or '1' when both ends are the same. */
export const span = ([low, high]: readonly [number, number]): string => (low === high ? `${low}` : `${low}–${high}`);

/** Where a range's two ends and the place itself are on a line from first (0) to last (100), in percent. */
export function track({ rank, range }: PageStanding, count: number): [low: number, high: number, place: number] {
  const on = (place: number) => (count < 2 ? 0 : Number((((place - 1) / (count - 1)) * 100).toFixed(1)));
  return [on(range[0]), on(range[1]), on(rank)];
}

/** The rank a row prints; '' for one without a place, which the stylesheet makes the no-value dash. */
export const rankText = <V extends string>(c: Pick<Entry<V>, 'views'>, view: V): string => String(c.views[view]?.rank ?? '');

/** A rating in goals against an average team's, named so that it is not read as goals scored. */
export const GOALS = 'Goals vs. average';

/** '+3.5', '−0.4', '0.0': a rating in goals. Rounded first, so there is no '−0.0'. */
export function goals(rating: number): string {
  const figure = Math.abs(rating).toFixed(1);
  return figure === '0.0' ? figure : `${rating < 0 ? MINUS : '+'}${figure}`;
}
