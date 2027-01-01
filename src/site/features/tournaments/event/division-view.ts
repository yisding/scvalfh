import { listWords, plural } from '../../../../core/words';
import type { FestivalDivision } from '../../../../domain/tournaments/event-file-schema';
import { bracketColumns, crossoverColumns, finalLabel, sourcePools, type BracketColumnModel } from './model/placement-bracket';
import { byDayAndSlot, finalsOf, gameRow, type DayModel, type GameRowModel } from './model/game-rows';
import { poolTable, type PoolTableModel } from './model/pools';
import { divisionWords } from '../archive/division-words';
import { type EventModel } from './model/event-model';
import { qualifyOf, readsTwelve } from './qualify-view';

/**
 * An event's division page (DESIGN §35 §6): one division's pools in TourneyMachine's order, its placement
 * games drawn as TourneyMachine lays them out, and its schedule by day and time slot.
 */
export interface DivisionViewModel {
  slug: string;
  /** 'U19 Girls 11v11'. */
  name: string;
  /** 'U19'. */
  short: string;
  /** '11v11 · 55-minute games', '32 teams', '6 pools', '24 of 80 games final'. */
  facts: string[];
  teams: number;
  finals: number;
  games: number;
  pools: PoolTableModel[];
  /** Null for a division with no placement games (pool play is the whole event). */
  bracket: BracketColumnModel[] | null;
  /** Whether a placement game has been played: the page then leads with them, not with the pools. */
  bracketPlayed: boolean;
  /** At a qualifier, the teams that have qualified, by slug: marked where a crossover decides it. */
  through: ReadonlySet<string>;
  /**
   * What the finals are, in a sentence or two from the pairings, which says first that there is no
   * knockout bracket: "No knockout bracket: on Saturday each team plays the team that finished in the same place in
   * the paired pool (Pool R v Pool S, Pool T v Pool U). Pools P and Q have no finals."
   */
  finalsSummary: string | null;
  /** For a division with no finals: "No finals in this division: each pool’s table winner is its champion." */
  poolsOnlyNote: string | null;
  bracketUrl: string | null;
  days: DayModel<GameRowModel>[];
}

export function buildDivisionView(slug: string, m: EventModel): DivisionViewModel | null {
  const division = m.divisionBySlug.get(slug);
  if (!division) return null;
  const games = m.file.games.filter((g) => g.divisionKey === division.key);
  const teams = m.file.teams.filter((t) => t.divisionKey === division.key).length;
  const finals = finalsOf(games);
  const crossovers = m.event.placementWord === 'crossovers';
  const columns = crossovers ? crossoverColumns(m, division.key, readsTwelve(m, division.key)) : bracketColumns(m, division.key);
  return {
    slug,
    name: divisionWords(division.name),
    short: division.short,
    facts: [
      // The game length only where the organizer states one (src/domain/tournaments/live-events.ts statedGameMinutes).
      m.event.statedGameWords
        ? `${division.format} · ${m.event.statedGameWords}`
        : m.event.statedGameMinutes
          ? `${division.format} · ${m.event.statedGameMinutes}-minute games`
          : division.format,
      plural(teams, 'team'),
      plural(division.pools.length, 'pool'),
      // TourneyMachine schedules no placement games for a division whose pools of six give every team its five
      // guaranteed games (U16, U14 Co-Ed, Adult): its result is the final pool table.
      ...(columns.length > 0 ? [] : ['Pool play only']),
      `${finals} of ${plural(games.length, 'game')} final`,
    ],
    teams,
    finals,
    games: games.length,
    pools: division.pools.map((p) => poolTable(m, p.id)),
    bracket: columns.length > 0 ? columns : null,
    bracketPlayed: columns.some((c) => c.games.some((g) => g.status === 'final')),
    through: new Set(
      m.event.qualifying
        ? m.file.teams.filter((t) => t.divisionKey === division.key && qualifyOf(m, t.id).state === 'qualified').map((t) => t.slug)
        : [],
    ),
    finalsSummary:
      columns.length === 0
        ? null
        : crossovers
          ? CROSSOVERS_SUMMARY
          : m.event.placementWord === 'placement'
            ? placementSummary(m, division)
            : finalsSummary(columns, division.pools.map((p) => p.name)),
    poolsOnlyNote: columns.length > 0 ? null : poolsOnlyNote(m, division, games),
    bracketUrl: division.bracketUrl,
    days: byDayAndSlot(games, (g) => gameRow(m, g)),
  };
}

