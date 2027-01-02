/**
 * Where things go on the map of /rankings (DESIGN §78): the part of the country a view shows, numbers that do not cover
 * each other, names that do not cover anything. Pure geometry in two units: map units (the 975 by 610 projection) and CSS
 * pixels of the stage. The same input always gives the same answer, and a name is given the place it had while that is free, so
 * that neither jumps about while the list scrolls.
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

/** The name of mark `i`: the left end of its baseline, which of the places round the mark that is, and the box it is drawn in with a hair round it. */
export interface Name {
  i: number;
  way: number;
  x: number;
  y: number;
  box: Box;
}

export const clamp = (v: number, low: number, high: number): number => Math.max(low, Math.min(high, v));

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
        // How far to go to be out on each side: the shortest way is taken, and down unless there is room on another.
        const wide = 2 * m.r;
        const out = [
          left - wide < x0 ? Infinity : m.x + m.r - left,
          right + wide > x1 ? Infinity : right - m.x + m.r,
          top - wide < y0 ? Infinity : m.y + m.r - top,
          bottom - m.y + m.r,
        ];
        const way = Math.min(...out);
        if (way <= 0 || !meet([m.x - m.r, m.y - m.r, m.x + m.r, m.y + m.r], [left, top, right, bottom])) continue;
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

/** The first of 21 points along a line that is in a box, if one is. */
function enters([a, b, c, d]: Line, [x0, y0, x1, y1]: Box): Point | undefined {
  for (let t = 0; t <= 1; t += 0.05) {
    const [x, y] = [a + (c - a) * t, b + (d - b) * t];
    if (x > x0 && x < x1 && y > y0 && y < y1) return [x, y];
  }
  return undefined;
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

/** Where a name goes beside its mark, right and down of it (1), left and above (-1), or centred on it: the sides, then the corners. */
const ASIDE: readonly Point[] = [[1, 0], [-1, 0], [0, 1], [0, -1], [1, 1], [1, -1], [-1, 1], [-1, -1]];
/** How many ways a line goes out from a mark at each length. */
const ROUND = 36;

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
  /** The way each name had on the last drawing of the same place. */
  had?: ReadonlyMap<number, number>;
}

