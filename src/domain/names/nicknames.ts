/**
 * Common short forms of given names: the table src/domain/players/note-stats.ts reads a coach's note by and
 * src/domain/names/official-name.ts tells a nickname from a full name by. Lower case, accents folded.
 */

/**
 * Common short forms of given names, each mapped to the full names it stands for. Matching goes
 * both ways (a note's "Gabby" finds a roster's Gabrielle, a note's "Gabrielle" a roster's Gabby),
 * and two short forms of one name match each other ("Maddie" and "Madi").
 */
export const NICKNAMES: Record<string, readonly string[]> = {
  abby: ['abigail'], abbie: ['abigail'], abbey: ['abigail'],
  addie: ['addison', 'adelaide', 'adeline'], addy: ['addison', 'adelaide', 'adeline'],
  alex: ['alexandra', 'alexa', 'alexis', 'alexandria'], lexi: ['alexandra', 'alexis', 'alexa'], lexie: ['alexandra', 'alexis', 'alexa'],
  ally: ['allison', 'alison', 'alexandra', 'alyssa'], allie: ['allison', 'alison', 'alexandra', 'alyssa'], ali: ['allison', 'alison', 'alexandra', 'alyssa'],
  annie: ['anna', 'ann', 'anne', 'annabel', 'annabelle'],
  becca: ['rebecca'], becky: ['rebecca'],
  bella: ['isabella', 'issabella', 'isabel', 'isabelle', 'annabella', 'arabella'], izzy: ['isabella', 'isabel', 'isabelle'], izzie: ['isabella', 'isabel', 'isabelle'],
  cali: ['calliope'], cat: ['catherine', 'katherine', 'kathryn', 'caitlin'], kat: ['katherine', 'kathryn', 'catherine'],
  kate: ['katherine', 'kathryn', 'catherine', 'kaitlyn', 'kathleen'], katie: ['katherine', 'kathryn', 'catherine', 'kaitlyn', 'kathleen'], kathy: ['katherine', 'kathryn', 'catherine', 'kathleen'],
  catie: ['catherine', 'katherine', 'kathryn', 'caitlin'],
  cece: ['cecilia', 'cecelia'], charlie: ['charlotte'], callie: ['caroline', 'calista'], caro: ['caroline', 'carolina'],
  ella: ['eleanor', 'elena', 'gabriella', 'isabella', 'ellen'], ellie: ['eleanor', 'elizabeth', 'ellen', 'elena', 'eliana'],
  liz: ['elizabeth'], lizzie: ['elizabeth'], lizzy: ['elizabeth'], beth: ['elizabeth', 'bethany'], libby: ['elizabeth'], eliza: ['elizabeth'], betsy: ['elizabeth'],
  em: ['emma', 'emily', 'emerson', 'emilia'], emmy: ['emma', 'emily', 'emerson', 'emilia'],
  gabby: ['gabrielle', 'gabriella'], gabbi: ['gabrielle', 'gabriella'], gabbie: ['gabrielle', 'gabriella'], gabi: ['gabrielle', 'gabriella'], gaby: ['gabrielle', 'gabriella'],
  jen: ['jennifer'], jenny: ['jennifer'], jess: ['jessica'], jessie: ['jessica'], josie: ['josephine'],
  kenzie: ['mackenzie', 'mckenzie'],
  maddie: ['madison', 'madeline', 'madelyn', 'madeleine'], maddy: ['madison', 'madeline', 'madelyn', 'madeleine'], madi: ['madison', 'madeline', 'madelyn'],
  mandy: ['amanda'], meg: ['megan', 'margaret'], maggie: ['margaret', 'magdalena'],
  nat: ['natalie', 'natalia'], nikki: ['nicole', 'nicola'], liv: ['olivia'], livvy: ['olivia'], livi: ['olivia'],
  rosie: ['rose', 'rosalind', 'rosemary'], sam: ['samantha'], sammy: ['samantha'], sophie: ['sophia'],
  steph: ['stephanie'], tori: ['victoria'], vicky: ['victoria'], val: ['valerie', 'valentina'], andie: ['andrea'],
  stella: ['styliani', 'estella', 'estelle'], maisy: ['margaret'], frankie: ['francine', 'frances', 'francesca'],
  gigi: ['gabriella', 'giuliana', 'gisella', 'giselle', 'georgina', 'virginia'],
  nate: ['nathaniel', 'nathan'],
  brie: ['gabrielle', 'brianna', 'brielle'],
  // The owner's word, 2026-12-13, on club roster names: "Genevieve" for a school's "Eve" (and "Issabella", a
  // spelling of Isabella, is listed with Bella's full forms).
  eve: ['genevieve'],
};

/**
 * One given name in two spellings that are not a short form of each other, and that no respelling rule reaches: a
 * club roster's "Iuliia" is a school roster's "Julia" (two alphabets' spellings), its "Devynn" a school's "Devin"
 * (the owner's word, 2026-12-13). Read by `givenForms` only: src/domain/names/official-name.ts `isNicknameOf` reads
 * NICKNAMES alone, so a spelling here is never called a nickname when a player's name is chosen.
 */
export const SPELLINGS: Record<string, readonly string[]> = {
  iuliia: ['julia', 'yulia'],
  devynn: ['devin'],
};

/** The full names a given name can stand for, itself included, and its other spellings (`SPELLINGS`). */
export function givenForms(name: string): Set<string> {
  const out = new Set([name, ...(NICKNAMES[name] ?? []), ...(SPELLINGS[name] ?? [])]);
  for (const table of [NICKNAMES, SPELLINGS]) {
    for (const [short, full] of Object.entries(table)) if (full.includes(name)) out.add(short);
  }
  return out;
}

/**
 * Whether two given names are forms of one name: the same; one a short form, spelling or full form of the other; or
 * two short forms of one full name ("Maddie" and "Madi"). Two different full names are not matched only because
 * they share a short form: Kathleen and Katherine are both "Kate", Giselle and Gabriella both "Gigi", and are not
 * one name.
 */
export function sameGivenForm(a: string, b: string): boolean {
  if (a === b) return true;
  const mine = givenForms(a);
  if (mine.has(b)) return true;
  const theirs = givenForms(b);
  if (theirs.has(a)) return true;
  const short = (n: string) => n in NICKNAMES || n in SPELLINGS;
  return (short(a) || short(b)) && [...mine].some((f) => theirs.has(f));
}
