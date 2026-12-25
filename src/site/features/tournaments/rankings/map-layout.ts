/**
 * Where things go on the map of /rankings (DESIGN §78): the part of the country a view shows, numbers that do not cover
 * each other, names that do not cover anything. Pure geometry in two units: map units (the 975 by 610 projection) and CSS
 * pixels of the stage. The same input always gives the same answer, so a mark does not jump about while the list scrolls.
 */

/** Left, top, right, bottom. */
export type Box = readonly [number, number, number, number];
export type Point = readonly [number, number];
/** From, to. */
export type Line = readonly [number, number, number, number];

/** What takes map units to pixels: times `k`, then shifted. */
export interface View {
  k: number;
  x: number;
  y: number;
}

/** A disc on the map: `tx`, `ty` is its club's town, `x`, `y` where it is drawn, in pixels. */
export interface Mark {
  /** Its own number, by which its name is asked for. */
  i: number;
  tx: number;
  ty: number;
  x: number;
  y: number;
  r: number;
  /** The town is known; false for a mark in the middle of its state. */
  spot: boolean;
}

/** The name of mark `i`: the left end of its baseline, and the box it is drawn in with a hair round it. */
export interface Name {
  i: number;
  x: number;
  y: number;
  box: Box;
}

const clamp = (v: number, low: number, high: number): number => Math.max(low, Math.min(high, v));

/** One axis of `frameOf`: the points and 9 units around them, but at least 55% of the state, and inside it. */
function stretch(v: readonly number[], low: number, high: number): [number, number] {
  let a = Math.min(...v) - 9;
  let b = Math.max(...v) + 9;
  const need = (high - low) * 0.55;
  if (b - a < need) {
    a = (a + b - need) / 2;
    b = a + need;
  }
  return [Math.max(a, low - 3), Math.min(b, high + 3)];
}

/** The part of a state to show, in map units: where its clubs are; all of it when it has fewer than four. */
export function frameOf(state: Box, clubs: readonly Point[]): Box {
  if (clubs.length < 4) return state;
  const [x0, x1] = stretch(clubs.map((p) => p[0]), state[0], state[2]);
  const [y0, y1] = stretch(clubs.map((p) => p[1]), state[1], state[3]);
  return [x0, y0, x1, y1];
}

/** The scale and shift that put `box` in the middle of a stage with `pad` (left, top, right, bottom) kept clear. */
export function fit([x0, y0, x1, y1]: Box, width: number, height: number, pad: Box): View {
  const w = width - pad[0] - pad[2];
  const h = height - pad[1] - pad[3];
  const k = Math.min(w / (x1 - x0), h / (y1 - y0), 16);
  return { k, x: pad[0] + (w - (x1 - x0) * k) / 2 - x0 * k, y: pad[1] + (h - (y1 - y0) * k) / 2 - y0 * k };
}

/** How much the current club's mark is larger than the others. */
export const LARGER = 2;
/** How far apart two marks' edges are kept: one may become the larger where it is. */
const GAP = LARGER + 0.2;

/** Where a mark belongs: at its town, or with two clubs and more beside it there, in a ring round it, so that each is at the edge. */
function homeOf(m: Mark, marks: readonly Mark[]): Point {
  const here = marks.filter((o) => o.tx === m.tx && o.ty === m.ty);
  if (here.length < 3) return [m.tx, m.ty];
  const turn = (here.indexOf(m) / here.length) * 2 * Math.PI;
  const out = (m.r + GAP / 2) / Math.sin(Math.PI / here.length);
  return [m.tx + Math.cos(turn) * out, m.ty + Math.sin(turn) * out];
}

