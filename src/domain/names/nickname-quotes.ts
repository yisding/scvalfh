/**
 * How the site writes a nickname a name carries: in straight double quotes, never in parentheses (the owner's word,
 * 2026-12-14: "use quotes not parentheses across the board for nicknames"). "Elizabeth (Ellie) Suarez", as a roster
 * types it, is shown as 'Elizabeth "Ellie" Suarez'; curly quotes are written straight, and a run of spaces is one
 * ("YuEn   (Aries) Ng"). Parentheses that hold no nickname stay as typed: a pronunciation ("Ava Bella (ah-Va) Spencer",
 * lower case), a note ("(GK)" is all capitals only when it trails the name), and anything after the last name
 * ("Audrey Pin (Gamecho)"), since a nickname goes before it.
 *
 * Pure, and free of the registry: the pages call it on any name they show that no registry row stands behind (a club
 * league roster's row), and lib/players/nickname.ts on every player's.
 */
export function nicknameInQuotes(name: string): string {
  return name
    .replace(/“([^“”"]+)”/gu, '"$1"')
    .replace(/\s*\((\p{Lu}[\p{L}'’-]*(?: [\p{L}'’-]+)?)\)(?=\s*\S)/u, ' "$1" ')
    .replace(/\s+/g, ' ')
    .trim();
}
