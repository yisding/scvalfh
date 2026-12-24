/**
 * Text runs: two words of a built page that sit in separate elements and touch, with no space between them in the
 * page's plain text. scripts/checks/assert-text-runs.ts holds every built page to none.
 *
 * What it guards: a page's plain text is what a search engine's snippet, a copied selection, a reader without the
 * stylesheet and some assistive technology get. That text is the markup's characters in order: the tags' layout is
 * gone, so two pieces a flex gap, a grid column or a line break keeps apart on the screen run into one word there.
 * Google's result for /recruiting read "Dahlia StanfordSophomoreDefenseDahlia Stanford's Hudl profile": a name, the
 * facts beside it and a link under them, each its own span with no space between.
 *
 * The rule: wherever one run of text ends in a letter, digit or closing mark and the next run begins with a letter,
 * digit or opening mark, and only INLINE tags stand between them (a span, a link, a button, a `<small>`, an `<abbr>`,
 * a `<time>`, …), there must be a space. A block tag between them (`<p>`, `<div>`, `<li>`, a heading, a table cell,
 * `<br>`, …) separates them already: every reader of the plain text breaks a line there, Google included (it read
 * the list items of that result as "…profile; Lexie…"). A span drawn as a block by its class (`.block`, `.flex`) is
 * still inline here: its class is the stylesheet's, which the plain text does not have.
 *
 * The fix is a space in the markup where the layout draws none: between the items of a flex or grid row
 * (src/site/ui/spaced.ts), before a line drawn as a block (a line break swallows it), inside a visually hidden
 * label (`.sr-only` keeps its spaces). Text inside a hidden element counts: a crawler may read it.
 *
 * `<script>`, `<style>`, `<template>` and comments are not text, and the `<head>` is not read: its title and metas
 * are one string each.
 */

import { BASIC_NAMED, decodeEntities } from '../../../src/ingest/sources/html-entities';

/** Tags that end a line in the plain text, open or closed: whatever is on either side is apart. */
const BLOCK_TAG =
  /^<\/?(?:address|article|aside|blockquote|body|br|caption|dd|details|dialog|div|dl|dt|fieldset|figcaption|figure|footer|form|h[1-6]|header|hgroup|hr|html|legend|li|main|menu|nav|ol|optgroup|option|p|pre|search|section|select|summary|table|tbody|td|textarea|tfoot|th|thead|tr|ul)\b/i;

/** The end of a run that cannot touch the next word: a letter, a digit, or a mark that closes a word or phrase. */
const WORD_END = /[\p{L}\p{N}.)\]!?:'’"”%]$/u;
/** The start of a run that cannot touch the word before: a letter, a digit, or a mark that opens one. */
const WORD_START = /^[\p{L}\p{N}([$#@"“]/u;

/** One place two runs touch. */
export interface TextRun {
  /** Up to 30 characters before the join, then `‖`, then up to 30 after: "Dahlia Stanford‖Sophomore". */
  context: string;
  /** The tags between the two runs, attributes but `class` dropped: which markup to look for in the source. */
  tags: string;
}

/**
 * `html` without `<script>`, `<style>` and `<template>` elements and comments (scripts/checks/lib/built-html.ts
 * withoutScripts).
 */
function withoutScripts(html: string): string {
  let out = html;
  for (let before = ''; before !== out; ) {
    before = out;
    out = out.replace(/<(script|style|template)\b[\s\S]*?<\/\1>/gi, ' ').replace(/<!--[\s\S]*?-->/g, '');
  }
  return out;
}

/** A tag with its attributes dropped but `class`: `<span class="sr-only">`. */
function bareTag(tag: string): string {
  const name = /^<\/?[\w-]+/.exec(tag)?.[0] ?? tag;
  const cls = /\sclass="([^"]*)"/.exec(tag)?.[1];
  return `${name}${cls ? ` class="${cls}"` : ''}>`;
}

/** Every place in `html`'s body where two runs of text touch across inline tags. */
export function textRuns(html: string): TextRun[] {
  const start = html.search(/<body[\s>]/i);
  const body = withoutScripts(start >= 0 ? html.slice(start) : html);
  const runs: TextRun[] = [];
  let before: string | null = null;
  let between: string[] = [];
  for (const [token] of body.matchAll(/<[^>]+>|[^<]+/g)) {
    if (token[0] === '<') {
      if (BLOCK_TAG.test(token)) before = null;
      else if (before !== null) between.push(token);
      continue;
    }
    const text = decodeEntities(token, BASIC_NAMED);
    // A no-break space is a space here: it is drawn as one and read as one.
    if (!/[^\s ]/.test(text)) {
      before = null;
      between = [];
      continue;
    }
    if (before !== null && between.length > 0 && WORD_END.test(before) && WORD_START.test(text)) {
      runs.push({
        context: `${before.slice(-30)}‖${text.slice(0, 30)}`.replace(/\s+/g, ' '),
        tags: between.map(bareTag).join(''),
      });
    }
    // Text that ends in a space (or a no-break space) separates whatever follows.
    before = /[\s ]$/.test(text) ? null : text;
    between = [];
  }
  return runs;
}
