import { ordinal, plural } from '../../../../core/words';
import type { RankingView } from '../../../../domain/club-rating/rankings-schema';
import { at, places } from './map-words';
import { AGES, type PageRankings } from './rankings-view';

/**
 * What the map on /rankings says (DESIGN §78): a headline and one line under it, for the country, a state and the open
 * club. Pure, and loaded with the map.
 */

/** Headline, line. An empty line prints nothing. */
export type MapWords = [big: string, hint: string];

/** Overall and HS ages place a club from several age groups; the other views rank it at one. */
const placed = (view: RankingView): boolean => view === 'overall' || view === 'hs';

/** 'likely 33rd to 72nd'. */
export const likely = (range: readonly [number, number]): string => `likely ${places(range)}`;

export interface Country {
  view: RankingView;
  /** The state's name of each ranked club down to the last row on the screen, best first; '' when it is not known. */
  seen: readonly string[];
  /** Which of those names are provinces. */
  provinces: ReadonlySet<string>;
  /** How many clubs are ranked in the view. */
  all: number;
  /** The list has been scrolled. */
  moved: boolean;
  /** The desktop's layout: the map stands beside the list. On a phone the words lie on it, and stop short of New England. */
  wide: boolean;
  /** Only clubs without a place are on the screen: how many of them the list has. 0 otherwise. */
  rest: number;
}

/** The whole country: where the clubs down to the last row on the screen are. */
export function nationalWords({ view, seen, provinces, all, moved, wide, rest }: Country): MapWords {
  if (rest > 0) {
    const one = rest === 1;
    if (placed(view)) return [`${plural(all, 'club has', 'clubs have')} a place ${at(view)}`, `${rest} more ${one ? 'does' : 'do'} not yet`];
    return [`${plural(all, 'club is', 'clubs are')} ranked ${at(view)}`, `${rest} more ${one ? 'has' : 'have'} no rank there`];
  }
  const by = new Map<string, number>();
  for (const s of seen) if (s) by.set(s, (by.get(s) ?? 0) + 1);
  const n = seen.length;
  const top = n >= all ? `All ${all}` : `The top ${n}`;
  const from = seen.includes('') ? `${wide ? ' come from' : ':'} at least` : ' come from';
  const abroad = [...by.keys()].filter((s) => provinces.has(s)).length;
  const homes = [(by.size > abroad || abroad === 0) && plural(by.size - abroad, 'state'), abroad > 0 && plural(abroad, 'province')].filter(Boolean).join(' and ');
  const big = n < 2 ? (seen[0] ? `No. 1 is in ${seen[0]}` : 'No. 1') : `${top}${from} ${homes}`;
  // A state with one club is only one of several.
  if (moved) return [big, [...by].filter(([, c]) => c > 1).sort((a, b) => b[1] - a[1]).slice(0, wide ? 3 : 2).map(([s, c]) => `${s} ${c}`).join(', ')];
  if (view === 'hs') return [big, 'U-16 and U-19 only, counted the same'];
  return [big, `Scroll the list and the map fills in${wide ? '. Press a state to go there.' : ''}`];
}

/**
 * A state's clubs in the view: '20 clubs ranked at U-19, best 6th'. `best` is the first one's rank, `rest` how many others
 * the list has of it, those ranked last season alone too.
 */
export function stateLine(view: RankingView, ranked: number, rest: number, best: number): string {
  if (ranked + rest === 0) return `None ranked ${at(view)} yet`;
  if (ranked === 0) return `${plural(rest, 'club')}, ${rest === 1 ? 'not' : 'none'} ranked ${at(view)}`;
  return `${plural(ranked, 'club')} ranked ${at(view)}, ${ranked === 1 ? '' : 'best '}${ordinal(best)}`;
}

/**
 * A state's best waiting club, after its line, when last season it stood above where every club of the state ranked now
 * does: at the view's own place, or overall by its best age group beside theirs. '' when none did.
 */
export function bestWaiting({ clubs }: Pick<PageRankings, 'clubs'>, view: RankingView, state: string): string {
  const home = clubs.filter((c) => c.state === state);
  const over = view === 'overall' ? AGES : [view];
  const now = Math.min(...home.flatMap((c) => over.flatMap((v) => c.views[v]?.rank ?? [])));
  const [best] = home
    .flatMap((c) => over.flatMap((v) => (c.last?.[v] ? [{ c, v, rank: c.last[v] }] : [])))
    .sort((a, b) => a.rank - b.rank);
  if (!best || best.rank >= now) return '';
  return `${best.c.name}, ${ordinal(best.rank)} ${at(best.v)} last season, are not ranked yet.`;
}

/** What a state's button in the tally adds to its name, for a screen reader: ', 19 clubs ranked'. */
export const tallyWords = (ranked: number): string => `, ${ranked === 0 ? 'no club' : plural(ranked, 'club')} ranked`;

/** A state that has no club of the list. */
export const noClub = (state: string): string => `No ranked club in ${state}`;

/**
 * The open club. `others` says how the map draws the rest of its likely range: with their numbers, as solid dots, or
 * (null) not at all.
 */
export function clubWords(
  view: RankingView,
  name: string,
  standing: { rank: number; range: readonly [number, number] } | null,
  others: 'numbers' | 'dots' | null,
): MapWords {
  if (standing === null) return [name, `Not ranked ${at(view)}`];
  const line = `${ordinal(standing.rank)} ${at(view)}, ${likely(standing.range)}`;
  if (others === null) return [name, line];
  return [name, `${line}. The ${others === 'numbers' ? 'numbered clubs' : 'solid dots'} are the others in that range.`];
}