/** Names beside their marks where there is room, and the lines from pushed marks to their towns and from marks to led-out names. */
export function placeNames({ marks, named, current, width, taken, bounds, lead, had }: Naming): { names: Name[]; lines: Line[] } {
  const [x0, y0, x1, y1] = bounds;
  const names: Name[] = [];
  const lines: Line[] = [];
  const boxes: Box[] = [...taken, ...marks.map((m): Box => [m.x - m.r - 1, m.y - m.r - 1, m.x + m.r + 1, m.y + m.r + 1])];
  for (const m of marks) {
    if (!pushed(m)) continue;
    lines.push([m.x, m.y, m.tx, m.ty]);
    boxes.push([m.tx - 2, m.ty - 2, m.tx + 2, m.ty + 2]);
  }
  const hit = (b: Box): boolean =>
    b[0] < x0 + 6 || b[2] > x1 - 4 || b[1] < y0 + 4 || b[3] > y1 - 4 || boxes.some((z) => meet(b, z)) || lines.some((l) => enters(l, b));
  /**
   * Puts a mark's name in one of its places, unless something is in the way there: 0 to 7 are beside it, and the rest at the
   * end of a line out from it, the shortest first and of those the leftmost.
   */
  const put = (m: Mark, way: number): boolean => {
    const large = m === current;
    const [w, h] = [width(m.i, large), large ? 16 : 14];
    const { r } = m;
    // From which point the name goes to the right (1), to the left (-1) or centred, below (1), above (-1) or level, how far off.
    let { x, y } = m;
    let [right, down] = ASIDE[way] ?? [0, 0];
    let [dx, dy] = [down ? r : r + 5, right ? r - 2 : r + 4];
    let line: Line | undefined;
    if (way >= ASIDE.length) {
      const d = r + 14 + 9 * Math.floor((way - ASIDE.length) / ROUND);
      if (d >= lead) return false;
      const a = (way - ASIDE.length) % ROUND;
      const turn = Math.PI + ((a % 2 ? 1 : -1) * Math.ceil(a / 2) * Math.PI) / (ROUND / 2);
      const [cx, cy] = [Math.cos(turn), Math.sin(turn)];
      line = [x + cx * r, y + cy * r, (x += cx * d), (y += cy * d)];
      [right, down] = Math.abs(cx) > 0.35 ? [cx, 0] : [0, cy];
      [dx, dy] = [3, 1];
    }
    x += !right ? -w / 2 : right > 0 ? dx : -dx - w;
    y += !down ? -h / 2 : down > 0 ? dy : -dy - h;
    if (hit([x - 2, y - 2, x + w + 2, y + h + 2])) return false;
    if (line) {
      const out = line;
      if (marks.some((q) => q !== m && distance(out, q.x, q.y) < q.r + 1) || lines.some((q) => cross(q, out)) || names.some((n) => enters(out, n.box))) return false;
      lines.push(out);
    }
    boxes.push([x - 3, y - 2, x + w + 3, y + h + 2]);
    names.push({ i: m.i, way, x, y: y + h * 0.82, box: [x - 2, y - 1, x + w + 2, y + h + 1] });
    return true;
  };
  const putAnywhere = (m: Mark): void => {
    const ways = ASIDE.length + ROUND * Math.max(0, Math.ceil((lead - m.r - 14) / 9));
    for (let way = 0; way < ways; way++) if (put(m, way)) return;
  };
  // The current one's comes first. Then each name that was there stays, and the others take what room is left.
  if (current && named.includes(current)) putAnywhere(current);
  named.filter((m) => m !== current && !put(m, had?.get(m.i) ?? Infinity)).forEach(putAnywhere);
  return { names, lines };
}

/** How far a point is from a box; 0 inside it. */
export const outside = ([left, top, right, bottom]: Box, x: number, y: number): number =>
  Math.hypot(Math.max(left - x, 0, x - right), Math.max(top - y, 0, y - bottom));

/**
 * How a club's dot is drawn: solid, faint, hollow (''), or not at all. `state`: one is chosen. `has`: the club has a place in
 * the view. `stays`: without one, it still shows outside a chosen state's list: ranked last season, on the screen now, or a
 * squad's other town. `covered`: it lies under the headline, where only a chosen state's own shows (§79).
 */
export function dotFace({ state, listed, has, stays, solid, covered }: Record<'state' | 'listed' | 'has' | 'stays' | 'solid' | 'covered', boolean>): 'none' | 'on' | 'dim' | '' {
  const own = state && listed;
  if (!own && (covered || !(has || stays))) return 'none';
  if (solid) return 'on';
  return !listed && (state || has) ? 'dim' : '';
}

/** A line from its start as far as the first of the boxes in its way: drawn on, it would run through the words there. */
export const stopAt = (line: Line, boxes: readonly Box[]): Line =>
  boxes.reduce((l, box): Line => {
    const end = enters(l, box);
    return end ? [l[0], l[1], ...end] : l;
  }, line);

/** The mark that a press at a point means, by its disc or its name, the nearer of them within `reach` pixels; -1 for none. */
export function pressed(x: number, y: number, marks: readonly Pick<Mark, 'i' | 'x' | 'y' | 'r'>[], names: readonly Name[], reach: number): number {
  const near = [
    ...marks.map((m) => [m.i, Math.max(0, Math.hypot(m.x - x, m.y - y) - m.r)] as const),
    ...names.map((n) => [n.i, outside(n.box, x, y)] as const),
  ].filter(([, far]) => far <= reach);
  // A stable sort: under the point itself a disc comes before a name.
  return near.sort((a, b) => a[1] - b[1])[0]?.[0] ?? -1;
}
