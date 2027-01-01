import { getNitqOfficial } from '../../../../store/tournaments/live-event-files';
import { nitqNameWords } from '../../../../domain/tournaments/event-names';
import type { NitqOfficialList } from '../../../../domain/tournaments/nitq-schema';
import { EN_DASH, ordinal } from '../../../../core/words';
import { isShootoutTie, sidePlays, sidesOf } from './model/sides';
import { teamCard, type TeamCardModel } from './model/team-card';
import { teamRef, type EventModel, type TeamRef } from './model/event-model';
import type { QualifyModel } from './model/qualify-model';
import { poolWinnerGames, secondsGames, wonCrossover, type CrossoverResultModel } from './model/crossover-results';

/**
 * Which NITQ teams have qualified for the National Indoor Tournament (DESIGN §49.7).
 *
 * USA Field Hockey's season page says "Only the top 12 teams advance to the NIT" and names no rule. Its lists of the
 * teams that did (`FestivalEventInfo.qualifying.listUrl`, and the 2026 NIT's page before it) name 12 teams per age
 * group per site, and at every site run in this format (six pools, then 1st v 1st, 2nd v 3rd both ways and 4th v 4th
 * crossovers) those 12 were exactly each pool's winner and the winner of each 2nd v 3rd crossover: Collegeville's U-16
 * and U-19 of December 12-13, 2026, and Ithaca's of December 2025 (tests/site/features/tournaments/nitq-qualify.test.ts
 * checks the first against USA Field Hockey's list). So, game by game:
 *
 * - a side of a 1st v 1st crossover has qualified as soon as it plays (TourneyMachine named it, or its finished pool
 *   put it alone at 1st): the crossover's result changes nothing;
 * - a 2nd v 3rd crossover's winner has qualified and its loser has not; one left level went to a shoot-out
 *   whose winner is not posted, so both stay undecided;
 * - a side of a 4th v 4th crossover has not qualified;
 * - every other team is still to be decided until the division's 12 places are taken, and then has not qualified.
 *
 * That reading holds where it comes to those 12 (`readsTwelve`): six pools and six 2nd v 3rd crossovers. Fitchburg's 2027
 * site plays twelve pools of each age group, and no source says how many of its teams go on, so its results settle nobody:
 * its pages print its crossovers' winners, and say that who goes on is not posted, until USA Field Hockey's list.
 *
 * USA Field Hockey's own list, once it posts one for a site's age group (data/field-hockey/nitq-qualified.json, tied to
 * the site by its "Results" link's tournament and to the teams by nitqNameWords), is the word: its teams have qualified
 * and the division's others have not, whatever the reading above says
 * (tests/site/features/tournaments/nitq-qualify.test.ts holds the two to agreeing on every committed list, so a site
 * played to another format shows up there).
 *
 * Only for an event with `qualifying` (the NITQ): every other event's teams are all undecided, and no page asks.
 */

const OPEN: QualifyModel = { state: 'open', official: false, how: null };

const UNPOSTED: QualifyModel = { ...OPEN, how: 'How many teams go on from this site is not posted' };

/** After a crossover's score: 'Won the 2nd v 3rd crossover, 2–1 v FDL U19 White on a shoot-out'. */
const SETTLED_BY = { 'shoot-out': ' on a shoot-out', forfeit: ' by forfeit' } as const;

const memo = new WeakMap<EventModel, ReadonlyMap<string, QualifyModel>>();

/** Every settled team of the event, by id (once per model: every team card asks). */
export function qualifyStates(m: EventModel, lists: readonly NitqOfficialList[] = getNitqOfficial().lists): ReadonlyMap<string, QualifyModel> {
  let states = memo.get(m);
  if (!states) memo.set(m, (states = withOfficial(m, resultStates(m), lists)));
  return states;
}

/** Whether two words differ by one letter added, dropped or changed (never a digit: '1' is not '2'). */
function oneLetterApart(a: string, b: string): boolean {
  if (Math.abs(a.length - b.length) > 1 || a === b) return false;
  const [short, long] = a.length <= b.length ? [a, b] : [b, a];
  let i = 0;
  while (i < short.length && short[i] === long[i]) i += 1;
  const rest = short.length === long.length ? [short.slice(i + 1), long.slice(i + 1)] : [short.slice(i), long.slice(i + 1)];
  if (rest[0] !== rest[1]) return false;
  const letter = /^[a-z]$/;
  return letter.test(long[i]!) && (short.length < long.length || letter.test(short[i]!));
}

/** Whether two names (as nitqNameWords) are the same words but for one, and that one a letter apart. */
function oneWordMisspelled(a: string, b: string): boolean {
  const [mine, theirs] = [a.split(' '), b.split(' ')];
  if (mine.length !== theirs.length) return false;
  for (const word of mine) {
    const at = theirs.indexOf(word);
    if (at >= 0) theirs.splice(at, 1);
  }
  if (theirs.length !== 1) return false;
  const left = [...mine];
  for (const word of b.split(' ')) {
    const at = left.indexOf(word);
    if (at >= 0) left.splice(at, 1);
  }
  return left.length === 1 && oneLetterApart(left[0]!, theirs[0]!);
}

