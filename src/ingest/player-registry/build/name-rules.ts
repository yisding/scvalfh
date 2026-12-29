/**
 * What the registry build may conclude from two spellings of a name.
 *
 * A "name" is `nameKey`: letters only, case and accents folded, so "O'Brien-Smith", "Obrien Smith" and "O’BRIEN SMITH"
 * are one name. Only that joins two rows, and only inside one team and sport (link-names.ts). The looser rules here
 * never join anything: `namesCompatible` and `sameWords` keep one career's rows together and let an id pass, and
 * `namesLookAlike` puts a pair in front of a person.
 */

import { editDistance, fold, nameKey, nameTokens, slipApart } from '../../../domain/names/name-compare';

/**
 * Whether two spellings could be one person's:
 *   - the same name;
 *   - a shared last name ("Maddie Stone", "Madeline Stone"). A last name is never the other's first: "James Taylor" is
 *     not "Taylor Swift";
 *   - first names that start alike with last names a slip apart ("Katie Marlowe", "Kate Marlow");
 *   - the same first name with a last name cut to its initial ("Robin M", "Robin MacAllister").
 * Used to notice that one MaxPreps career id is carrying two people, and to keep an id from passing to another person.
 */
export function namesCompatible(a: string, b: string): boolean {
  const ka = nameKey(a);
  const kb = nameKey(b);
  if (ka === '' || kb === '') return a.trim() === b.trim();
  if (ka === kb) return true;
  const x = nameTokens(a);
  const y = nameTokens(b);
  if (x.length === 0 || y.length === 0) return false;
  // A name cut to an initial has no last name to share ("Robin M" is not "Mia Robin"), so it matches this way or not at all.
  const ia = lastInitial(a);
  const ib = lastInitial(b);
  if (ia !== null && ib !== null) return x[0] === y[0] && ia === ib;
  if (ia !== null || ib !== null) {
    const [cut, whole, letter] = ia !== null ? [x, y, ia] : [y, x, ib as string];
    // Every first name the same ("Ana Maria L", "Ana Maria Lopez"), and the initial that of the next word, where a last
    // name of several words begins ("Ana L", "Ana Lopez Marin").
    return whole.length > cut.length && cut.every((w, k) => w === whole[k]) && whole[cut.length].startsWith(letter);
  }
  const lastX = x[x.length - 1];
  const lastY = y[y.length - 1];
  if (lastX === lastY) return true;
  // A multi-word last name written whole by one source and in part by another.
  if ((lastY.length >= 3 && x.slice(1).includes(lastY)) || (lastX.length >= 3 && y.slice(1).includes(lastX))) return true;
  return x[0].slice(0, 2) === y[0].slice(0, 2) && lastX.length >= 4 && lastY.length >= 4 && slipApart(lastX, lastY);
}

/** The letter a name's last word is, when it is only an initial ("Robin M", "Robin M."); null otherwise. */
export function lastInitial(name: string): string | null {
  const words = name.trim().split(/\s+/);
  const last = words.length >= 2 ? /^(\p{L})\.?$/u.exec(words[words.length - 1]) : null;
  return last ? fold(last[1]) : null;
}

/**
 * The same name words in another order ("Stone Madeline", "Madeline Stone"): a first and last name MaxPreps had the other
 * way round, put right by src/domain/names/confirmed-spellings.ts NAME_SPELLINGS. Could be one person, as
 * `namesCompatible`'s names could.
 */
export function sameWords(a: string, b: string): boolean {
  const keys = (n: string) => n.split(/\s+/).map(nameKey).filter(Boolean).sort().join(' ');
  return keys(a) !== '' && keys(a) === keys(b);
}

/**
 * Whether two spellings LOOK like one person's, for the review list only, and so more generous than `namesCompatible`:
 *   - one name inside the other, in any order ("Ana Lopez", "Ana Lopez Marin"; "Wen (Angela) Zhou", "Wen Zhou");
 *   - a shared last name under first names with the same initial ("Abby Stone", "Abigail Stone");
 *   - a slip of the pen anywhere ("Madeilne Stone", "Madeline Stone").
 */
export function namesLookAlike(a: string, b: string): boolean {
  const ka = nameKey(a);
  const kb = nameKey(b);
  if (ka === '' || kb === '') return false;
  if (ka === kb) return true;
  const x = nameTokens(a);
  const y = nameTokens(b);
  if (x.length === 0 || y.length === 0) return false;
  const [small, large] = x.length <= y.length ? [x, y] : [y, x];
  if (small.length >= 2 && small.every((w) => large.includes(w))) return true;
  const lastX = x[x.length - 1];
  const lastY = y[y.length - 1];
  if (lastX === lastY && x[0][0] === y[0][0]) return true;
  if (x[0] === y[0] && lastX.length >= 4 && lastY.length >= 4 && slipApart(lastX, lastY)) return true;
  return Math.min(ka.length, kb.length) >= 8 && editDistance(ka, kb) <= 2;
}

/**
 * "S. Lewis", "S.Lewis": a stat sheet's initial and last name, which identifies nobody and matches nothing. A first name of
 * initials is a full one ("J.J. Lewis", "J. J. Lewis", "J.J Lewis").
 */
export function isShortName(name: string): boolean {
  return /^\p{L}\.(?!\s*\p{L}\.|\p{L}\s)\s*\p{L}/u.test(name);
}

/** Whether a stat sheet's short name could be this full one: its initial, and a last name that could be one person's. */
export function isShortFor(short: string, full: string): boolean {
  const first = full.trim().split(/\s+/)[0];
  if (isShortName(full) || nameKey(first)[0] !== nameKey(short)[0]) return false;
  return namesCompatible(short.replace(/^\p{L}\.\s*/u, `${first} `), full);
}

/**
 * Every full spelling of a row: those its observations give, in the order they give them, then those the registry before
 * has for it (previous-registry.ts `withNamesBefore`).
 */
export function fullNames(row: { observations: ReadonlyArray<{ name?: string }>; knownAs?: readonly string[] }): string[] {
  return [...new Set([...row.observations.flatMap((o) => (o.name && !isShortName(o.name) ? [o.name] : [])), ...(row.knownAs ?? [])])];
}

/** What a row is called when a sentence has to name it: its first full spelling, else the short one it has. */
export function spellingOf(row: Parameters<typeof fullNames>[0]): string {
  return fullNames(row)[0] ?? row.observations.find((o) => o.name)?.name ?? '?';
}