/**
 * A division with no placement games, in words. The festival's: its table winners are pool champions (USA Field
 * Hockey's Pool Champion medals, DESIGN §35.1). Shooting Star's: no finals, and its club packet says "Each Pool winner
 * will be recognized by the Shooting Star staff" (DESIGN §37). Crossover games, where a division has them, are said
 * to count in neither table.
 */
function poolsOnlyNote(m: EventModel, division: FestivalDivision, games: readonly { kind: string }[]): string {
  const pools = division.pools.length;
  if (m.event.id === 'winterescape') return poolsOnlyShowcaseNote(m, division);
  const crossovers = games.filter((g) => g.kind === 'crossover').length;
  const cross =
    crossovers === 0
      ? ''
      : crossovers === 1
        ? ' Its one crossover game, between two of its pools, counts in neither pool’s table.'
        : ` Its ${crossovers} crossover games, each between two of its pools, count in neither pool’s table.`;
  if (m.event.id === 'festival') {
    return `No finals in this division: ${pools === 1 ? 'the pool’s table winner is its champion' : 'each pool’s table winner is its champion'}.${cross}`;
  }
  return `No finals in this division: ${pools === 1 ? 'the pool’s winner is recognized' : 'each pool’s winner is recognized'}.${cross}`;
}

/**
 * The Winter Escape's Open division (DESIGN §54): pool games only, and its club packet says "NFHCA Winter Escape does
 * NOT recognize pool winners for the 11 vs 11 age divisions". A pool there is a group of eight or ten of which each
 * team meets five ("Team Game Guarantee: 5 games"), so the count is said from the file when every team has the same.
 */
function poolsOnlyShowcaseNote(m: EventModel, division: FestivalDivision): string {
  const counts = new Set(
    division.pools.flatMap((p) => p.teamIds.map((id) => (m.gamesOfPool.get(p.id) ?? []).filter((g) => g.sides.some((s) => s.teamId === id)).length)),
  );
  const [each] = counts;
  const largest = Math.max(...division.pools.map((p) => p.teamIds.length));
  const games =
    counts.size === 1 && each !== undefined && each > 0
      ? ` Each team plays ${plural(each, 'game')}, all against teams of its own pool${largest - 1 > each ? ', so not every team of a pool meets' : ''}.`
      : '';
  return `No placement games in this division, and the showcase recognizes no pool winners in 11v11.${games}`;
}

/**
 * The Winter Escape's 7v7 placement games in words (DESIGN §54), from the pairings alone: which pool places meet, pool
 * by pool or pair of pools, then the games fed by other games' winners and losers, then the pools that feed none. The
 * club packet says only "7v7 will be awarded medals", so no game is called a final and nothing is said of a tie.
 */
