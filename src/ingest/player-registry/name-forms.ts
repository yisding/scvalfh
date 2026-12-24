/**
 * Whether two spellings are one person's name: the forms a club's roster, a recruiting page and a school's roster give
 * one player ("Ben" and "Benjamin", a middle name left out, a letter doubled). `isAnotherFormOf` is the rule and
 * decides nothing alone: every caller also asks for a class year, a school or a record that agrees.
 *
 * tests/ingest/player-registry/name-forms.test.ts holds the pairs it must and must not join.
 */

import { editDistance, nameKey, nameTokens, slipApart } from '../../domain/names/name-compare';
import { givenForms } from '../../domain/names/nicknames';

/**
 * Pairs of names a person has judged one player each, one by one, where the rules of `isAnotherFormOf` read two. Each
 * pair rests on the player's own recruiting page, which names her school, her class year as the school's roster gives
 * it and the club's team, and which an earlier round had already linked to the school's player
 * (data/player-accounts.json): a name the page and the club roster give and the school's roster shortens; a pair with no such page
 * says what it rests on. Never a rule: a hyphenated surname stays whole elsewhere ("Sam Smith-Jones" is not "Sam
 * Smith"), and "Millie" is no short form of any name in src/domain/names/nicknames.ts.
 */
const ONE_PLAYER_NAMES: ReadonlyArray<readonly [string, string]> = [
  // Monterey; Sand City's SAND 17-Gold (2025-26); her Hudl profile names Monterey High School and the class of 2027.
  ['Della Daniels', 'Della Daniels-Rienecker'],
  // Saint Francis (Mountain View); MVVC G 15 Red (2025-26); her Hudl profile names Saint Francis and the class of 2029.
  ['Millie Young', 'Kamille Young'],
  // Saint Francis (Mountain View), class of 2028; Red Rock's 2025-26 roster as Genevieve: her NCSA and Hudl pages, filed
  // under her on the school's list, spell her Genevieve Casamento, and the Hudl page lists her Red Rock team.
  ['Vivi Casamento', 'Genevieve Casamento'],
  // San Mateo, class of 2028; UVA 16 Matt (2025-26) as Luella LaRochelle, the first half of her surname: her Hudl profile
  // names that team and San Mateo's varsity, and her claimed Prep Dig page San Mateo (the owner's word, 2026-12-14).
  ['Luella Larochelle-Tran', 'Luella LaRochelle'],
  // Burlingame, class of 2028; Academy North 16 National (2025-26) as Catarina Brione de Oliveira, her surname whole:
  // her own pages name Burlingame and the class of 2028 (2026-12-14, after Luella Larochelle-Tran).
  ['Catarina Brione', 'Catarina Brione de Oliveira'],
  // Westmont, class of 2027; Red Rock 17 Eric (2025-26) as Kai Oberhofer: her MaxPreps career (2u1npetfc0t) names her
  // Kai on the 2025-26 stat sheet and Lena on the 2026-27 roster (2026-12-14, the past rosters' read).
  ['Lena Oberhofer', 'Kai Oberhofer'],
  // Monterey, class of 2029; IMUA 15 National Veronica (2025-26) as Katelyn Gera: her MaxPreps career (66dr9mvkfb3sc)
  // names her Katy on Monterey's JV, and IMUA plays in Marina, next to Monterey (2026-12-14, the second web round).
  ['Katy Gera', 'Katelyn Gera'],
  // Saint Francis (Mountain View) JV, class of 2030; MVLA ECNL RL G2011/12 (2026-27) as Gabriela Basterra Ronda: a short
  // form of the first name and a second surname left out, each of which the rules read alone but not together. No page of
  // hers joins the two: it rests on a surname no other tracked school or kept club roster has, the class year, the
  // position (forward) and a schoolmate on the team (the owner's word, 2026-12-22).
  ['Gabi Basterra', 'Gabriela Basterra Ronda'],
  // Woodside, class of 2028; MVVC G 16 White (2025-26) #3: her Hudl profile has that team and number, and MaxPreps' 2025-26
  // Woodside roster has the club's first name in her grade.
  ['Emie Aiken', 'Emerson Aiken'],
  // Los Gatos, class of 2029; Vision 15 Blue (2025-26) #11: her Hudl profile is headed with both first names.
  ['Lulu Farwell', 'Lyndon Farwell'],
  // Leland, class of 2030; Panda 14-1 (2025-26) #8: her Hudl profile, under the club's first name, has that team and
  // Leland's varsity #6, which is Jessica on MaxPreps.
  ['Jessica Zhu', 'Jiayin Zhu'],
  // Monterey, class of 2028; SAND 16-Gold (2025-26): her Hudl profile, under the club's first name, has Monterey's varsity #2.
  ['Drea Chung', 'Andrea Chung'],
  // Los Altos, class of 2028; ENCORE 16 Red (2025-26) #18: her Hudl profile is headed with both first names.
  ['Ella Cabalu', 'Elyse Cabalu'],
  // Archbishop Riordan, class of 2027; SF Elite 18 Gold (2025-26): MaxPreps' 2025-26 roster and the school's 2026 roster have
  // the club's first name at #25, the number her Hudl profile has with Ella.
  ['Ella Schaumkel', 'Alliel Schaumkel'],
  // Sacred Heart Cathedral, class of 2027; SF Elite 17 Rachael (2025-26): her SportsRecruits page, under the club's first
  // name, names the school.
  ['Mymy Lapuz', 'Mileena Lapuz'],
  // Saint Francis (Mountain View), class of 2028; NorStar 16-1 (2025-26): her NCSA page, under the club's first name, names
  // the school and the club.
  ['Jasi Lemoge', 'Jaslynn Lemoge'],
  // Lincoln (San Francisco), class of 2028; SF TREMORS 16 WOLVERINES (2025-26): her NCSA and Prep Dig pages have the club's
  // spelling and name the school.
  ['Ana S Garcia Cruz', 'Ana Sofia Garcia-Cruz'],
  // Palo Alto, class of 2028; Academy North 16 National (2025-26) #22: her Hudl profile has that team and number.
  ['Dani Friend', 'Jordana Friend'],
  // Mountain View, class of 2028; Vision 16 Blue (2025-26) #13: her Hudl profile and the club's own list have that team and
  // number.
  ['Allie Lai', 'Alessandra Lai'],
  // Pioneer, class of 2029; MVVC G 16 Black (2025-26) #3: her Hudl profile has that team and number.
  ['Lauren Parubrub', 'Lauren Thompson-Parubrub'],
  // Sacred Heart Prep, class of 2028; ENCORE 16 Red (2025-26) #6: her Hudl profile has that team and number.
  ['Gigi Castaillac', 'Gabrielle Castaillac'],
  // Stevenson, class of 2028; SAND 16-Black (2025-26) #15: her Hudl profile has that team and number.
  ['Gabi Tight', 'Gabriela Tight'],
  // Aptos, class of 2027; Main Beach 17 Elite (2025-26): her Hudl and Prep Dig pages name the club, and no other tracked
  // school has a player of either name.
  ['Mady Reed', 'Madison Reed'],
  // Santa Teresa; Stingray 15 Black (2025-26): MaxPreps' 2025-26 varsity has one player of the surname, under the club's first
  // name, and the 2026-27 varsity one, under the long form.
  ['Lillian Phung', 'Lily Phung'],
];

