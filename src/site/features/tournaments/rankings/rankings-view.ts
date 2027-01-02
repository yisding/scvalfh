import { MINUS, ordinal, plural } from '../../../../core/words';
import type { RankingView, RankingsClub } from '../../../../domain/club-rating/rankings-schema';
import { GOALS, goals, orderOf, type Entry, type Narrowed, type Page, type PageStanding, type RankingOrder, type RankingsKind } from './listing';
import { EVERYWHERE, LABEL, at, isAge, places, type RankingAge } from './map-words';

/**
 * The clubs of /rankings (DESIGN §78) as a ranked list (listing.ts): their order, their figures and the words in them, for
 * each of the page's five views. Pure. The server writes the Overall list with it (RankingsPage.tsx, RankingRow.tsx) and the
 * browser rewrites the same rows for the other views, so nothing here may import what a client module may not
 * (tests/architecture/client-boundary.test.ts).
 */

/** The switch's views, in its order. */
export const VIEWS: readonly [RankingView, ...RankingView[]] = ['overall', 'hs', 'u14', 'u16', 'u19'];
export const AGES: readonly RankingAge[] = ['u14', 'u16', 'u19'];

/**
 * A club as the browser has it: the data file's club without what only an open row says, which the server writes. One that
 * is waiting (ranked last season, at no age group yet in this one) has `was` and no place in any view. `also` are a joint
 * squad's other towns, and `members` the clubs ranked as one line with their squad.
 */
export type PageClub = Entry<RankingView> & Pick<RankingsClub, 'kinds' | 'absent'>;

/** What the page is made of: RankingsPage.tsx makes it of the data file and us-states.ts, and `unpack` gives it back. */
export interface PageRankings extends Page<RankingView, PageClub> {
  championships: boolean;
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
  few?: Pick<PageClub, 'also' | 'members' | 'was'>,
];

/** What the page hands its client component: `PageRankings` with each club as a tuple, a third of the size. */
export interface RankingsData extends Omit<PageRankings, 'clubs'> {
  clubs: readonly ClubTuple[];
}