/** Moves marks that would touch apart, each pulled back to where it belongs, and keeps them inside `bounds` and off what is `taken`. */
export function spread(marks: readonly Mark[], [x0, y0, x1, y1]: Box, taken: readonly Box[] = []): void {
  const homes = marks.map((m) => homeOf(m, marks));
  marks.forEach((m, i) => ([m.x, m.y] = homes[i]));
  for (let round = 0; round < 160; round++) {
    if (round < 120) {
      marks.forEach((m, i) => {
        m.x += (homes[i][0] - m.x) * 0.06;
        m.y += (homes[i][1] - m.y) * 0.06;
      });
    }
    marks.forEach((p, a) => {
      for (let b = a + 1; b < marks.length; b++) {
        const q = marks[b];
        let dx = q.x - p.x;
        let dy = q.y - p.y;
        let d = Math.hypot(dx, dy);
        const need = p.r + q.r + GAP;
        if (d >= need) continue;
        // Two clubs of one town: part them in a direction of their own.
        if (d < 0.01) {
          dx = Math.cos(a * 7 + b * 13);
          dy = Math.sin(a * 7 + b * 13);
          d = 1;
        }
        const push = (need - d) / 2 / d;
        p.x -= dx * push;
        p.y -= dy * push;
        q.x += dx * push;
        q.y += dy * push;
      }
    });
    for (const m of marks) {
      m.x = clamp(m.x, x0 + m.r, x1 - m.r);
      m.y = clamp(m.y, y0 + m.r, y1 - m.r);
      for (const [left, top, right, bottom] of taken) {
        // How far to go to be out on each side: the shortest way is taken, and the right one only where there is room.
        const out = [m.x + m.r - left, right + 2 * m.r > x1 ? Infinity : right - m.x + m.r, m.y + m.r - top, bottom - m.y + m.r];
        const way = Math.min(...out);
        if (way <= 0) continue;
        if (way === out[0]) m.x -= way;
        else if (way === out[1]) m.x += way;
        else m.y += way === out[2] ? -way : way;
      }
    }
  }
}

/** Whether a mark was pushed far enough from its town to need a line back to it. */
const pushed = (m: Mark): boolean => m.spot && Math.hypot(m.tx - m.x, m.ty - m.y) > m.r * 0.8;

export const meet = (a: Box, b: Box): boolean => a[0] < b[2] && a[2] > b[0] && a[1] < b[3] && a[3] > b[1];

/** Whether a line passes through a box, tried at 21 points of it. */
function through([a, b, c, d]: Line, box: Box): boolean {
  for (let t = 0; t <= 20; t++) {
    const x = a + ((c - a) * t) / 20;
    const y = b + ((d - b) * t) / 20;
    if (x > box[0] && x < box[2] && y > box[1] && y < box[3]) return true;
  }
  return false;
}

/** How near a line passes to a point. */
function distance([a, b, c, d]: Line, x: number, y: number): number {
  const vx = c - a;
  const vy = d - b;
  const t = clamp(((x - a) * vx + (y - b) * vy) / (vx * vx + vy * vy || 1), 0, 1);
  return Math.hypot(a + vx * t - x, b + vy * t - y);
}

/** Which side of `l` a point is on. */
const side = ([a, b, c, d]: Line, x: number, y: number): number => Math.sign((c - a) * (y - b) - (d - b) * (x - a));
const cross = (a: Line, b: Line): boolean =>
  side(a, b[0], b[1]) !== side(a, b[2], b[3]) && side(b, a[0], a[1]) !== side(b, a[2], a[3]);

export interface Naming {
  marks: readonly Mark[];
  /** Those to name, the first to have its choice of places first. */
  named: readonly Mark[];
  /** The one in the larger type. */
  current: Mark | null;
  /** How wide a mark's name is drawn. */
  width: (i: number, current: boolean) => number;
  /** What a name must keep clear of besides the marks: the headline, the tally, plain dots. */
  taken: readonly Box[];
  bounds: Box;
  /** How long a line may lead a name without room out from its mark; 0 leaves the name out. */
  lead: number;
}

