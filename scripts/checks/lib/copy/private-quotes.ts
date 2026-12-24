/**
 * Whether a page shows what data/<sport>/clubs.json and data/commitments.json keep but never render (DATA-SOURCES
 * §1.1j2, §1.1j3; DESIGN §17.2, §21.2): a record's `basis`, or a run of a source's verbatim `quote`. Both can name
 * people who are not on the tracked rosters (a club's director, a teammate, a coach), so a hit is a privacy failure,
 * not a style one.
 */

import { LEAK_CHUNK, LEAK_MIN_FRAGMENT, chunkIndex, chunkOccurrences, squashPage, squashed } from './quote-search';

/** The slice of data/field-hockey/clubs.json the leak rule reads. Type-only, so this file stays pure. */
interface LeakAffiliation {
  teamSlug: string;
  fullName: string;
  club: string;
  basis: string;
  sources: ReadonlyArray<{ url: string; quote: string }>;
}

/**
 * An excerpt of a quote (a run of LEAK_MIN_FRAGMENT or more, not the whole fragment) is a leak only
 * when at least this many of its letters and digits are not public vocabulary (`publicTerms`): the
 * site prints school, club and college names, cities and rostered players' names side by side all
 * the time, and a quote that opens "St. Ignatius College Preparatory | San Francisco …" shares a
 * 40-letter run with every page that prints that school and its city.
 */
export const LEAK_MIN_PRIVATE = 20;

/** What the leak rules accept besides the page and the file. */
export interface LeakOptions {
  /**
   * Source URLs whose document the page prints from a source of its own (see affiliationLeaks):
   * a quote from one of these is not reported; a basis always is.
   */
  printsItself?: ReadonlySet<string>;
  /**
   * Names and places the site prints in its own right (scripts/checks/lib/public-terms.ts): they do not count
   * towards LEAK_MIN_PRIVATE. Without them every letter of an excerpt counts as private.
   */
  publicTerms?: readonly string[];
  /**
   * The official lines the page prints from a source of its own, each as the terms it is made of
   * (one all-league award: its title, the player, the school's spellings). A quote fragment made of
   * one line's terms alone, in any order and with the player among them, only restates that line
   * ("Freshman of the Year - Quinley McCarroll, Los Altos" restates SCVAL's "Freshman of the Year:
   * Los Altos- Quinley McCarroll"), so it is not reported. Anything else in the fragment (a
   * teammate, a coach, a club) keeps it a leak, and a basis is always one. scripts/checks/assert-copy.ts
   * passes the archive's award lines (scripts/checks/lib/public-terms.ts ARCHIVE_LINES) for
   * /history/2025-26 alone.
   */
  restatedLines?: ReadonlyArray<ArchiveLine>;
}

/** One official line a page prints: the player, and every other term the line is written with. */
export interface ArchiveLine {
  player: string;
  terms: readonly string[];
}

/**
 * Where `text` (a built page, or a rendered component) shows what data/field-hockey/clubs.json keeps but never
 * renders: an affiliation's `basis`, or a run of at least LEAK_MIN_FRAGMENT letters and digits from a
 * source's verbatim `quote` (split on "…"), whole or excerpted. Both can name people who are not on
 * the tracked rosters — a club's director, a teammate, a coach — so a hit is a privacy failure, not a
 * style one. Returns one line per leak, naming whose record it came from; [] when clean.
 *
 * `printsItself`: source URLs whose document the page prints from a source of its own. A quote is
 * verbatim public text, so a page built from another of the site's sources can show the same words:
 * /history/2025-26 prints the SCVAL 2025-26 all-league PDF, which four quotes copy a line of. A
 * quote from one of these URLs is not reported; a basis — the researchers' own prose, which no
 * other source can print — always is. scripts/checks/assert-copy.ts passes it only for a page that is not
 * built from data/field-hockey/clubs.json and that cites the document itself.
 */
export function affiliationLeaks(
  text: string,
  file: { affiliations: readonly LeakAffiliation[]; listedAffiliations?: readonly LeakAffiliation[] },
  { printsItself, publicTerms = [], restatedLines = [] }: LeakOptions = {},
): string[] {
  return leaks(
    squashPage(text),
    // A listed player's ties (the memberships src/store/clubs/clubs.ts serves as listedAffiliations) are held to the
    // same rule.
    [...file.affiliations, ...(file.listedAffiliations ?? [])].map((a) => ({ who: `${a.teamSlug} / ${a.fullName} (${a.club})`, basis: a.basis, sources: a.sources })),
    printsItself,
    publicTerms,
    restatedLines,
  );
}

/** The slice of data/commitments.json the leak rule reads. Type-only, so this file stays pure. */
interface LeakCommitment {
  teamSlug: string;
  fullName: string;
  college: string;
  basis: string;
  sources: ReadonlyArray<{ url: string; quote: string }>;
}

/**
 * `affiliationLeaks` for data/commitments.json: a commitment's `basis`, or a fragment of a source's
 * verbatim `quote`, shown on a page. Same rule, same threshold, same `printsItself` excuse: a
 * commitment list or a news story can name teammates and coaches who are not on the rosters, so a
 * hit is a privacy failure. One line per leak, naming whose record it came from; [] when clean.
 */
export function commitmentLeaks(
  text: string,
  file: { commitments: readonly LeakCommitment[] },
  { printsItself, publicTerms = [], restatedLines = [] }: LeakOptions = {},
): string[] {
  return leaks(
    squashPage(text),
    file.commitments.map((c) => ({ who: `${c.teamSlug} / ${c.fullName} (${c.college})`, basis: c.basis, sources: c.sources })),
    printsItself,
    publicTerms,
    restatedLines,
  );
}

