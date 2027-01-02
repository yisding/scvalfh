/**
 * The scripts a page fetches after it has painted, by `import()`: neither first-load number counts them
 * (lib/vinext-first-load.ts), so each has a line here, and must not be among those the page loads first. A chunk's name is
 * a hash, so it is found by a string only its module holds.
 */
import { existsSync, readFileSync, readdirSync } from 'node:fs';
import path from 'node:path';

import { HAS_CLUB_RANKINGS } from '../../../../src/catalog/sports/features';
import { BUILD_COMMAND, PAGES_DIR, VINEXT } from '../built-pages';
import { clientAssetsDir } from '../vinext-first-load';
import { KB, type BudgetReport } from './report';

interface LateScript {
  what: string;
  /** The page that fetches it, in PAGES_DIR. */
  page: string;
  /** A string of its module that no other client module has. */
  holds: string;
  limit: number;
}

const LATE: readonly LateScript[] = [
  // The map of /rankings and /college-rankings, one script (DESIGN §78): src/site/features/tournaments/rankings/rankings-map.ts, with map-layout.ts.
  ...(HAS_CLUB_RANKINGS ? [{ what: '/rankings map', page: 'rankings.html', holds: 'sx-rk-mk', limit: 16 * KB }] : []),
];

/** Every client chunk of the build, by path. */
function chunks(): string[] {
  const dir = path.join(VINEXT ? path.join(clientAssetsDir() ?? '', '_next') : '.next', 'static');
  if (!existsSync(dir)) return [];
  return (readdirSync(dir, { recursive: true }) as string[]).filter((f) => f.endsWith('.js')).map((f) => path.join(dir, f));
}

export function checkLateJs(report: BudgetReport): void {
  if (LATE.length === 0) return;
  const built = chunks().map((file) => ({ file, code: readFileSync(file, 'utf8') }));
  for (const { what, page, holds, limit } of LATE) {
    const html = path.join(PAGES_DIR, page);
    const found = built.filter(({ code }) => code.includes(holds));
    if (found.length !== 1 || !existsSync(html)) {
      report.fail(`late JS ${what}: ${found.length} scripts hold "${holds}", and ${html} ${existsSync(html) ? 'is there' : 'is not'} — run ${BUILD_COMMAND} first`);
      continue;
    }
    const { file, code } = found[0]!;
    report.check(`late JS ${what}`, Buffer.byteLength(code), limit, 'fetched after the page has painted');
    // A <script src> or a modulepreload; the page's own data names the chunk too.
    const first = new RegExp(`<(?:script|link)\\b[^>]*\\b(?:src|href)="[^"]*${path.basename(file).replaceAll('.', '\\.')}`, 'i');
    if (first.test(readFileSync(html, 'utf8'))) report.fail(`late JS ${what}: ${page} loads ${file} with its first scripts`);
  }
}
