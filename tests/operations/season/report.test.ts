/**
 * scripts/refresh/season/report.ts: what the run's page says of each group of files, and the issues that a group held back,
 * or one a source gives nothing for, opens, keeps and closes. Run with a stand-in `gh`.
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

interface Reported {
  steps?: object;
  committed?: (keyof typeof SOCCER)[];
  held?: Record<string, string>;
  open?: string[];
  /** The files as the run before left them, and as this one did, where a test reads what is in them. */
  before?: Partial<Record<keyof typeof SOCCER, object>>;
  now?: Partial<Record<keyof typeof SOCCER, object>>;
  env?: Record<string, string>;
}

/** Reports a run that committed `committed` and held back what `held` gives a reason for, with issues of these titles open. */
function report({ steps = STEPS, committed = [], held = {}, open = [], before = {}, now = {}, env = {} }: Reported) {
  const { dir, runnerTemp } = seasonRepo();
  const write = (files: Partial<Record<keyof typeof SOCCER, object>>) => {
    for (const [name, file] of Object.entries(files)) put(dir, SOCCER[name as keyof typeof SOCCER], JSON.stringify(file));
  };
  if (Object.keys(before).length > 0) {
    write(before);
    commitAll(dir, 'the refresh before');
  }
  for (const name of committed) put(dir, SOCCER[name], 'new\n');
  write(now);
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
    env: { SCVAL_SPORT: 'soccer', RUNNER_TEMP: runnerTemp, STEPS: JSON.stringify(steps), FORCED: 'true', RUN_URL: 'https://github.example/runs/1', ...env },
  });
}

describe('the report of a run', () => {
  it('says of each group whether it was read, and what came of it', () => {
    const run = report({ committed: ['jv'], held: { rosters: 'the tests fail with them' }, steps: { ...STEPS, stats: step('failure') }, before: { stats: { teams: [] } } });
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

describe('a group a source gives nothing for', () => {
  const UNREAD = 'Data refresh could not read: soccer JV games';
  const FAILED = { ...STEPS, jv: step('failure') };
  const ok = { status: 'ok', fetchedAt: '2026-12-30T05:40:00.000Z', error: null };
  const lost = { status: 'carried-forward', fetchedAt: '2026-12-28T05:40:00.000Z', error: 'HTTP 503' };
  const none = { status: 'error', fetchedAt: null, error: 'HTTP 404' };
  const jv = (gunn: object, paly: object = ok) => ({ teams: [{ name: 'Gunn', maxpreps: ok, sblive: gunn }, { name: 'Palo Alto', maxpreps: paly, sblive: ok }] });

  it('opens an issue once the same team has failed twice running, and names no other', () => {
    const run = report({ steps: FAILED, before: { jv: jv(lost) }, now: { jv: jv(lost, none) } });
    expect(run.calls[0]).toBe(`issue create --title ${UNREAD} --assignee owner --body-file -`);
    expect(run.calls).toEqual(expect.arrayContaining(['Gunn, si.com: HTTP 503 (last read 2026-12-28 05:40 UTC)', expect.stringContaining('https://github.example/runs/1')]));
    expect(run.calls.join('\n')).not.toMatch(/Palo Alto|changed nothing/);
  });

  it('opens it as well when the file is the one of the run before, and says that its errors are too', () => {
    const { calls } = report({ steps: { ...FAILED, commit: step('success', { changed: 'false' }) }, before: { jv: jv(none) } });
    expect(calls).toEqual(expect.arrayContaining(['Gunn, si.com: HTTP 404 (last read never)', expect.stringContaining('The last run changed nothing in the file')]));
  });

  it('knows a stats file, which has one read a team, and a league’s own page', () => {
    const stats = { teams: [{ name: 'Gunn', ...lost }] };
    expect(report({ steps: { ...STEPS, stats: step('failure') }, before: { stats }, now: { stats } }).calls).toContain('Gunn, MaxPreps: HTTP 503 (last read 2026-12-28 05:40 UTC)');
    const page = { league: lost, teams: [] };
    expect(report({ steps: FAILED, before: { jv: page }, now: { jv: page } }).calls).toContain('the league’s page: HTTP 503 (last read 2026-12-28 05:40 UTC)');
  });

  it('says nothing of a first failure, or of one team after another', () => {
    expect(report({ steps: FAILED, before: { jv: jv(ok) }, now: { jv: jv(lost) } }).calls).toEqual([]);
    expect(report({ steps: FAILED, before: { jv: jv(lost) }, now: { jv: jv(ok, lost) } }).calls).toEqual([]);
  });

  it('opens one at once for a read that ended before it wrote anything', () => {
    const run = report({ steps: FAILED, before: { jv: jv(ok) } });
    expect(run.calls[0]).toBe(`issue create --title ${UNREAD} --assignee owner --body-file -`);
    expect(run.calls.join('\n')).toContain('before it had written any');
  });

  it('closes it once the teams are read again', () => {
    expect(report({ open: [UNREAD] }).calls).toEqual(['issue close 7 --comment Read again: https://github.example/runs/1.']);
  });

  it.each([
    ['did not read the group', { steps: { ...STEPS, jv: step('skipped') } }],
    ['read some leagues alone', { env: { FLAGS: '--force --leagues scval' } }],
    ['held the group back', { held: { jv: 'the tests fail with them' }, open: [UNREAD, 'Data refresh held back: soccer JV games'] }],
  ])('leaves it as it is when the run %s', (_, run) => {
    expect(report({ open: [UNREAD], ...run }).calls.filter((call) => call.startsWith('issue close'))).toEqual([]);
  });

  it('has none for rosters: a school with no JV list on MaxPreps answers 404 every time', () => {
    const jvRosters = { teams: [{ name: 'Gunn', ...none }] };
    expect(report({ steps: { ...STEPS, rosters: step('failure') }, before: { jvRosters }, now: { jvRosters } }).calls).toEqual([]);
  });
});
