/**
 * How the budgets weigh a built page: gzip of the file as built (lib/built-pages.ts says which build), against a multiple
 * of a baseline page. A family of pages is held by its largest.
 *
 * A multiple is set by one rule: measured × 1.12 / baseline, rounded up to one decimal, which leaves about 12 % for what
 * a season adds. A line over, or within 5 % of, its limit is measured again and moved by the same rule, on the heavier of
 * the sport's `next build` and Worker prerender. Each measurement: docs/operations/budgets.md.
 */
import { existsSync, readFileSync, readdirSync } from 'node:fs';
import path from 'node:path';

import { BUILD_COMMAND, PAGES_DIR } from '../built-pages';
import { baseline, type BaselineName } from './baseline';
import { gz, type BudgetReport } from './report';

const RUN_FIRST = `run ${BUILD_COMMAND} first`;

/** The .html files of a folder of the build, by name; none when the folder is not there. */
export function htmlIn(dir: string): string[] {
  const full = path.join(PAGES_DIR, dir);
  return existsSync(full) ? readdirSync(full).filter((f) => f.endsWith('.html')) : [];
}

export const isBuilt = (page: string): boolean => existsSync(path.join(PAGES_DIR, page));

export class PageWeights {
  constructor(private readonly report: BudgetReport) {}

  private weigh(page: string): number {
    const file = path.join(PAGES_DIR, page);
    if (existsSync(file)) return gz(readFileSync(file));
    this.missing(`${file} missing`);
    return gz(Buffer.alloc(0));
  }

  /** Says a page or a family of them is not in the build. */
  missing(what: string): void {
    this.report.fail(`${what} — ${RUN_FIRST}`);
  }

  /** One page's HTML, at most `times` a baseline page's. */
  html(label: string, page: string, times: number, of: BaselineName): void {
    this.report.checkData(`${label} HTML gzip`, this.weigh(page), times * baseline[of].htmlGzip, `${times.toFixed(1)} × ${of}`);
  }

  /** One page's RSC payload, what the router fetches on navigation. */
  rsc(label: string, page: string, times: number, of: BaselineName): void {
    this.report.checkData(`${label} RSC gzip`, this.weigh(page), times * baseline[of].rscGzip, `${times.toFixed(1)} × ${of}`);
  }

  /** The largest page of a family, named in the row relative to `dir`. `none` says what is missing when it is empty. */
  largest(label: string, pages: readonly string[], times: number, of: BaselineName, none: string, dir = ''): void {
    if (pages.length === 0) {
      this.missing(none);
      return;
    }
    const largest = pages.map((page) => ({ page, bytes: this.weigh(path.join(dir, page)) })).reduce((m, x) => (x.bytes > m.bytes ? x : m));
    this.report.checkData(
      `${label} HTML gzip, largest of ${pages.length}`,
      largest.bytes,
      times * baseline[of].htmlGzip,
      `${times.toFixed(1)} × ${of}: ${largest.page}`,
    );
  }
}
