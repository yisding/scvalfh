/**
 * The words of another sport, on the pages of a sport that scores points and cannot end level (Sport.scoring.allowsTies
 * false: basketball and volleyball).
 */

import { around } from '../built-html';

/**
 * Words a page of a sport that scores points and cannot end level (basketball: `Sport.scoring.allowsTies`
 * false) may not print: they are another sport's. Each entry is what is wrong and the pattern that finds it.
 *  - 'goal' / 'goals': a basketball team scores points;
 *  - a tied game: 'tie' or 'ties' (but 'tie for first' and 'tiebreak', which are about level places in a table,
 *    stay: 'tied for 2nd' is how a shared place reads in any sport), 'W-L-T', '0-0-0' and the record in words;
 *  - a goalkeeper's words: 'keeper', 'shutout', 'clean sheet', 'shootout';
 *  - the other builds' programs: 'girls', 'soccer', 'field hockey'.
 * `noTiesSportClaims` applies them to a page's text after the proper nouns the data carries (a tournament called
 * the "Double Goal Coaches Classic", an opponent's name) are taken out.
 *
 * Volleyball cannot end level either (a match is the best of five sets), and its build is the girls' program,
 * so there the other builds' programs are 'boys', 'soccer', 'field hockey' and 'basketball' (OTHER_PROGRAMS,
 * read from the inlined SCVAL_SPORT as src/catalog/sports/deciders.ts reads it).
 */
const OTHER_PROGRAMS =
  process.env.SCVAL_SPORT === 'volleyball'
    ? /\bboys\b|\bsoccer\b|\bfield hockey\b|\bbasketball\b/gi
    : /\bgirls\b|\bsoccer\b|\bfield hockey\b/gi;

export const NO_TIES_SPORT_CLAIMS: ReadonlyArray<{ what: string; pattern: RegExp }> = [
  // "Field goal" is basketball's own word (the stat tables' FG columns); every other goal is another sport's.
  { what: 'says "goal(s)"', pattern: /(?<!\bfield\s)\bgoals?\b/gi },
  // A tie in the table (a tie for 2nd, a tiebreak, a two-way tie, ties are broken by…) is not a tied game.
  { what: 'speaks of a tied game', pattern: /(?<!-way\s)\bties?\b(?!\s+for\b)(?![-\s]?break)(?!\s+(?:are\s+)?broken\b)/gi },
  { what: 'prints a W-L-T record', pattern: /\bW-L-T\b|\b0-0-0\b|won-lost-tied|win-loss-tie|win\/loss\/tie/gi },
  { what: 'uses a goalkeeper’s word', pattern: /\b(?:goal)?keepers?\b|\bgoalies?\b|\bgoalkeeping\b|\bshutouts?\b|\bclean[ -]sheets?\b|\bshootouts?\b/gi },
  { what: 'names another build’s program', pattern: OTHER_PROGRAMS },
];

/**
 * A player's tie to a club, as the recruiting pages word it (/clubs, /clubs/<slug>, /about#recruiting: "a public
 * page ties to it", "pages that tie them to", "each tie checked twice", "every tie", "most ties rest on", "such a
 * tie is not shown as current"). The volleyball and basketball builds have those pages (src/catalog/sports/features.ts
 * HAS_RECRUITING) and no tied game, so these phrases, and only these, are taken out before the tied-game pattern reads the text: "a
 * tie", "1 for a tie", "1 point for every tie" and "each tie awards a point" are still found.
 */
export const CLUB_TIE_WORDS =
  /\bpages?\s+(?:we found\s+|that\s+)?ties?\b|\beach\s+tie\s+checked\b|\bsource\s+for\s+every\s+tie\b|\bevery\s+tie\s+links\b|\bmost\s+ties\s+rest\b|\bsuch\s+a\s+tie\s+is\s+not\s+shown\b/gi;

/**
 * Every NO_TIES_SPORT_CLAIMS hit in `text`, each as '<what> — “…context…”'. `properNouns` are strings the data
 * prints verbatim (tournament names, venue notes, opponents' names): each is removed first, whatever its case, so a
 * name is never read as copy.
 */
export function noTiesSportClaims(text: string, properNouns: readonly string[] = []): string[] {
  let cleaned = text.replace(CLUB_TIE_WORDS, ' ');
  // Longest first, so a name that contains another is removed whole.
  for (const noun of [...new Set(properNouns)].filter((n) => n.trim().length > 0).sort((a, b) => b.length - a.length)) {
    cleaned = cleaned.replace(new RegExp(noun.replace(/[.*+?^${}()|[\]\\]/g, '\\$&').replace(/\s+/g, '\\s+'), 'gi'), ' ');
  }
  const out: string[] = [];
  for (const { what, pattern } of NO_TIES_SPORT_CLAIMS) {
    for (const m of cleaned.matchAll(pattern)) out.push(`${what} — “…${around(cleaned, m.index)}…”`);
  }
  return out;
}
