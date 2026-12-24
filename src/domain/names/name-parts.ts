/**
 * The site's own name for a player, part by part (the owner's word, 2026-12-14: "we are supposed to have our own
 * authoritative name for each player independent from any source. Ideally we break it down into each part of the name
 * including any nicknames"). Every player of data/players.json has `nameParts`:
 *
 *   first     her first name                                   "Ranvijay"
 *   middle    any names between it and the last name, or null  "Abhimanyu"
 *   last      her last name, of one word or more, or null      "Sinha", "Mejia Palacios", "De La Cruz"
 *   nickname  the name she goes by beside her first, or null   "Ranvi"
 *
 * Her `name` is the parts without the nickname ("Ranvijay Abhimanyu Sinha"), what every join of the site goes by;
 * the name every page shows is the parts with the nickname in quotes before the last name ('Ranvijay Abhimanyu
 * "Ranvi" Sinha', the owner's format of 2026-12-14: "First MiddleIfAny (Nickname) Last", then "use quotes not
 * parentheses across the board for nicknames").
 *
 * HOW THE PARTS ARE SETTLED, in order:
 *
 *   1. What a person has decided (data/player-identity.json `names` parts) is the name, part for part.
 *   2. Otherwise they are read off the official spelling (src/domain/names/official-name.ts: the fullest spelling of the
 *      most sources). A nickname that spelling carries in parentheses or quotes ("Elizabeth (Ellie) Suarez") is taken
 *      out into `nickname`; any other aside ("(ah-Va)", a pronunciation; "(GK)", a note) is no part of her name. The
 *      spelling as the source typed it stays one of her `names`.
 *   3. The last name is the one a source gives as a last name ("Mejia Palacios" on MaxPreps' roster: observations'
 *      `lastName`), the one most observations give where two do; else a last word with the particles before it ("De
 *      La Cruz", "van Dijk"); else the last word. The first name is the first word, and the words between are the
 *      middle name.
 *   4. The nickname is the one the most sources use (the owner's word, 2026-12-14): the official spelling's own, and
 *      what each spelling the registry files as a nickname adds to her first and middle names ("Sam" in "Sam
 *      Alvarado-Castillo" beside "Samantha Alvarado-Castillo"; "Gigi" in "Giuliana Gigi Borello"). A source counts
 *      once a season, as the official name's rule 4 counts them; on a tie, the official spelling's, then the first
 *      in the registry's order of the spellings. A spelling of any other kind (a misspelling, a short form) is never
 *      a nickname: the registry keeps it as an alias and no page shows it.
 *
 * Pure: the build calls it (src/ingest/player-registry/build/player-records.ts, src/ingest/player-registry/club-people.ts), and the pages read the parts
 * through the rosters it writes (data/<sport>/team-rosters.json `shownName`).
 */

import { nameKey } from './name-compare';
import { supportKey } from './official-name';
import { NICKNAMES, sameGivenForm } from './nicknames';

export interface NameParts {
  first: string;
  middle: string | null;
  last: string | null;
  nickname: string | null;
}

/** One spelling of the player as a source gave it: where, when, and the last name the source gives apart, if any. */
export interface PartsSpelling {
  name: string;
  src: string;
  season: string;
  lastName?: string;
  /** The page, for a source that records one per statement (src/domain/names/official-name.ts supportKey). */
  url?: string;
}

/** "Ranvijay Abhimanyu Sinha": the parts without the nickname, the player's `name`. */
export function plainName(p: NameParts): string {
  return [p.first, p.middle, p.last].filter((w): w is string => w !== null && w !== '').join(' ');
}

/** 'Ranvijay Abhimanyu "Ranvi" Sinha': the name every page shows. */
export function shownName(p: NameParts): string {
  return [p.first, p.middle, p.nickname === null ? null : `"${p.nickname}"`, p.last].filter((w): w is string => w !== null && w !== '').join(' ');
}

