/**
 * Which rows of the captured events are one team in one season (docs/design/volleyball-rating.md §77.2).
 *
 * A row prints a USA Volleyball code, a name, or both, and neither is enough alone. A code is meant to be one team's, but
 * the events that type them in give one team's to another: in the Northern California of 2025-26, forty codes of 1,700 are
 * two teams', and Academy West's and North's first 13s have each other's at half their events. A name is steady where it
 * is whole, and spelled in several ways where it is not.
 *
 * - Two rows printed with the same words, an age among them, are one team, whatever their codes, unless they played at one
 *   event on one day. A name with no age (`Coleville`) is a whole club's: a row that prints that alone is told from the
 *   others by its `place`.
 * - Two rows of one code are one team where one name's words are all in the other's (`Encore 17 Navy`, `Encore 17 Navy
 *   Wolfpack`), and also where they are not (a team renamed for its new coach), unless something shows they are two: they
 *   played on one day, their names have no age in common, or either plays under another code too.
 * - Two names that played at one event on one day are never one team, nor are two rows of two codes that print
 *   two clubs' names (`SVC 16-1` is Sabiduria's at one event and Spark's at another).
 */

export interface TeamRow {
  /** Tidied (./team-code.ts), or null. */
  code: string | null;
  name: string | null;
  /** The club it prints (./home-clubs.ts), or null. */
  club: string | null;
  /** Each day the row played, as `YYYY-MM-DD`, with its event's id. */
  days: ReadonlySet<string>;
  event: string;
  /** What a row with no code and no age in its name is known by beside it: its club and age group, or its event and row. */
  place: string;
}

/** Words that a team's name has at one event and lacks at another. */
const SAYS_NOTHING = new Set(['volleyball', 'vbc', 'vb', 'vc', 'club', 'girls', 'team', 'the', 's', 'u']);

/** A name's words in alphabetical order, each once: `16s`, `U16` and `16` are one word, and so are `17black` and `17 Black`. */
export function wordsOf(name: string | null): string[] {
  const words = (name ?? '').toLowerCase().match(/[a-z]+|\d+/g) ?? [];
  return [...new Set(words.filter((w) => !SAYS_NOTHING.has(w)))].sort();
}

const isAge = (word: string) => /^1[0-8]$/.test(word);

/** One code and one spelling: every row that prints both, or with no code, every such row of one event. */
interface Printing {
  key: string;
  code: string | null;
  clubs: Set<string>;
  words: string[];
  days: Set<string>;
  /** `event|day`, for two rows at one event. */
  played: Set<string>;
  size: number;
}

const meet = (x: ReadonlySet<string>, y: ReadonlySet<string>) => (x.size < y.size ? [...x].some((d) => y.has(d)) : [...y].some((d) => x.has(d)));
const within = (x: readonly string[], y: readonly string[]) => x.every((w) => y.includes(w));
const alike = (x: Printing, y: Printing) => within(x.words, y.words) || within(y.words, x.words);
/** Only of rows with a code: an event that prints none can print its host for every team's club. */
const twoClubs = (x: Printing, y: Printing) => x.code !== null && y.code !== null && x.code !== y.code && x.clubs.size > 0 && y.clubs.size > 0 && ![...x.clubs].some((c) => y.clubs.has(c));
const twoAges = (x: Printing, y: Printing) => x.words.some(isAge) && y.words.some(isAge) && !x.words.some((w) => isAge(w) && y.words.includes(w));

/** The season's rows as teams: for each row, the place of its team, the teams numbered as they are first met. */
export function sameTeams(rows: readonly TeamRow[]): number[] {
  const printings = new Map<string, Printing>();
  const keyOf = (r: TeamRow) => {
    const words = wordsOf(r.name);
    return `${r.code ?? (words.some(isAge) ? r.event : r.place)}|${words.join(' ')}`;
  };
  for (const r of rows) {
    const key = keyOf(r);
    const p = printings.get(key) ?? { key, code: r.code, clubs: new Set(), words: wordsOf(r.name), days: new Set(), played: new Set(), size: 0 };
    if (r.club !== null) p.clubs.add(r.club);
    for (const d of r.days) {
      p.days.add(d);
      p.played.add(`${r.event}|${d}`);
    }
    p.size += r.days.size;
    printings.set(key, p);
  }

  const teamOf = new Map<Printing, Printing[]>([...printings.values()].map((p) => [p, [p]]));
  const areTwo = (x: Printing, y: Printing) => (alike(x, y) ? meet(x.played, y.played) : meet(x.days, y.days)) || twoClubs(x, y);
  const join = (x: Printing, y: Printing) => {
    const [a, b] = [teamOf.get(x)!, teamOf.get(y)!];
    if (a === b || a.some((p) => b.some((q) => areTwo(p, q)))) return;
    const both = [...a, ...b];
    for (const p of both) teamOf.set(p, both);
  };
  /** Joins what shares a key, the most seen first, so what is joined does not turn on the files' order. */
  const joinBy = (key: (p: Printing) => string | null, may: (x: Printing, y: Printing) => boolean) => {
    const groups = new Map<string, Printing[]>();
    for (const p of printings.values()) {
      const k = key(p);
      if (k !== null) groups.set(k, [...(groups.get(k) ?? []), p]);
    }
    for (const group of groups.values()) {
      group.sort((x, y) => y.size - x.size || (`${x.words.join(' ')}|${x.key}` < `${y.words.join(' ')}|${y.key}` ? -1 : 1));
      for (const [i, x] of group.entries()) for (const y of group.slice(i + 1)) if (may(x, y)) join(x, y);
    }
  };
  /** A row with no code says nothing of another: some events print none. */
  const codes = (p: Printing) => new Set(teamOf.get(p)!.flatMap((q) => q.code ?? []));
  joinBy((p) => (p.words.some(isAge) ? p.words.join(' ') : null), () => true);
  joinBy((p) => p.code, alike);
  joinBy((p) => p.code, (x, y) => !twoAges(x, y) && codes(x).size === 1 && codes(y).size === 1);

  // A row with no code whose name has no age is the one coded team printed so, where there is one.
  const spelled = new Map<string, Set<Printing[]>>();
  for (const p of printings.values()) if (p.code !== null) spelled.set(p.words.join(' '), (spelled.get(p.words.join(' ')) ?? new Set()).add(teamOf.get(p)!));
  for (const p of printings.values()) {
    const found = p.code === null && teamOf.get(p)!.length === 1 && p.words.length > 0 ? [...(spelled.get(p.words.join(' ')) ?? [])] : [];
    if (found.length === 1) join(p, found[0]![0]!);
  }

  const places = new Map<Printing[], number>();
  return rows.map((r) => {
    const team = teamOf.get(printings.get(keyOf(r))!)!;
    if (!places.has(team)) places.set(team, places.size);
    return places.get(team)!;
  });
}
