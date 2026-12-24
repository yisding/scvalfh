/**
 * A player's name as a page prints it: MaxPreps' spelling, recased where the school typed it with no case at all, then
 * the confirmed spellings (src/domain/names/confirmed-spellings.ts).
 *
 * All capitals ("ANN SMITH"): a word is recased when it has at least three letters and every one is a capital, not
 * counting a leading "Mc", which a school that typed "McKAYLA" has already cased. Shorter capitals are left alone: "AJ"
 * and "TJ" are names people write that way, as is a suffix like "III". A two-letter word is recased all the same when
 * it is not the name's first word and another word of the name was recased ("ANN VU", "Ann DE SMITH"): whoever typed
 * one word in capitals typed the short one so too. Alone ("Ann LE") it is left: nothing in the name says it was
 * shouted.
 *
 * All lowercase ("ann smith") is judged on the whole name, not word by word: a lowercase word inside a cased name is
 * the school's choice ("Ann van der Smith"), but a name with no capital anywhere was never cased. An initial does not
 * count: the stats sheet abbreviates "ann smith" as "A. smith", capitalizing the initial itself.
 *
 * A cased name keeps its case, except for a lowercase letter where a capital was almost certainly lost: after a hyphen
 * ("Smith-lee"), after a leading "O'" or "D'" ("D'angelo") and after a leading "Mc" ("Mcdonald"), each the school
 * capitalizing only the word's first letter. "Mac" is left alone: "Mackenzie" is not "MacKenzie".
 */

import { NAME_SPELLINGS } from './confirmed-spellings';

const SHOUTED = /^(Mc)?(\P{Ll}*)$/u;

const ROMAN = /^[IVX]+\.?$/;

const INITIAL = /^\p{Lu}\.?$/u;

