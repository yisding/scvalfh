/**
 * Rule 1: one MaxPreps career id is one person, unless its rows' names could not be one person's.
 *
 * An id listed under names that share nothing is carrying two people: a coach retyped a new player over last year's row,
 * so one id is one name on last season's stat sheet and another on this season's roster. The id then stays with the name
 * it carries latest (the varsity roster's, within one season), the other rows are known by their names, and the id is
 * listed for review. A row a person has said does not belong to its career (`rowSplits`) arrives without the id.
 */

import { nameKey, nameTokens } from '../../../domain/names/name-compare';
import type { ReviewItem } from '../registry-schema';
import { byText } from './keys';
import { fullNames, lastInitial, namesCompatible, sameWords } from './name-rules';
import type { Row } from './rows';

/** A review item before its players have ids: `rows` are rows of each player it is about. */
export type PendingReview = Omit<ReviewItem, 'players' | 'seasons'> & { rows: number[] };

/** Row indices that are one person's. */
type Group = number[];

export interface SplitCareers {
  /** The rows, those of a second person without the id that was not theirs. */
  rows: Row[];
  /** The people an id was taken off, each group one person's rows. */
  strangers: Group[];
  reviews: PendingReview[];
}

export function splitCareers(rows: readonly Row[]): SplitCareers {
  const takenOff = new Map<number, string[]>();
  const strangers: Group[] = [];
  const reviews: PendingReview[] = [];
  for (const [careerId, listed] of rowsByCareer(rows)) {
    const people = peopleNamed(rows, listed);
    if (people.length <= 1) continue;
    keeperFirst(rows, people);
    reviews.push(twoNames(rows, careerId, people));
    placeUnnamed(rows, listed, people);
    for (const person of people.slice(1)) {
      strangers.push(person);
      for (const i of person) takenOff.set(i, [...(takenOff.get(i) ?? []), careerId]);
    }
  }
  return { rows: rows.map((row, i) => (takenOff.has(i) ? withoutCareers(row, takenOff.get(i) as string[]) : row)), strangers, reviews };
}

/** Each career id, in order, and the rows that carry it. */
function rowsByCareer(rows: readonly Row[]): Array<[careerId: string, indices: number[]]> {
  const out = new Map<string, number[]>();
  rows.forEach((s, i) => {
    for (const id of s.careerIds) {
      const indices = out.get(id);
      if (indices) indices.push(i);
      else out.set(id, [i]);
    }
  });
  return [...out].sort(([a], [b]) => byText(a, b));
}

/**
 * The people an id's rows name: rows whose names could be one person's are one group. A curated row is in none of them:
 * what a person decided is not second-guessed, and it goes with the id's keeper (`placeUnnamed`).
 */
function peopleNamed(rows: readonly Row[], listed: readonly number[]): Group[] {
  const named = listed.filter((i) => !rows[i].curated && fullNames(rows[i]).length > 0);
  const cut = (name: string) => lastInitial(name) !== null;
  const initialOnly = (i: number) => fullNames(rows[i]).every(cut);
  const fits = (i: number, group: Group, whole: boolean) =>
    group.some((j) =>
      fullNames(rows[i]).some((a) => fullNames(rows[j]).some((b) => (!whole || (!cut(a) && !cut(b))) && (namesCompatible(a, b) || sameWords(a, b)))),
    );

  let groups: Group[] = [];
  for (const i of named.filter((r) => !initialOnly(r))) {
    const joins = groups.filter((g) => fits(i, g, true));
    groups = [...groups.filter((g) => !joins.includes(g)), inOrder([...joins.flat(), i])];
  }
  // A last name cut to its initial ("Robin M") never bridges two groups: it could be "Robin Miles" or "Robin
  // MacAllister", and says nothing of which. It goes with the one group it could be, else with the one group of names
  // like it, else on its own.
  for (const i of named.filter(initialOnly)) {
    const joins = groups.filter((g) => fits(i, g, false));
    const homes = joins.length === 1 ? joins : joins.filter((g) => g.every(initialOnly));
    if (homes.length === 1) homes[0].splice(0, homes[0].length, ...inOrder([...homes[0], i]));
    else groups.push([i]);
  }
  return groups;
}

const inOrder = (indices: readonly number[]) => [...indices].sort((p, q) => p - q);

/** What a group is called: the first of its names in the alphabet. */
const labelOf = (rows: readonly Row[], group: Group) =>
  group.flatMap((i) => fullNames(rows[i])).sort((a, b) => byText(nameKey(a), nameKey(b)) || byText(a, b))[0];

/** MaxPreps' record under an id is whoever it lists latest; on a tie, the varsity roster's row. */
function keeperFirst(rows: readonly Row[], people: Group[]): void {
  const latest = (g: Group) => g.map((i) => rows[i].season).sort().at(-1) as string;
  const onVarsityPage = (g: Group) => g.some((i) => rows[i].observations.some((o) => o.src === 'maxpreps-roster'));
  people.sort(
    (a, b) =>
      byText(latest(b), latest(a)) ||
      Number(onVarsityPage(b)) - Number(onVarsityPage(a)) ||
      byText(nameKey(labelOf(rows, a)), nameKey(labelOf(rows, b))),
  );
}

function twoNames(rows: readonly Row[], careerId: string, people: readonly Group[]): PendingReview {
  const label = (g: Group) => labelOf(rows, g);
  const seasons = (g: Group) => [...new Set(g.map((i) => rows[i].season))].sort().join(', ');
  const first = rows[people[0][0]];
  return {
    kind: 'career-two-names',
    sport: first.sport,
    team: first.team,
    names: people.map(label),
    rows: people.map((g) => g[0]),
    note:
      `MaxPreps career ${careerId} is listed as ${people.map((g) => `${label(g)} (${seasons(g)})`).join(' and as ')}, ` +
      `names that share nothing: read as ${people.length} players, and the career id stays with ${label(people[0])}. A coach who retypes a name over last year's row leaves this behind.`,
  };
}

/**
 * The id's other rows, each to one of its people. A row with only a short name goes with the named rows of its own season,
 * else with the ones that share its last name, else with the id's keeper; a curated row goes with the keeper.
 */
function placeUnnamed(rows: readonly Row[], listed: readonly number[], people: Group[]): void {
  const [keeper] = people;
  for (const i of listed) {
    if (people.some((g) => g.includes(i))) continue;
    const s = rows[i];
    const sameSeason = people.filter((g) => g.some((j) => rows[j].sport === s.sport && rows[j].season === s.season));
    const short = s.observations.find((o) => o.name)?.name;
    const lastWord = short ? nameTokens(short).at(-1) : undefined;
    const byLast = sameSeason.filter((g) => lastWord !== undefined && g.some((j) => fullNames(rows[j]).some((n) => nameTokens(n).includes(lastWord))));
    const home = s.curated ? keeper : sameSeason.length === 1 ? sameSeason[0] : byLast.length === 1 ? byLast[0] : keeper;
    home.push(i);
  }
}

/** The row known from here on by the names it carries, and still answering, for its id's sake, to the careers it was read under. */
function withoutCareers(row: Row, careerIds: readonly string[]): Row {
  return {
    ...row,
    careerIds: row.careerIds.filter((id) => !careerIds.includes(id)),
    careerProfileIds: Object.fromEntries(Object.entries(row.careerProfileIds ?? {}).filter(([id]) => !careerIds.includes(id))),
    nameKeys: [...new Set([...row.nameKeys, ...fullNames(row).map(nameKey)].filter((k) => k !== ''))].sort(),
    formerKeys: [...row.formerKeys, ...careerIds.map((id) => `mp:${id}`)],
  };
}
