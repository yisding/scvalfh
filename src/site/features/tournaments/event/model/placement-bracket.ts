/**
 * A division's placement games as TourneyMachine draws them, in columns by source pool. A placement game is never
 * called a championship: the feed does not say which one is, so each is named by the places it draws on (`finalLabel`).
 * Held by tests/site/features/tournaments/{event-model,winterescape-pages}.test.ts.
 */
import { listWords, ordinal } from '../../../../../core/words';
import type { FestivalGame } from '../../../../../domain/tournaments/event-file-schema';
import type { FestivalEventInfo } from '../../../../../domain/tournaments/live-events';
import { placementNouns } from '../../../../../domain/tournaments/live-events';
import { whenET } from '../event-time';
import type { EventModel } from './event-model';
import { fieldName, gameAnchor } from './event-model';
import { push } from './push';
import { SHOOTOUT_WORDS, fedLabel, isShootoutTie, sidesOf } from './sides';
import type { SideModel } from './sides';

/**
 * What a Saturday game decides, from the places it draws on (there is no knockout
 * bracket, only finals between teams that finished in the same place in paired pools, or between neighbouring
 * places of a single pool): the same place of two pools → '1st-place final', '2nd-place final'; 1st v 2nd of one
 * pool → 'Final: 1st v 2nd'; any other pair → '3rd v 4th'.
 */
export function finalLabel(game: Pick<FestivalGame, 'sides'>, word: FestivalEventInfo['placementWord'] = 'finals'): string {
  const [a, b] = game.sides.map((s) => s.source?.place ?? 0);
  // The Winter Escape's 7v7 placement games (DESIGN §54): no source calls one a final, so each says only who meets:
  // '1st v 4th', 'Winners of B1 and B2', '1st v U12 5th Place' (a side TourneyMachine describes in words alone).
  if (word === 'placement') {
    const [fa, fb] = game.sides.map((s) => s.from);
    if (fa && fb) {
      if (fa.outcome === fb.outcome) return `${fa.outcome === 'winner' ? 'Winners' : 'Losers'} of ${fa.game} and ${fb.game}`;
      return `${fedLabel(fa)} v ${fedLabel(fb)}`;
    }
    const words = game.sides.map((s) => (s.source ? ordinal(s.source.place) : s.from ? fedLabel(s.from) : s.labelOnly ? s.label : null));
    return words[0] && words[1] ? `${words[0]} v ${words[1]}` : 'Placement game';
  }
  // The NITQ's crossovers (DESIGN §49) pair 1st v 1st, 2nd v 3rd, 3rd v 2nd and 4th v 4th: no place is a final, so
  // each says only which places meet, in the sides' order ('2nd v 3rd crossover').
  if (word === 'crossovers') return a && b ? `${ordinal(a)} v ${ordinal(b)} crossover` : 'Crossover';
  if (!a || !b) return 'Final';
  if (a === b) return `${ordinal(a)}-place final`;
  const [lo, hi] = a < b ? [a, b] : [b, a];
  return lo === 1 && hi === 2 ? 'Final: 1st v 2nd' : `${ordinal(lo)} v ${ordinal(hi)}`;
}

export interface PlacementGameModel {
  key: number;
  number: string;
  /** 'game-b3'. */
  anchor: string;
  status: FestivalGame['status'];
  /** 'Sat Nov 28, 9:00 AM ET'. */
  when: string;
  field: string;
  sides: [SideModel, SideModel];
  /** '1st-place final', 'Final: 1st v 2nd' (finalLabel). */
  label: string;
  /** 'Shoot-out, result not posted' for a level final. Never "Live": the box says that from `status`. */
  note: string | null;
}

export function placementGame(m: EventModel, game: FestivalGame): PlacementGameModel {
  return {
    key: game.key,
    number: game.number,
    anchor: gameAnchor(game.number),
    status: game.status,
    when: whenET(game.startUtc),
    field: fieldName(m, game.fieldId),
    sides: sidesOf(m, game),
    label: finalLabel(game, m.event.placementWord),
    note: isShootoutTie(m, game) ? SHOOTOUT_WORDS : null,
  };
}

export interface BracketColumnModel {
  key: number;
  /** 'Pool R v Pool S' (finals between the two pools' same places), 'Pool A' (finals within one pool). */
  title: string;
  /** The pools the column's finals draw on, in the division's order. */
  pools: string[];
  /** At a qualifier, whether its games decide who goes on. */
  decides?: boolean;
  games: PlacementGameModel[];
}

