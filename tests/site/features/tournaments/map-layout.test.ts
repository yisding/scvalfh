/**
 * Where the map on /rankings puts its marks and names (src/site/features/tournaments/rankings/map-layout.ts, DESIGN §78),
 * on Pennsylvania's 25 clubs, the most of any state: no number on another, no name on a number or on another name, and
 * the same picture every time.
 */

import { describe, expect, it } from 'vitest';

import {
  LARGER,
  dotFace,
  fit,
  frameOf,
  outside,
  placeNames,
  pressed,
  spread,
  stopAt,
  type Box,
  type Mark,
  type Naming,
  type Point,
  type View,
} from '../../../../src/site/features/tournaments/rankings/map-layout';

const PA: Box = [756.1, 192.1, 860.6, 259.9];
/** Map units, best club first; two of them share a town. */
const TOWNS: Point[] = [
  [846.7, 233.5], [851.3, 234.9], [834.7, 239.3], [829.2, 237.8], [835.8, 210.4], [851.1, 239.1], [850, 236], [829.8, 233.5],
  [844.7, 232.2], [828.5, 234.3], [836, 229.8], [847.9, 220.1], [836.1, 210.8], [850.4, 230.4], [823.2, 237], [805.2, 227.7],
  [845.8, 222.6], [851.4, 227.8], [822.8, 248.7], [849.2, 236.2], [840.8, 228.3], [836.5, 234.4], [769.3, 243.2], [845.8, 224],
  [845.8, 224],
];
/** A phone in a state, words beside the map, and a desktop's map column. */
const STAGES: Array<[name: string, width: number, height: number, pad: Box]> = [
  ['a phone', 390, 292, [16, 84, 16, 14]],
  ['a narrow phone', 320, 252, [16, 84, 16, 14]],
  ['a desktop', 870, 560, [64, 118, 24, 16]],
];

const markAt = (view: View, r: number) => (p: Point, i: number): Mark => {
  const [tx, ty] = [p[0] * view.k + view.x, p[1] * view.k + view.y];
  return { i, tx, ty, x: tx, y: ty, r, spot: true };
};
const marksOn = (width: number, height: number, pad: Box) => {
  const marks = TOWNS.map(markAt(fit(frameOf(PA, TOWNS), width, height, pad), 10.5));
  spread(marks, [2, 8, width - 6, height - 2]);
  return marks;
};
const meet = (a: Box, b: Box) => a[0] < b[2] && a[2] > b[0] && a[1] < b[3] && a[3] > b[1];
const pairs = <T>(list: readonly T[]) => list.flatMap((a, i) => list.slice(i + 1).map((b) => [a, b] as const));

describe('frameOf', () => {
  it('shows the whole state when it has fewer than four clubs', () => {
    expect(frameOf(PA, TOWNS.slice(0, 1))).toEqual(PA);
    expect(frameOf(PA, TOWNS.slice(0, 3))).toEqual(PA);
  });

  it('shows where the clubs are when it has more, but at least 55% of the state each way, and no more than it', () => {
    const [x0, y0, x1, y1] = frameOf(PA, TOWNS);
    expect([x0, x1]).toEqual([769.3 - 9, 851.4 + 9]);
    expect([y0, y1]).toEqual([210.4 - 9, 248.7 + 9]);
    const close = frameOf(PA, [[840, 230], [841, 231], [842, 232], [843, 233]]);
    expect(close[3] - close[1]).toBeCloseTo((PA[3] - PA[1]) * 0.55);
    // Too near the edge for 55%: it stops 3 units past the state.
    expect(close[2]).toBe(PA[2] + 3);
  });
});

describe('fit', () => {
  it('puts the box inside the stage, clear of the padding on every side', () => {
    for (const box of [PA, [18.5, 160, 162.8, 407], [8, 6, 962, 600]] satisfies Box[]) {
      const pad: Box = [16, 84, 66, 14];
      const v = fit(box, 390, 292, pad);
      expect(box[0] * v.k + v.x).toBeGreaterThanOrEqual(pad[0] - 1e-6);
      expect(box[1] * v.k + v.y).toBeGreaterThanOrEqual(pad[1] - 1e-6);
      expect(box[2] * v.k + v.x).toBeLessThanOrEqual(390 - pad[2] + 1e-6);
      expect(box[3] * v.k + v.y).toBeLessThanOrEqual(292 - pad[3] + 1e-6);
    }
  });

  it('goes no closer than 16 times', () => {
    expect(fit([0, 0, 5, 5], 800, 600, [0, 0, 0, 0])).toEqual({ k: 16, x: 360, y: 260 });
  });
});

