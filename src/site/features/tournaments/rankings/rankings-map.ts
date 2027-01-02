import { EM_DASH } from '../../../../core/words';
import { inRange, type Entry, type Page, type RankingsKind } from './listing';
import { mapWords, noneIn, tallyWords, type MapWords } from './map-headline';
import { LARGER, clamp, dotFace, fit, frameOf, meet, outside, placeNames, pressed, spread, stopAt, type Box, type Line, type Mark, type Name, type View } from './map-layout';
import { paced } from './paced';

/**
 * The map beside a ranked list (listing.ts), /rankings' clubs or the college teams, once it moves (DESIGN §78): the clubs whose rows are on the screen in numbered discs, those above
 * as solid dots, those below hollow; a state filling the stage; and what a press on it means. It draws on the server's
 * two SVGs, and knows of the list what `update` tells it, and which rows are on the screen, which it reads as the page
 * scrolls. RankingsControls.tsx loads it after the page is drawn, and the list works without it. The movement that the
 * list can do without comes with it: rows that slide, and a row and its mark that light each other. Every height is the
 * stylesheet's: this reads the stage it finds.
 */

/**
 * The rows on the screen: the first and the last, as places in `ranked`, or in `rest` where none of `ranked` is there. With
 * none on the screen, `to` is the last that went by and `from` the one after it; before any has, both are the first.
 */
interface Seen {
  from: number;
  to: number;
  rest: boolean;
}

/** What the list shows: the map draws the same. */
export interface MapState<V extends string> {
  view: V;
  /** The chosen state's postal code, or ''. */
  state: string;
  /** The open club, or -1. */
  sel: number;
  /** The clubs of the list as indexes into the page's: with a place, without, and ranked last season alone. */
  ranked: readonly number[];
  rest: readonly number[];
  waiting: readonly number[];
  searching: boolean;
}

export interface MapEvents {
  club: (i: number) => void;
  /** A state was pressed; '' for the water around the one shown. */
  state: (code: string) => void;
  /** The open club's name was pressed, where its row may be out of sight: on a phone, in a state. */
  see: () => void;
  /**
   * The upper and the lower edge of the part of the screen where rows are read, and where the list last left the page: any
   * other place is the reader's scrolling.
   */
  room: () => readonly [low: number, high: number, left: number];
}

/** What is drawn: the list, which of its rows are on the screen, and whether the reader has scrolled. */
interface Drawn<V extends string> extends MapState<V> {
  seen: Seen;
  moved: boolean;
}

export interface RankingsMap<V extends string> {
  update: (next: MapState<V>) => void;
  /** Rows go from their old heights on the screen to where they are now. */
  slide: (from: ReadonlyMap<HTMLElement, number>) => void;
  destroy: () => void;
}

interface DrawnMark extends Mark {
  /** The index of its club: the first marks are the clubs' own, in their order, and a joint squad's other towns follow. */
  club: number;
  name: string;
  /** Where it goes, in map units: its town, the middle of its state, or nowhere. */
  at: readonly [number, number] | undefined;
  g: SVGGElement;
  /** Its name, in the drawing only while there is room for it. */
  tag: SVGTextElement;
  dot: SVGElement | undefined;
  /** It is drawn as a disc, not as a dot. */
  on: boolean;
}

const COUNTRY: Box = [8, -24, 962, 600];
/** A tally button's height at the browser's own text size, and California's place for its own: over Nevada, in map units. */
const ROW = 25;
const NEVADA = [120, 268] as const;
/** Where the tally's column starts when the map reaches under it: level with New England's coast, in map units. */
const COAST = 227;
/** How wide the tally's column is with the states' codes, and with their names, at that text size. */
const CODES = 66;
const NAMES = 152;
/** The least time between two drawings for a scroll: what a mark takes to its new place or size (app/globals.css). */
const PACE = 200;

const SVG = 'http://www.w3.org/2000/svg';
function svgOf<K extends keyof SVGElementTagNameMap>(name: K, attributes: Record<string, string | number>, text?: string): SVGElementTagNameMap[K] {
  const e = document.createElementNS(SVG, name);
  for (const [k, v] of Object.entries(attributes)) e.setAttribute(k, String(v));
  if (text !== undefined) e.textContent = text;
  return e;
}

