/** An acronym opening a name: 'SCCAL', 'AAA/CIF …', never 'Avocado'. */
const ACRONYM = /^[A-Z]{2,}\b/;

/** The letters whose names open on a vowel sound: 'ay', 'ee', 'ef', 'aitch', 'eye', 'el', 'em', 'en' … */
const VOWEL_LETTER_NAME = /^[AEFHILMNORSX]/;

/**
 * 'a' or 'an' before a name, as it is read aloud: an acronym letter by letter ("an SCCAL league game", "a PCAL team"),
 * any other as a word ("an Avocado team", "a Sunset team").
 */
export function articleFor(name: string): 'a' | 'an' {
  return (ACRONYM.test(name) ? VOWEL_LETTER_NAME.test(name) : /^[aeiou]/i.test(name)) ? 'an' : 'a';
}
