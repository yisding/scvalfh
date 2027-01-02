import { ordinal, plural } from '../../../../core/words';
import type { Entry, Page, RankingsKind } from './listing';
import { isAge, places } from './map-words';

/**
 * What the map beside a ranked list says (DESIGN §78): a headline and one line under it, for the country, a state and the
 * open club, in the words of the list's kind (listing.ts). Pure, and loaded with the map.
 */

/** Headline, line. An empty line prints nothing. */
export type MapWords = [big: string, hint: string];

/** 'likely 33rd to 72nd'. */
export const likely = (range: readonly [number, number]): string => `likely ${places(range)}`;

export interface Country<V extends string> {
  view: V;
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

/** What a state's button in the tally adds to its name, for a screen reader: ', 19 clubs ranked'. */
export const tallyWords = (ranked: number, one: string): string => `, ${ranked === 0 ? `no ${one}` : plural(ranked, one)} ranked`;

/** A state that has nothing of the list. */
export const noneIn = (state: string, one: string): string => `No ranked ${one} in ${state}`;

/** The sentences that go by what the list calls its entries and views. */
export function mapWords<V extends string, E extends Entry<V>>({ one, at, views }: Pick<RankingsKind<V, E>, 'one' | 'at' | 'views'>) {
  /** The whole country: where the clubs down to the last row on the screen are. */
  function nationalWords({ view, seen, provinces, all, moved, wide, rest }: Country<V>): MapWords {
    if (rest > 0) {
      const more = `${rest} more ${rest === 1 ? 'has' : 'have'}`;
      if (!isAge(view)) return [`${plural(all, `${one} has`, `${one}s have`)} a place ${at(view)}`, `${more} none yet`];
      return [`${plural(all, `${one} is`, `${one}s are`)} ranked ${at(view)}`, `${more} no rank there`];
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
   * the list has of it, those ranked last season alone too. `noneIn` is for a state with none in any view.
   */
  function stateLine(view: V, ranked: number, rest: number, best: number): string {
    if (ranked === 0) return rest ? `${plural(rest, one)}, ${rest === 1 ? 'not' : 'none'} ranked ${at(view)}` : `No ${one} ${at(view)}`;
    return `${plural(ranked, one)} ranked ${at(view)}, ${ranked === 1 ? '' : 'best '}${ordinal(best)}`;
  }

  /**
   * A state's best waiting club, after its line, when last season it stood above where every club of the state ranked now
   * does: at the view's own place, or overall by its best age group beside theirs. '' when none did.
   */
  function bestWaiting({ clubs }: Pick<Page<V, E>, 'clubs'>, view: V, state: string): string {
    const home = clubs.filter((c) => c.state === state);
    const over = view === 'overall' ? views.filter(isAge) : [view];
    const now = Math.min(...home.flatMap((c) => over.flatMap((v) => c.views[v]?.rank ?? [])));
    const [best] = home
      .flatMap((c) => over.flatMap((v) => (c.was?.[v] ? [{ c, v, rank: c.was[v] }] : [])))
      .sort((a, b) => a.rank - b.rank);
    if (!best || best.rank >= now) return '';
    return `${best.c.name}, ${ordinal(best.rank)} ${at(best.v)} last season, are not ranked yet.`;
  }

  /**
   * The open club. `others` says how the map draws the rest of its likely range: with their numbers, as solid dots, or
   * (null) not at all.
   */
  function clubWords(
    view: V,
    name: string,
    standing: { rank: number; range: readonly [number, number] } | null,
    others: 'numbers' | 'dots' | null,
  ): MapWords {
    if (standing === null) return [name, `Not ranked ${at(view)}`];
    const line = `${ordinal(standing.rank)} ${at(view)}, ${likely(standing.range)}`;
    if (others === null) return [name, line];
    return [name, `${line}. Others in that range are ${others === 'numbers' ? 'numbered' : 'solid dots'}.`];
  }

  return { nationalWords, stateLine, bestWaiting, clubWords };
}
