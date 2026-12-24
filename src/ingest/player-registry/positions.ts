/**
 * What sources mean by a position: one writes "Midfield/Defense", another "M", and neither disagrees with the other.
 * Only the registry's conflicts and the roster lines' disagreements read positions this way; what a page shows is the
 * source's own word.
 */

/** What a position word means, by what it contains: the first match wins. */
const POSITION_RULES: ReadonlyArray<[RegExp, string]> = [
  [/keep|goal|^gk$|^g$|guard|^pg$|^sg$/, 'G'],
  [/mid|^m$|^mf$|^cm$|^dm$|^am$|^cam$|^cdm$/, 'M'],
  [/def|back|sweep|^d$|^cb$|^lb$|^rb$|^fb$/, 'D'],
  [/forw|attack|strik|wing|^f$|^st$|^cf$|^sf$|^pf$|^lw$|^rw$|^w$|^a$/, 'F'],
  [/^cent(er|re)$|^c$/, 'C'],
];

/** "Midfield/Defense" → {M, D}; "F, M" → {F, M}: what two sources' position words are compared as. */
export function positionCodes(positions: readonly string[]): Set<string> {
  const out = new Set<string>();
  for (const p of positions) {
    for (const part of p.split(/[/,&]|\bor\b|\band\b/i)) {
      const w = part.trim().toLowerCase();
      if (!w) continue;
      out.add(POSITION_RULES.find(([rule]) => rule.test(w))?.[1] ?? w.toUpperCase());
    }
  }
  return out;
}

/** Two lists disagree only when they share nothing once "Midfield" and "M" are read as the same thing. */
export function positionsDisagree(a: readonly string[], b: readonly string[]): boolean {
  const x = positionCodes(a);
  const y = positionCodes(b);
  if (x.size === 0 || y.size === 0) return false;
  return ![...x].some((c) => y.has(c));
}
