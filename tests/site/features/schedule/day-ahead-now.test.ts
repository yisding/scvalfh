/**
 * DayAheadNow gives the head script (day-behind.ts) a page's days when a client-side navigation opens it, and takes them
 * back when the page is left. What the script does with them: day-behind.test.ts.
 */
import { afterEach, expect, it, vi } from 'vitest';

import DayAheadNow from '../../../../src/site/features/schedule/DayAheadNow';
import { dayAheadData } from '../../../../src/site/features/schedule/day-behind';

/** The component's one effect, run by hand: the tests have no document to mount it in. */
const effects = vi.hoisted(() => [] as (() => (() => void) | undefined)[]);
vi.mock('react', async (original) => ({ ...(await original<typeof import('react')>()), useLayoutEffect: (effect: (typeof effects)[number]) => void effects.push(effect) }));

afterEach(() => {
  vi.unstubAllGlobals();
});

it('hands the days over with the page, and takes them back with it', () => {
  const sxDay = vi.fn();
  vi.stubGlobal('window', { sxDay });
  DayAheadNow({ data: dayAheadData([1, 2], ['2026-12-02', null]) });
  expect(effects).toHaveLength(1);
  const leave = effects[0]!();
  expect(sxDay.mock.calls).toEqual([[[1, 2], ['2026-12-02', 0]]]);
  leave!();
  expect(sxDay.mock.calls[1]).toEqual([[], []]);
});
