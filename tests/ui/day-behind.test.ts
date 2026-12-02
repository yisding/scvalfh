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

interface Run {
  attrs: Set<string>;
  timers: Array<{ fn: () => void; ms: number }>;
  shown: Array<() => void>;
  clock: { now: number | 'throws' };
}

function run(script: string, now: number | 'throws'): Run {
  const attrs = new Set<string>();
  const timers: Run['timers'] = [];
  const shown: Run['shown'] = [];
  const clock: Run['clock'] = { now };
  const documentElement = { setAttribute: (name: string) => void attrs.add(name) };
  const DateStub = {
    now: () => {
      if (clock.now === 'throws') throw new Error('no clock');
      return clock.now;
    },
  };
  const setTimeout = (fn: () => void, ms: number) => void timers.push({ fn, ms });
  const addEventListener = (type: string, fn: () => void) => {
    if (type === 'visibilitychange') shown.push(fn);
  };
  vm.runInNewContext(script, { document: { documentElement, addEventListener }, Date: DateStub, setTimeout });
  return { attrs, timers, shown, clock };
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

  it('stamps nothing on the snapshot’s own Pacific day, and sets one timer for its end', () => {
    const at = Date.parse('2026-12-01T14:40:00Z');
    const page = run(script, at);
    expect(page.attrs.size).toBe(0);
    expect(page.timers.map((t) => t.ms)).toEqual([ends - at]);
    // A tab left open across midnight turns when the timer fires.
    page.clock.now = ends;
    page.timers[0].fn();
    expect([...page.attrs]).toEqual([DAY_BEHIND_ATTR]);
    expect(run(script, ends - 1).attrs.size).toBe(0);
  });

  it('checks again when the tab is shown, so a timer sleep delayed is not waited for', () => {
    const page = run(script, Date.parse('2026-12-01T20:00:00Z'));
    expect(page.shown).toHaveLength(1);
    // Shown again before midnight: nothing.
    page.shown[0]();
    expect(page.attrs.size).toBe(0);
    // Shown again after it (the laptop slept through midnight): stamped, timer or no timer.
    page.clock.now = Date.parse('2026-12-02T16:00:00Z');
    page.shown[0]();
    expect([...page.attrs]).toEqual([DAY_BEHIND_ATTR]);
  });

  it('stamps data-day-behind from the next Pacific midnight on, with no timer', () => {
    for (const at of [ends, Date.parse('2026-12-02T23:16:00Z')]) {
      const { attrs, timers } = run(script, at);
      expect([...attrs]).toEqual([DAY_BEHIND_ATTR]);
      expect(timers).toEqual([]);
    }
  });

  it('never throws, whatever the clock does', () => {
    expect(run(script, 'throws').attrs.size).toBe(0);
  });

  it('interpolates nothing but a whole number, and writes no `<`', () => {
    expect(() => dayBehindScript(Number.NaN)).toThrow();
    expect(() => dayBehindScript(1.5)).toThrow();
    expect(script).toContain(`var E=${ends};`);
    expect(script.replace(String(ends), '')).not.toMatch(/\d{4,}/);
    expect(script).not.toContain('<');
    expect(script.length).toBeLessThan(260);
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
