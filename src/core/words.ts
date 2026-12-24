/**
 * Numbers and lists as the site prints them: dashes, plurals, ordinals, signs. Client-safe: it imports nothing.
 */

/** U+2212 MINUS SIGN — the typographic minus the design uses for negative differentials. */
export const MINUS = '−';

/** U+2013 EN DASH — the "no score" glyph (DESIGN §5.3). */
export const EN_DASH = '–';

/** U+2014 EM DASH — the "no value at all" glyph in tables. */
export const EM_DASH = '—';

/**
 * Count copy with real plurals: `plural(1, 'game')` → '1 game', `plural(3, 'game')` →
 * '3 games', `plural(2, 'loss', 'losses')` → '2 losses'.
 */
export function plural(n: number, one: string, many: string = `${one}s`): string {
  return `${n} ${n === 1 ? one : many}`;
}

/** '+30' / '−24' / '0' — always signed, U+2212 for negatives (DESIGN §5.6). */
export function signedGd(gd: number | null): string {
  if (gd === null) return EM_DASH;
  if (gd === 0) return '0';
  return gd > 0 ? `+${gd}` : `${MINUS}${Math.abs(gd)}`;
}

/** '.625' / '1.000' / '.000' — the leading zero is dropped, sports-table convention. */
export function winPct(value: number): string {
  const s = value.toFixed(3);
  return s.startsWith('0.') ? s.slice(1) : s;
}

/** '0.0' for a genuine zero, em dash for nothing reported (DESIGN §8). */
export function perGame(total: number | null, gp: number): string {
  if (total === null || gp === 0) return EM_DASH;
  return (total / gp).toFixed(1);
}

/** '1st', '2nd', '3rd', '4th', '11th', '21st'. */
export function ordinal(n: number): string {
  const mod100 = n % 100;
  if (mod100 >= 11 && mod100 <= 13) return `${n}th`;
  switch (n % 10) {
    case 1:
      return `${n}st`;
    case 2:
      return `${n}nd`;
    case 3:
      return `${n}rd`;
    default:
      return `${n}th`;
  }
}

const NUMBER_WORDS = [
  'zero', 'one', 'two', 'three', 'four', 'five', 'six', 'seven', 'eight', 'nine', 'ten',
] as const;

/** 'zero' … 'ten' for a whole number 0-10, its digits otherwise ('six', '49'). */
export function numberWord(n: number): string {
  return Number.isInteger(n) && n >= 0 && n <= 10 ? NUMBER_WORDS[n] : String(n);
}

const ORDINAL_WORDS = [
  'zeroth', 'first', 'second', 'third', 'fourth', 'fifth', 'sixth', 'seventh', 'eighth', 'ninth', 'tenth',
] as const;

/** 'zeroth' … 'tenth' for a whole number 0-10, `ordinal` otherwise ('fourth', '11th'). */
export function ordinalWord(n: number): string {
  return Number.isInteger(n) && n >= 0 && n <= 10 ? ORDINAL_WORDS[n] : ordinal(n);
}

/**
 * 'A', 'A and B', 'A, B and C'; with `conj` 'or' every contender for one seat ('A, B or C'), and with '&' the compact
 * leader line ('A, B & C'). An empty list is ''.
 */
export function listWords(words: readonly string[], conj: 'and' | 'or' | '&' = 'and'): string {
  if (words.length <= 1) return words[0] ?? '';
  return `${words.slice(0, -1).join(', ')} ${conj} ${words[words.length - 1]}`;
}
