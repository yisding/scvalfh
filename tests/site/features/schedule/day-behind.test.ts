/**
 * The day-ahead head script (src/site/features/schedule/day-behind.ts): once the reader's Pacific date is past the
 * snapshot's, `<html data-day-behind data-day-ahead="k">`, `/` and `/schedule` open on the latest game day up to the
 * reader's, and a click on a link to either goes there too. While `/` is the club season's home
 * (src/catalog/sports/home.ts HOME_IS_SCORES false, volleyball's build; DESIGN §40) only `/schedule` does.
 */
import vm from 'node:vm';
import { readFileSync } from 'node:fs';
import path from 'node:path';

import { describe, expect, it } from 'vitest';

import {
  AHEAD_DAYS,
  aheadMidnights,
  aheadOf,
  aheadTargets,
  dayAheadCall,
  dayAheadData,
  dayAheadScript,
  dayEndsAt,
} from '../../../../src/site/features/schedule/day-behind';

const REPO = path.resolve(__dirname, '..', '..', '..', '..');

const S = '2026-12-01';
// Game days around the snapshot's (Tue Dec 1): Wed Dec 2, Thu Dec 3, then nothing until Mon Dec 7.
const DATES = ['2026-11-28', '2026-11-30', '2026-12-01', '2026-12-02', '2026-12-03', '2026-12-07', '2026-12-20'];
const M = aheadMidnights(S);
const SCRIPT = dayAheadScript();
/** The days a page of the snapshot's hands the head script (DayAhead.tsx). */
const DAYS = dayAheadData(M, aheadTargets(S, DATES));

interface FakeAnchor {
  href: string;
  target?: string;
  keep?: boolean;
}

interface Page {
  attrs: Map<string, string>;
  replaced: string[];
  assigned: string[];
  timers: Array<{ fn: () => void; ms: number }>;
  clock: { now: number | 'throws' };
  location: { pathname: string };
  /** A client-side navigation to a page that shows a day (DayAheadNow.tsx). */
  open: (pathname: string, days?: string) => void;
  fire: (type: string) => void;
  click: (a: FakeAnchor | null, init?: Partial<Record<'button' | 'metaKey' | 'ctrlKey' | 'shiftKey' | 'altKey' | 'defaultPrevented', number | boolean>>) => {
    prevented: boolean;
    stopped: boolean;
  };
}

/** A document at `pathname`: the head script, then the page's own days, `null` on a page that shows no day. */
function load(now: number | 'throws', pathname = '/', { script = SCRIPT, days = DAYS as string | null } = {}): Page {
  const attrs = new Map<string, string>();
  const replaced: string[] = [];
  const assigned: string[] = [];
  const timers: Page['timers'] = [];
  const listeners = new Map<string, Array<(e: unknown) => void>>();
  const clock: Page['clock'] = { now };
  const documentElement = { setAttribute: (name: string, value: string) => void attrs.set(name, value), removeAttribute: (name: string) => void attrs.delete(name) };
  const addEventListener = (type: string, fn: (e: unknown) => void) => void listeners.set(type, [...(listeners.get(type) ?? []), fn]);
  const document = { documentElement, addEventListener };
  const DateStub = {
    now: () => {
      if (clock.now === 'throws') throw new Error('no clock');
      return clock.now;
    },
  };
  const location = {
    pathname,
    hash: '',
    replace: (url: string) => void replaced.push(url),
    assign: (url: string) => void assigned.push(url),
  };
  const setTimeout = (fn: () => void, ms: number) => {
    timers.push({ fn, ms });
    return timers.length;
  };
  const clearTimeout = () => {};
  const window: Record<string, unknown> = { document, addEventListener, Date: DateStub, location, setTimeout, clearTimeout };
  window.window = window;
  vm.runInNewContext(days === null ? script : `${script}${dayAheadCall(days)}`, window);
  return {
    attrs,
    replaced,
    assigned,
    timers,
    clock,
    location,
    open: (to, next = DAYS) => {
      location.pathname = to;
      vm.runInContext(dayAheadCall(next), window as vm.Context);
    },
    fire: (type) => (listeners.get(type) ?? []).forEach((fn) => fn({})),
    click: (a, init = {}) => {
      const state = { prevented: Boolean(init.defaultPrevented), stopped: false };
      const anchor = a && {
        getAttribute: (name: string) => (name === 'href' ? a.href : name === 'target' ? (a.target ?? null) : null),
        closest: (sel: string) => (sel === '[data-keep-day]' ? (a.keep ? anchor : null) : anchor),
      };
      const target = { closest: (sel: string) => (sel === 'a[href]' ? anchor : null) };
      const event = {
        target,
        button: init.button ?? 0,
        metaKey: init.metaKey ?? false,
        ctrlKey: init.ctrlKey ?? false,
        shiftKey: init.shiftKey ?? false,
        altKey: init.altKey ?? false,
        get defaultPrevented() {
          return state.prevented;
        },
        preventDefault: () => void (state.prevented = true),
        stopPropagation: () => void (state.stopped = true),
      };
      (listeners.get('click') ?? []).forEach((fn) => fn(event));
      return state;
    },
  };
}

