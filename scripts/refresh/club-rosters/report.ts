/**
 * What a roster refresh leaves for a person: ties whose roster no longer backs them, players a roster lists with no tie to
 * the club, and a copy that was refused. All of it goes on the run's page, and in one issue that stays open until a run
 * finds nothing.
 *
 *   STEPS='{…}' tsx scripts/refresh/club-rosters/report.ts
 *
 * STEPS is the workflow's `steps`, as JSON. The reports are of the copy on disk, which is the one the run ended with.
 */
import { spawnSync } from 'node:child_process';
import { appendFileSync, mkdtempSync, readFileSync, rmSync } from 'node:fs';
import { tmpdir } from 'node:os';
import path from 'node:path';

import { runCliIfMain } from '../../lib/cli';
import { closeIssue, writeIssue } from '../../lib/issues';
import { codeBlock } from '../../lib/markdown';
import { notedVerdict } from './judge';

const TITLE = 'Club roster check: volleyball';

interface Findings {
  text: string;
  /** How many need a person; null when the report did not run. */
  count: number | null;
}

/** Runs one of the reports, and counts what it wrote as JSON. The log has all of it: an issue has room for so much. */
function report<Json>(script: string, countOf: (json: Json) => number): Findings {
  const dir = mkdtempSync(path.join(tmpdir(), 'club-rosters-'));
  try {
    const file = path.join(dir, 'report.json');
    const { status, stdout, stderr } = spawnSync('pnpm', ['--silent', script, '--json', file], { encoding: 'utf8', maxBuffer: 64 * 1024 * 1024 });
    console.log(stdout);
    if (status === 0) return { text: stdout, count: countOf(JSON.parse(readFileSync(file, 'utf8')) as Json) };
    console.log(`::error::${script} did not run`);
    console.log(stderr);
    return { text: 'It did not run: see the log.', count: null };
  } finally {
    rmSync(dir, { recursive: true });
  }
}

type Steps = Readonly<Record<string, { outcome: string } | undefined>>;

/** What became of the copy, and whether a person has to know. */
function copyOf({ check, push }: Steps): { said: string; trouble: boolean } {
  const verdict = notedVerdict();
  if (check?.outcome !== 'success' || verdict === null) return { said: '**The rosters were not refreshed**: the run ended before it committed them. See its log.', trouble: true };
  const { kind, line } = verdict;
  const pushed = push?.outcome;
  if (kind === 'refused' && pushed === 'failure') return { said: `**The new rosters were committed but not pushed.** The branch had moved, and on it:\n\n${codeBlock(line, 6000)}`, trouble: true };
  if (kind === 'refused') return { said: `**The rosters were not refreshed**, and the ones committed before stand:\n\n${codeBlock(line, 6000)}`, trouble: true };
  if (pushed === 'failure') return { said: `**The new rosters could not be pushed**, in three tries (${line}). The next run reads them again.`, trouble: true };
  return { said: kind === 'changed' ? `**The rosters were refreshed:** ${line}.` : '**The rosters were read again**, and none had changed.', trouble: false };
}

export function main(): number {
  const { STEPS = '{}', RUN_URL = 'this run', GITHUB_STEP_SUMMARY } = process.env;
  const copy = copyOf(JSON.parse(STEPS) as Steps);
  const moved = report<{ findings: unknown[] }>('moved-club-ties:volleyball', ({ findings }) => findings.length);
  const untied = report<{ outcome: string; tie: string }[]>('compare-club-rosters:volleyball', (rows) => rows.filter((row) => row.outcome === 'match' && row.tie !== 'linked').length);
  const allRan = moved.count !== null && untied.count !== null;

  const body = `The weekly check of the volleyball club rosters (data/volleyball/club-rosters.json) has something for a person. It changes no tie: where a line below is right, change data/volleyball/clubs.json. What to do about each: docs/operations/runbook.md, “The weekly volleyball roster check”.

**The last run:** ${RUN_URL}

${copy.said}

**Ties whose roster no longer backs them: ${moved.count ?? 'unknown'}** (\`pnpm moved-club-ties:volleyball\`)

${codeBlock(moved.text, 25_000)}

**Players on a roster with no tie to its club: ${untied.count ?? 'unknown'}** (\`pnpm compare-club-rosters:volleyball\`)

${codeBlock(untied.text, 25_000)}

Each weekly run rewrites this issue, and the first that finds nothing closes it.
`;
  console.log(copy.said);
  if (GITHUB_STEP_SUMMARY) appendFileSync(GITHUB_STEP_SUMMARY, body);

  if (copy.trouble || (moved.count ?? 0) + (untied.count ?? 0) > 0) writeIssue(TITLE, body);
  else if (allRan) closeIssue(TITLE, `Nothing left for a person: ${RUN_URL}.`);
  return allRan ? 0 : 1;
}

runCliIfMain(import.meta.url, main);