/**
 * The shared rule: a record's basis anywhere on the page; a whole quote fragment of at least
 * LEAK_MIN_FRAGMENT; or an excerpt of one at least that long with LEAK_MIN_PRIVATE letters and
 * digits that are not public vocabulary. A fragment that only restates one of `restatedLines` is
 * not one (LeakOptions.restatedLines).
 */
function leaks(
  page: string,
  records: ReadonlyArray<{ who: string; basis: string; sources: ReadonlyArray<{ url: string; quote: string }> }>,
  printsItself: ReadonlySet<string> | undefined,
  publicTerms: readonly string[],
  restatedLines: ReadonlyArray<ArchiveLine>,
): string[] {
  const found: string[] = [];
  const occurrences = chunkOccurrences(page, chunkIndex(records));
  /** Whether `text` (squashed) is on the page: a text of LEAK_CHUNK or more starts where its first chunk is found. */
  const onPage = (text: string) =>
    text.length < LEAK_CHUNK
      ? page.includes(text)
      : (occurrences.get(text.slice(0, LEAK_CHUNK)) ?? []).some((at) => page.startsWith(text, at));
  for (const r of records) {
    if (onPage(squashed(r.basis))) found.push(`${r.who}: its basis`);
    for (const s of r.sources) {
      if (printsItself?.has(s.url)) continue;
      const hit = s.quote
        .split('…')
        .some((fragment) => !restates(squashed(fragment), restatedLines) && sharesRun(page, squashed(fragment), publicTerms, occurrences));
      if (hit) found.push(`${r.who}: the quote from ${s.url}`);
    }
  }
  return found;
}

/**
 * Whether `fragment` (squashed) is made of one line's terms and nothing else, the player among
 * them: each term is taken out wherever it occurs, longest first, and nothing may be left.
 */
export function restates(fragment: string, lines: ReadonlyArray<ArchiveLine>): boolean {
  if (fragment === '') return false;
  return lines.some((line) => {
    const player = squashed(line.player);
    if (player === '' || !fragment.includes(player)) return false;
    const terms = [...new Set([player, ...line.terms.map(squashed)])]
      .filter(Boolean)
      .sort((a, b) => b.length - a.length);
    let rest = fragment;
    for (const term of terms) rest = rest.split(term).join('\u0000');
    return rest.replace(/\u0000/g, '') === '';
  });
}

/**
 * For each position of `fragment`, how many of its letters and digits up to there are NOT covered by
 * a public term (a prefix sum, so a run's private count is two lookups). Kept per terms list and
 * fragment: both are fixed for a whole assert-copy run.
 */
const PRIVATE_COUNTS = new WeakMap<readonly string[], Map<string, Int32Array>>();

/** Public terms shorter than this, in letters and digits, are not set aside. */
const MIN_PUBLIC_TERM = 5;

function privateCounts(fragment: string, publicTerms: readonly string[]): Int32Array {
  let byFragment = PRIVATE_COUNTS.get(publicTerms);
  if (!byFragment) {
    byFragment = new Map();
    PRIVATE_COUNTS.set(publicTerms, byFragment);
  }
  let counts = byFragment.get(fragment);
  if (counts) return counts;
  const isPublic = new Uint8Array(fragment.length);
  for (const term of publicTerms) {
    const t = squashed(term);
    // An abbreviation or a short mascot ("SI", "Rams") would mark letters inside unrelated words.
    if (t.length < MIN_PUBLIC_TERM) continue;
    for (let at = fragment.indexOf(t); at !== -1; at = fragment.indexOf(t, at + 1)) isPublic.fill(1, at, at + t.length);
  }
  counts = new Int32Array(fragment.length + 1);
  for (let i = 0; i < fragment.length; i++) counts[i + 1] = counts[i] + (isPublic[i] ? 0 : 1);
  byFragment.set(fragment, counts);
  return counts;
}

/**
 * Whether `page` shows `fragment` (squashed): the whole of it, at least LEAK_MIN_FRAGMENT long; or a
 * run of it at least that long, from anywhere in it, with LEAK_MIN_PRIVATE letters and digits that no
 * public term covers. Any run that long contains one of the fragment's aligned chunks of half that
 * length (rounded up), so only those chunks are looked for, and each place one is found is extended
 * both ways along the fragment to measure the shared run. Where every chunk is found is read from
 * `occurrences` (chunkOccurrences: one pass over the page for all the records' chunks), not searched
 * for chunk by chunk: assert-copy checks some 2,000 chunks against each of thousands of pages. A
 * whole fragment on the page starts with an occurrence of its first chunk.
 */
function sharesRun(
  page: string,
  fragment: string,
  publicTerms: readonly string[],
  occurrences: ReadonlyMap<string, readonly number[]>,
): boolean {
  if (fragment.length < LEAK_MIN_FRAGMENT) return false;
  const size = LEAK_CHUNK;
  if ((occurrences.get(fragment.slice(0, size)) ?? []).some((at) => page.startsWith(fragment, at))) return true;
  for (let start = 0; start + size <= fragment.length; start += size) {
    const chunk = fragment.slice(start, start + size);
    for (const at of occurrences.get(chunk) ?? []) {
      let before = 0;
      while (before < start && before < at && page[at - before - 1] === fragment[start - before - 1]) before++;
      let after = size;
      while (start + after < fragment.length && at + after < page.length && page[at + after] === fragment[start + after]) {
        after++;
      }
      if (before + after < LEAK_MIN_FRAGMENT) continue;
      const counts = privateCounts(fragment, publicTerms);
      if (counts[start + after] - counts[start - before] >= LEAK_MIN_PRIVATE) return true;
    }
  }
  return false;
}