/** A nickname as a name is written: letters, an apostrophe or a hyphen, a word or two ("CJ", "Mai Lam"); never a source's note ("slug isabelle_adams3"). */
const NICKNAME = /^[\p{L}'’-]+(?: [\p{L}'’-]+)?$/u;
/** A nickname is a name: it starts with a capital ("(ah-Va)" is a pronunciation, "(GK)" is caught by its place). */
const NICKNAME_ASIDE = /^\p{Lu}[\p{L}'’-]*(?: [\p{L}'’-]+)?$/u;
/** An aside in a spelling: "(Ellie)", '"Ellie"', "“Ellie”". */
const ASIDE = /\(([^)]*)\)|"([^"]*)"|“([^“”]*)”/gu;
/** Words that belong to the last name after them: "De La Cruz", "van Dijk", "St. John". */
const PARTICLES = new Set(['de', 'del', 'della', 'der', 'den', 'di', 'da', 'das', 'dos', 'du', 'la', 'le', 'van', 'von', 'st', 'st.', 'ter', 'ten']);

/** "maddy" as "Maddy": a nickname typed all in lower case is shown with its capital. */
const capitalized = (nick: string): string => (nick === nick.toLowerCase() ? nick.replace(/(^|[\s-])\p{L}/gu, (c) => c.toUpperCase()) : nick);

const wordsOf = (name: string): string[] => name.trim().split(/\s+/).filter((w) => w !== '');

/**
 * A spelling without its asides, and the nickname one of them is: an aside that is a name, with a word after it (a
 * nickname goes before the last name; "Audrey Pin (Gamecho)" ends in its aside, "Erika Toledano (GK)" too).
 */
