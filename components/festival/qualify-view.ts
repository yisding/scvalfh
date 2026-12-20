import { EN_DASH, ordinal } from '../../lib/format';
import { isShootoutTie, sidePlays, sidesOf, teamCard, teamRef, type FestivalModel, type TeamCardModel, type TeamRef } from './festival-model';

/**
 * Which NITQ teams have qualified for the National Indoor Tournament (DESIGN §49.7; owner ask, 2026-12-20: "make it
 * more obvious which teams have qualified").
 *
 * USA Field Hockey's season page says "Only the top 12 teams advance to the NIT" and names no rule. Its lists of the
 * teams that did (`FestivalEventInfo.qualifying.listUrl`, and the 2026 NIT's page before it) name 12 teams per age
 * group per site, and at every site run in this format (six pools, then 1st v 1st, 2nd v 3rd both ways and 4th v 4th
 * crossovers) those 12 were exactly each pool's winner and the winner of each 2nd v 3rd crossover: Collegeville's
 * U-16 and U-19 of December 12-13, 2026, and Ithaca's of December 2025 (tests/nitq-qualify.test.ts checks the
 * first against USA Field Hockey's list). So, game by game:
 *
 * - a side of a 1st v 1st crossover has qualified as soon as it plays (TourneyMachine named it, or its finished pool
 *   put it alone at 1st): the crossover's result changes nothing;
 * - a 2nd v 3rd crossover's winner has qualified and its loser has not; one level at the end went to a shoot-out
 *   TourneyMachine does not post, so both stay undecided;
 * - a side of a 4th v 4th crossover has not qualified;
 * - every other team is still to be decided until the division's 12 places are taken, and then has not qualified.
 *
 * Only for an event with `qualifying` (the NITQ): every other event's teams are all undecided, and no page asks.
 */

export type QualifyState = 'qualified' | 'out' | 'open';

export interface QualifyModel {
  state: QualifyState;
  /**
   * How it was settled: '1st in Pool A', 'Won 2nd v 3rd crossover, 4–1 v FDL U19 White', 'Lost 2nd v 3rd crossover,
   * 2–3 v IFHCK Phoenix', '4th in Pool E'; null while open.
   */
  how: string | null;
}

const OPEN: QualifyModel = { state: 'open', how: null };

const memo = new WeakMap<FestivalModel, ReadonlyMap<string, QualifyModel>>();

/** Every settled team of the event, by id (once per model: every team card asks). */
export function qualifyStates(m: FestivalModel): ReadonlyMap<string, QualifyModel> {
  let states = memo.get(m);
  if (!states) memo.set(m, (states = computeStates(m)));
  return states;
}

function computeStates(m: FestivalModel): ReadonlyMap<string, QualifyModel> {
  const out = new Map<string, QualifyModel>();
  if (!m.event.qualifying) return out;
  for (const games of m.placementOfDivision.values()) {
    for (const game of games) {
      const places = game.sides.map((s) => s.source?.place ?? 0);
      const sides = sidesOf(m, game);
      const playing = (i: 0 | 1) => (sidePlays(sides[i]) ? sides[i].team!.id : null);
      const pool = (i: 0 | 1) => m.poolById.get(game.sides[i].source!.poolId)!.name;
      for (const i of [0, 1] as const) {
        const id = playing(i);
        if (!id) continue;
        const [mine, theirs] = [places[i], places[1 - i]];
        if (mine === 1 && theirs === 1) out.set(id, { state: 'qualified', how: `1st in ${pool(i)}` });
        else if (mine === 4 && theirs === 4) out.set(id, { state: 'out', how: `4th in ${pool(i)}` });
        else if ((mine === 2 && theirs === 3) || (mine === 3 && theirs === 2)) {
          const result = sides[i].result;
          if (game.status !== 'final' || isShootoutTie(m, game) || !result) continue;
          // 'Won 2nd v 3rd crossover, 4–1 v FDL U19 White': the places in the game's own order, as its row prints them.
          const words = `${ordinal(places[0]!)} v ${ordinal(places[1]!)} crossover, ${game.score![i]}${EN_DASH}${game.score![1 - i]} v ${sides[1 - i].name}`;
          out.set(id, result === 'won' ? { state: 'qualified', how: `Won ${words}` } : { state: 'out', how: `Lost ${words}` });
        }
      }
    }
  }
  // Once a division's places are all taken, its other teams have not qualified either: a pool's 4th with no 4th v
  // 4th crossover to play (U-19's one pool of four), say.
  for (const d of m.file.divisions) {
    const ids = d.pools.flatMap((p) => p.teamIds);
    if (ids.filter((id) => out.get(id)?.state === 'qualified').length < m.event.qualifying.perDivision) continue;
    for (const pool of d.pools) {
      pool.teamIds.forEach((id, i) => {
        if (!out.has(id)) out.set(id, { state: 'out', how: `${ordinal(i + 1)} in ${pool.name}` });
      });
    }
  }
  return out;
}

export function qualifyOf(m: FestivalModel, teamId: string): QualifyModel {
  return qualifyStates(m).get(teamId) ?? OPEN;
}

/** A team's card (festival-model.ts teamCard) with, at a qualifier, whether it has gone on to the NIT. */
export function cardOf(m: FestivalModel, teamId: string): TeamCardModel {
  const card = teamCard(m, teamId);
  return m.event.qualifying ? { ...card, qualify: qualifyOf(m, teamId) } : card;
}

export interface QualifiedTeamModel {
  team: TeamRef;
  how: string;
}

export interface QualifiedDivisionModel {
  slug: string;
  /** 'U16'. */
  short: string;
  /** 'U-16 Girls'. */
  name: string;
  href: string;
  /** In pool order, then the pool's order: each pool's winner, then its 2nd v 3rd winner. */
  teams: QualifiedTeamModel[];
  /** How many places the division sends (12). */
  places: number;
  /** '12 of 12 places decided', '8 of 12 places decided'. */
  meta: string;
}

/** Each division's qualified teams so far, for an event with `qualifying`; empty otherwise. */
export function qualifiedByDivision(m: FestivalModel): QualifiedDivisionModel[] {
  const rule = m.event.qualifying;
  if (!rule) return [];
  const states = qualifyStates(m);
  return m.file.divisions.map((d) => {
    const teams: QualifiedTeamModel[] = [];
    for (const pool of d.pools) {
      for (const id of pool.teamIds) {
        const q = states.get(id);
        if (q?.state === 'qualified') teams.push({ team: teamRef(m, id), how: q.how! });
      }
    }
    // A pool's winner first, then the crossover winners: the order USA Field Hockey's rule reads in.
    teams.sort((a, b) => Number(!a.how.startsWith('1st')) - Number(!b.how.startsWith('1st')));
    return {
      slug: d.slug,
      short: d.short,
      name: d.name,
      href: `${m.base}/${d.slug}`,
      teams,
      places: rule.perDivision,
      meta: `${Math.min(teams.length, rule.perDivision)} of ${rule.perDivision} places decided`,
    };
  });
}
