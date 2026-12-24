/**
 * What a run of scripts/checks/assert-copy.ts found, and the built pages it reads (lib/built-pages.ts says which
 * build).
 */
import { existsSync, readFileSync } from 'node:fs';
import path from 'node:path';

import { around, attributeText, mainElement, visibleText } from '../built-html';
import { PAGES_DIR } from '../built-pages';

/** A built page's HTML, by its name in the build (`standings/mcal.html`); null when it is not there. */
export function readPage(file: string): string | null {
  const full = path.join(PAGES_DIR, file);
  return existsSync(full) ? readFileSync(full, 'utf8') : null;
}

/** What a reader sees or is read out: the body text and the title, description and attribute text. */
export const readableText = (html: string): string => `${visibleText(html)}\n${attributeText(html)}`;

export class CopyReport {
  readonly problems: string[] = [];

  fail(file: string, msg: string): void {
    this.problems.push(`${file}: ${msg}`);
  }

  /** Fails the page when `text` holds `pattern`, with the words around the first match. */
  forbid(file: string, text: string, pattern: RegExp, what: string): void {
    const m = pattern.exec(text);
    if (m) this.fail(file, `${what} — “…${around(text, m.index)}…”`);
  }

  /** The `<main>…</main>` element of a page, failing the page when it has none. */
  mainOf(file: string, html: string): string {
    const main = mainElement(html);
    if (!main) this.fail(file, 'no <main> element');
    return main;
  }
}
