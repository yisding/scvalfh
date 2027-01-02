import { MINUS, ordinal, plural } from '../../../core/words';
import { DIVISIONS, DIVISION_LABEL, type Division } from '../../../domain/college-rating/divisions';
import type { CollegeRankings, CollegeTeam, CollegeView } from '../../../domain/college-rating/rankings-schema';
import { GOALS, goals, orderOf, type Entry, type Page, type PageStanding, type RankingsKind } from '../tournaments/rankings/listing';
import { places } from '../tournaments/rankings/map-words';

/**
 * The teams of /college-rankings (DESIGN §83) as a ranked list (src/site/features/tournaments/rankings/
 * listing.ts): all of them together, and each division's own. Pure, and in the browser's first script, so nothing here may
 * import what a client module may not (tests/architecture/client-boundary.test.ts).
 */

/** The switch's views, in its order. */
export const VIEWS: readonly [CollegeView, ...CollegeView[]] = ['overall', ...DIVISIONS];

/** A view's name on its button and in a table. */
export const LABEL: Readonly<Record<CollegeView, string>> = { overall: 'Overall', ...DIVISION_LABEL };

/** A team as the browser has it. Its division's view has `goals`. */
export interface PageTeam extends Entry<CollegeView> {
  division: Division;
  conference: string | null;
  elo: number;
}

/** What the page is made of: `pack` and `unpack` make it of the data file, on the server and in the browser alike. */
export interface PageColleges extends Page<CollegeView, PageTeam> {
  complete: boolean;
  minGames: number;
}

/** Rank and the likely range's two ends; 0 where the team has no place. */
type Placed = readonly [rank: number, low: number, high: number] | 0;
type TeamTuple = readonly [
  slug: string,
  name: string,
  short: string,
  find: readonly string[],
  state: string,
  place: string,
  at: readonly [number, number],
  division: Division,
  conference: string | null,
  elo: number,
  overall: Placed,
  own: Placed,
  goals: number,
];

/** What the page hands its client component: `PageColleges` with each team as a tuple, a third of the size. */
export interface CollegeData extends Pick<PageColleges, 'counts' | 'states' | 'complete' | 'minGames'> {
  teams: readonly TeamTuple[];
}

const placed = (s: CollegeTeam['views'][CollegeView]): Placed => (s ? [s.rank, ...s.range] : 0);

export function pack({ teams, counts, complete, minGames }: Pick<CollegeRankings, 'teams' | 'counts' | 'complete' | 'minGames'>, states: PageColleges['states']): CollegeData {
  return {
    counts,
    states,
    complete,
    minGames,
    teams: teams.map((t): TeamTuple => [t.slug, t.name, t.short, t.find, t.state, t.place, t.at, t.division, t.conference, t.elo, placed(t.views.overall), placed(t.views[t.division]), t.goals]),
  };
}

export function unpack({ teams, ...data }: CollegeData): PageColleges {
  const standing = (p: Exclude<Placed, 0>): PageStanding => ({ rank: p[0], range: [p[1], p[2]] });
  return {
    ...data,
    clubs: teams.map(([slug, name, short, find, state, place, at, division, conference, elo, overall, own, rating]) => ({
      slug,
      name,
      short,
      find: conference ? [...find, conference] : find,
      state,
      place,
      at,
      division,
      conference,
      elo,
      views: { ...(overall && { overall: standing(overall) }), ...(own && { [division]: { ...standing(own), goals: rating } }) },
      only: ['overall', division],
    })),
  };
}

/** A rating as the page prints it: a few are below zero. */
export const eloText = (elo: number): string => String(elo).replace('-', MINUS);

/** 'overall', 'in D-I'. */
export const at = (view: CollegeView): string => (view === 'overall' ? 'overall' : `in ${LABEL[view]}`);

const order: RankingsKind<CollegeView, PageTeam, PageColleges>['order'] = (page, view, narrowed) => orderOf(page, view, narrowed);

/** The figures at the right of a row; none for a team without a place in the view. */
function cells(t: PageTeam, view: CollegeView): Array<string | null> {
  const s = t.views[view];
  return [view === 'overall' ? LABEL[t.division] : s ? goals(s.goals!) : null, s ? eloText(t.elo) : null];
}

/** The label beside a team's town: its conference, and its division where a search found it from another's list. */
const tags = (t: PageTeam, view: CollegeView): string[] => [...(view === 'overall' || view === t.division ? [] : [LABEL[t.division]]), ...(t.conference ? [t.conference] : [])];

/** An open row's first line in two parts: where the team stands in the view, and in its state (or why it has no place). */
function standing(t: PageTeam, view: CollegeView, page: PageColleges): [stand: string, more: string] {
  const s = t.views[view];
  if (!s) return [`Not ranked ${at(view)}.`, view === 'overall' || view === t.division ? `It takes ${plural(page.minGames, 'game')} in a season.` : ''];
  const home = order(page, view, { state: t.state! }).ranked;
  const name = page.states[t.state!]!.name;
  return [
    `${ordinal(s.rank)} of ${page.counts[view]} ${at(view)}${page.complete ? '' : ' so far'}, most likely ${places(s.range)}.`,
    home.length === 1 ? `The only one ranked in ${name}.` : `${ordinal(home.indexOf(page.clubs.indexOf(t)) + 1)} of ${home.length} in ${name}.`,
  ];
}

/** A row's figures as a sentence, for a screen reader: they are hidden from it, and its rank, name and town are not. */
function sentence(t: PageTeam, view: CollegeView): string {
  const s = t.views[view];
  if (!s) return `${LABEL[t.division]}, not ranked.`;
  const figure = view === 'overall' ? LABEL[t.division] : `${goals(s.goals!)} goals`;
  return `Likely ${places(s.range)}. ${figure}, Elo ${eloText(t.elo)}.`.replace('+', 'plus ').replaceAll(MINUS, 'minus ');
}

/** The teams as the list, the map and the frame take them. */
export const COLLEGES: RankingsKind<CollegeView, PageTeam, PageColleges> = {
  views: VIEWS,
  param: 'division',
  one: 'team',
  // The header's own search is for high school teams.
  everywhere: 'All states',
  at,
  order,
  columns: (view) => [view === 'overall' ? 'Division' : GOALS, 'Elo'],
  cells,
  tags,
  sentence,
  standing,
  restHeading: (view, n) => `${plural(n, 'team')} not ranked ${at(view)}`,
};
