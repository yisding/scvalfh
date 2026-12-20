import { listWords, plural } from '../../lib/format';
import {
  bracketColumns,
  byDayAndSlot,
  finalsOf,
  gameRow,
  poolTable,
  type BracketColumnModel,
  type DayModel,
  type FestivalModel,
  type GameRowModel,
  type PoolTableModel,
} from './festival-model';

/**
 * /festival/[division] (DESIGN §35 §6): one division's pools in TourneyMachine's order, its Saturday placement
 * games drawn as TourneyMachine lays them out, and its schedule by day and time slot.
 */
export interface DivisionViewModel {
  slug: string;
  /** 'U-19 Girls 11v11'. */
  name: string;
  /** 'U19'. */
  short: string;
  format: string;
  /** '11v11 · 55-minute games', '32 teams', '6 pools', '24 of 80 games final'. */
  facts: string[];
  teams: number;
  finals: number;
  games: number;
  pools: PoolTableModel[];
  /** Null for a division with no placement games (pool play is the whole event). */
  bracket: BracketColumnModel[] | null;
  /**
   * What the finals are, in a sentence or two from the pairings (owner ask, 2026-11-26: make clear there is no
   * knockout bracket): "No knockout bracket: on Saturday each team plays the team that finished in the same place in
   * the paired pool (Pool R v Pool S, Pool T v Pool U). Pools P and Q have no finals."
   */
  finalsSummary: string | null;
  /** For a division with no finals: "No finals in this division: each pool’s table winner is its champion." */
  poolsOnlyNote: string | null;
  bracketUrl: string | null;
  days: DayModel<GameRowModel>[];
}

export function buildDivisionView(slug: string, m: FestivalModel): DivisionViewModel | null {
  const division = m.divisionBySlug.get(slug);
  if (!division) return null;
  const games = m.file.games.filter((g) => g.divisionKey === division.key);
  const teams = m.file.teams.filter((t) => t.divisionKey === division.key).length;
  const finals = finalsOf(games);
  const columns = bracketColumns(m, division.key);
  return {
    slug,
    name: division.name,
    short: division.short,
    format: division.format,
    facts: [
      // The game length only where the organizer states one (lib/festival/events.ts statedGameMinutes).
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
    finalsSummary:
      columns.length === 0
        ? null
        : m.event.placementWord === 'crossovers'
          ? crossoversSummary(columns)
          : finalsSummary(columns, division.pools.map((p) => p.name)),
    poolsOnlyNote: columns.length > 0 ? null : poolsOnlyNote(m, division.pools.length, games),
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
function poolsOnlyNote(m: FestivalModel, pools: number, games: readonly { kind: string }[]): string {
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
 * The NITQ's crossovers in words (DESIGN §49), from the pairings and USA Field Hockey's indoor regulations: after pool
 * play, paired pools meet by place as TourneyMachine draws them ("Pools A and F Crossovers": 1st v 1st, 2nd v 3rd,
 * 3rd v 2nd, 4th v 4th), and "in the event of a tie during crossover competition, the teams will go directly to the
 * designated court and compete in a shoot-out" (D.b.viii). Nothing is said of a champion; which teams go on to the
 * NIT is the page's "Qualified for the NIT" section (components/festival/qualify-view.ts, DESIGN §49.7).
 */
export function crossoversSummary(columns: readonly BracketColumnModel[]): string {
  // A2 v F3 and F2 v A3 both read "2nd v 3rd": said once, "both ways".
  const pairs = columns.map((c) => {
    const labels = c.games.map((g) => g.label.replace(/ crossover$/, ''));
    const once = [...new Set(labels)].map((l) => (labels.filter((x) => x === l).length > 1 ? `${l} both ways` : l));
    return `${c.title}: ${listWords(once)}`;
  });
  return `No knockout bracket. After pool play, paired pools meet by place in crossover games (${pairs.join('; ')}). A crossover level at the end goes straight to a shoot-out.`;
}

/**
 * The finals in words (DivisionViewModel.finalsSummary), as USA Field Hockey runs the festival rather than as
 * TourneyMachine draws it (owner ask, 2026-11-26: check the actual rules). Its regulations call the Saturday games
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
