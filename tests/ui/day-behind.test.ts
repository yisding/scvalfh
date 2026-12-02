/**
 * The day-behind stamp (components/layout/day-behind.ts): `<html data-day-behind>` once the reader's clock is past the
 * snapshot's Pacific day, so a build a failed or skipped refresh left up stops calling yesterday "Today".
 */
import vm from 'node:vm';
import { readFileSync } from 'node:fs';
import path from 'node:path';

import { describe, expect, it } from 'vitest';

import { DAY_BEHIND_ATTR, dayBehindScript, dayEndsAt } from '../../components/layout/day-behind';

const REPO = path.resolve(__dirname, '..', '..');

function run(script: string, now: number | 'throws'): Set<string> {
  const attrs = new Set<string>();
  const documentElement = { setAttribute: (name: string) => void attrs.add(name) };
  const DateStub = {
    now: () => {
      if (now === 'throws') throw new Error('no clock');
      return now;
    },
  };
  vm.runInNewContext(script, { document: { documentElement }, Date: DateStub });
  return attrs;
}

describe('dayEndsAt', () => {
  it('is the next Pacific midnight, in standard time', () => {
    expect(new Date(dayEndsAt('2026-12-01')).toISOString()).toBe('2026-12-02T08:00:00.000Z');
  });

  it('is the next Pacific midnight, in daylight time', () => {
    expect(new Date(dayEndsAt('2026-09-29')).toISOString()).toBe('2026-09-30T07:00:00.000Z');
  });

  it('crosses both daylight-time changes (the clocks move at 2 AM, so midnight always exists)', () => {
    // 2027-03-14 springs forward; 2026-11-01 falls back.
    expect(new Date(dayEndsAt('2027-03-13')).toISOString()).toBe('2027-03-14T08:00:00.000Z');
    expect(new Date(dayEndsAt('2027-03-14')).toISOString()).toBe('2027-03-15T07:00:00.000Z');
    expect(new Date(dayEndsAt('2026-10-31')).toISOString()).toBe('2026-11-01T07:00:00.000Z');
    expect(new Date(dayEndsAt('2026-11-01')).toISOString()).toBe('2026-11-02T08:00:00.000Z');
  });

  it('crosses a month and a year', () => {
    expect(new Date(dayEndsAt('2026-12-31')).toISOString()).toBe('2027-01-01T08:00:00.000Z');
  });
});

describe('the head script', () => {
  const ends = dayEndsAt('2026-12-01');
  const script = dayBehindScript(ends);

  it('stamps nothing on the snapshot’s own Pacific day', () => {
    expect(run(script, Date.parse('2026-12-01T14:40:00Z')).size).toBe(0);
    expect(run(script, ends - 1).size).toBe(0);
  });

  it('stamps data-day-behind from the next Pacific midnight on', () => {
    expect([...run(script, ends)]).toEqual([DAY_BEHIND_ATTR]);
    expect([...run(script, Date.parse('2026-12-02T23:16:00Z'))]).toEqual([DAY_BEHIND_ATTR]);
  });

  it('never throws, whatever the clock does', () => {
    expect(run(script, 'throws').size).toBe(0);
  });

  it('interpolates nothing but a whole number', () => {
    expect(() => dayBehindScript(Number.NaN)).toThrow();
    expect(() => dayBehindScript(1.5)).toThrow();
    expect(script).toMatch(/^\(function\(\)\{try\{Date\.now\(\)>=\d+&&document\.documentElement\.setAttribute\('data-day-behind',''\)\}catch\(e\)\{\}\}\)\(\);$/);
    expect(script.length).toBeLessThan(160);
  });
});

describe('the stylesheet', () => {
  const css = readFileSync(path.join(REPO, 'app', 'globals.css'), 'utf8');

  it('shows the dated words only under the stamp, and the today words only without it', () => {
    expect(css).toContain('html:not([data-day-behind]) [data-day-behind-only],\n  html[data-day-behind] [data-day-current-only] { display: none; }');
  });

  it('drops the date bar’s and the calendar’s today marker under the stamp', () => {
    expect(css).toMatch(/html:not\(\[data-day-behind\]\) \.sx-day\[data-today\] \{/);
    expect(css).toMatch(/html:not\(\[data-day-behind\]\) \.sx-cal > a\[data-today\] \{/);
  });
});
