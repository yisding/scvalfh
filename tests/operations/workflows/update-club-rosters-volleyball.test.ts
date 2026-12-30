/**
 * The weekly refresh of the volleyball league's rosters (update-club-rosters-volleyball.yml): when it runs, and the order
 * of its steps. What its scripts do is tested in tests/operations/club-rosters.test.ts.
 */
import { describe, expect, it } from 'vitest';

import { SUITE_MINUTES } from '../../../scripts/refresh/club-rosters/judge';
import { firesOnDay, hoursOf } from '../../../scripts/lib/cron';
import { cronLines, otherWorkflows, readWorkflow, stepBody, stepNames } from '../../support/workflow';

const FILE = 'update-club-rosters-volleyball.yml';
const text = readWorkflow(FILE);
const crons = cronLines(text);
const steps = stepNames(text);

describe('the weekly club roster refresh', () => {
  it('runs each Tuesday from Dec 15 to the end of February, and on those dates in a later year', () => {
    const days = Array.from({ length: 800 }, (_, i) => new Date(Date.UTC(2026, 11, 1) + i * 86_400_000)).filter((day) => crons.some((cron) => firesOnDay(cron, day)));
    const season = days.filter((day) => day.getTime() < Date.UTC(2027, 2, 1));
    expect(season).toHaveLength(11);
    season.forEach((day, week) => expect(day.getTime()).toBe(Date.UTC(2026, 11, 15) + week * 7 * 86_400_000));
    expect(new Set(days.map((day) => day.getUTCMonth()))).toEqual(new Set([11, 0, 1]));
  });

  it('starts in an hour no other workflow uses: it makes a request a second for 25 minutes', () => {
    const hours = new Set(crons.flatMap((cron) => [...hoursOf(cron)]));
    // The hourly check asks no source anything.
    for (const other of otherWorkflows(FILE, 'check-refreshes.yml')) for (const cron of cronLines(readWorkflow(other))) expect([...hoursOf(cron)].filter((hour) => hours.has(hour)), `${other}: ${cron}`).toEqual([]);
  });

  it('fetches, checks and commits, pushes, deploys and reports, and stops at all but a failed fetch or deploy', () => {
    expect(steps).toEqual(['Check out', 'Install dependencies', 'Fetch the rosters', 'Check and commit', 'Push', 'Start the deploy', 'Report']);
    expect(steps.filter((name) => stepBody(text, name).includes('continue-on-error: true'))).toEqual(['Fetch the rosters', 'Start the deploy']);
    expect(stepBody(text, 'Report')).toMatch(/^ {8}if: always\(\)$/m);
    for (const id of ['fetch', 'check', 'push']) expect(text).toContain(`\n        id: ${id}\n`);
  });

  it('has time for the fetch and for three runs of the suite at their longest', () => {
    const [job, fetch] = [/^ {4}timeout-minutes: (\d+)$/m, /^ {8}timeout-minutes: (\d+)$/m].map((limit) => Number(limit.exec(text)![1]));
    expect(job).toBeGreaterThan(fetch + 3 * SUITE_MINUTES);
  });
});