export function pack({ clubs, counts, championships, states }: PageRankings): RankingsData {
  return {
    counts,
    championships,
    states,
    clubs: clubs.map((c): ClubTuple => {
      const views = VIEWS.map((v): StandingTuple => {
        const s = c.views[v];
        if (!s) return 0;
        return s.goals === undefined ? [s.rank, ...s.range] : [s.rank, ...s.range, s.goals];
      });
      const club = [c.slug, c.name, c.short, c.find, c.state, c.place, c.at, c.kinds, c.absent, views] as const;
      const { members, was } = c;
      const also = c.also?.map(({ name, at: spot }) => ({ name, at: spot }));
      return also || members || was ? [...club, { also, members, was }] : club;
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

/** The age groups a view is made of. */
const agesOf = (view: RankingView): readonly RankingAge[] => (isAge(view) ? [view] : view === 'hs' ? ['u16', 'u19'] : AGES);

/** The heads of the columns at the right of a row: its ranks by age group, or an age group's goals. */
export const columns = (view: RankingView): string[] => (isAge(view) ? [GOALS] : agesOf(view).map((age) => LABEL[age]));

/** Where a waiting club stood last season: in the view, else at the view's age group it was best at, else nowhere in it. */
function lastPlace(last: NonNullable<PageClub['was']>, view: RankingView): [rank: number, view: RankingView] | null {
  if (last[view]) return [last[view], view];
  const best = agesOf(view).flatMap((age): Array<[number, RankingView]> => (last[age] ? [[last[age], age]] : []));
  return best.sort((a, b) => a[0] - b[0])[0] ?? null;
}

/**
 * '29th last season', '52nd at U-14 last season': what a waiting club's row has where another has its figures. With an
 * age group it is two lines and breaks before "last season": left to the browser, it breaks inside "U-14".
 */
function lastWords(last: NonNullable<PageClub['was']>, view: RankingView): string {
  const place = lastPlace(last, view);
  if (!place) return `Not ranked ${at(view)}\nlast season`;
  return `${ordinal(place[0])}${place[1] === view ? ' ' : ` ${at(place[1])}\n`}last season`;
}

/** The cells at the right of a row, one a column, null for no rank; a waiting club has one, in words. */
export function cells(c: PageClub, view: RankingView): Array<string | null> {
  if (c.was) return [lastWords(c.was, view)];
  return agesOf(view).map((age) => {
    const s = c.views[age];
    if (!s) return null;
    return isAge(view) ? goals(s.goals ?? 0) : String(s.rank);
  });
}

/**
 * The clubs of a view. It has the waiting clubs ranked last season at one of its age groups, and the open one: below every
 * place in the view come the clubs with a place only at one of its age groups.
 */
export function order(page: Pick<PageRankings, 'clubs' | 'states'>, view: RankingView, narrowed?: Narrowed): RankingOrder {
  const waits = (c: PageClub): number => {
    const place = lastPlace(c.was!, view);
    return place ? place[0] + (place[1] === view ? 0 : 1000) : 2000;
  };
  return orderOf(page, view, narrowed, waits, 2000);
}

/** The labels beside a club's town, two at most: what sets its games apart, then the ages it has no rank at. */
export function tags(c: PageClub, view: RankingView): string[] {
  const out: string[] = c.kinds.map((k) => (k === 'indoor-only' ? 'Indoor only lately' : 'Indoor so far'));
  if (!isAge(view) && AGES.filter((a) => c.views[a]).length === 1) return [...out, 'One age group'];
  for (const age of agesOf(view)) {
    const why = c.absent[age];
    if (why) out.push(`No ${LABEL[age]} ${why === 'no-games' ? 'games' : 'rank yet'}`);
  }
  return out.slice(0, 2);
}

/**
 * An open row's first line in two parts: where the club stands in the view, and in its state (or why it has no place). A
 * waiting club's is the same in every view (rankings-notes.ts waitingStand).
 */
export function standing(c: PageClub, view: RankingView, page: PageRankings): [stand: string, more: string] {
  const s = c.views[view];
  if (!s) {
    if (isAge(view)) return [`Not ranked ${at(view)}.`, c.absent[view] === 'no-games' ? `No ${LABEL[view]} games counted this season or last.` : ''];
    const first = view === 'overall' ? 'No overall place yet.' : 'No place at high school ages yet.';
    if (c.kinds.includes('indoor-only')) return [first, 'All its games this season and last were indoors, and a place needs one outdoors.'];
    return [first, `It takes a rank at ${view === 'overall' ? 'two age groups' : 'both U-16 and U-19'}.`];
  }
  const stand = `${ordinal(s.rank)} of ${page.counts[view]} ${at(view)}${page.championships ? '' : ' so far'}, most likely ${places(s.range)}.`;
  if (c.state === null) return [stand, ''];
  const home = order(page, view, { state: c.state }).ranked;
  const name = page.states[c.state]!.name;
  return [stand, home.length === 1 ? `The only one ranked in ${name}.` : `${ordinal(home.indexOf(page.clubs.indexOf(c)) + 1)} of ${home.length} in ${name}.`];
}

/** A row's figures as a sentence, for a screen reader: they are hidden from it, and its rank, name and town are not. */
export function sentence(c: PageClub, view: RankingView): string {
  if (c.was) return `${lastWords(c.was, view)}, not ranked yet this season.`;
  const s = c.views[view];
  if (isAge(view)) {
    if (!s) return 'Not ranked.';
    return `Likely ${places(s.range)}, ${goals(s.goals ?? 0).replace('+', 'plus ').replace(MINUS, 'minus ')} goals.`;
  }
  const ages = agesOf(view).map((a) => `${LABEL[a]} ${c.views[a] ? ordinal(c.views[a].rank) : 'not ranked'}`);
  return `${s ? `Likely ${places(s.range)}` : 'No place yet'}. ${ages.join(', ')}.`;
}

/** The heading over the clubs without a place in the view. */
export function restHeading(view: RankingView, n: number): string {
  const place = view === 'overall' ? 'overall place yet' : view === 'hs' ? `place ${at(view)} yet` : `rank ${at(view)}`;
  return `${plural(n, 'club')} with no ${place}`;
}

/** The heading over the waiting clubs, in every view. */
export const WAITING_HEADING = 'Ranked last season, not yet this season';

/** The clubs as the list, the map and the frame take them. */
export const CLUBS: RankingsKind<RankingView, PageClub, PageRankings> = {
  views: VIEWS,
  param: 'age',
  one: 'club',
  everywhere: EVERYWHERE,
  at,
  order,
  columns,
  cells,
  tags,
  sentence,
  standing,
  restHeading,
};
