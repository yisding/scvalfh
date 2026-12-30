/**
 * When the map of /rankings is drawn for a scroll (`paced` in src/site/features/tournaments/rankings/paced.ts, DESIGN
 * §78.14). A frame here is 16 ms.
 */

import { afterEach, beforeEach, describe, expect, it, vi } from 'vitest';

import { paced } from '../../../../src/site/features/tournaments/rankings/paced';

const FRAME = 16;
const MS = 200;

beforeEach(() => {
  vi.useFakeTimers({ toFake: ['setTimeout', 'clearTimeout', 'performance'] });
  vi.stubGlobal('window', globalThis);
  vi.stubGlobal('requestAnimationFrame', (act: () => void) => setTimeout(act, FRAME));
  vi.stubGlobal('cancelAnimationFrame', (id: number) => clearTimeout(id));
});
afterEach(() => {
  vi.unstubAllGlobals();
  vi.useRealTimers();
});

/** Keeps when the work was done and whether it had waited; `does` is its answer. */
function start(does: () => boolean = () => true) {
  const began = performance.now();
  const calls: Array<[at: number, waited: boolean]> = [];
  const work = paced(MS, (waited) => {
    calls.push([performance.now() - began, waited]);
    return does();
  });
  /** Asks in every frame for so long. */
  const scroll = (ms: number) => {
    for (let t = 0; t < ms; t += FRAME) {
      work.ask();
      vi.advanceTimersByTime(FRAME);
    }
  };
  return { calls, scroll, ...work };
}

describe('paced', () => {
  it('does the work in the next frame, once for all that asked before it', () => {
    const { ask, calls } = start();
    ask();
    ask();
    expect(calls).toEqual([]);
    vi.advanceTimersByTime(1000);
    expect(calls).toEqual([[FRAME, false]]);
  });

  it('rests between two through a long scroll, and says that the later ones waited', () => {
    const { calls, scroll } = start();
    scroll(1000);
    expect(calls.length).toBeGreaterThanOrEqual(4);
    expect(calls.map(([, waited]) => waited)).toEqual(calls.map((_, i) => i > 0));
    calls.slice(1).forEach(([at], i) => expect(at - calls[i]![0]).toBeGreaterThanOrEqual(MS));
  });

  it('is done once more after the last that asked, so that the end of a scroll is drawn', () => {
    const { calls, scroll } = start();
    scroll(96);
    expect(calls).toHaveLength(1);
    vi.advanceTimersByTime(1000);
    expect(calls).toEqual([[FRAME, false], [FRAME + MS + FRAME, true]]);
  });

  it('does not wait after work that did nothing: a slow scroll, a row at a time, is drawn as it goes', () => {
    let changed = false;
    const { ask, calls, scroll, rest } = start(() => changed);
    scroll(80);
    expect(calls.every(([, waited]) => !waited)).toBe(true);
    expect(rest()).toBeLessThanOrEqual(0);
    changed = true;
    ask();
    vi.advanceTimersByTime(FRAME);
    expect(rest()).toBe(MS);
    vi.advanceTimersByTime(MS);
    ask();
    vi.advanceTimersByTime(FRAME);
    expect(calls.at(-1)![1]).toBe(false);
  });

  it('does nothing once it is stopped, in a frame or waiting', () => {
    const { ask, calls, stop } = start();
    ask();
    stop();
    vi.advanceTimersByTime(1000);
    expect(calls).toEqual([]);

    const later = start();
    later.ask();
    vi.advanceTimersByTime(FRAME);
    later.ask();
    later.stop();
    vi.advanceTimersByTime(1000);
    expect(later.calls).toHaveLength(1);
  });
});
