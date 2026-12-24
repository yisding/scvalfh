/**
 * How the site writes a nickname a name carries: in straight double quotes, never in parentheses, everywhere a name is
 * shown. "Ann (Annie) Smith", as a roster types it, is 'Ann "Annie" Smith'; curly quotes are written straight, and a run
 * of spaces is one. Parentheses that hold no nickname stay as typed: a pronunciation ("Ann (ah-Nn) Smith", lower case), a
 * note ("(GK)" is all capitals only when it trails the name), and anything after the last name ("Ann Lee (Smith)"),
 * since a nickname goes before it.
 *
 * Pure, and free of the registry: the pages call it on any name they show that no registry row stands behind (a club
 * league roster's row), and src/domain/players/roster-row.ts on every roster row's.
 */
export function nicknameInQuotes(name: string): string {
  return name
    .replace(/“([^“”"]+)”/gu, '"$1"')
    .replace(/\s*\((\p{Lu}[\p{L}'’-]*(?: [\p{L}'’-]+)?)\)(?=\s*\S)/u, ' "$1" ')
    .replace(/\s+/g, ' ')
    .trim();
}