/** The names (as `nameKey`s) a person has judged to be the same player as this one (`ONE_PLAYER_NAMES`). */
export const judgedOneWith = (name: string): string[] => {
  const key = nameKey(name);
  return ONE_PLAYER_NAMES.flatMap(([a, b]) => (nameKey(a) === key ? [nameKey(b)] : nameKey(b) === key ? [nameKey(a)] : []));
};

/**
 * Whether a club roster's `rosterName` is another form of a high school row's name (src/domain/clubs/clubs-schema.ts
 * `rosterName`): the same last word, and first names that are a nickname pair (src/domain/names/nicknames.ts), one the
 * start of the other ("Ben", "Benjamin"; three letters at least), or one spelling of the other (`respelled`). A middle
 * name on either side is not compared ("Ranvijay Abhimanyu Sinha" and "Ranvijay Sinha"); a second given name in
 * parentheses after the first is one of the first names (`givenNames`: "Aaron (Yaozeng) Huang", "Yaozeng Huang").
 * Or the same first name and a one-word last name respelled (`slipApart`: "Mikkel Palateo", "Mikkel Palattao"): a
 * school roster that corrects a surname's spelling must not leave a tie its club roster backs unbacked.
 * Or a middle name gone by (`byMiddleName`: "Regina Stella Broshear", "Stella Broshear").
 * Or a second surname left out (`bySecondSurname`: "Marlenne Monge Caceres", "Marlenne Monge").
 * Or a pair a person has judged one player by name (`ONE_PLAYER_NAMES`), which no rule here reads as one.
 */
