/**
 * The refreshes of field hockey's events on TourneyMachine: a workflow each, which says when, and the one job they call
 * (update-data-tournament.yml), which says how. What its scripts do is tested beside them: fetch-festival.ts and
 * festival-crons.ts, fetch-nitq.ts, and commit-tournament.ts.
 */
import { existsSync, readFileSync } from 'node:fs';
import path from 'node:path';
import { describe, expect, it } from 'vitest';

import { festivalCrons } from '../../../src/domain/tournaments/event-crons';
import type { FestivalSlot } from '../../../src/domain/tournaments/event-slots';
import { FESTIVAL_EVENTS } from '../../../src/domain/tournaments/live-events';
import { NITQ_SEASON } from '../../../src/domain/tournaments/nitq-season';
import { getFestival } from '../../../src/store/tournaments/live-event-files';
import { firings } from '../../../scripts/lib/cron';
import { REPO } from '../../support/helpers';
import { cronLines, ifOf, readWorkflow, runScripts, stepBody, stepNames, uncommented, withOf } from '../../support/workflow';

const JOB = readWorkflow('update-data-tournament.yml');
const EVENTS = ['festival', 'shootingstar', 'winterescape', 'nitq'] as const;
const callerOf = (event: (typeof EVENTS)[number]) => readWorkflow(FESTIVAL_EVENTS[event].workflow);

const read = (file: string) => readFileSync(path.join(REPO, file), 'utf8');
const permissions = (text: string) => [...text.matchAll(/^ +(\w+): write/gm)].map(([, name]) => name);
const testFiles = (text: string) => text.match(/\btests\/[\w./-]+\.test\.ts\b/g) ?? [];

describe.each(EVENTS)('the %s refresh', (event) => {
  const text = callerOf(event);
  const given = withOf(text);

  it('calls the shared job for its event, and gives it the permissions it asks for', () => {
    expect(text).toContain('uses: ./.github/workflows/update-data-tournament.yml');
    expect(given.event).toBe(event);
    expect(permissions(text)).toEqual(permissions(JOB));
    const inputs = [...JOB.slice(0, JOB.indexOf('\njobs:')).matchAll(/^ {6}(\w+):$/gm)].map(([, name]) => name);
    expect(inputs).toEqual(expect.arrayContaining(Object.keys(given)));
  });

  it('reads only what is being played, unless a person forces it', () => {
    const [script, ...rest] = given.fetch.split(' ');
    const flags = rest.join(' ').match(/--\w+/g)!;
    expect(flags).toEqual(expect.arrayContaining(['--playing', '--force']));
    expect(rest.join(' ')).toMatch(/ '--playing' \}\}$/);
    for (const flag of flags) expect(read(`scripts/refresh/${script}.ts`), flag).toContain(`  '${flag}': { to: `);
  });

  it('names tests that exist', () => {
    expect(existsSync(path.join(REPO, `tests/data/${event}-file.test.ts`))).toBe(true);
    for (const file of testFiles(given.copy_tests ?? '')) expect(existsSync(path.join(REPO, file)), file).toBe(true);
  });
});

/**
 * The slots are copies of the ones first published, never the live file: a slot TourneyMachine moves mid-event must not
 * fail this suite. The refresh's own check warns of that.
 */
describe.each([
  { event: 'festival', file: 'festival/slots-2026.json', slots: 27 },
  { event: 'shootingstar', file: 'shootingstar/slots-2026.json', slots: 30 },
  { event: 'winterescape', file: 'winterescape/slots-2027.json', slots: 32 },
] as const)('the schedule of the $event', ({ event, file, slots: count }) => {
  const { scheduleGameMinutes, cronClearHoursUtc } = FESTIVAL_EVENTS[event];
  const slots = JSON.parse(read(`tests/fixtures/${file}`)) as FestivalSlot[];

  it('is what src/domain/tournaments/event-crons.ts derives from its slots as first published', () => {
    expect(cronLines(callerOf(event))).toEqual(festivalCrons(slots, cronClearHoursUtc));
  });

  it('is derived from the slots of its days, in order', () => {
    expect(slots).toHaveLength(count);
    const { startDate, endDate } = getFestival(event).tournament;
    for (const { start, startUtc, endUtc } of slots) {
      expect(start.slice(0, 10) >= startDate && start.slice(0, 10) <= endDate, start).toBe(true);
      expect(Date.parse(endUtc) - Date.parse(startUtc)).toBe(scheduleGameMinutes * 60_000);
    }
    expect(slots.map((s) => s.startUtc)).toEqual(slots.map((s) => s.startUtc).sort());
  });
});