/** Writes only what changed: the map is drawn again on every scroll. */
const say = (e: Element, text: string): void => {
  if (e.textContent !== text) e.textContent = text;
};
const face = (e: Element, ...names: Array<string | false>): void => e.setAttribute('class', names.filter(Boolean).join(' '));

export function createMap<V extends string, E extends Entry<V>, P extends Page<V, E>>(root: HTMLElement, page: P, kind: RankingsKind<V, E, P>, on: MapEvents): RankingsMap<V> {
  const { clubs, states } = page;
  const { one, order, sentence, cells } = kind;
  const { nationalWords, stateLine, bestWaiting, clubWords } = mapWords(kind);
  const part = <T extends Element = HTMLElement>(name: string): T => root.querySelector<T>(`[data-rk="${name}"]`)!;
  const land = part('land');
  const stage = part('stage');
  const svg = part<SVGSVGElement>('map');
  const geo = part<SVGGElement>('geo');
  const [back, big, hint] = [part('back'), part('big'), part('hint')];
  const tags = part<SVGGElement>('names');
  /** The open club's name as a button. */
  const see = document.createElement('button');
  const tally = [...part('tally').children] as HTMLButtonElement[];
  const shapes = [...geo.children] as SVGUseElement[];
  const homes = new Set(clubs.map((c) => c.state));
  const provinces = new Set(Object.values(states).flatMap((s) => (s.country ? [s.name] : [])));
  const wide = matchMedia('(min-width: 64rem)');
  const off = new AbortController();

  const dots = [...part<SVGGElement>('dots').children] as SVGElement[];
  const mark = (club: number, name: string, town: DrawnMark['at'] | null, dot: SVGElement | undefined): Omit<DrawnMark, 'i'> => {
    const state = clubs[club]!.state;
    const g = svgOf('g', {});
    g.append(town ? svgOf('circle', { r: 1 }) : svgOf('rect', { x: -1, y: -1, width: 2, height: 2 }), svgOf('text', { y: 4.5 }));
    return { club, name, at: town ?? (state === null ? undefined : states[state]!.label), g, tag: svgOf('text', {}, name), dot, spot: !!town, on: false, tx: 0, ty: 0, x: 0, y: 0, r: 0 };
  };
  const marks: DrawnMark[] = [
    ...clubs.map((c, i) => mark(i, c.short, c.at, dots.find((d) => d.dataset.i === String(i)))),
    ...clubs.flatMap((c, i) => {
      const others = dots.filter((d) => d.dataset.also === String(i));
      return (c.also ?? []).map((a, n) => mark(i, a.name, a.at, others[n]));
    }),
  ].map((m, i) => ({ ...m, i }));
  part('marks').replaceChildren(...marks.map((m) => m.g));
  svg.removeAttribute('viewBox');
  land.dataset.map = '';

  const pen = document.createElement('canvas').getContext('2d')!;
  const family = getComputedStyle(document.body).fontFamily;
  /** How wide a mark's name is drawn: the current club's in the larger type. */
  const width = (i: number, current: boolean): number => {
    pen.font = `${current ? '700 16px' : '600 14px'} ${family}`;
    return pen.measureText(marks[i]!.name).width;
  };

  let st: Drawn<V> | null = null;
  let view: View = { k: 1, x: 0, y: 0 };
  let W = 0;
  let H = 0;
  /** How much larger than the browser's own the reader's text is: the words and the tally on the stage grow with it. */
  let rem = 1;
  /** The top of the tally's column. */
  let shelf = 0;
  /** What was drawn last that a press may mean: the discs, the names, the words. */
  let discs: DrawnMark[] = [];
  let names: Name[] = [];
  /** Where each name was put, by its mark: it stays there while it can. */
  let had = new Map<number, number>();
  let words: Box[] = [];
  /** The stage was closed when it was last measured. */
  let stale = false;
  let hover = -1;
  let hoverState = '';
  /** What a press on a state without clubs says, until the next press or scroll. */
  let note = '';
  let mouse = false;
  /** A drawing that a pointer has asked for. */
  let due = 0;
  /** The page's own type is there, and what is drawn may move. */
  let ready = false;
  const move = (on: boolean): boolean => land.toggleAttribute('data-go', ready && on);

  /** Fits the country or the chosen state into the stage, and stands the tally at its edge. */
  function measure(now: MapState<V>): void {
    // Here too: the land is placed, and the page laid out, before the marks are drawn, and the two glide together.
    move(true);
    stale = stage.clientHeight === 0;
    if (stale) return;
    W = stage.clientWidth;
    H = stage.clientHeight;
    rem = parseFloat(getComputedStyle(document.documentElement).fontSize) / 16;
    const desk = wide.matches;
    const tight = W < 760;
    /** What the words take at the top, half the stage at the most. */
    const head = (lines: number) => Math.min(H / 2, lines * rem);
    let beside = false;
    if (now.state) {
      const home = states[now.state]!.box;
      const inside = ([x, y]: readonly [number, number]) => x > home[0] && x < home[2] && y > home[1] && y < home[3];
      const towns = marks.flatMap((m) => (m.spot && m.at && clubs[m.club]!.state === now.state && (m.i < clubs.length || inside(m.at)) ? [m.at] : []));
      const box = frameOf(home, towns);
      const gutter = desk ? parseFloat(getComputedStyle(part('say')).left) : 16;
      const below = fit(box, W, H, desk ? [gutter, head(118), 24, 16] : [16, head(84), 16, 14]);
      const right = fit(box, W, H, desk ? [gutter + 150 * rem, 20, 24, 16] : [128 * rem, 10, 12, 10]);
      beside = right.k > below.k * 1.08;
      view = beside ? right : below;
    } else {
      // The first drawing has this frame too (`.sx-rk-map` in app/globals.css), so that nothing moves when this code comes.
      view = fit(COUNTRY, W, H, desk ? [8, head(84), tight ? 70 * rem : Math.max(92 * rem, W / 10), 4] : [2, W > 600 ? 30 : 16, CODES * rem, 2]);
    }
    stage.toggleAttribute('data-side', beside);
    for (const key of ['x', 'y', 'k'] as const) geo.style.setProperty(`--sx-rk-${key}`, String(view[key]));

    // Between a phone and a desktop New England reaches under the names: the seven of a phone go below its coast.
    const covered = !desk && !tight && view.x + COUNTRY[2] * view.k > W - NAMES * rem;
    const row = ROW * rem;
    /** How many buttons the stage is tall enough for. A low window has the seven too, or the southern ones of them. */
    const fits = Math.max(1, Math.floor((H - 6) / row));
    const few = tight || covered || fits < 12;
    const column = tally.filter((b) => b.dataset.s !== 'CA' && (!few || b.dataset.phone !== undefined)).slice(-fits);
    const low = desk || covered;
    shelf = low ? Math.min(view.y + COAST * view.k, H - column.length * row - 4) : 4;
    const step = Math.min(row + (low ? 8 : 14), (H - shelf - 2) / column.length);
    for (const b of tally) {
      const j = column.indexOf(b);
      const west = b.dataset.s === 'CA';
      b.hidden = now.state !== '' || now.searching || (j < 0 && !west);
      b.style.left = west ? `${view.x + NEVADA[0] * view.k}px` : '';
      b.style.right = west ? '' : '0';
      b.style.top = `${west ? view.y + NEVADA[1] * view.k : shelf + j * step}px`;
    }
  }

  /** Draws the state of the list. `glide`: the place on the map changed, not only the numbers. `still`: nothing moves on its way. */
  function draw(now: Drawn<V>, glide: boolean, still = false): void {
    const { ranked, rest, waiting, sel, seen, state } = now;
    clearTimeout(due);
    move(!still);
    if (glide) {
      had.clear();
      // The names go at once, by the measuring below, and come back as the glide ends: the stylesheet has the delay.
      stage.dataset.gliding = '';
    }
    const desk = wide.matches;
    /** Room for names on the country: a phone has not. */
    const roomy = W >= 600;
    const place = (i: number) => clubs[i]!.views[now.view];
    const at = new Map(ranked.map((i, j) => [i, j]));
    const listed = new Set([...ranked, ...rest, ...waiting]);
    const range = sel >= 0 ? place(sel)?.range : undefined;
    const within = (i: number): boolean => inRange(place(i), range);
    /** Passed by the scroll, or on the screen. */
    const reached = (i: number): boolean => seen.rest || (at.get(i) ?? Infinity) <= seen.to;
    /** The club with the larger mark when none is pointed at. */
    const main = sel >= 0 ? sel : roomy || state || seen.rest ? -1 : (ranked[seen.from] ?? -1);
    const current = hover >= 0 ? hover : main;
    const others = range ? ranked.filter(within).length : 0;
    const numbers = others <= (roomy ? 20 : 9);
    /** Without a place, and on the screen, or found. */
    const rings = new Set(now.searching && listed.size <= 20 ? [...rest, ...waiting] : !state && seen.rest ? rest.slice(seen.from, seen.to + 1) : []);

    // The words first: marks and names keep clear of them.
    const [name, line] = wordsOf(now, range && desk && !state && others > 1 ? (numbers ? 'numbers' : 'dots') : null);
    const button = sel >= 0 && state !== '' && !desk;
    if (button !== see.isConnected) big.replaceChildren(...(button ? [see] : []));
    say(button ? see : big, name);
    say(hint, line);
    const o = stage.getBoundingClientRect();
    words = [back, big, hint].filter((e) => !e.hidden && e.textContent).map((e) => {
      const text = document.createRange();
      text.selectNodeContents(e);
      const b = text.getBoundingClientRect();
      return [b.left - o.left - 6, b.top - o.top - 4, b.right - o.left + 8, b.bottom - o.top + 4];
    });
    const taken = [...words];

    discs = [];
    for (const m of marks) {
      const i = m.club;
      const j = at.get(i);
      const other = m.i >= clubs.length;
      const has = !other && place(i) !== undefined;
      const solid = has && (range ? within(i) : j !== undefined && (state !== '' || reached(i)));
      const inView = j !== undefined && !seen.rest && j >= seen.from && j <= seen.to;
      if (m.at) {
        m.tx = m.x = m.at[0] * view.k + view.x;
        m.ty = m.y = m.at[1] * view.k + view.y;
      }
      // A squad's other town may be off the map of its state.
      const inState = !other || (m.tx > 0 && m.tx < W && m.ty > 0 && m.ty < H);
      const inCountry = i === current || i === sel || rings.has(i) || (has && (range ? solid && numbers : inView));
      m.on = m.at !== undefined && listed.has(i) && (state ? inState : inCountry);
      m.r = (state ? 10.5 : desk ? 11 : 9.5) + (!has ? -3 : place(i)!.rank > 99 ? 1.5 : 0);
      if (m.on) discs.push(m);
      if (m.dot) {
        const size = state ? 4 : desk ? (solid ? 4 : 3) : solid ? 2.75 : 2.25;
        const stays = other || !!clubs[i]!.was || rings.has(i);
        face(m.dot, dotFace({ state: !!state, listed: listed.has(i), has, stays, solid, covered: words.some((w) => outside(w, m.tx, m.ty) === 0) }));
        m.dot.style.translate = `${m.tx}px ${m.ty}px`;
        m.dot.style.scale = String(size);
      }
      say(m.g.lastElementChild!, has ? String(place(i)!.rank) : '');
    }

    const tight = W < 760;
    const right = state ? W - 6 : tight ? W - CODES * rem : W - 8;
    /** Whose name has the first choice of room: by rank, then last season's best, then the rest. */
    const turn = new Map([...ranked, ...waiting, ...rest].map((i, n) => [i, n]));
    discs.sort((a, b) => turn.get(a.club)! - turn.get(b.club)! || a.i - b.i);
    // Any of them may be the larger one, where it stands.
    const bounds: Box = [2 + LARGER, (state ? 8 : 2) + LARGER, (state || tight ? right : view.x + COUNTRY[2] * view.k + 40) - LARGER, H - 2 - LARGER];
    spread(discs, bounds, state || tight ? taken : [...taken, [W - NAMES * rem - LARGER, shelf - LARGER, W, H]]);
    for (const b of tally) {
      const box: Box = [b.offsetLeft - 6, b.offsetTop - 2, b.offsetLeft + b.offsetWidth, b.offsetTop + b.offsetHeight + 2];
      // Words in a large type may reach down to California's.
      const clear = !words.some((w) => meet(w, box));
      b.style.visibility = clear ? '' : 'hidden';
      if (!b.hidden && clear) taken.push(box);
    }
    if (!state) {
      for (const m of marks) if (m.spot && !m.on && at.has(m.club) && reached(m.club)) taken.push([m.tx - 4, m.ty - 4, m.tx + 4, m.ty + 4]);
    }
    /** The names with one club's first, by its larger mark. */
    const lay = (club: number) => {
      const first = club >= 0 && marks[club]!.on ? marks[club]! : null;
      // The country on a phone names one club at most, and none when one is open: the headline names it.
      const one = !roomy && !state;
      const named = one ? (first && sel < 0 ? [first] : []) : first ? [first, ...discs.filter((m) => m !== first)] : discs;
      if (first) first.r += LARGER;
      const laid = placeNames({ marks: discs, named, current: first, width, taken, bounds: [0, 0, right, H], lead: roomy ? 104 : 56, had });
      if (first) first.r -= LARGER;
      return { ...laid, first };
    };
    // A club that is pointed at and has its name keeps it where it is, under the pointer: only one without is named first.
    let laid = lay(main);
    if (hover >= 0 && !laid.names.some((n) => marks[n.i]!.club === hover)) laid = lay(hover);
    names = laid.names;
    had = new Map(names.map((n) => [n.i, n.way]));

    // Larger only now, or every mark near it would move under the pointer.
    if (current >= 0) marks[current]!.r += LARGER;
    for (const m of marks) {
      face(m.g, 'sx-rk-mk', !m.spot && 'sq', m.club === current && (m.i === current || !place(current)) && 'cur', !m.on && 'off', !m.g.textContent && 'empty');
      // Its town's place, which goes with the land's, and how far it is pushed from there, which does not.
      m.g.style.translate = `${m.tx}px ${m.ty}px`;
      m.g.style.transform = `translate(${(m.x - m.tx).toFixed(1)}px,${(m.y - m.ty).toFixed(1)}px)`;
      (m.g.firstElementChild as SVGElement).style.transform = `scale(${m.on ? m.r : 2})`;
      // A hollow dot that a name lies on would look like a letter of it.
      if (m.dot && !m.on && m.dot.getAttribute('class') !== 'on' && names.some((n) => outside(n.box, m.tx, m.ty) < 3)) face(m.dot, 'none');
    }

    const draws = (all: readonly Line[], name: string) => all.map(([x1, y1, x2, y2]) => svgOf('line', { x1, y1, x2, y2, class: name }));
    // A joint squad's towns, joined.
    const joint = discs.filter((m) => m.i >= clubs.length && marks[m.club]!.on).map((m): Line => [marks[m.club]!.x, marks[m.club]!.y, m.x, m.y]);
    part('lines').replaceChildren(...draws(joint, 'joint'), ...draws(laid.lines.map((l) => stopAt(l, words)), ''));
    // The same element for as long as a name is there, or it could not move with its mark.
    for (const { tag, i } of marks) if (!had.has(i)) tag.remove();
    for (const { i, x, y } of names) {
      const { tag, club } = marks[i]!;
      face(tag, i === laid.first?.i ? 'cur' : club === hover && 'lit');
      tag.style.translate = `${x}px ${y}px`;
      if (!tag.isConnected) tags.append(tag);
    }

    for (const s of shapes) {
      const code = s.dataset.s!;
      const held = current >= 0 && marks[current]!.on && !marks[current]!.spot && clubs[current]!.state === code;
      face(s, homes.has(code) && 'has', (code === state || code === hoverState || held) && 'on');
    }
    count(ranked, range ? within : reached);

    delete stage.dataset.gliding;
  }

  /** Writes the count beside each state: how many of its `ranked` clubs the map shows, and of how many. */
  function count(ranked: readonly number[], shown: (i: number) => boolean): void {
    for (const b of tally) {
      const all = ranked.filter((i) => clubs[i]!.state === b.dataset.s);
      const n = all.filter(shown).length;
      b.style.setProperty('--n', String(all.length));
      b.style.setProperty('--k', String(n));
      b.toggleAttribute('data-nil', n === 0);
      say(b.querySelector('[data-t]')!, all.length ? `${n}/${all.length}` : EM_DASH);
      say(b.querySelector('[data-n]')!, tallyWords(all.length, one));
    }
  }

  /** The headline and its line. */
  function wordsOf({ view: v, state, sel, ranked, rest, waiting, seen, searching, moved }: Drawn<V>, others: 'numbers' | 'dots' | null): MapWords {
    const name = (code: string) => states[code]!.name;
    /** A state's line in this view, chosen or pointed at. */
    const line = (code: string): string => {
      if (!homes.has(code)) return noneIn(name(code), one);
      const home = order(page, v, { state: code });
      return stateLine(v, home.ranked.length, home.rest.length + home.waiting.length, clubs[home.ranked[0]!]?.views[v]!.rank ?? 0);
    };
    if (note) return [note, ''];
    if (sel >= 0) {
      const c = clubs[sel]!;
      if (c.was) return [c.name, wide.matches ? sentence(c, v).slice(0, -1) : `${cells(c, v)[0]}, not ranked yet`];
      return clubWords(v, c.name, c.views[v] ?? null, others);
    }
    if (state) return [name(state), [line(state), bestWaiting(page, v, state)].filter(Boolean).join('. ')];
    if (searching) return [`${ranked.length + rest.length + waiting.length} found`, ''];
    const all = nationalWords({
      view: v,
      seen: ranked.slice(0, seen.to + 1).map((i) => (clubs[i]!.state === null ? '' : name(clubs[i]!.state!))),
      provinces,
      all: ranked.length,
      moved,
      wide: wide.matches,
      rest: seen.rest ? rest.length : 0,
    });
    if (hoverState) all[1] = homes.has(hoverState) ? `${name(hoverState)}: ${line(hoverState)}` : line(hoverState);
    return all;
  }

  /**
   * What is under the pointer: a club, or -1, and a state, or ''. A finger can press a disc or a name, a mouse any dot too.
   * The words over a state are the state's: a press on them does not leave it for a neighbor or the water beneath.
   */
  function under(e: MouseEvent): [club: number, state: string] {
    const o = stage.getBoundingClientRect();
    const [x, y] = [e.clientX - o.left, e.clientY - o.top];
    const dots = mouse ? marks.filter((m) => !m.on && m.dot && m.dot.getAttribute('class') !== 'none').map((m) => ({ ...m, r: 4 })) : [];
    const club = marks[pressed(x, y, [...discs, ...dots], names, mouse ? 3 : 6)]?.club ?? -1;
    if (st?.state && words.some((b) => outside(b, x, y) === 0)) return [club, st.state];
    const shape = document.elementsFromPoint(e.clientX, e.clientY).find((s) => geo.contains(s)) as SVGElement | undefined;
    return [club, shape?.dataset.s ?? ''];
  }

  const again = (glide = false, still = false): void => {
    if (st) draw(st, glide, still);
  };
  const rows: HTMLElement[] = [];
  for (const e of root.querySelectorAll<HTMLElement>('[data-c]')) rows[Number(e.dataset.c)] = e;
  /**
   * Reads which rows are on the screen, by the middle of each; with none there, the last that went by (`from` is past `to`), or
   * the first while the list is still below: a phone on its side opens on the map alone.
   */
  function look(now: MapState<V>): Drawn<V> {
    const { ranked, rest } = now;
    const [low, high, left] = on.room();
    const first = part('rows');
    // offsetTop, not the row's box: a row that is sliding counts where it is going.
    const shift = first.getBoundingClientRect().top - first.offsetTop;
    let seen = { from: 0, to: 0, rest: false };
    for (const group of [ranked, rest]) {
      let from = 0;
      let to = -1;
      for (const [j, i] of group.entries()) {
        const middle = shift + rows[i]!.offsetTop + rows[i]!.querySelector('summary')!.offsetHeight / 2;
        if (middle >= high) break;
        to = j;
        if (middle <= low) from = j + 1;
      }
      if (to >= 0) seen = { from, to, rest: group === rest };
      if (from <= to) break;
    }
    return { ...now, seen, moved: !!st?.moved || Math.abs(scrollY - left) > 1 };
  }
  const light = (club: number): void => rows.forEach((e, i) => e.toggleAttribute('data-lit', i === club));
  const point = (club: number, state: string): void => {
    if (club === hover && state === hoverState) return;
    hover = club;
    hoverState = state;
    // Rows that a scroll takes past the pointer ask for a drawing each; the scroll's own, which comes first, shows the last of them.
    clearTimeout(due);
    due = window.setTimeout(again, Math.max(30, scroll.rest() + 50));
  };

  const listen = <E extends Event>(where: EventTarget, type: string, act: (e: E) => void): void =>
    where.addEventListener(type, act as EventListener, { signal: off.signal });
  // Not every browser's click says what pressed it.
  listen<PointerEvent>(svg, 'pointerdown', (e) => {
    mouse = e.pointerType === 'mouse';
  });
  listen<MouseEvent>(svg, 'click', (e) => {
    const [club, state] = under(e);
    note = club < 0 && state && !homes.has(state) ? noneIn(states[state]!.name, one) : '';
    if (club >= 0) on.club(club);
    else if (!note && state !== st?.state) on.state(state);
    else again();
  });
  listen<PointerEvent>(svg, 'pointermove', (e) => {
    mouse = e.pointerType === 'mouse';
    if (!mouse) return;
    const [club, state] = under(e);
    const other = club < 0 && state !== st?.state ? state : '';
    svg.style.cursor = club >= 0 || other ? 'pointer' : '';
    if (club !== hover) light(club);
    point(club, other);
  });
  listen(svg, 'pointerleave', () => {
    light(-1);
    point(-1, '');
  });
  listen<PointerEvent>(part('list'), 'pointerover', (e) => {
    if (e.pointerType === 'mouse') point(rows.findIndex((row) => row.contains(e.target as Node)), '');
  });
  listen(part('list'), 'pointerleave', () => point(-1, ''));
  see.type = 'button';
  listen(see, 'click', on.see);
  listen(part('tally'), 'click', (e) => {
    const b = (e.target as Element).closest('button');
    if (b) on.state(b.dataset.s!);
  });

  /**
   * The page has scrolled, or has another size: draws again where that changed which rows are on the screen. Not at every
   * row that goes by, and without the movement where the next drawing would cut it short: Firefox scrolls on while the page
   * is busy, and leaves white, over the map too, what the page has not painted by then (DESIGN §78.14).
   */
  const scroll = paced(PACE, (waited) => {
    if (!st) return false;
    const next = look(st);
    const { seen, moved } = st;
    if (next.seen.from === seen.from && next.seen.to === seen.to && next.seen.rest === seen.rest && next.moved === moved) return false;
    st = next;
    note = '';
    again(false, waited);
    return true;
  });
  listen(window, 'scroll', scroll.ask);
  listen(window, 'resize', scroll.ask);

  const sized = new ResizeObserver(() => {
    if (!st || stage.clientHeight === 0 || (!stale && stage.clientWidth === W && stage.clientHeight === H)) return;
    measure(st);
    again(true);
  });
  sized.observe(stage);

  return {
    update(next) {
      const first = st === null;
      const glide = st?.state !== next.state;
      if (glide || st?.searching !== next.searching || stale) {
        hover = -1;
        hoverState = '';
        light(-1);
        measure(next);
      }
      st = look(next);
      note = '';
      draw(st, glide);
      if (!first) return;
      // Names are placed by their width: again in the page's own type, and only then may anything move.
      void document.fonts.ready.then(() => {
        if (off.signal.aborted) return;
        again(true);
        requestAnimationFrame(() => {
          ready = true;
          move(true);
        });
      });
    },
    slide(from) {
      if (matchMedia('(prefers-reduced-motion: reduce)').matches) return;
      const easing = getComputedStyle(root).getPropertyValue('--sx-rk-ease');
      const on = (y: number) => y > -80 && y < innerHeight;
      // Every row is read before the first is moved, or each would have the page laid out again.
      const ways = [...from].map(([row, y]) => [row, y, row.getBoundingClientRect().top] as const);
      for (const [row, y, z] of ways) {
        if (row.hidden || z === y || !(on(z) || on(y))) continue;
        // One that was on the screen leaves from where it was; one from far off comes from a screen away.
        const d = on(y) ? y - z : clamp(y - z, -innerHeight, innerHeight);
        row.animate([{ transform: `translateY(${d}px)` }, { transform: 'none' }], { duration: 460, easing });
      }
    },
    destroy() {
      off.abort();
      sized.disconnect();
      clearTimeout(due);
      scroll.stop();
    },
  };
}
