/**
 * Finding a club by any name its teams play under (DESIGN §74.3): 'FDL' finds Fer De Lance. Pure, for the /national-clubs
 * list on the server and its search box in the browser (FindClub.tsx).
 */

/** Lower case, accents and apostrophes off, anything else but a letter or digit a space. */
export function clubWords(s: string): string {
  return s
    .normalize('NFKD')
    .replace(/[\u0300-\u036f'’]/g, '')
    .toLowerCase()
    .replace(/[^a-z0-9]+/g, ' ')
    .trim();
}

/** The words of a club's other names that its own does not have, each once: what the row carries for the search. */
export function otherNameWords(name: string, others: readonly string[]): string {
  const own = new Set(clubWords(name).split(' '));
  return [...new Set(others.flatMap((o) => clubWords(o).split(' ')))].filter((w) => w !== '' && !own.has(w)).join(' ');
}

/** Whether every word of the query starts a word of `text` (already clubWords). An empty query finds everything. */
export function findsClub(text: string, query: string): boolean {
  const words = clubWords(query).split(' ').filter(Boolean);
  const have = text.split(' ');
  return words.every((w) => have.some((h) => h.startsWith(w)));
}