export function isAnotherFormOf(rowName: string, listedName: string): boolean {
  if (judgedOneWith(rowName).includes(nameKey(listedName))) return true;
  const row = nameTokens(rowName);
  const roster = nameTokens(listedName);
  if (row.length < 2 || roster.length < 2) return false;
  // Two generations of a name are two people: "John Smith Jr." is never "John Smith Sr.", though either may be "John Smith".
  const [rowSuffix, rosterSuffix] = [generationOf(rowName), generationOf(listedName)];
  if (rowSuffix !== null && rosterSuffix !== null && rowSuffix !== rosterSuffix) return false;
  if (surnameRespelled(withoutGeneration(rowName), withoutGeneration(listedName))) return true;
  if (byMiddleName(nameWords(rowName), nameWords(listedName))) return true;
  if (bySecondSurname(nameWords(rowName), nameWords(listedName))) return true;
  if (!sameSurname(rowName, listedName)) return false;
  return givenNames(rowName, row[0]).some((a) => givenNames(listedName, roster[0]).some((b) => sameGivenName(a, b)));
}

/**
 * A name's words as it spaces them, each folded, the generation and anything that is no name ("(GK)", a grade) left
 * out: a hyphenated surname is one word here ("Smith-Jones"), where `nameTokens` reads two. What `byMiddleName` and
 * `bySecondSurname` count, so "Sam Smith-Jones" is never "Sam Smith" with a second surname left out.
 */
function nameWords(name: string): string[] {
  return withoutGeneration(name)
    .trim()
    .split(/\s+/)
    .map((w) => nameTokens(w).join('-'))
    .filter((w) => w !== '');
}

/**
 * One who goes by her middle name: one side is three words, the other its last two ("Regina Stella Broshear" on a
 * club roster, "Stella Broshear" on her school's). The words are compared as they are:
 * no nickname and no respelling, since the first name is already set aside.
 */
function byMiddleName(a: readonly string[], b: readonly string[]): boolean {
  const [short, long] = a.length <= b.length ? [a, b] : [b, a];
  return short.length === 2 && long.length === 3 && short[0] === long[1] && short[1] === long[2];
}

/**
 * A second surname one side leaves out: one side is three words, the other its first two ("Marlenne Monge Caceres" on
 * a club roster, "Marlenne Monge" on her school's). The words are compared as they are.
 */
function bySecondSurname(a: readonly string[], b: readonly string[]): boolean {
  const [short, long] = a.length <= b.length ? [a, b] : [b, a];
  return short.length === 2 && long.length === 3 && short[0] === long[0] && short[1] === long[1];
}

/**
 * The same first name and a one-word last name a slip of the pen apart ("Mikkel Palateo", "Mikkel Palattao"): the
 * weaker of `isAnotherFormOf`'s two cases, since two people can share a first name and have surnames that close
 * ("Isabella Cortes", "Isabella Porten"). Never true of the same surname.
 */
export function surnameRespelled(rowName: string, listedName: string): boolean {
  const row = nameTokens(rowName);
  const roster = nameTokens(listedName);
  return (
    oneWordSurname(rowName) && oneWordSurname(listedName) && row.length === 2 && roster.length === 2 && row[0] === roster[0] && row[1] !== roster[1] && slipApart(row[1], roster[1])
  );
}