/** Names beside their marks where there is room, and the lines from pushed marks to their towns and from marks to led-out names. */
export function placeNames({ marks, named, current, width, taken, bounds, lead }: Naming): { names: Name[]; lines: Line[] } {
  const [x0, y0, x1, y1] = bounds;
  const names: Name[] = [];
  const lines: Line[] = [];
  const calls: Line[] = [];
  const boxes: Box[] = [...taken, ...marks.map((m): Box => [m.x - m.r - 1, m.y - m.r - 1, m.x + m.r + 1, m.y + m.r + 1])];
  for (const m of marks) {
    if (!pushed(m)) continue;
    lines.push([m.x, m.y, m.tx, m.ty]);
    boxes.push([m.tx - 2, m.ty - 2, m.tx + 2, m.ty + 2]);
  }
  const hit = (b: Box): boolean =>
    b[0] < x0 + 6 || b[2] > x1 - 4 || b[1] < y0 + 4 || b[3] > y1 - 4 || boxes.some((z) => meet(b, z)) || calls.some((l) => through(l, b));
  const put = (m: Mark, x: number, y: number, w: number, h: number): void => {
    boxes.push([x - 3, y - 2, x + w + 3, y + h + 2]);
    names.push({ i: m.i, x, y: y + h * 0.82, box: [x - 2, y - 1, x + w + 2, y + h + 1] });
  };

  /** Tries lines out from a mark, shortest first and leftmost first: the first that meets nothing takes the name. */
  const leadOut = (m: Mark, w: number): void => {
    for (let d = m.r + 14; d < lead; d += 9) {
      for (let a = 0; a < 36; a++) {
        const turn = Math.PI + ((a % 2 ? 1 : -1) * Math.ceil(a / 2) * Math.PI) / 18;
        const cx = Math.cos(turn);
        const cy = Math.sin(turn);
        const ex = m.x + cx * d;
        const ey = m.y + cy * d;
        const beside = Math.abs(cx) > 0.35;
        const x = !beside ? ex - w / 2 : cx > 0 ? ex + 3 : ex - w - 3;
        const y = beside ? ey - 7 : cy > 0 ? ey + 1 : ey - 15;
        const line: Line = [m.x + cx * m.r, m.y + cy * m.r, ex, ey];
        if (hit([x - 3, y - 2, x + w + 3, y + 16])) continue;
        if (marks.some((q) => q !== m && distance(line, q.x, q.y) < q.r + 1)) continue;
        if (lines.some((q) => cross(q, line)) || names.some((n) => through(line, n.box))) continue;
        calls.push(line);
        lines.push(line);
        put(m, x, y, w, 14);
        return;
      }
    }
  };

  for (const m of named) {
    const h = m === current ? 16 : 14;
    const w = width(m.i, m === current);
    const { x, y, r } = m;
    const g = r + 5;
    // Right, left, below, above, then the four corners.
    const spots: Point[] = [
      [x + g, y - h / 2],
      [x - g - w, y - h / 2],
      [x - w / 2, y + g - 1],
      [x - w / 2, y - g - h + 1],
      [x + r, y + r - 2],
      [x + r, y - r - h + 2],
      [x - r - w, y + r - 2],
      [x - r - w, y - r - h + 2],
    ];
    const free = spots.find(([sx, sy]) => !hit([sx - 2, sy - 2, sx + w + 2, sy + h + 2]));
    if (free) put(m, free[0], free[1], w, h);
    else leadOut(m, w);
  }
  return { names, lines };
}

/** How far a point is from a box; 0 inside it. */
export const outside = ([left, top, right, bottom]: Box, x: number, y: number): number =>
  Math.hypot(Math.max(left - x, 0, x - right), Math.max(top - y, 0, y - bottom));

/** A line from its start as far as the first of the boxes in its way: drawn on, it would run through the words there. */
export function stopAt([a, b, c, d]: Line, boxes: readonly Box[]): Line {
  for (let t = 0; t < 40; t++) {
    const [x, y] = [a + ((c - a) * t) / 40, b + ((d - b) * t) / 40];
    if (boxes.some((box) => outside(box, x, y) === 0)) return [a, b, x, y];
  }
  return [a, b, c, d];
}

/** The mark that a press at a point means, by its disc or its name, the nearer of them within `reach` pixels; -1 for none. */
export function pressed(x: number, y: number, marks: readonly Pick<Mark, 'i' | 'x' | 'y' | 'r'>[], names: readonly Name[], reach: number): number {
  const near = [
    ...marks.map((m) => [m.i, Math.max(0, Math.hypot(m.x - x, m.y - y) - m.r)] as const),
    ...names.map((n) => [n.i, outside(n.box, x, y)] as const),
  ].filter(([, far]) => far <= reach);
  // A stable sort: under the point itself a disc comes before a name.
  return near.sort((a, b) => a[1] - b[1])[0]?.[0] ?? -1;
}
