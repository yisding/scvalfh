/**
 * The five sports' refreshes: a workflow each, which says when, and the one job they call (update-data-sport.yml), which
 * says how. What the job's scripts do is tested in tests/operations/season/ and tests/operations/push.test.ts.
 */
import { existsSync, readFileSync } from 'node:fs';
import path from 'node:path';
import { describe, expect, it } from 'vitest';

import { GROUPS } from '../../../scripts/refresh/season/files';
import { SPORT_IDS } from '../../../src/catalog/sports/current';
import { REPO } from '../../support/helpers';
import { cronLines, ifOf, readWorkflow, runScripts, stepBody, stepNames, withOf } from '../../support/workflow';

const JOB = readWorkflow('update-data-sport.yml');
const CALLERS = SPORT_IDS.map((sport) => ({ sport, text: readWorkflow(sport === 'field-hockey' ? 'update-data.yml' : `update-data-${sport}.yml`) }));

const permissions = (text: string) => [...text.matchAll(/^ +(\w+): write/gm)].map(([, name]) => name);

/** The values of a cron field: '1-3,11-12', or '*'. */
const valuesOf = (field: string, first: number, last: number) =>
  new Set(
    (field === '*' ? `${first}-${last}` : field).split(',').flatMap((part) => {
      const [from, to = from] = part.split('-').map(Number);
      return Array.from({ length: to - from + 1 }, (_, i) => from + i);
    }),
  );

/** Every day from one date to another, both included. */
const daysOf = (start: string, end: string) =>
  Array.from({ length: (Date.parse(end) - Date.parse(start)) / 86_400_000 + 1 }, (_, i) => new Date(Date.parse(start) + i * 86_400_000));

describe.each(CALLERS)('the $sport refresh', ({ sport, text }) => {
  const given = withOf(text);

  it('calls the shared job for its sport, and gives it the permissions it asks for', () => {
    expect(text).toContain('uses: ./.github/workflows/update-data-sport.yml');
    expect(given.sport).toBe(sport);
    expect(permissions(text)).toEqual(permissions(JOB));
  });

  it('passes only inputs the job has', () => {
    const inputs = [...JOB.slice(0, JOB.indexOf('\njobs:')).matchAll(/^ {6}(\w+):$/gm)].map(([, name]) => name);
    expect(inputs).toEqual(expect.arrayContaining(Object.keys(given)));
  });

  it('lets a person say that a league has fewer finals, which it stays frozen over until somebody does', () => {
    expect(text).toMatch(/^ {6}accept_regression:$/m);
    expect(given.accept_regression).toBe('${{ inputs.accept_regression }}');
  });

  it('waits its turn in the job, not here: a group of its own would drop a run that waits', () => {
    expect(text).not.toContain('concurrency:');
  });

  it('runs in every month of its season', () => {
    const file = `src/catalog/leagues/config/${sport === 'field-hockey' ? '' : `${sport}/`}sections.ts`;
    const windows = [...readFileSync(path.join(REPO, file), 'utf8').matchAll(/seasonWindow: \{ start: '([\d-]+)', end: '([\d-]+)' \}/g)];
    expect(windows.length).toBeGreaterThan(0);
    const crons = cronLines(text).map((cron) => {
      const [, , , months, weekdays] = cron.split(' ');
      return { months: valuesOf(months, 1, 12), weekdays: valuesOf(weekdays, 0, 6) };
    });
    // The days of the week it runs on, any week of the season: volleyball's, on Saturdays, needs no December for its 1st.
    const missed = windows.flatMap(([, start, end]) => daysOf(start, end)).filter((day) => crons.some((c) => c.weekdays.has(day.getUTCDay())) && !crons.some((c) => c.months.has(day.getUTCMonth() + 1) && c.weekdays.has(day.getUTCDay())));
    expect(missed, file).toEqual([]);
  });

  it('names a schedule of its own where it reads the rosters weekly, or they would never be read', () => {
    const [, named] = /github\.event\.schedule == '([^']+)'/.exec(given.rosters ?? '') ?? [];
    if (named) expect(cronLines(text)).toContain(named);
    else expect([undefined, 'true']).toContain(given.rosters);
  });
});

describe('the job they share', () => {
  const steps = stepNames(JOB);
  const mayFail = steps.filter((name) => stepBody(JOB, name).includes('continue-on-error: true'));

  it('reads, checks, commits, pushes, deploys and reports, in that order', () => {
    // The issues compare what was read with what is committed, so they come before the commit.
    const order = ['Fetch results', 'Fetch player stats', 'Fetch JV games', 'Fetch freshman games', 'Fetch rosters', 'Check what was read', 'Open issues for results that need a person', 'Commit', 'Push', 'Start the deploy', 'Report'];
    expect(steps.filter((name) => order.includes(name))).toEqual(order);
  });

  it('tells a person of results that need one, whichever the sport', () => {
    expect(steps.filter((name) => ifOf(JOB, name).includes('inputs.sport'))).toEqual(['Install pdftotext']);
  });

  it('outlasts its fetches, each at its limit, and the tests after them: a job out of time commits nothing', () => {
    const job = Number(/^ {4}timeout-minutes: (\d+)$/m.exec(JOB)![1]);
    const fetches = steps.filter((name) => name.startsWith('Fetch ')).map((name) => Number(/^ {8}timeout-minutes: (\d+)$/m.exec(stepBody(JOB, name))![1]));
    // At most eight minutes a try (blame.ts): with everything, as it was before, and without each group.
    expect(job).toBeGreaterThanOrEqual(fetches.reduce((sum, minutes) => sum + minutes) + 8 * (2 + GROUPS.length));
  });

  it('goes on when a source beside the results does not answer, and stops at anything else that matters', () => {
    expect(steps.filter((name) => !mayFail.includes(name))).toEqual(['Check out', 'Install dependencies', 'Fetch results', 'Check what was read', 'Commit', 'Push']);
  });

  it('reads each group of files in a step of its name, which the report goes by', () => {
    const ids = steps.filter((name) => name.startsWith('Fetch ') && name !== 'Fetch results').map((name) => /^ {8}id: (\w+)$/m.exec(stepBody(JOB, name))?.[1]);
    expect(ids.sort()).toEqual([...GROUPS].sort());
    expect(stepBody(JOB, 'Report')).toContain('STEPS: ${{ toJSON(steps) }}');
    for (const id of ['commit', 'push']) expect(JOB).toContain(`\n        id: ${id}\n`);
  });

  it('runs one at a time, whichever sport, and drops none that waits', () => {
    expect(JOB).toMatch(/^ {4}concurrency:\n {6}group: update-data\n {6}queue: max$/m);
  });

  it('writes no expression into a script', () => {
    expect(runScripts(JOB).filter((script) => script.includes('${{'))).toEqual([]);
  });

  it('runs only scripts that exist', () => {
    const scripts = JOB.match(/\bscripts\/[\w./-]+\.(ts|sh)\b/g)!;
    const { scripts: pnpm } = JSON.parse(readFileSync(path.join(REPO, 'package.json'), 'utf8')) as { scripts: Record<string, string> };
    expect(scripts.filter((file) => !existsSync(path.join(REPO, file)))).toEqual([]);
    const named = [...JOB.matchAll(/run: pnpm (?:-s )?([\w-]+)/g)].map(([, name]) => name).filter((name) => name !== 'exec');
    expect(named.length).toBeGreaterThan(5);
    expect(named.filter((name) => !(name in pnpm))).toEqual([]);
  });
});
