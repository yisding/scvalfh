/**
 * No built page runs two words together in its plain text (scripts/checks/lib/text-runs.ts says what that is and why).
 *
 *   pnpm build && pnpm assert:text-runs
 *   pnpm build:cloudflare && pnpm assert:text-runs --vinext
 *
 * Over every `.next/server/app/**\/*.html`, or with `--vinext` every page of the vinext prerender
 * (scripts/checks/lib/built-pages.ts). A failure is listed once per markup pattern (the inline tags between the two runs),
 * with how many times it occurs and up to three pages and joins, so one missing space in a shared component reads as
 * one line, not a thousand.
 */

import { existsSync, readFileSync, readdirSync } from 'node:fs';
import path from 'node:path';

import { BUILD_COMMAND, PAGES_DIR as APP } from './lib/built-pages';
import { textRuns } from './lib/text-runs';

if (!existsSync(APP)) {
  console.error(`assert-text-runs: ${APP} does not exist; run ${BUILD_COMMAND} first`);
  process.exit(1);
}

const files = (readdirSync(APP, { recursive: true }) as string[])
  .map((f) => f.split(path.sep).join('/'))
  .filter((f) => f.endsWith('.html'))
  .sort();

const byTags = new Map<string, { count: number; examples: string[] }>();
for (const file of files) {
  for (const run of textRuns(readFileSync(path.join(APP, file), 'utf8'))) {
    const entry = byTags.get(run.tags) ?? { count: 0, examples: [] };
    entry.count += 1;
    if (entry.examples.length < 3) entry.examples.push(`${file}: “${run.context}”`);
    byTags.set(run.tags, entry);
  }
}

console.log(`assert-text-runs: ${files.length} HTML files scanned`);
if (byTags.size > 0) {
  const total = [...byTags.values()].reduce((n, e) => n + e.count, 0);
  console.error(
    `assert-text-runs: ${total} place(s) where two words touch across inline tags, in ${byTags.size} pattern(s). ` +
      'Put a space in the markup there (src/site/ui/spaced.ts; scripts/checks/lib/text-runs.ts says where one draws nothing):',
  );
  for (const [tags, { count, examples }] of [...byTags].sort((a, b) => b[1].count - a[1].count)) {
    console.error(`FAIL ×${count} ${tags}`);
    for (const example of examples) console.error(`       ${example}`);
  }
  process.exit(1);
}
console.log('assert-text-runs: ok');
