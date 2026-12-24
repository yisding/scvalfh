/**
 * Reads a built page's HTML as the checks over it need it: the text a reader sees, the text a preview prints or a screen
 * reader says, and one element by its id. Pure, and by pattern, not by a parser: the pages are React's own output.
 * Tests: tests/scripts/copy-rules.test.ts.
 */

import { decodeEntities as decodeWith } from '../../../src/ingest/sources/html-entities';

/**
 * Named entities visibleText decodes: React writes text as characters and escapes only `& < > " '`,
 * so these are the escapes plus the typographic names a hand-written string might carry.
 */
const VISIBLE_ENTITIES: ReadonlyMap<string, string> = new Map(Object.entries({
  amp: '&', quot: '"', apos: "'", lt: '<', gt: '>', nbsp: ' ',
  rsquo: '’', lsquo: '‘', rdquo: '”', ldquo: '“', ndash: '–', mdash: '—', middot: '·', hellip: '…',
  rarr: '→', larr: '←', uarr: '↑', darr: '↓',
}));

/** Block elements: visibleText ends each with a line break, so their texts never run together. */
const BLOCK_END = /^\/?(?:p|div|h[1-6]|li|ul|ol|dt|dd|dl|tr|td|th|table|section|article|header|footer|nav|main|aside|figcaption|figure|summary|details|caption|br|hr)\b/i;

/** `text` with its character references decoded in one pass (VISIBLE_ENTITIES, any case, and numeric ones). */
export function decodeEntities(text: string): string {
  return decodeWith(text, VISIBLE_ENTITIES, { foldCase: true });
}

/**
 * `html` without its `<script>`, `<style>` and `<template>` elements and its comments. Repeated
 * until nothing changes: one pass over `<!<!---->--` would leave a `<!--` behind (CodeQL
 * js/incomplete-multi-character-sanitization).
 */
function withoutScripts(html: string): string {
  let out = html;
  for (let before = ''; before !== out; ) {
    before = out;
    out = out.replace(/<(script|style|template)\b[\s\S]*?<\/\1>/gi, ' ').replace(/<!--[\s\S]*?-->/g, '');
  }
  return out;
}

/**
 * The text a reader of a built page sees: the `<body>` without its `<script>`, `<style>` and
 * `<template>` elements (the inline RSC payload is in scripts) and without its tags, entities
 * decoded, block elements ending in a line break and other tags in a space. What the EAL rules
 * read on every built page, with `attributeText`.
 */
export function visibleText(html: string): string {
  const body = /<body[\s>][\s\S]*<\/body>/i.exec(html)?.[0] ?? html;
  return decodeEntities(
    withoutScripts(body).replace(/<([^>]*)>/g, (_m, inner: string) => (BLOCK_END.test(inner) ? '\n' : ' ')),
  )
    .replace(/[ \t\r\f\v\u00a0]+/g, ' ')
    .replace(/ *\n[\s]*/g, '\n')
    .trim();
}

/** The `<meta>` names whose `content` a reader is shown: the description and its link-preview copies. */
const SHOWN_META = /^(?:description|og:title|og:description|twitter:title|twitter:description)$/i;