/**
 * The division's teams USA Field Hockey's list names, by id, when it has a list for the division and every name on it
 * is one team of the division; null otherwise (no list yet, or one the names cannot be tied to).
 *
 * A name is tied by its words (nitqNameWords). The page is typed by hand, so a name no team has is then read as a
 * misspelling when exactly one team the list has not otherwise named is one letter from it, in one word: Ithaca's U-19
 * list of 2026-12-21 printed "Sure Orange" for Surge Orange. Two such teams, or none, and the list is not used.
 *
 * Two teams can have the same words ("Rye FHA" and "Rye FHA U16" in one age group): a list naming both has both, and one
 * naming one has the team whose whole name it prints.
 */
export function officialIds(m: EventModel, divisionKey: number, lists: readonly NitqOfficialList[] = getNitqOfficial().lists): Set<string> | null {
  const d = m.divisionByKey.get(divisionKey);
  if (!d) return null;
  const list = lists.find((l) => l.tournamentId === m.file.tournament.id && l.age === d.short.slice(0, 3));
  if (!list) return null;
  const teams = m.file.teams.filter((t) => t.divisionKey === divisionKey).map((t) => ({ id: t.id, name: t.name, words: nitqNameWords(t.name) }));
  const times = (name: string) => list.teams.filter((n) => nitqNameWords(n) === nitqNameWords(name)).length;
  const ids = new Set<string>();
  const misspelled: string[] = [];
  for (const name of list.teams) {
    const words = nitqNameWords(name);
    const same = teams.filter((t) => t.words === words);
    const exact = same.filter((t) => t.name.toLowerCase() === name.toLowerCase());
    const hits = same.length > 1 && exact.length === 1 && times(name) === 1 ? exact : same;
    if (hits.length > 1 && times(name) !== hits.length) return null;
    if (hits.length === 0) misspelled.push(words);
    for (const t of hits) ids.add(t.id);
  }
  // Against the exactly named teams only, so the list's order never settles which of two near teams a name means.
  const named = new Set(ids);
  for (const words of misspelled) {
    const near = teams.filter((t) => !named.has(t.id) && oneWordMisspelled(t.words, words));
    if (near.length !== 1) return null;
    ids.add(near[0]!.id);
  }
  return ids.size === list.teams.length ? ids : null;
}

function withOfficial(m: EventModel, derived: Map<string, QualifyModel>, lists: readonly NitqOfficialList[]): ReadonlyMap<string, QualifyModel> {
  if (!m.event.qualifying) return derived;
  for (const d of m.file.divisions) {
    const listed = officialIds(m, d.key, lists);
    if (!listed) continue;
    for (const pool of d.pools) {
      pool.teamIds.forEach((id, i) => {
        const mine = derived.get(id);
        const state = listed.has(id) ? 'qualified' : 'out';
        const how = mine?.state === state ? mine.how : state === 'qualified' ? 'On USA Field Hockey’s list' : `${ordinal(i + 1)} in ${pool.name}`;
        derived.set(id, { state, official: true, how });
      });
    }
  }
  return derived;
}

/** Whether the rule above gives a division as many teams as USA Field Hockey takes: its pools' winners and its 2nd v 3rd winners. */
export function readsTwelve(m: EventModel, divisionKey: number): boolean {
  const crossovers = (m.placementOfDivision.get(divisionKey) ?? []).filter((g) => {
    const [a, b] = g.sides.map((s) => s.source?.place);
    return (a === 2 && b === 3) || (a === 3 && b === 2);
  });
  return m.divisionByKey.get(divisionKey)!.pools.length + crossovers.length === m.event.qualifying?.perDivision;
}