/** Noon Pacific on the day `k` days after the snapshot's. */
const noonAfter = (k: number) => M[k - 1] + 12 * 3_600_000;

describe('dayEndsAt and aheadMidnights', () => {
  it('is the next Pacific midnight, in standard and daylight time', () => {
    expect(new Date(dayEndsAt('2026-12-01')).toISOString()).toBe('2026-12-02T08:00:00.000Z');
    expect(new Date(dayEndsAt('2026-09-29')).toISOString()).toBe('2026-09-30T07:00:00.000Z');
  });

  it('crosses both daylight-time changes (the clocks move at 2 AM, so midnight always exists)', () => {
    expect(new Date(dayEndsAt('2027-03-13')).toISOString()).toBe('2027-03-14T08:00:00.000Z');
    expect(new Date(dayEndsAt('2027-03-14')).toISOString()).toBe('2027-03-15T07:00:00.000Z');
    expect(new Date(dayEndsAt('2026-10-31')).toISOString()).toBe('2026-11-01T07:00:00.000Z');
    expect(new Date(dayEndsAt('2026-11-01')).toISOString()).toBe('2026-11-02T08:00:00.000Z');
    expect(new Date(dayEndsAt('2026-12-31')).toISOString()).toBe('2027-01-01T08:00:00.000Z');
  });

  it('lists the midnights starting each of the next AHEAD_DAYS + 1 days, across a DST change', () => {
    const ms = aheadMidnights('2026-10-29');
    expect(ms).toHaveLength(AHEAD_DAYS + 1);
    expect(ms.map((m) => new Date(m).toISOString())).toEqual([
      '2026-10-30T07:00:00.000Z',
      '2026-10-31T07:00:00.000Z',
      '2026-11-01T07:00:00.000Z',
      '2026-11-02T08:00:00.000Z',
      '2026-11-03T08:00:00.000Z',
      '2026-11-04T08:00:00.000Z',
      '2026-11-05T08:00:00.000Z',
      '2026-11-06T08:00:00.000Z',
    ]);
  });
});

describe('aheadTargets and aheadOf', () => {
  it('is, for each day ahead, the latest game day after the snapshot’s and on or before it', () => {
    expect(aheadTargets(S, DATES)).toEqual([
      '2026-12-02', // Wed: a game day
      '2026-12-03', // Thu: a game day
      '2026-12-03', // Fri: off, so Thu
      '2026-12-03',
      '2026-12-03',
      '2026-12-07', // Mon
      '2026-12-07',
    ]);
    // An off day with no game day since the snapshot's: none (the snapshot's view stays).
    expect(aheadTargets('2026-12-03', DATES).slice(0, 3)).toEqual([null, null, null]);
    expect(aheadTargets('2026-12-20', DATES)).toEqual(Array(AHEAD_DAYS).fill(null));
  });

  it('numbers the cells the reader’s "Today" can land on, 1 … AHEAD_DAYS', () => {
    expect(aheadOf('2026-12-01', S)).toBeNull();
    expect(aheadOf('2026-11-30', S)).toBeNull();
    expect(aheadOf('2026-12-02', S)).toBe(1);
    expect(aheadOf('2026-12-08', S)).toBe(7);
    expect(aheadOf('2026-12-09', S)).toBeNull();
  });
});