describe('spread', () => {
  it('moves a mark off what is taken by the shortest way', () => {
    const at = (x: number, y: number, width = 300) => {
      const marks: Mark[] = [{ i: 0, tx: x, ty: y, x, y, r: 10, spot: true }];
      // The words over the map, and the counts by state in its lower right corner.
      spread(marks, [0, 0, width, 200], [[10, 0, 160, 50], [200, 100, 300, 200]]);
      return [Math.round(marks[0].x), Math.round(marks[0].y)];
    };
    expect(at(155, 30)).toEqual([170, 30]);
    expect(at(155, 30, 175)).toEqual([155, 60]);
    expect(at(100, 45)).toEqual([100, 60]);
    expect(at(195, 150)).toEqual([190, 150]);
    expect(at(250, 104)).toEqual([250, 90]);
    expect(at(180, 75)).toEqual([180, 75]);
  });

  it('never goes off the map to the left or over the top, where the words are at its very edge', () => {
    // Vancouver Island's clubs on a phone: the shortest way is off the stage, and the edge would only push them back.
    const words: Box = [10, 4, 200, 50];
    const marks = [[14, 40], [30, 12], [22, 30]].map(([x, y], i): Mark => ({ i, tx: x, ty: y, x, y, r: 9.5, spot: true }));
    spread(marks, [2, 2, 320, 200], [words]);
    for (const m of marks) expect(m.y - m.r, String(m.i)).toBeGreaterThanOrEqual(words[3] - 0.01);
  });

  it('leaves a mark that is only level with what is taken, or below it, where it is', () => {
    const marks: Mark[] = [{ i: 0, tx: 280, ty: 20, x: 280, y: 20, r: 10, spot: true }];
    spread(marks, [0, 0, 300, 200], [[10, 0, 160, 50], [250, 100, 300, 200]]);
    expect([marks[0]!.x, marks[0]!.y]).toEqual([280, 20]);
  });
});

describe('a club’s dot', () => {
  /** A club with a place whose row is still to come, on the whole map; then what is different. */
  const face = (over: Partial<Parameters<typeof dotFace>[0]> = {}) => dotFace({ state: false, listed: true, has: true, stays: false, solid: false, covered: false, ...over });

  it('is hollow until its row has gone by, then solid', () => {
    expect(face()).toBe('');
    expect(face({ solid: true })).toBe('on');
  });

  it('is on the whole map without a place only where it stays: ranked last season, on the screen now, or a squad’s other town', () => {
    expect(face({ has: false })).toBe('none');
    expect(face({ has: false, stays: true })).toBe('');
    // Not of this list, as while a search narrows it.
    expect(face({ listed: false })).toBe('dim');
    expect(face({ listed: false, has: false, stays: true })).toBe('');
  });

  it('is faint in a state that is not its own, and there without a place in its own', () => {
    expect(face({ state: true, listed: false })).toBe('dim');
    // Nor of this view at all: a college of another division, while a division's list is on show.
    expect(face({ state: true, listed: false, has: false })).toBe('none');
    expect(face({ state: true, has: false })).toBe('');
  });

  it('never lies under the headline, but in the chosen state (§79)', () => {
    expect(face({ covered: true, solid: true })).toBe('none');
    expect(face({ covered: true, state: true, listed: false })).toBe('none');
    expect(face({ covered: true, state: true })).toBe('');
    expect(face({ covered: true, state: true, solid: true })).toBe('on');
  });
});

describe('clubs of one town', () => {
  /** `n` clubs at one town and one of the next town, as in California on a phone. */
  const crowd = (n: number) => {
    const marks = [...Array.from({ length: n }, (): Point => [260, 200]), [276, 217] as Point].map(([x, y], i): Mark => ({ i, tx: x, ty: y, x, y, r: 7.5, spot: true }));
    spread(marks, [2, 8, 384, 290]);
    return marks;
  };

  it.each([2, 3, 4, 5, 6])('%i of them fan out round it, each with its name', (n) => {
    const marks = crowd(n);
    // One of them may become the larger mark without touching another.
    for (const [a, b] of pairs(marks)) expect(Math.hypot(a.x - b.x, a.y - b.y)).toBeGreaterThan(a.r + b.r + LARGER - 0.1);
    const { names } = placeNames({ marks, named: marks, current: null, width: () => 60, taken: [], bounds: [0, 0, 384, 292], lead: 56 });
    expect(names.map((x) => x.i).sort()).toEqual(expect.arrayContaining(marks.slice(0, n).map((m) => m.i)));
  });

  it('stay in their order round it, whatever else is near', () => {
    const marks = crowd(5).slice(0, 5);
    const turns = marks.map((m) => Math.atan2(m.y - m.ty, m.x - m.tx));
    // Clockwise from the right: each is further round than the one before it.
    const steps = turns.map((t, i) => (turns[(i + 1) % 5] - t + 4 * Math.PI) % (2 * Math.PI));
    expect(steps.reduce((sum, x) => sum + x, 0)).toBeCloseTo(2 * Math.PI);
  });
});