export function withoutAsides(spelling: string): { words: string[]; nickname: string | null } {
  let nickname: string | null = null;
  const spaced = spelling.replace(/(\S)\(/g, '$1 (');
  const rest = spaced.replace(ASIDE, (whole, a?: string, b?: string, c?: string, at?: number) => {
    const text = (a ?? b ?? c ?? '').trim().replace(/\s+/g, ' ');
    const after = spaced.slice((at ?? 0) + whole.length).trim();
    if (nickname === null && after !== '' && NICKNAME_ASIDE.test(text)) nickname = text;
    return ' ';
  });
  return { words: wordsOf(rest), nickname };
}

/** How many of `words`' last words are the last name: rule 3. Zero for a one-word name. */
function lastCount(words: readonly string[], lastNames: ReadonlyMap<string, number>): number {
  if (words.length < 2) return 0;
  const given = [...lastNames]
    .map(([last, support]) => ({ n: wordsOf(last).length, key: nameKey(last), support }))
    .filter(({ n, key }) => n >= 1 && n < words.length && key !== '' && nameKey(words.slice(-n).join(' ')) === key)
    .sort((a, b) => b.support - a.support || b.n - a.n)[0];
  if (given !== undefined) return given.n;
  let n = 1;
  while (n < words.length - 1 && PARTICLES.has(words[words.length - 1 - n].toLowerCase())) n += 1;
  return n;
}

/** Whether two given names (name keys) are forms of one name (`sameGivenForm`). */
function formOf(a: string, b: string): boolean {
  return sameGivenForm(a, b);
}

/** What a nickname spelling adds to the given names `given` beside the last name `last`, or null: rule 4. */
export function nicknameIn(given: readonly string[], last: readonly string[], spelling: string): string | null {
  const { words, nickname: aside } = withoutAsides(spelling);
  const n = last.length;
  if (n === 0 || words.length <= n || nameKey(words.slice(-n).join(' ')) !== nameKey(last.join(' '))) return null;
  const mine = new Set(given.map(nameKey));
  const nickname = aside ?? words.slice(0, -n).filter((w) => !mine.has(nameKey(w))).join(' ');
  if (nickname === '' || !NICKNAME.test(nickname) || mine.has(nameKey(nickname)) || nameKey(nickname) === '') return null;
  // A short form beside a first name that is itself a short form ("Maddy" beside "Maddie") is a spelling of it, not a
  // nickname; another given name beside one ("Jane" in "Cali Jane Smith" for "Cali Smith") still is.
  if (aside === null && nameKey(given[0] ?? '') in NICKNAMES && formOf(nameKey(nickname), nameKey(given[0]))) return null;
  return capitalized(nickname);
}

/**
 * The parts of the name of a player whose official spelling is `official`, whose sources spell her as `spellings`, and
 * whose other spellings the registry files as `aliases` (official-name.ts kinds). `curated` is a person's decision.
 */
export function settleNameParts(
  official: string,
  spellings: readonly PartsSpelling[],
  aliases: ReadonlyArray<{ name: string; kind: string }>,
  curated?: { first: string; middle?: string; last?: string; nickname?: string },
): NameParts {
  if (curated !== undefined) {
    return { first: curated.first, middle: curated.middle ?? null, last: curated.last ?? null, nickname: curated.nickname ?? null };
  }
  const { words, nickname: own } = withoutAsides(official);
  if (words.length === 0) return { first: official, middle: null, last: null, nickname: null };
  const lastNames = new Map<string, number>();
  for (const s of spellings) if (s.lastName !== undefined) lastNames.set(s.lastName, (lastNames.get(s.lastName) ?? 0) + 1);
  const n = lastCount(words, lastNames);
  const given = n === 0 ? words : words.slice(0, -n);
  const last = n === 0 ? [] : words.slice(-n);

  const sourcesOf = (name: string) => new Set(spellings.filter((s) => s.name === name).map(supportKey));
  const candidates = new Map<string, { nickname: string; sources: Set<string>; order: number }>();
  const offer = (nickname: string, sources: Set<string>, order: number) => {
    const key = nameKey(nickname);
    const was = candidates.get(key);
    if (was === undefined) candidates.set(key, { nickname, sources, order });
    else for (const s of sources) was.sources.add(s);
  };
  if (own !== null && !given.some((w) => nameKey(w) === nameKey(own))) offer(own, sourcesOf(official), -1);
  aliases.forEach((a, order) => {
    if (a.kind !== 'nickname') return;
    const nickname = nicknameIn(given, last, a.name);
    if (nickname !== null) offer(nickname, sourcesOf(a.name), order);
  });
  const chosen = [...candidates.values()].sort((x, y) => y.sources.size - x.sources.size || x.order - y.order)[0];
  return {
    first: given[0],
    middle: given.length > 1 ? given.slice(1).join(' ') : null,
    last: last.length > 0 ? last.join(' ') : null,
    nickname: chosen?.nickname ?? null,
  };
}

/**
 * A player's names once the parts are settled: `name` is the parts' plain name, first of `names`; the official
 * spelling, where it is not that ("Elizabeth (Ellie) Suarez"), is the first alias, a nickname spelling if it carried
 * the nickname and a variant otherwise (official-name.ts kinds).
 */
export function namesWithParts(
  official: string,
  aliases: ReadonlyArray<{ name: string; kind: 'nickname' | 'previous' | 'short-form' | 'spelling' | 'variant' }>,
  parts: NameParts,
): { name: string; names: string[]; aliases: Array<{ name: string; kind: 'nickname' | 'previous' | 'short-form' | 'spelling' | 'variant' }> } {
  const name = plainName(parts);
  if (name === official) return { name, names: [name, ...aliases.map((a) => a.name)], aliases: [...aliases] };
  const kind = withoutAsides(official).nickname !== null ? ('nickname' as const) : ('variant' as const);
  const rest = [{ name: official, kind }, ...aliases.filter((a) => a.name !== name && a.name !== official)];
  return { name, names: [name, ...rest.map((a) => a.name)], aliases: rest };
}