/** The results' own reading of who has qualified (the rule above), before any list of USA Field Hockey's. */
export function resultStates(m: EventModel): Map<string, QualifyModel> {
  const out = new Map<string, QualifyModel>();
  if (!m.event.qualifying) return out;
  for (const [divisionKey, games] of m.placementOfDivision) {
    if (!readsTwelve(m, divisionKey)) continue;
    for (const game of games) {
      const places = game.sides.map((s) => s.source?.place ?? 0);
      const sides = sidesOf(m, game);
      const playing = (i: 0 | 1) => (sidePlays(sides[i]) ? sides[i].team!.id : null);
      const pool = (i: 0 | 1) => m.poolById.get(game.sides[i].source!.poolId)!.name;
      for (const i of [0, 1] as const) {
        const id = playing(i);
        if (!id) continue;
        const [mine, theirs] = [places[i], places[1 - i]];
        if (mine === 1 && theirs === 1) out.set(id, { state: 'qualified', official: false, how: `1st in ${pool(i)}` });
        else if (mine === 4 && theirs === 4) out.set(id, { state: 'out', official: false, how: `4th in ${pool(i)}` });
        else if ((mine === 2 && theirs === 3) || (mine === 3 && theirs === 2)) {
          const result = sides[i].result;
          if (game.status !== 'final' || isShootoutTie(m, game) || !result) continue;
          // 'Won the 2nd v 3rd crossover, 4–1 v FDL U19 White': the places in the game's own order, as its row prints them.
          const words = `the ${ordinal(places[0]!)} v ${ordinal(places[1]!)} crossover, ${game.score![i]}${EN_DASH}${game.score![1 - i]} v ${sides[1 - i].name}${game.settledBy ? SETTLED_BY[game.settledBy] : ''}`;
          out.set(id, result === 'won' ? { state: 'qualified', official: false, how: `Won ${words}` } : { state: 'out', official: false, how: `Lost ${words}` });
        }
      }
    }
  }
  // Once a division's places are all taken, its other teams have not qualified either: a pool's 4th with no 4th v
  // 4th crossover to play (U-19's one pool of four), say.
  for (const d of m.file.divisions) {
    if (!readsTwelve(m, d.key)) continue;
    const ids = d.pools.flatMap((p) => p.teamIds);
    if (ids.filter((id) => out.get(id)?.state === 'qualified').length < m.event.qualifying.perDivision) continue;
    for (const pool of d.pools) {
      pool.teamIds.forEach((id, i) => {
        if (!out.has(id)) out.set(id, { state: 'out', official: false, how: `${ordinal(i + 1)} in ${pool.name}` });
      });
    }
  }
  return out;
}

export function qualifyOf(m: EventModel, teamId: string): QualifyModel {
  return qualifyStates(m).get(teamId) ?? (readsTwelve(m, m.teamById.get(teamId)!.divisionKey) ? OPEN : UNPOSTED);
}

/** A team's card (model/team-card.ts) with, at a qualifier, whether it has gone on to the NIT. */
export function cardOf(m: EventModel, teamId: string): TeamCardModel {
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
  /** The games between its pool winners, once one of them has qualified or been played; [] at a site that plays none. */
  winners: CrossoverResultModel[];
  /** The teams in none of those games, each with the 2nd v 3rd crossover it won. With no number of places, every such winner. */
  others: Array<QualifiedTeamModel & { game: CrossoverResultModel | null }>;
  /** How many places the division sends (12, or as many as USA Field Hockey's list has); null where no source says yet. */
  places: number | null;
  /** Played to the rule of 12 (readsTwelve). */
  standard: boolean;
  /** It has more pools than the six a division of that rule plays. */
  morePools: boolean;
  /** '12 of 12 places decided', '8 of 12 places decided'; null with no number of places. */
  meta: string | null;
  /** Whether the teams are USA Field Hockey's own list. */
  official: boolean;
}

/** The winners of a division's 2nd v 3rd crossovers so far, each with that game. */
function secondsWinners(m: EventModel, divisionKey: number): QualifiedDivisionModel['others'] {
  return secondsGames(m, divisionKey).flatMap((game) => {
    const [winner] = game.sides;
    return winner.result === 'won' ? [{ team: teamRef(m, winner.team!.id), how: 'Won a 2nd v 3rd crossover', game }] : [];
  });
}

/** Each division's qualified teams so far, for an event with `qualifying`; empty otherwise. */
export function qualifiedByDivision(m: EventModel): QualifiedDivisionModel[] {
  const rule = m.event.qualifying;
  if (!rule) return [];
  const states = qualifyStates(m);
  return m.file.divisions.map((d) => {
    const teams: QualifiedTeamModel[] = [];
    let official = false;
    for (const pool of d.pools) {
      for (const id of pool.teamIds) {
        const q = states.get(id);
        if (q?.official) official = true;
        if (q?.state === 'qualified') teams.push({ team: teamRef(m, id), how: q.how! });
      }
    }
    // A pool's winner first, then the crossover winners: the order USA Field Hockey's rule reads in.
    teams.sort((a, b) => Number(!a.how.startsWith('1st')) - Number(!b.how.startsWith('1st')));
    const standard = readsTwelve(m, d.key);
    const places = official ? teams.length : standard ? rule.perDivision : null;
    const firsts = poolWinnerGames(m, d.key);
    const winners = places === null ? firsts.filter((g) => g.status === 'final') : teams.length > 0 ? firsts : [];
    const met = new Set(winners.flatMap((g) => g.sides.flatMap((s) => (sidePlays(s) ? [s.team!.id] : []))));
    const others = places === null ? secondsWinners(m, d.key) : teams.filter((t) => !met.has(t.team.id)).map((t) => ({ ...t, game: wonCrossover(m, t.team.id) }));
    return {
      slug: d.slug,
      short: d.short,
      name: d.name,
      href: `${m.base}/${d.slug}`,
      teams,
      winners,
      others,
      places,
      standard,
      morePools: d.pools.length * 2 > rule.perDivision,
      meta: places === null ? null : `${Math.min(teams.length, places)} of ${places} places decided`,
      official,
    };
  });
}