describe.each(STAGES)('on %s', (_, width, height, pad) => {
  const marks = marksOn(width, height, pad);

  it('no two numbers touch, and all are on the map', () => {
    const touching = pairs(marks).filter(([a, b]) => Math.hypot(a.x - b.x, a.y - b.y) < a.r + b.r);
    expect(touching.map(([a, b]) => [a.i, b.i])).toEqual([]);
    for (const m of marks) {
      expect(m.x).toBeGreaterThanOrEqual(2 + m.r);
      expect(m.x).toBeLessThanOrEqual(width - 6 - m.r);
      expect(m.y).toBeGreaterThanOrEqual(8 + m.r);
      expect(m.y).toBeLessThanOrEqual(height - 2 - m.r);
    }
  });

  it('gives the same answer twice', () => {
    expect(marksOn(width, height, pad)).toEqual(marks);
  });

  it.each([104, 0])('no name meets a number, another name or what is taken (led out by up to %s px)', (lead) => {
    const taken: Box[] = [[0, 0, 180, 80]];
    const wide = (i: number) => 40 + ((i * 17) % 70);
    const current = marks[3];
    const input: Naming = { marks, named: [current, ...marks.filter((m) => m !== current)], current, width: wide, taken, bounds: [0, 0, width, height], lead };
    const { names, lines } = placeNames(input);
    expect(names.length).toBeGreaterThan(2);
    // The type's height is 14, and 16 for the current one; the baseline is at 82% of it.
    const boxes = names.map((n): Box => {
      const h = n.i === current.i ? 16 : 14;
      return [n.x, n.y - h * 0.82, n.x + wide(n.i), n.y + h * 0.18];
    });
    expect(pairs(boxes).filter(([a, b]) => meet(a, b))).toEqual([]);
    for (const b of boxes) {
      expect(marks.filter((m) => meet(b, [m.x - m.r, m.y - m.r, m.x + m.r, m.y + m.r]))).toEqual([]);
      expect(taken.some((t) => meet(b, t))).toBe(false);
      expect(b[0] >= 0 && b[1] >= 0 && b[2] <= width && b[3] <= height).toBe(true);
    }
    // A line to every mark that left its town by more than most of its own radius; led-out names add theirs.
    const away = marks.filter((m) => Math.hypot(m.x - m.tx, m.y - m.ty) > m.r * 0.8);
    expect(lines.slice(0, away.length)).toEqual(away.map((m) => [m.x, m.y, m.tx, m.ty]));
    if (lead === 0) expect(lines).toHaveLength(away.length);
  });
});

describe('placeNames', () => {
  it('names only the marks it is given, and leaves out one with no room', () => {
    const marks = [TOWNS[0], TOWNS[15]].map(markAt({ k: 1, x: -760, y: -160 }, 10));
    const input: Naming = { marks, named: [marks[0]], current: null, width: () => 30, taken: [], bounds: [0, 0, 200, 200], lead: 0 };
    expect(placeNames(input).names.map((n) => n.i)).toEqual([0]);
    expect(placeNames({ ...input, width: () => 300 }).names).toEqual([]);
  });

  it('draws no line to the middle of a state: a club whose town is not known has no spot to point at', () => {
    const far: Mark = { i: 0, tx: 50, ty: 50, x: 90, y: 50, r: 10, spot: false };
    const input: Naming = { marks: [far], named: [], current: null, width: () => 30, taken: [], bounds: [0, 0, 200, 200], lead: 0 };
    expect(placeNames(input).lines).toEqual([]);
    expect(placeNames({ ...input, marks: [{ ...far, spot: true }] }).lines).toEqual([[90, 50, 50, 50]]);
  });
});

