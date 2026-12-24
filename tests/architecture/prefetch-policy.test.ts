/**
 * Every `<Link>` this site renders ONCE PER DATA ROW carries `prefetch={false}`.
 *
 * Every route here is static, and Next's default downloads a static route in full, data included, the moment the link
 * enters the viewport (node_modules/next/dist/docs/01-app/03-api-reference/02-components/link.md, "`prefetch`"). The
 * framework's answer, `partialPrefetching`, needs `cacheComponents`, which this project keeps off, so the prop on each
 * link is the only lever. A link in a row multiplies the cost: /schedule has one for every day of the season.
 *
 * So any `<Link>` inside a `.map()` callback must carry the prop. That is the shape "one link per row" takes here, and
 * asserting the shape makes a new list fail in this test instead of on someone's phone bill.
 *
 * Two kinds of link are a row's without being in a `.map()`, so every link of their folders opts out too: those of the
 * chrome (src/site/shell and src/site/layout are on every page) and those of the parts pages share (src/site/ui,
 * src/site/shared and src/site/prefs), which a list renders once per row or per section. src/site/shell/NavLink.tsx has
 * the measurement.
 *
 * A single link in a page's own content is left to its author: prefetching the one page a reader is pointed at is
 * prefetching doing its job.
 */

import { readFileSync, readdirSync, statSync } from 'node:fs';
import path from 'node:path';

import { describe, expect, it } from 'vitest';

import { REPO as ROOT } from '../support/helpers';
import { SITE_ROOTS } from '../support/import-graph';

function sources(dir: string): string[] {
  const out: string[] = [];
  for (const entry of readdirSync(dir)) {
    const full = path.join(dir, entry);
    if (statSync(full).isDirectory()) out.push(...sources(full));
    else if (/\.tsx$/.test(entry)) out.push(full);
  }
  return out;
}

/**
 * The source with every comment and string literal replaced by spaces of the same length.
 *
 * Positions are preserved, so a span computed here indexes the ORIGINAL text. Blanking is what
 * makes the paren matching below safe — and it is also why the prose of a comment explaining
 * `prefetch={false}` can never be mistaken for the prop itself.
 */
function blanked(src: string): string {
  const out = src.split('');
  const blank = (from: number, to: number) => {
    for (let i = from; i < to && i < out.length; i += 1) if (out[i] !== '\n') out[i] = ' ';
  };
  let i = 0;
  while (i < src.length) {
    const two = src.slice(i, i + 2);
    if (two === '//') {
      const end = src.indexOf('\n', i);
      blank(i, end === -1 ? src.length : end);
      i = end === -1 ? src.length : end;
    } else if (two === '/*') {
      const end = src.indexOf('*/', i + 2);
      blank(i, end === -1 ? src.length : end + 2);
      i = end === -1 ? src.length : end + 2;
    } else if (src[i] === "'" || src[i] === '"' || src[i] === '`') {
      const quote = src[i];
      let j = i + 1;
      while (j < src.length && src[j] !== quote) j += src[j] === '\\' ? 2 : 1;
      blank(i + 1, j);
      i = j + 1;
    } else {
      i += 1;
    }
  }
  return out.join('');
}

/** `[start, end)` of every `.map(` callback, by paren balance over the blanked source. */
function mapSpans(flat: string): [number, number][] {
  const spans: [number, number][] = [];
  const re = /\.map\(/g;
  let m: RegExpExecArray | null;
  while ((m = re.exec(flat)) !== null) {
    let depth = 0;
    let i = m.index + m[0].length - 1;
    for (; i < flat.length; i += 1) {
      if (flat[i] === '(') depth += 1;
      else if (flat[i] === ')') {
        depth -= 1;
        if (depth === 0) break;
      }
    }
    spans.push([m.index, i]);
  }
  return spans;
}

/** Every `<Link` opening tag, as `{line, start, text}` over the ORIGINAL source. */
function linkTags(src: string, flat: string): { line: number; start: number; text: string }[] {
  const tags: { line: number; start: number; text: string }[] = [];
  const re = /<Link[\s>]/g;
  let m: RegExpExecArray | null;
  while ((m = re.exec(flat)) !== null) {
    let depth = 0;
    let i = m.index;
    for (; i < flat.length; i += 1) {
      if (flat[i] === '{') depth += 1;
      else if (flat[i] === '}') depth -= 1;
      else if (flat[i] === '>' && depth === 0) break;
    }
    tags.push({
      line: src.slice(0, m.index).split('\n').length,
      start: m.index,
      text: src.slice(m.index, i + 1),
    });
  }
  return tags;
}

const FILES = SITE_ROOTS.flatMap((r) => sources(path.join(ROOT, r)));

describe('prefetch policy: a link that repeats per row never prefetches', () => {
  it('finds the Links to check at all', () => {
    expect(FILES.length).toBeGreaterThan(290);
    const total = FILES.reduce((n, f) => {
      const src = readFileSync(f, 'utf8');
      return n + linkTags(src, blanked(src)).length;
    }, 0);
    // Guards the scanner itself: a regex that silently stopped matching would make every
    // assertion below vacuous.
    expect(total).toBeGreaterThan(250);
  });

  it('puts prefetch={false} on every <Link> rendered inside a .map() callback', () => {
    const offenders: string[] = [];
    let checked = 0;
    for (const file of FILES) {
      const src = readFileSync(file, 'utf8');
      const flat = blanked(src);
      const spans = mapSpans(flat);
      for (const tag of linkTags(src, flat)) {
        const inList = spans.some(([from, to]) => tag.start > from && tag.start < to);
        if (!inList) continue;
        checked += 1;
        if (!/prefetch=\{false\}/.test(tag.text)) {
          offenders.push(`${path.relative(ROOT, file)}:${tag.line}`);
        }
      }
    }
    // A scanner guard, not a target.
    expect(checked).toBeGreaterThan(100);
    expect(offenders).toEqual([]);
  });

  // A per-row link in a component of its own (`GameRow`, `SectionHeader`) is out of the `.map()` check's sight.
  for (const dir of ['shell', 'layout', 'ui', 'shared', 'prefs']) {
    it(`every <Link> in src/site/${dir} opts out, whatever its href`, () => {
      const offenders: string[] = [];
      let checked = 0;
      for (const file of sources(path.join(ROOT, 'src/site', dir))) {
        const src = readFileSync(file, 'utf8');
        for (const tag of linkTags(src, blanked(src))) {
          checked += 1;
          if (!/prefetch=\{false\}/.test(tag.text)) offenders.push(`${path.relative(ROOT, file)}:${tag.line}`);
        }
      }
      expect(checked).toBeGreaterThan(0);
      expect(offenders).toEqual([]);
    });
  }
});
