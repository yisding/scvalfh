/**
 * An archived division's name as the pages print it. A file keeps the name its source prints ('U-14 Girls 11v11', 'Girls
 * U-14', 'U14 7v7 GIRLS Team Division'); every page writes ages as the live events do, 'U14' (DESIGN §74.1).
 */
export function divisionWords(name: string): string {
  return name
    .replace(/\bU-(\d)/g, 'U$1')
    .replace(/^(U\d+) ?- /, '$1 ')
    .replace(/ (?:(?:Team )?Division|RCC)$/, '')
    .replace(/^Adults (Women|Men)$/, '$1')
    .replace(/^OPEN(?: DIVISION)?$/, 'Open')
    .replace(/\((\d+v\d+)\)/, '$1')
    .replace(/\bGIRLS\b/, 'Girls')
    .replace(/\b(?:COED|Co-ed)\b/, 'Co-Ed')
    .replace(/^(Girls|Co-Ed) (U\d+)$/, '$2 $1');
}

/** The same beside a team's name in a list, where 'U16 Girls' says no more than 'U16'. */
export const ageWords = (name: string): string => divisionWords(name).replace(/^(U\d+) Girls$/, '$1');

/** A note of the archive's own, its ages as the pages write them; the quotes from its sources stay as printed. */
export const noteWords = (note: string): string => note.replace(/\bU-(\d)/g, 'U$1');