/**
 * A column's title from its games' source pools: two pools → 'Pool R v Pool S'; one → 'Pool A'; more → 'Pool R, S and
 * T'. `paired` false: no game of the column pairs two pools (the Winter Escape U12's, each pool playing among itself),
 * so two pools read 'Pools A and B', never 'v'.
 */
export function columnTitle(poolNames: readonly string[], paired = true): string {
  if (poolNames.length === 2 && paired) return `${poolNames[0]} v ${poolNames[1]}`;
  if (poolNames.length === 1) return poolNames[0]!;
  if (poolNames.length === 2 && poolNames.every((n) => n.startsWith('Pool '))) return `Pools ${poolNames.map((n) => n.slice('Pool '.length)).join(' and ')}`;
  if (poolNames.every((n) => n.startsWith('Pool '))) return `Pool ${listWords(poolNames.map((n) => n.slice('Pool '.length)))}`;
  return listWords(poolNames);
}

/**
 * The pools a placement game draws on: its sides' own, or, for a side fed by another placement game, that game's
 * (followed back to pool places; a game is never asked for twice).
 */
export function sourcePools(m: EventModel, game: FestivalGame, seen: ReadonlySet<number> = new Set()): string[] {
  if (seen.has(game.key)) return [];
  const next = new Set([...seen, game.key]);
  return game.sides.flatMap((s) => {
    if (s.source) return [s.source.poolId];
    const feeder = s.from ? m.placementByNumber.get(`${game.divisionKey}/${s.from.game}`) : undefined;
    return feeder ? sourcePools(m, feeder, next) : [];
  });
}

/** A division's placement games as TourneyMachine draws them: columns left to right, rows top to bottom. */
export function bracketColumns(m: EventModel, divisionKey: number): BracketColumnModel[] {
  const division = m.divisionByKey.get(divisionKey)!;
  const games = [...(m.placementOfDivision.get(divisionKey) ?? [])];
  const columns = new Map<number, FestivalGame[]>();
  for (const g of games) push(columns, g.layout?.column ?? 0, g);
  const poolOrder = division.pools.map((p) => p.id);
  return [...columns.entries()]
    .sort((a, b) => a[0] - b[0])
    .map(([column, list]) => {
      list.sort((a, b) => (a.layout?.row ?? 0) - (b.layout?.row ?? 0) || a.startUtc.localeCompare(b.startUtc) || a.key - b.key);
      const pools = [...new Set(list.flatMap((g) => sourcePools(m, g)))].sort((a, b) => poolOrder.indexOf(a) - poolOrder.indexOf(b));
      const paired = list.some((g) => {
        const [a, b] = g.sides.map((s) => s.source?.poolId);
        return a !== undefined && b !== undefined && a !== b;
      });
      return {
        key: column,
        title: columnTitle(pools.map((id) => m.poolById.get(id)!.name), paired) || placementNouns(m.event).title,
        pools: pools.map((id) => m.poolById.get(id)!.name),
        games: list.map((g) => placementGame(m, g)),
      };
    });
}

/**
 * A qualifier's crossovers in columns by what they decide (DESIGN §74.4): the games between pool winners, both sides of
 * which have already qualified; the 2nd v 3rd games, whose winners do; and the rest. Within one, in the drawing's order.
 * `known` is whether that is what they decide there (../qualify-view.ts readsTwelve): where it is not, the places alone.
 */
export function crossoverColumns(m: EventModel, divisionKey: number, known = true): BracketColumnModel[] {
  const games = bracketColumns(m, divisionKey).flatMap((c) => c.games.map((game) => ({ game, pools: c.pools })));
  const source = new Map((m.placementOfDivision.get(divisionKey) ?? []).map((g) => [g.key, g.sides.map((s) => s.source?.place ?? 0).sort((a, b) => a - b)]));
  const title = ([a, b]: readonly number[]): string =>
    known && a === 1 && b === 1 ? '1st v 1st · both already qualified' : known && a === 2 && b === 3 ? '2nd v 3rd · winner qualifies' : a && b ? `${ordinal(a)} v ${ordinal(b)}` : 'Other crossovers';
  const columns = new Map<string, typeof games>();
  for (const g of games) push(columns, title(source.get(g.game.key)!), g);
  const decides = (t: string) => t.startsWith('2nd v 3rd');
  const rank = (t: string) => (t.startsWith('1st v 1st') ? 0 : decides(t) ? 1 : 2);
  return [...columns]
    .sort((a, b) => rank(a[0]) - rank(b[0]))
    .map(([name, list], i) => ({ key: i, title: name, decides: known && decides(name), pools: [...new Set(list.flatMap((g) => g.pools))], games: list.map((g) => g.game) }));
}