describe('a name that was there on the last drawing', () => {
  const at = (i: number, x: number, y: number): Mark => ({ i, tx: x, ty: y, x, y, r: 10, spot: true });
  const lay = (marks: Mark[], over: Partial<Naming> = {}) =>
    placeNames({ marks, named: marks, current: null, width: () => 50, taken: [], bounds: [0, 0, 400, 200], lead: 104, ...over }).names;
  const had = (names: ReturnType<typeof lay>) => new Map(names.map((n) => [n.i, n.way]));

  it('keeps its place when the one before it has gone, though a better one is free', () => {
    // The second is to the left of its mark: the first is at its right.
    const [first, second] = [at(0, 165, 100), at(1, 100, 100)];
    const before = lay([first, second], { bounds: [0, 0, 400, 200], width: () => 60 });
    expect(before.map((n) => [n.i, n.way])).toEqual([[0, 0], [1, 1]]);
    expect(lay([second], { width: () => 60 })[0]!.way).toBe(0);
    expect(lay([second], { width: () => 60, had: had(before) })[0]).toEqual(before[1]);
  });

  it('is not moved by a new one of a better rank, and gives way to a mark', () => {
    const old = at(1, 100, 100);
    const kept = new Map([[1, 0]]);
    // Its room at the right is what the new one, better placed in the list, would take first.
    const beside = lay([at(0, 182, 100), old], { had: kept });
    expect(beside.find((n) => n.i === 1)!.way).toBe(0);
    expect(beside.find((n) => n.i === 0)!.way).not.toBe(1);
    const pushed = lay([at(0, 135, 100), old], { had: kept });
    expect(pushed.find((n) => n.i === 1)!.way).not.toBe(0);
  });

  it('comes after the current one, which is named wherever there is room', () => {
    const [current, other] = [at(0, 182, 100), at(1, 100, 100)];
    const names = lay([current, other], { current, named: [current, other], had: new Map([[1, 0], [0, 1]]) });
    expect(names[0]!.i).toBe(0);
    expect(names).toHaveLength(2);
  });
});

describe('a line to a town under the headline', () => {
  const words: Box = [0, 0, 100, 50];

  it('stops where the words begin, and is whole where there are none in its way', () => {
    const [x0, y0, x1, y1] = stopAt([40, 90, 40, 10], [words]);
    expect([x0, y0, x1]).toEqual([40, 90, 40]);
    expect(y1).toBeGreaterThan(45);
    expect(y1).toBeLessThanOrEqual(50);
    expect(stopAt([140, 90, 140, 10], [words])).toEqual([140, 90, 140, 10]);
    expect(stopAt([40, 90, 40, 60], [words])).toEqual([40, 90, 40, 60]);
    expect(stopAt([40, 90, 40, 10], [])).toEqual([40, 90, 40, 10]);
  });
});

describe('a press on the map', () => {
  const [name, width, height, pad] = STAGES[2]!;
  const marks = marksOn(width, height, pad);
  const { names } = placeNames({ marks, named: marks, current: null, width: (i) => 40 + ((i * 17) % 70), taken: [], bounds: [0, 0, width, height], lead: 104 });

  it.each([3, 6])(`on ${name} is the club’s whose number or name it is on, anywhere on it, with a reach of %i px`, (reach) => {
    expect(names.length).toBeGreaterThan(10);
    for (const m of marks) for (const [x, y] of [[m.x, m.y], [m.x + m.r * 0.9, m.y], [m.x, m.y - m.r * 0.9]] as Point[]) expect(pressed(x, y, marks, names, reach)).toBe(m.i);
    for (const { i, box: [x0, y0, x1, y1] } of names) {
      for (const x of [x0 + 2, (x0 + x1) / 2, x1 - 2]) for (const y of [y0 + 1, (y0 + y1) / 2, y1 - 1]) expect(pressed(x, y, marks, names, reach), String(i)).toBe(i);
    }
  });

  it('is nobody’s farther off than its reach', () => {
    const [m] = marks;
    expect(pressed(m!.x + m!.r + 5, m!.y, [m!], [], 6)).toBe(m!.i);
    expect(pressed(m!.x + m!.r + 5, m!.y, [m!], [], 3)).toBe(-1);
    expect(outside([0, 0, 10, 10], 5, 5)).toBe(0);
    expect(outside([0, 0, 10, 10], 13, 14)).toBe(5);
  });
});