/** One attribute of a tag: its name and its quoted (or bare) value. */
const ATTRIBUTE = /([^\s"'<>/=]+)(?:\s*=\s*(?:"([^"]*)"|'([^']*)'|([^\s"'=<>`]+)))?/g;

/** The attributes of a start tag's inside (what follows the tag name), names lowercased. */
function attributesOf(inner: string): Map<string, string> {
  const attrs = new Map<string, string>();
  for (const m of inner.matchAll(ATTRIBUTE)) attrs.set(m[1].toLowerCase(), m[2] ?? m[3] ?? m[4] ?? '');
  return attrs;
}

/**
 * The text a page shows or reads out that is not in its body text (visibleText): the `<title>`,
 * the `content` of its description metas (`description`, `og:` and `twitter:` titles and
 * descriptions, what a link preview prints) and every `title`, `aria-label` and `alt` attribute
 * (tooltips, what assistive technology reads). One per line, entities decoded, scripts (the RSC
 * payload) excluded. What the EAL rules read on every built page, besides visibleText.
 */
export function attributeText(html: string): string {
  const out: string[] = [];
  const source = withoutScripts(html);
  for (const m of source.matchAll(/<title\b[^>]*>([\s\S]*?)<\/title>/gi)) out.push(m[1]);
  for (const m of source.matchAll(/<([a-z][a-z0-9-]*)\b([^>]*)>/gi)) {
    const attrs = attributesOf(m[2]);
    if (m[1].toLowerCase() === 'meta') {
      const name = attrs.get('name') ?? attrs.get('property') ?? '';
      if (SHOWN_META.test(name)) out.push(attrs.get('content') ?? '');
    }
    for (const a of ['title', 'aria-label', 'alt']) {
      const v = attrs.get(a);
      if (v) out.push(v);
    }
  }
  return out
    .map((t) => decodeEntities(t).replace(/<[^>]*>/g, ' ').replace(/\s+/g, ' ').trim())
    .filter(Boolean)
    .join('\n');
}

/** A page's `<main>…</main>` element (one per page; the smoke test asserts it exists), '' when absent. */
export function mainElement(html: string): string {
  return /<main[\s>][\s\S]*?<\/main>/.exec(html)?.[0] ?? '';
}

/**
 * The `<section …>…</section>` element whose start tag carries `id="<id>"`, wherever that attribute
 * sits in the tag (React renders a division's `className` before its `id`, a league's after), up to
 * its own closing tag: sections nested inside it (a league's division sections) are part of it, a
 * sibling section is not. '' when no section carries that id.
 */
export function sectionById(html: string, id: string): string {
  return elementById(html, id, 'section');
}

/**
 * `sectionById` for any element name: the `<tag …>…</tag>` element whose start tag carries
 * `id="<id>"`, nested elements of the same name included. The /playoffs EAL card is a `<div>`.
 */
export function elementById(html: string, id: string, tag: string): string {
  const escaped = id.replace(/[.*+?^${}()|[\]\\]/g, '\\$&');
  const start = new RegExp(String.raw`<${tag}\b[^>]*\sid=(?:"${escaped}"|'${escaped}')[^>]*>`, 'i').exec(html);
  if (!start) return '';
  const tags = new RegExp(String.raw`<(\/?)${tag}\b[^>]*>`, 'gi');
  tags.lastIndex = start.index + start[0].length;
  let depth = 1;
  for (let m = tags.exec(html); m; m = tags.exec(html)) {
    depth += m[1] ? -1 : 1;
    if (depth === 0) return html.slice(start.index, m.index + m[0].length);
  }
  // Never closed: everything after it is inside it.
  return html.slice(start.index);
}

/** A short window of text around a match, tags flattened, for a failure line. */
export function around(text: string, index: number): string {
  return text.slice(Math.max(0, index - 60), index + 60).replace(/<[^>]+>/g, ' ').replace(/\s+/g, ' ').trim();
}

/**
 * `html` without each `<a>…</a>` whose text reads exactly `text` (tags, including React's `<!-- -->`
 * text separators, dropped and whitespace collapsed): the one link a page may say a word in that the
 * rest of it may not. It matches the words a reader sees, not the markup, so a link's arrow can be
 * components/ui/Arrow's aria-hidden `<span>→</span>` or bare text alike.
 */
export function withoutLink(html: string, text: string): string {
  return html.replace(/<a\b[^>]*>([\s\S]*?)<\/a>/gi, (link, inner: string) =>
    withoutTags(inner).replace(/\s+/g, ' ').trim() === text ? '' : link,
  );
}

/**
 * `html` with every tag removed, repeated until nothing changes, as withoutScripts is (CodeQL
 * js/incomplete-multi-character-sanitization): no removal can leave the pieces of a new tag behind.
 */
function withoutTags(html: string): string {
  let out = html;
  for (let before = ''; before !== out; ) {
    before = out;
    out = out.replace(/<[^>]*>/g, '');
  }
  return out;
}