/** "o'brien-smith" → "O'Brien-Smith", "mcdonald" → "McDonald". */
function capitalize(lower: string): string {
  return lower
    .replace(/(^|[-'’])(\p{Ll})/gu, (_, lead: string, ch: string) => `${lead}${ch.toUpperCase()}`)
    .replace(/(^|[-'’])Mc(\p{Ll})/gu, (_, lead: string, ch: string) => `${lead}Mc${ch.toUpperCase()}`);
}

/** "Wright-lopez" → "Wright-Lopez", "D'angelo" → "D'Angelo", "Mcdonald" → "McDonald". */
function fixCased(word: string): string {
  return word
    .replace(/-(\p{Ll})/gu, (_, ch: string) => `-${ch.toUpperCase()}`)
    .replace(/(^|-)([OD]['’])(\p{Ll})/gu, (_, lead: string, pre: string, ch: string) => `${lead}${pre}${ch.toUpperCase()}`)
    .replace(/(^|-)Mc(\p{Ll})(?=\p{Ll})/gu, (_, lead: string, ch: string) => `${lead}Mc${ch.toUpperCase()}`);
}

function recaseShouted(word: string): string {
  const m = SHOUTED.exec(word);
  if (!m || ROMAN.test(word) || (m[2].match(/\p{Lu}/gu) ?? []).length < 3) return word;
  const cased = capitalize(m[2].toLowerCase());
  return m[1] ? `Mc${cased}` : cased;
}

const SHORT_SHOUTED = /^\p{Lu}{2}$/u;

/** Whether a word of the name is recased as shouted: "KATHERINE VU", "Jessy DE CASTRO". */
function hasShout(name: string): boolean {
  return name.split(/\s+/).some((w) => recaseShouted(w) !== w);
}

/** "VU" → "Vu", "DE" → "De", in a name that shouts another word; a Roman numeral ("II") is kept. */
function recaseShort(word: string): string {
  return SHORT_SHOUTED.test(word) && !ROMAN.test(word) ? capitalize(word.toLowerCase()) : word;
}

/** No capital anywhere outside a lone initial: "addie dawson", "A. dawson". */
function isUncased(name: string): boolean {
  return !name
    .split(/\s+/)
    .filter((w) => !INITIAL.test(w))
    .some((w) => /\p{Lu}/u.test(w));
}

const words = (name: string) => name.split(/\s+/).filter(Boolean);

const escape = (text: string) => text.replace(/[.*+?^${}()|[\]\\]/g, '\\$&');

/** Whole words only: not inside a longer word, a hyphenated name or an apostrophe ("Smith-Van De Braak"). */
const wholeWords = (text: string, flags: string) =>
  new RegExp(`(?<![\\p{L}'’-])${escape(text)}(?![\\p{L}'’-])`, flags);

const SPELLINGS = NAME_SPELLINGS.map(({ maxpreps, spelled, wholeName, parts }) => {
  const from = words(maxpreps);
  const to = words(spelled);
  // The entry's own parts; else word for word where the counts agree; otherwise a part is respelled only when it
  // is the whole run.
  const pairs = parts ?? (from.length === to.length ? from.map((w, i) => [w, to[i]] as const) : []);
  const whole = new RegExp(`^${escape(maxpreps)}$`, 'iu');
  return { re: wholeName ? whole : wholeWords(maxpreps, 'giu'), whole, spelled, pairs };
});

function respell(name: string): string {
  return SPELLINGS.reduce((n, { re, spelled }) => n.replace(re, spelled), name);
}

/**
 * A first or last name respelled word for word by every entry its row's full name matched: "Gretta" is
 * "Greta" only on Gretta Jungjohann's row, never on every Gretta's. An entry's word pairs apply in one pass,
 * so an entry that swaps two words ("Decker Alina" → "Alina Decker") swaps them rather than undoing itself.
 */
function respellPart(part: string, fullName: string): string {
  return SPELLINGS.filter(({ re }) => {
    re.lastIndex = 0;
    return re.test(fullName);
  }).reduce((n, { whole, spelled, pairs }) => {
    if (whole.test(n)) return spelled;
    if (pairs.length === 0) return n;
    const to = new Map(pairs.map(([from, word]) => [from.toLowerCase(), word]));
    const any = new RegExp(`(?<![\\p{L}'’-])(?:${pairs.map(([from]) => escape(from)).join('|')})(?![\\p{L}'’-])`, 'giu');
    return n.replace(any, (word) => to.get(word.toLowerCase()) ?? word);
  }, part);
}

/**
 * `shout`: whether the whole name shouts a word (`hasShout`), so its two-letter capitals are recased too; `keepFirst`:
 * whether this text's first word is the name's first, which keeps its two capitals ("AJ SMITH" is "AJ Smith").
 */
function recaseAs(name: string, uncased: boolean, shout = hasShout(name), keepFirst = true): string {
  if (uncased) return name.replace(/\S+/g, capitalize);
  return name.replace(/\S+/g, (w, at: number) => fixCased(shout && !(keepFirst && at === 0) ? recaseShort(recaseShouted(w)) : recaseShouted(w)));
}

/**
 * "PAIGE PIERSON" → "Paige Pierson", "McKAELA" → "McKaela", "O'BRIEN-SMITH" → "O'Brien-Smith",
 * "addie dawson" → "Addie Dawson", "A. dawson" → "A. Dawson", "Wright-lopez" → "Wright-Lopez",
 * "KATHERINE VU" → "Katherine Vu"; then
 * NAME_SPELLINGS ("Olivia Van De Braak" → "Olivia Van de Braak").
 */
export function recaseName(name: string): string {
  return respell(recaseAs(name, isUncased(name)));
}

/** A run of four digits or more, or "n/a", "." and the like: something typed in a name field that is no name. */
const NO_NAME = /^(?:\d{4,}|n\/a|[.\-–—]+)$/i;

/**
 * The row with a first or last name that is no name taken out of it, or the row itself. A school that uploads its
 * list from its student system can put the student's id number where the first name goes (Silver Creek girls
 * volleyball's JV, 2026-12-22: fourteen rows such as "00000000 Smith"); a student id names nobody to a reader and is
 * no business of the site's, so the row goes by its last name alone, as MaxPreps rows with one name do. A coach who
 * knows one name only fills the other with "n/a" (Waldorf Peninsula) or a full stop (Rancho San Juan).
 * One part at most is taken out: a row with nothing else to go by is left as it is.
 */
function withoutNoName<P extends { firstName: string | null; lastName: string | null; fullName: string }>(p: P): P {
  const { firstName, lastName } = p;
  if (firstName === null || lastName === null || p.fullName !== `${firstName} ${lastName}`) return p;
  const [noFirst, noLast] = [NO_NAME.test(firstName), NO_NAME.test(lastName)];
  if (noFirst === noLast) return p;
  return noFirst ? { ...p, firstName: null, fullName: lastName } : { ...p, lastName: null, fullName: firstName };
}

/**
 * A roster row's three name fields, recased on one decision taken from the full name: judged
 * alone, the "de la cruz" of "Anna de la cruz" would look uncased and come back "De La Cruz".
 * One part alone is judged only where it is a single word: "abigail Johnson" is "Abigail Johnson" and
 * "Addie sanford" is "Addie Sanford" (the full name's first or last word with it).
 */
export function recaseNameParts<P extends { firstName: string | null; lastName: string | null; fullName: string }>(
  row: P,
): P {
  const p = withoutNoName(row);
  const uncased = isUncased(p.fullName);
  const shout = hasShout(p.fullName);
  // A first or last name of one word with no capital, on a row whose other name has one ("abigail Johnson", "Addie
  // sanford": NCVA club rosters, 2026-12), was never cased: one word alone is no particle before a name, which is what
  // a lowercase word in a cased name is otherwise taken for ("de la cruz" is kept).
  const lone = (name: string | null) => !uncased && name !== null && /^\p{Ll}[\p{L}'’-]*$/u.test(name) && !/\p{Lu}/u.test(name);
  const [first, last] = [lone(p.firstName) ? capitalize(p.firstName!) : p.firstName, lone(p.lastName) ? capitalize(p.lastName!) : p.lastName];
  // The full name's own copy of the word: its first word for a first name, its last for a last name.
  let full = p.fullName;
  if (first !== p.firstName && full.startsWith(`${p.firstName} `)) full = `${first}${full.slice(p.firstName!.length)}`;
  if (last !== p.lastName && full.endsWith(` ${p.lastName}`)) full = `${full.slice(0, -p.lastName!.length)}${last}`;
  const fullName = recaseAs(full, uncased, shout);
  const part = (name: string | null, keepFirst: boolean) =>
    name === null ? null : respellPart(recaseAs(name, uncased, shout, keepFirst), fullName);
  // A last name's first word is the name's first only on a row with no first name.
  return { ...p, firstName: part(first, true), lastName: part(last, !p.firstName), fullName: respell(fullName) };
}