describe('the head script', () => {
  it('does nothing on the snapshot’s own Pacific day but set one timer for its end', () => {
    const at = Date.parse('2026-12-01T22:00:00Z');
    const page = load(at);
    expect([...page.attrs]).toEqual([]);
    expect(page.replaced).toEqual([]);
    expect(page.timers.map((t) => t.ms)).toEqual([M[0] - at]);
    expect(page.click({ href: '/' })).toEqual({ prevented: false, stopped: false });
  });

  it('on the next day, stamps both attributes and opens / on that day’s scores', () => {
    const page = load(noonAfter(1));
    expect(Object.fromEntries(page.attrs)).toEqual({ 'data-day-behind': '', 'data-day-ahead': '1' });
    expect(page.replaced).toEqual(['/scores/2026-12-02']);
    expect(load(noonAfter(1), '/schedule').replaced).toEqual(['/scores/2026-12-02']);
    expect(load(noonAfter(1), '/schedule/').replaced).toEqual(['/scores/2026-12-02']);
  });

  it('opens on the latest game day up to the reader’s on an off day', () => {
    expect(load(noonAfter(3)).replaced).toEqual(['/scores/2026-12-03']);
    expect(load(noonAfter(6)).replaced).toEqual(['/scores/2026-12-07']);
  });

  it('leaves every other page where it is', () => {
    for (const p of ['/scores/2026-12-01', '/standings/scval', '/teams', '/schedule/scval']) {
      const page = load(noonAfter(1), p);
      expect(page.attrs.get('data-day-ahead')).toBe('1');
      expect(page.replaced, p).toEqual([]);
    }
  });

  it('stays on / with no game day since the snapshot’s, and past a week stamps 8 and sends nowhere', () => {
    const days = dayAheadData(aheadMidnights('2026-12-03'), aheadTargets('2026-12-03', DATES));
    const off = load(aheadMidnights('2026-12-03')[0] + 3_600_000, '/', { days });
    expect(off.attrs.get('data-day-ahead')).toBe('1');
    expect(off.replaced).toEqual([]);
    expect(off.click({ href: '/' }).prevented).toBe(false);
    const week = load(M[7] + 1);
    expect(week.attrs.get('data-day-ahead')).toBe('8');
    expect(week.replaced).toEqual([]);
    expect(week.timers).toEqual([]);
  });

  it('sends a plain click on a link to / or /schedule to the same day, and leaves the snapshot day’s own links alone', () => {
    const page = load(noonAfter(1), '/scores/2026-12-02');
    expect(page.click({ href: '/' })).toEqual({ prevented: true, stopped: true });
    expect(page.click({ href: '/schedule' })).toEqual({ prevented: true, stopped: true });
    // A date on the link is not a day of its own here: the calendar's days link to /scores/<date>.
    expect(page.click({ href: '/schedule#2026-12-01' })).toEqual({ prevented: true, stopped: true });
    expect(page.click({ href: '/schedule/' })).toEqual({ prevented: true, stopped: true });
    expect(page.assigned).toEqual(Array(4).fill('/scores/2026-12-02'));
    // The date bar's cell for the snapshot's day (data-keep-day), other links, new tabs and modified clicks: untouched.
    for (const [a, init] of [
      [{ href: '/', keep: true }, {}],
      [{ href: '/standings' }, {}],
      [{ href: '/schedule/scval#2026-12-01' }, {}],
      [{ href: '#main' }, {}],
      [{ href: '/', target: '_blank' }, {}],
      [{ href: '/' }, { metaKey: true }],
      [{ href: '/' }, { ctrlKey: true }],
      [{ href: '/' }, { shiftKey: true }],
      [{ href: '/' }, { button: 1 }],
      [{ href: '/' }, { defaultPrevented: true }],
      [null, {}],
    ] as const) {
      expect(page.click(a, init).stopped, JSON.stringify([a, init])).toBe(false);
    }
    expect(page.assigned).toHaveLength(4);
  });

  it('turns an open tab at midnight and when shown again, but never redirects it', () => {
    const at = Date.parse('2026-12-01T22:00:00Z');
    const page = load(at);
    page.clock.now = M[0];
    page.timers[0].fn();
    expect(page.attrs.get('data-day-ahead')).toBe('1');
    expect(page.timers.at(-1)!.ms).toBe(M[1] - M[0]);
    // Slept through the next midnight: the next check (the tab shown again) catches up.
    page.clock.now = noonAfter(2);
    page.fire('visibilitychange');
    expect(page.attrs.get('data-day-ahead')).toBe('2');
    expect(page.replaced).toEqual([]);
  });

  it('never leaves the window between two clock reads: the timer aims at the next midnight from the same read', () => {
    const page = load(M[0] - 1);
    expect(page.attrs.size).toBe(0);
    expect(page.timers.map((t) => t.ms)).toEqual([1]);
  });

  it('never throws, whatever the clock does', () => {
    const page = load('throws');
    expect(page.attrs.size).toBe(0);
    expect(page.replaced).toEqual([]);
  });

  it('interpolates nothing but whole numbers and date keys, and writes no `<`', () => {
    expect(() => dayAheadData([Number.NaN], [])).toThrow();
    expect(() => dayAheadData([1.5], [])).toThrow();
    expect(() => dayAheadData([1], ["2026-12-02');alert(1)//"])).toThrow();
    expect(DAYS).toBe(`[[${M.join(',')}],["2026-12-02","2026-12-03","2026-12-03","2026-12-03","2026-12-03","2026-12-07","2026-12-07"]]`);
    for (const script of [SCRIPT, dayAheadCall(DAYS)]) expect(script).not.toContain('<');
    expect(SCRIPT.length).toBeLessThan(1500);
  });

  it('knows no day on a page that shows none, and says nothing there', () => {
    const page = load(noonAfter(1), '/standings', { days: null });
    expect([page.attrs.size, page.replaced, page.timers]).toEqual([0, [], []]);
    expect(page.click({ href: '/schedule' })).toEqual({ prevented: false, stopped: false });
    // Today's view, opened from there, goes to the reader's day itself.
    page.open('/schedule');
    expect(page.attrs.get('data-day-ahead')).toBe('1');
    expect(page.replaced).toEqual(['/scores/2026-12-02']);
  });

  it('keeps today’s view for a link that means the snapshot’s own day, and for Back', () => {
    const page = load(noonAfter(1), '/scores/2026-12-02');
    page.click({ href: '/schedule', keep: true });
    page.open('/schedule');
    expect(page.replaced).toEqual([]);
    page.click({ href: '/teams' });
    page.fire('popstate');
    page.open('/schedule');
    expect(page.replaced).toEqual([]);
  });

  it('forgets the days with the page that had them (DayAheadNow.tsx)', () => {
    const page = load(noonAfter(1), '/scores/2026-12-01');
    page.open('/standings', dayAheadData([], []));
    expect([page.attrs.size, page.replaced]).toEqual([0, []]);
    expect(page.click({ href: '/schedule' })).toEqual({ prevented: false, stopped: false });
    page.clock.now = noonAfter(2);
    page.fire('visibilitychange');
    expect(page.attrs.size).toBe(0);
  });

  it('goes by the days of the page now open, which can be of a newer build than the document', () => {
    const page = load(noonAfter(1), '/scores/2026-12-01');
    expect(page.attrs.get('data-day-ahead')).toBe('1');
    // A refresh has landed: the page's own day is the reader's.
    page.open('/schedule', dayAheadData(aheadMidnights('2026-12-02'), aheadTargets('2026-12-02', DATES)));
    expect(page.attrs.size).toBe(0);
    expect(page.replaced).toEqual([]);
  });
});