export function placementSummary(m: EventModel, division: FestivalDivision): string {
  const games = [...(m.placementOfDivision.get(division.key) ?? [])].sort(
    (a, b) => (a.layout?.column ?? 0) - (b.layout?.column ?? 0) || (a.layout?.row ?? 0) - (b.layout?.row ?? 0) || a.key - b.key,
  );
  const order = division.pools.map((p) => p.id);
  const name = (id: string) => m.poolById.get(id)!.name;
  const fed = games.filter((g) => g.sides.some((s) => s.from));
  /** 'Pool A' or 'Pool B v Pool C' → its games' labels, in the drawing's order. */
  const groups = new Map<string, string[]>();
  for (const g of games) {
    if (fed.includes(g)) continue;
    const pools = [...new Set(g.sides.map((s) => s.source?.poolId).filter((id): id is string => !!id))].sort((a, b) => order.indexOf(a) - order.indexOf(b));
    const title = pools.map(name).join(' v ') || 'Other games';
    groups.set(title, [...(groups.get(title) ?? []), finalLabel(g, 'placement')]);
  }
  const parts = ['After pool play, teams meet by pool place.'];
  for (const [title, labels] of groups) parts.push(`${title}: ${listWords(labels)}.`);
  // A side TourneyMachine names with words alone ("U12 5th Place" in U10's P11): said as its, with no pool claimed.
  for (const g of games) {
    for (const s of g.sides) if (s.labelOnly) parts.push(`TourneyMachine names the other side of ${g.number} “${s.label}”, with no pool or team.`);
  }
  if (fed.length > 0) {
    const lower = (label: string) => label.charAt(0).toLowerCase() + label.slice(1);
    parts.push(`Then ${listWords(fed.map((g) => `${g.number} (${lower(finalLabel(g, 'placement'))})`))}.`);
  }
  const feeding = new Set(games.flatMap((g) => sourcePools(m, g)));
  const none = division.pools.filter((p) => !feeding.has(p.id)).map((p) => p.name);
  if (none.length === 1) parts.push(`${none[0]} has no placement games.`);
  if (none.length > 1) parts.push(`Pools ${listWords(none.map((n) => n.replace(/^Pool /, '')))} have no placement games.`);
  parts.push('The event’s club packet says 7v7 “will be awarded medals”, and not which games decide them.');
  return parts.join(' ');
}

/**
 * The NITQ's crossovers in words (DESIGN §49), from USA Field Hockey's indoor regulations: "in the event of a tie during
 * crossover competition, the teams will go directly to the designated court and compete in a shoot-out" (D.b.viii).
 * Nothing is said of a champion.
 */
export const CROSSOVERS_SUMMARY =
  'No knockout bracket: after pool play, paired pools meet by place. A level crossover goes to a shoot-out, whose winner TourneyMachine does not always post.';

/**
 * The finals in words (DivisionViewModel.finalsSummary), as USA Field Hockey runs the festival rather than as
 * TourneyMachine draws it. Its regulations call the Saturday games
 * "crossover competition" and send a tied one straight to a shoot-out (D.4); the festival awards Pool Champion medals,
 * one per pool or per pair of pools that play crossovers (its 2024 recap: "Pool E/F: TC Shore", "Pool A: Texas
 * Pride"), so a paired pools' 1st-place final decides their champion and an unpaired pool's table winner is its own
 * (DESIGN §35.5). A single pool's "1st v 2nd" game is not said to decide its champion: no source says so.
 */
export function finalsSummary(columns: readonly BracketColumnModel[], poolNames: readonly string[]): string {
  const paired = columns.filter((c) => c.pools.length > 1);
  const single = columns.filter((c) => c.pools.length === 1);
  const letters = (pools: readonly string[]) => `Pool ${pools.map((n) => n.replace(/^Pool /, '')).join('/')}`;
  const parts: string[] = ['No knockout bracket.'];
  if (paired.length > 0) {
    parts.push(
      `On Saturday paired pools play crossover finals, 1st v 1st, 2nd v 2nd and so on (${listWords(paired.map((c) => c.title))}); the 1st-place final decides the pool champion (${listWords(paired.map((c) => letters(c.pools)))}).`,
    );
  }
  for (const c of single) {
    parts.push(`On Saturday ${c.pools[0]}’s teams play by place: ${listWords(c.games.map((g) => g.label.replace(/^Final: /, '')))}.`);
  }
  parts.push('A tied final goes straight to a shoot-out.');
  const fed = new Set(columns.flatMap((c) => c.pools));
  const none = poolNames.filter((n) => !fed.has(n));
  if (none.length === 1) parts.push(`${none[0]} has no finals: its table winner is its champion.`);
  if (none.length > 1) parts.push(`Pools ${listWords(none.map((n) => n.replace(/^Pool /, '')))} have no finals: each one’s table winner is its champion.`);
  return parts.join(' ');
}
