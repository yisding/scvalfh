/**
 * What a coach typed into MaxPreps' 50-character `contest.location`: a venue, a note, or a note that says the game went
 * to overtime. Pure. Held by tests/ingest/sources/maxpreps/coach-note.test.ts.
 */

/**
 * MaxPreps' `contest.location` is a 50-character field, and it is free text: real values in this
 * season include "Senior Night", "Scrimmage", "Too be rescheduled", a coach's scoring note and a
 * genuine venue. Two consequences, both handled here.
 *
 * 1. A value that literally starts "Location:" IS a venue statement, and treating it as a note
 *    let the game page say "Hosted by St. Ignatius, San Francisco" directly above its own
 *    "Note: Location: Archbishop Mitty High School" — two places 45 miles apart, on one page.
 *    That prefix is unambiguous, so the rest of the string becomes `venue.name`.
 * 2. Anything else stays a note, but a note cut off at the source limit is marked as cut off:
 *    "…Noa played last quart" shipped verbatim and read as our bug rather than MaxPreps'.
 */
const LOCATION_LIMIT = 50;

export function splitLocation(raw: string | null | undefined): {
  name?: string;
  text: string | null;
} {
  const trimmed = raw?.trim();
  if (!trimmed) return { text: null };

  const venue = /^location\s*:\s*(.+)$/i.exec(trimmed);
  if (venue && venue[1].trim()) return { name: venue[1].trim(), text: null };

  // At the source's field limit and not ending on a sentence: drop the partial word and say so.
  if (trimmed.length >= LOCATION_LIMIT - 1 && !/[.!?…]$/.test(trimmed)) {
    const lastSpace = trimmed.lastIndexOf(' ');
    const kept = lastSpace > 0 ? trimmed.slice(0, lastSpace) : trimmed;
    return { text: `${kept.replace(/[,;:]$/, '')}…` };
  }
  return { text: trimmed };
}

/** The count a word before "OT" names: "double OT" is 2, "triple overtime" 3. */
const OT_COUNT_WORDS: Readonly<Record<string, number>> = {
  double: 2, two: 2, triple: 3, three: 3, quadruple: 4, four: 4, five: 5, six: 6,
};

/**
 * The overtime periods a game note says were played: the count it names ("double OT" / "2OT" 2, "triple
 * overtime" / "3 OT" / "OT3" 3, up to 6), 1 for any other mention of overtime ("tied in OT 1:1", "won in
 * overtime"), 0 for none; the largest count of the note's mentions. "OT" counts only in capitals and as a word
 * of its own (never "OTHS"); a mention right after "no", "not", "without" or "never" ("no OT", "not overtime",
 * "without OT") is not overtime. A digit that is part of a score ("3-2 OT", "OT 2-1", "62-60 3OT" reads 3) is
 * not a count.
 * Homestead–Cupertino (Oct 5): MaxPreps records 0 overtime periods, the coach's note "tied in OT
 * 1:1  goal scored by Emery Borges".
 */
export function overtimeFromNote(text: string | null | undefined): number {
  if (!text) return 0;
  const ot = /(?<![\p{L}])OT(?![\p{L}])|\bover[\s-]?times?\b/giu;
  let periods = 0;
  for (const m of text.matchAll(ot)) {
    // "OT" only in capitals; "overtime" in any case.
    if (/^ot$/i.test(m[0]) && m[0] !== 'OT') continue;
    const before = text.slice(0, m.index);
    const after = text.slice(m.index + m[0].length);
    // What gives THIS mention a count: "double OT", "two overtimes", "2OT", "3 overtimes", "OT2". A digit
    // that is part of a score ("3-2 OT", "OT 2-1") does not.
    const word = /\b(double|two|triple|three|quadruple|four|five|six)[\s-]?$/i.exec(before);
    const digitBefore = word ? null : /(?:^|[\s(])([2-6])[\s-]?$/.exec(before);
    const digitAfter = word || digitBefore ? null : /^([2-6])(?![\d:\-–])/.exec(after);
    const counted = word ?? digitBefore;
    const count = word
      ? OT_COUNT_WORDS[word[1].toLowerCase()]
      : digitBefore
        ? Number(digitBefore[1])
        : digitAfter
          ? Number(digitAfter[1])
          : 1;
    // "no OT", "not OT", "without overtime", "never OT", "no double OT": negated whatever counts
    // it. Only a negation right before the mention: "no goals in OT" still says there was one.
    const stem = counted ? before.slice(0, before.length - counted[0].length) : before;
    if (/\b(?:no|not|without|never)\s*$/i.test(stem)) continue;
    periods = Math.max(periods, count);
  }
  return periods;
}