describe('the head script while `/` is the club season’s home (homeIsScores false)', () => {
  const CLUB = dayAheadScript(false);

  it('is the script of a build whose home is Scores, byte for byte, when homeIsScores is true or left out', () => {
    expect(dayAheadScript(true)).toBe(SCRIPT);
  });

  it('is that script with its two `/` terms dropped, and nothing else changed', () => {
    expect(SCRIPT).toContain("p=='/'||p=='/schedule'");
    expect(SCRIPT).toContain("r=='/'||r=='/schedule'");
    expect(CLUB).toBe(SCRIPT.replace("p=='/'||", '').replace("r=='/'||", ''));
    expect(CLUB).not.toContain('<');
    expect(CLUB.length).toBeLessThan(SCRIPT.length);
  });

  it('leaves `/` where it is, and still opens /schedule on the reader’s day', () => {
    const home = load(noonAfter(1), '/', { script: CLUB });
    expect(Object.fromEntries(home.attrs)).toEqual({ 'data-day-behind': '', 'data-day-ahead': '1' });
    expect(home.replaced).toEqual([]);
    expect(load(noonAfter(1), '/schedule', { script: CLUB }).replaced).toEqual(['/scores/2026-12-02']);
    expect(load(noonAfter(1), '/schedule/', { script: CLUB }).replaced).toEqual(['/scores/2026-12-02']);
  });

  it('lets a click on a link to `/` through, and still sends one to /schedule to the same day', () => {
    const page = load(noonAfter(1), '/scores/2026-12-02', { script: CLUB });
    expect(page.click({ href: '/' })).toEqual({ prevented: false, stopped: false });
    expect(page.click({ href: '/schedule' })).toEqual({ prevented: true, stopped: true });
    expect(page.click({ href: '/schedule#2026-12-01' })).toEqual({ prevented: true, stopped: true });
    expect(page.click({ href: '/schedule/' })).toEqual({ prevented: true, stopped: true });
    expect(page.assigned).toEqual(Array(3).fill('/scores/2026-12-02'));
  });

  // The layout is the one place the build's home reaches the script, and the parameter defaults to true, so a dropped
  // or hard-coded argument type-checks. Read from its source, as tests/site/features/tournaments/event-follow.test.ts
  // reads the festival's head script; tests/site/prefs/home-switch.test.ts holds HOME_IS_SCORES to SPORT_HOME in every
  // build.
  it('is given the build’s home by src/site/shell/RootShell.tsx', () => {
    const layout = readFileSync(path.join(REPO, 'src', 'site', 'shell', 'RootShell.tsx'), 'utf8');
    expect(layout).toContain("import { HOME_IS_SCORES } from '../../catalog/sports/home';");
    expect(layout).toContain('dayAheadScript(HOME_IS_SCORES)');
  });
});

