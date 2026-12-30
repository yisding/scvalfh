/**
 * scripts/refresh/season/report.ts: what the run's page says of each group of files, and the issue a group held back
 * opens, keeps and closes. Run with a stand-in `gh`.
 */
import path from 'node:path';
import { describe, expect, it } from 'vitest';

import { fateOf } from '../../../scripts/refresh/season/report';
import { seasonRepo, SOCCER } from '../../support/season-repo';
import { commitAll, fakeCommands, put, runScriptFile } from '../../support/shell';

const TITLE = 'Data refresh held back: soccer rosters';
const step = (outcome: string, outputs: Record<string, string> = {}) => ({ outcome, outputs });
/** A run that read everything and pushed. */
const STEPS = { jv: step('success'), freshman: step('success'), stats: step('success'), rosters: step('success'), commit: step('success', { changed: 'true' }), push: step('success') };

describe('what became of a group', () => {
  const run = { committed: [], held: false, inSeason: true } as const;

  it.each([
    ['held back', STEPS, { ...run, held: true }],
    ['committed', STEPS, { ...run, committed: ['rosters'] }],
    ['not pushed', { ...STEPS, push: step('failure') }, { ...run, committed: ['rosters'] }],
    ['nothing new', STEPS, run],
    ['not all read', { ...STEPS, rosters: step('failure') }, run],
    ['not read', { ...STEPS, rosters: step('skipped') }, run],
    ['not read', STEPS, { ...run, inSeason: false }],
  ] as const)('%s', (fate, steps, result) => {
    expect(fateOf('rosters', steps, result)).toBe(fate);
  });

  it('committed for one a source stopped answering halfway: what it had read is on the site', () => {
    expect(fateOf('rosters', { ...STEPS, rosters: step('failure') }, { ...run, committed: ['rosters'] })).toBe('committed');
  });
});

/** Reports a run that committed `committed` and held back what `held` gives a reason for, with issues of these titles open. */
function report({ steps = STEPS as object, committed = [] as (keyof typeof SOCCER)[], held = {} as Record<string, string>, open = [] as string[] }) {
  const { dir, runnerTemp } = seasonRepo();
  for (const name of committed) put(dir, SOCCER[name], 'new\n');
  put(dir, 'data/soccer/snapshot.json', 'new\n');
  commitAll(dir, 'refresh');
  for (const [group, why] of Object.entries(held)) put(runnerTemp, `held-back/${group}.txt`, `${why}\n`);
  // As the search does, it gives titles that only hold the words, too.
  const issues = open.flatMap((title, i) => [{ number: 90 + i, title: `${title} again` }, { number: 7 + i, title }]);
  const bin = fakeCommands(path.join(runnerTemp, 'bin'), {
    gh: `case "$2" in list) echo '${JSON.stringify(issues)}' ;; *) echo "$*" >> "$CALLS"; [ "$2" = close ] || cat >> "$CALLS" ;; esac`,
  });
  return runScriptFile('scripts/refresh/season/report.ts', [], {
    cwd: dir,
    bin,
    env: { SCVAL_SPORT: 'soccer', RUNNER_TEMP: runnerTemp, STEPS: JSON.stringify(steps), FORCED: 'true', RUN_URL: 'https://github.example/runs/1' },
  });
}

describe('the report of a run', () => {
  it('says of each group whether it was read, and what came of it', () => {
    const run = report({ committed: ['jv'], held: { rosters: 'the tests fail with them' }, steps: { ...STEPS, stats: step('failure') } });
    expect(run.status).toBe(0);
    expect(run.summary.split('\n').filter((line) => line.startsWith('| '))).toEqual([
      '| | Read | Result |',
      '| --- | --- | --- |',
      '| JV games | success | committed |',
      '| freshman games | success | nothing new |',
      '| player stats | failure | not all read |',
      '| rosters | success | held back |',
    ]);
  });

  it('opens an issue for a group held back, with the reason and the run', () => {
    const run = report({ held: { rosters: 'the tests fail with them:\nFAIL one' } });
    expect(run.calls[0]).toBe(`issue create --title ${TITLE} --assignee owner --body-file -`);
    expect(run.calls).toEqual(expect.arrayContaining(['the tests fail with them:', 'FAIL one', expect.stringContaining('https://github.example/runs/1')]));
  });

  it('edits the open one: an edit sends no mail', () => {
    expect(report({ held: { rosters: 'still' }, open: [TITLE] }).calls[0]).toBe('issue edit 7 --body-file -');
  });

  it.each([['committed', ['rosters']], ['nothing new', []]] as const)('closes it once the group is %s', (fate, committed) => {
    expect(report({ committed: [...committed], open: [TITLE] }).calls).toEqual([`issue close 7 --comment Flowing again: https://github.example/runs/1 (${fate}).`]);
  });

  it('leaves it open when the run did not read the group, or ended before its commit', () => {
    expect(report({ steps: { ...STEPS, rosters: step('skipped') }, open: [TITLE] }).calls).toEqual([]);
    expect(report({ steps: { ...STEPS, commit: step('skipped') }, open: [TITLE], held: { rosters: 'x' } }).calls).toEqual([]);
  });
});