describe('the schedule of the qualifiers', () => {
  const DAILY = '17 11 * 12,1 *';
  const crons = cronLines(callerOf('nitq'));

  it('is every ten minutes from 9:09 AM to 8:59 PM Eastern, on each game day from Dec 19', () => {
    const [from, to] = ['2026-12-19T05:00Z', '2027-02-01T05:00Z'].map((iso) => Date.parse(iso));
    // The season is all in winter: Eastern is five hours behind UTC.
    const eastern = crons.filter((cron) => cron !== DAILY).flatMap((cron) => firings(cron, from, to)).map((iso) => new Date(Date.parse(`${iso}Z`) - 5 * 3_600_000).toISOString());
    const days = Map.groupBy(eastern.sort(), (iso) => iso.slice(0, 10));
    const gameDays = NITQ_SEASON.sites.flatMap(({ startDate, endDate }) => {
      const length = (Date.parse(endDate) - Date.parse(startDate)) / 86_400_000 + 1;
      return Array.from({ length }, (_, i) => new Date(Date.parse(startDate) + i * 86_400_000).toISOString().slice(0, 10));
    });
    expect([...days.keys()]).toEqual([...new Set(gameDays)].filter((day) => day >= '2026-12-19').sort());
    for (const [day, runs] of days) expect([runs.length, runs[0].slice(11, 16), runs.at(-1)!.slice(11, 16)], day).toEqual([72, '09:09', '20:59']);
  });

  it('has a daily run, which the workflow knows by its cron line', () => {
    const text = callerOf('nitq');
    expect(crons).toContain(DAILY);
    expect(uncommented(text).match(/github\.event\.schedule == '[^']+'/g)).toEqual(Array(2).fill(`github.event.schedule == '${DAILY}'`));
  });
});

describe('the job they share', () => {
  const steps = stepNames(JOB);

  it('is only ever called, and waits in line behind its own event alone', () => {
    expect(JOB).toMatch(/^on:\n {2}workflow_call:$/m);
    expect(JOB).toMatch(/^ {4}concurrency:\n {6}group: update-data-\$\{\{ inputs\.event \}\}$/m);
    for (const event of EVENTS) expect(callerOf(event), event).not.toContain('concurrency:');
  });

  it('reads, commits, tests and pushes, in that order', () => {
    const order = ['Fetch the event', 'Commit', 'Test what was committed', 'Push', 'Start the deploy'];
    expect(steps.filter((name) => order.includes(name))).toEqual(order);
    expect(steps.filter((name) => !stepBody(JOB, name).includes('continue-on-error: true'))).toEqual([
      'Check out',
      'Install dependencies',
      'Commit',
      'Test what was committed',
      'Push',
      'Fail when not everything could be read',
    ]);
  });

  it('ends after the commit step when there is nothing new, and in red when a site could not be read', () => {
    const after = steps.slice(steps.indexOf('Commit') + 1);
    const last = after.pop()!;
    for (const name of after) expect(ifOf(JOB, name), name).toMatch(/^steps\.commit\.outputs\.changed == 'true'/);
    expect([last, ifOf(JOB, last)]).toEqual(['Fail when not everything could be read', "steps.fetch.outcome == 'failure'"]);
  });

  it('tells of a site that is not listed whether or not there is anything to commit, where the fetch names any', () => {
    const name = 'Tell of a site that is not listed';
    expect(ifOf(JOB, name)).toBe('steps.fetch.outputs.unlisted');
    expect(stepBody(JOB, name)).toContain('UNLISTED: ${{ steps.fetch.outputs.unlisted }}');
    expect(steps.indexOf(name)).toBeLessThan(steps.indexOf('Commit'));
  });

  it('tests each event with its own file’s test and the tests of what the events share', () => {
    const step = stepBody(JOB, 'Test what was committed');
    expect(step).toContain('"tests/data/$EVENT-file.test.ts"');
    expect(testFiles(step).length).toBeGreaterThan(2);
    for (const file of testFiles(step)) expect(existsSync(path.join(REPO, file)), file).toBe(true);
  });

  it('writes no expression into a script, and names no event but where the qualifiers differ', () => {
    expect(runScripts(JOB).filter((script) => script.includes('${{'))).toEqual([]);
    expect(uncommented(JOB).match(/\b(shootingstar|winterescape|nitq)\b/g)).toEqual(['nitq']);
  });
});