describe('the stylesheet', () => {
  const css = readFileSync(path.join(REPO, 'app', 'globals.css'), 'utf8');

  it('shows the snapshot day’s dated words only under the stamp, and its today words only without it', () => {
    expect(css).toContain('html:not([data-day-behind]) [data-day-behind-only],\n  html[data-day-behind] [data-day-current-only] { display: none; }');
  });

  it('moves the date bar’s and the calendar’s today marker to the cell k days ahead, for every k', () => {
    expect(css).toMatch(/html:not\(\[data-day-behind\]\) \.sx-day\[data-today\],/);
    expect(css).toMatch(/html:not\(\[data-day-behind\]\) \.sx-cal > a\[data-today\],/);
    for (let k = 1; k <= AHEAD_DAYS; k += 1) {
      expect(css).toContain(`html[data-day-ahead="${k}"] .sx-day[data-ahead-day="${k}"] [data-day-wd]`);
      expect(css).toContain(`html[data-day-ahead="${k}"] .sx-day[data-ahead-day="${k}"] [data-day-td]`);
      expect(css).toContain(`html[data-day-ahead="${k}"] .sx-cal > a[data-ahead-day="${k}"]`);
    }
    expect(css).not.toContain(`[data-day-ahead="${AHEAD_DAYS + 1}"]`);
  });
});
