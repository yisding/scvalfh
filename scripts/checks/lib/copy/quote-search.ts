/**
 * Finds the private quotes' text on a page, fast: both squashed to letters and digits, and every quote's chunks looked
 * for in one pass over the page. scripts/checks/assert-copy.ts checks some 2,000 chunks against each of thousands of
 * pages, so what is fixed for a run is kept, and nothing is searched for one chunk at a time.
 */

/** A quote fragment shorter than this (in letters and digits) is too common to call a leak. */
export const LEAK_MIN_FRAGMENT = 40;

const LEAK_ENTITIES: Readonly<Record<string, string>> = { amp: '&', quot: '"', apos: "'", lt: '<', gt: '>', nbsp: ' ' };

/** The last page squashed, kept: assert-copy runs affiliationLeaks and commitmentLeaks on each page in turn. */
let lastPage: { text: string; squashed: string } | undefined;

export function squashPage(text: string): string {
  if (lastPage?.text !== text) lastPage = { text, squashed: squash(text) };
  return lastPage.squashed;
}

/**
 * Lower-case letters and digits only, after decoding what can hide them: tags, HTML entities
 * (`&amp;`, `&#x27;`, `&rsquo;`) and the JSON escapes of an inline RSC payload (`&`, `\"`).
 * Spacing, punctuation and line breaks then cannot split a match.
 */
function squash(text: string): string {
  return text
    .replace(/<[^>]*>/g, ' ')
    .replace(/\\u([0-9a-f]{4})/gi, (_m, hex: string) => String.fromCharCode(Number.parseInt(hex, 16)))
    .replace(/&(#x[0-9a-f]+|#\d+|[a-z]+);/gi, (m, e: string) => {
      if (e[0] !== '#') return LEAK_ENTITIES[e.toLowerCase()] ?? ' ';
      const code = e[1] === 'x' || e[1] === 'X' ? Number.parseInt(e.slice(2), 16) : Number(e.slice(1));
      return code <= 0x10ffff ? String.fromCodePoint(code) : m;
    })
    .toLowerCase()
    .replace(/[^a-z0-9]/g, '');
}

/** `squash` of a record's text, kept: assert-copy checks every built page against the same records. */
const SQUASHED = new Map<string, string>();

export function squashed(text: string): string {
  let value = SQUASHED.get(text);
  if (value === undefined) {
    value = squash(text);
    SQUASHED.set(text, value);
  }
  return value;
}

/** The length of the aligned chunks sharesRun looks for: any shared run of LEAK_MIN_FRAGMENT holds one. */
export const LEAK_CHUNK = Math.ceil(LEAK_MIN_FRAGMENT / 2);

/**
 * A polynomial hash of LEAK_CHUNK characters, mod 2^32, that slides one character at a time:
 * h(s) = Σ s[i]·BASE^(LEAK_CHUNK-1-i). A matching hash is only a candidate; every match is then
 * compared character for character, so a collision costs a comparison and never a false hit.
 */
const CHUNK_BASE = 257;

const CHUNK_TOP = (() => {
  let p = 1;
  for (let i = 1; i < LEAK_CHUNK; i++) p = Math.imul(p, CHUNK_BASE);
  return p;
})();

function chunkHash(text: string, from: number): number {
  let h = 0;
  for (let i = from; i < from + LEAK_CHUNK; i++) h = (Math.imul(h, CHUNK_BASE) + text.charCodeAt(i)) | 0;
  return h;
}

/** The low bits of a hash that the prefilter of chunkOccurrences reads: most page positions stop there. */
const CHUNK_FILTER_BITS = 16;

/**
 * Every aligned chunk of the records' quote fragments and the first chunk of each basis, by hash, with a bit table of
 * the hashes' low bits.
 */
interface ChunkIndex {
  byHash: Map<number, string[]>;
  filter: Uint8Array;
}

/** Kept per records list and per quote: assert-copy checks every built page against the same records. */
const CHUNK_INDEXES = new Map<string, ChunkIndex>();

export function chunkIndex(records: ReadonlyArray<{ basis: string; sources: ReadonlyArray<{ quote: string }> }>): ChunkIndex {
  const fragments = records.flatMap((r) => r.sources.flatMap((s) => s.quote.split('…').map(squashed)));
  const bases = records.map((r) => squashed(r.basis));
  const key = `${fragments.join('\u0000')}\u0001${bases.join('\u0000')}`;
  let index = CHUNK_INDEXES.get(key);
  if (index) return index;
  index = { byHash: new Map(), filter: new Uint8Array(1 << CHUNK_FILTER_BITS) };
  // A basis shorter than a chunk is searched for directly (leaks, onPage).
  for (const text of [...fragments.filter((f) => f.length >= LEAK_MIN_FRAGMENT), ...bases]) {
    for (let start = 0; start + LEAK_CHUNK <= text.length; start += LEAK_CHUNK) {
      const chunk = text.slice(start, start + LEAK_CHUNK);
      const h = chunkHash(chunk, 0);
      const same = index.byHash.get(h);
      if (!same) index.byHash.set(h, [chunk]);
      else if (!same.includes(chunk)) same.push(chunk);
      index.filter[h & ((1 << CHUNK_FILTER_BITS) - 1)] = 1;
    }
  }
  CHUNK_INDEXES.set(key, index);
  return index;
}

/**
 * Every place on `page` each indexed chunk starts, in page order, overlaps included: what
 * `page.indexOf(chunk, at + 1)` would list chunk by chunk, found in one pass over the page.
 */
export function chunkOccurrences(page: string, index: ChunkIndex): Map<string, number[]> {
  const found = new Map<string, number[]>();
  if (page.length < LEAK_CHUNK || index.byHash.size === 0) return found;
  const mask = (1 << CHUNK_FILTER_BITS) - 1;
  let h = chunkHash(page, 0);
  for (let at = 0; ; at++) {
    if (index.filter[h & mask]) {
      for (const chunk of index.byHash.get(h) ?? []) {
        if (!page.startsWith(chunk, at)) continue;
        const list = found.get(chunk);
        if (list) list.push(at);
        else found.set(chunk, [at]);
      }
    }
    if (at + LEAK_CHUNK >= page.length) break;
    h = (Math.imul(h - Math.imul(page.charCodeAt(at), CHUNK_TOP), CHUNK_BASE) + page.charCodeAt(at + LEAK_CHUNK)) | 0;
  }
  return found;
}