/** "Mikkel Palateo": a first name and one plain last word. Not "Sam O-Martin" (a compound surname is compared whole). */
function oneWordSurname(name: string): boolean {
  const words = name.trim().split(/\s+/);
  return words.length === 2 && /^[\p{L}'’]+$/u.test(words[1]);
}

function sameGivenName(a: string, b: string): boolean {
  if (a === b) return true;
  if (givenForms(a).has(b) || givenForms(b).has(a)) return true;
  if (Math.min(a.length, b.length) >= 3 && (a.startsWith(b) || b.startsWith(a))) return true;
  return respelled(a, b);
}

/**
 * The first name, and a second given name the name itself gives in parentheses straight after it: "Aaron (Yaozeng)
 * Huang" is Aaron and Yaozeng, so a club roster's "Yaozeng Huang" is another form of it. Only one word, and only
 * there: "(GK)" or a parenthesised note anywhere else is not a name.
 */
function givenNames(name: string, first: string): string[] {
  const m = /^\s*\S+\s+(?:\(\s*([^()\s]+)\s*\)|"([^"\s]+)"|“([^“”\s]+)”)\s+\S/u.exec(name);
  const other = m ? nameTokens(m[1] ?? m[2] ?? m[3]) : [];
  return other.length === 1 && other[0] !== first ? [first, other[0]] : [first];
}

/**
 * The same last name, compared whole: a hyphenated surname is one word ("Gklaros-Stavropoulos" is never
 * "Papas-Stavropoulos"), and a space where the other has a hyphen changes nothing ("Gklaros Stavropoulos"). A middle
 * name one side gives and the other leaves out is the one difference allowed ("Ranvijay Abhimanyu Sinha", "Ranvijay
 * Sinha"): the side with one surname word must have the other side's last word.
 */
function sameSurname(rowName: string, listedName: string): boolean {
  const [a, b] = [surnameWords(rowName), surnameWords(listedName)];
  if (a.length === 0 || b.length === 0) return false;
  if (nameKey(a.join(' ')) === nameKey(b.join(' '))) return true;
  const [short, long] = a.length <= b.length ? [a, b] : [b, a];
  return short.length === 1 && long.length > 1 && nameKey(short[0]) === nameKey(long.at(-1)!);
}

/**
 * Every word after the first that has a letter in it: the surname, and any middle name before it. A generational
 * suffix after it ("Jr.", "Sr", "II" to "IV") is not part of the surname: Hollister's "Rudy Lopez Jr." is the
 * "Rudy Lopez" of his club's roster (2026-12-12).
 */
const surnameWords = (name: string): string[] => {
  const words = name.trim().split(/\s+/).slice(1).filter((w) => nameKey(w) !== '');
  return words.length > 1 && GENERATIONAL.test(words.at(-1)!) ? words.slice(0, -1) : words;
};

const GENERATIONAL = /^(jr|sr|ii|iii|iv)\.?,?$/i;

/** A name's generational suffix ("jr", "iii"), when its last word after the surname is one; else null. */
function generationOf(name: string): string | null {
  const words = name.trim().split(/\s+/);
  const last = words.at(-1)!;
  return words.length > 2 && GENERATIONAL.test(last) ? last.replace(/[.,]/g, '').toLowerCase() : null;
}

/** The name without its generational suffix: "Mikkel Palateo Jr." is "Mikkel Palateo" (surnameRespelled reads two words). */
function withoutGeneration(name: string): string {
  return generationOf(name) === null ? name : name.trim().split(/\s+/).slice(0, -1).join(' ');
}

/**
 * The keys two names must share one of for `isAnotherFormOf` to hold, so that a comparison need not try every
 * pair: the first name (a surname respelled keeps it), the whole surname, and its last word (a middle name left
 * out). A superset, but for a judged pair (`ONE_PLAYER_NAMES`), looked up by itself: `isAnotherFormOf` still decides.
 */
export function formKeys(name: string): { first: string | null; surname: string; last: string } {
  const words = surnameWords(name);
  return { first: nameTokens(name)[0] ?? null, surname: nameKey(words.join(' ')), last: nameKey(words.at(-1) ?? '') };
}

/**
 * One spelling of a first name for another: a letter doubled or dropped ("Viviana", "Vivianna"; "Citlaly", "Citaly")
 * or one vowel for another ("Garren", "Gerren"), in names of five letters or more. Two names one consonant apart are
 * two names ("Rylan", "Dylan"; "Gigi", "Gina"), and so are two letters apart ("Olivia", "Alicia").
 */
function respelled(a: string, b: string): boolean {
  if (Math.min(a.length, b.length) < 5 || editDistance(a, b) !== 1) return false;
  if (a.length !== b.length) return true;
  const i = [...a].findIndex((c, k) => c !== b[k]);
  return /[aeiouy]/.test(a[i]) && /[aeiouy]/.test(b[i]);
}
