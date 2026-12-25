import { EM_DASH } from '../../../../core/words';
import type { RankingView } from '../../../../domain/club-rating/rankings-schema';
import { bestWaiting, clubWords, nationalWords, noClub, stateLine, tallyWords, type MapWords } from './map-headline';
import { LARGER, fit, frameOf, placeNames, spread, type Box, type Line, type Mark, type View } from './map-layout';
import { cells, sentence, type PageRankings } from './rankings-view';

/**
 * The map of /rankings once it moves (DESIGN §78): the clubs whose rows are on the screen in numbered discs, those above
 * as solid dots, those below hollow; a state filling the stage; and what a press on it means. It draws on the server's
 * two SVGs and knows of the list only what `update` and `window` tell it. RankingsControls.tsx loads it after the page is
 * drawn, and the list works without it. The movement that the list can do without comes with it: rows that slide, and a
 * row and its mark that light each other. Every height is the stylesheet's: this reads the stage it finds.
 */

/**
 * The rows on the screen: the first and the last, as places in `ranked`, or in `rest` where none of `ranked` is there. With
 * none on the screen, `to` is the last that went by and `from` the one after it.
 */
export interface Seen {
  from: number;
  to: number;
  rest: boolean;
}

/** What the list shows: the map draws the same. */
export interface MapState {
  view: RankingView;
  /** The chosen state's postal code, or ''. */
  state: string;
  /** The open club, or -1. */
  sel: number;
  /** The clubs of the list as indexes into the page's: with a place, without, and ranked last season alone. */
  ranked: readonly number[];
  rest: readonly number[];
  waiting: readonly number[];
  searching: boolean;
  seen: Seen;
  /** The reader has scrolled. */
  moved: boolean;
}

export interface MapEvents {
  club: (i: number) => void;
  /** A state was pressed; '' for the water around the one shown. */
  state: (code: string) => void;
}

export interface RankingsMap {
  update: (next: MapState) => void;
  window: (seen: Seen, moved: boolean) => void;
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
  dot: SVGElement | undefined;
  /** It is drawn as a disc, not as a dot. */
  on: boolean;
}

const COUNTRY: Box = [8, 6, 962, 600];
/** A tally button's height, and California's place for its own: over Nevada, in map units. */
const ROW = 26;
const NEVADA = [120, 268] as const;
/** Where the tally's column starts when the map reaches under it: level with New England's coast, in map units. */
const COAST = 227;
/** How wide the tally's column is where it has the states' names. */
const NAMES = 152;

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

export function createMap(root: HTMLElement, page: PageRankings, on: MapEvents): RankingsMap {
  const { clubs, states } = page;
  const part = <T extends Element = HTMLElement>(name: string): T => root.querySelector<T>(`[data-rk="${name}"]`)!;
  const land = part('land');
  const stage = part('stage');
  const svg = part<SVGSVGElement>('map');
  const geo = part<SVGGElement>('geo');
  const [back, big, hint] = [part('back'), part('big'), part('hint')];
  const tally = [...part('tally').children] as HTMLButtonElement[];
  const shapes = [...geo.children] as SVGUseElement[];
  const homes = new Set(clubs.map((c) => c.state));
  const wide = matchMedia('(min-width: 64rem)');
  const calm = matchMedia('(prefers-reduced-motion: reduce)');
  const off = new AbortController();

  const dots = [...part<SVGGElement>('dots').children] as SVGElement[];
  const mark = (club: number, name: string, town: DrawnMark['at'] | null, dot: SVGElement | undefined): Omit<DrawnMark, 'i'> => {
    const state = clubs[club]!.state;
    const g = svgOf('g', {});
    g.append(town ? svgOf('circle', { r: 1 }) : svgOf('rect', { x: -1, y: -1, width: 2, height: 2 }), svgOf('text', { y: 4.5 }));
    return { club, name, at: town ?? (state === null ? undefined : states[state]!.label), g, dot, spot: !!town, on: false, tx: 0, ty: 0, x: 0, y: 0, r: 0 };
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
  for (const d of dots) {
    d.removeAttribute('cx');
    d.removeAttribute('cy');
    d.setAttribute('r', '1');
  }
  land.dataset.map = '';

  const pen = document.createElement('canvas').getContext('2d')!;
  const family = getComputedStyle(document.body).fontFamily;
  /** How wide a mark's name is drawn: the current club's in the larger type. */
  const width = (i: number, current: boolean): number => {
    pen.font = `${current ? '700 16px' : '600 14px'} ${family}`;
    return pen.measureText(marks[i]!.name).width;
  };

  let st: MapState | null = null;
  let view: View = { k: 1, x: 0, y: 0 };
  let W = 0;
  let H = 0;
  /** The top of the tally's column. */
  let shelf = 0;
  /** The stage was closed when it was last measured. */
  let stale = false;
  let hover = -1;
  let hoverState = '';
  /** What a press on a state without clubs says, until the next press or scroll. */
  let note = '';
  let mouse = false;
  let timer = 0;

  /** Fits the country or the chosen state into the stage, and stands the tally at its edge. */
  function measure(now: MapState): void {
    stale = stage.clientHeight === 0;
    if (stale) return;
    W = stage.clientWidth;
    H = stage.clientHeight;
    const desk = wide.matches;
    const tight = W < 760;
    let beside = false;
    if (now.state) {
      const home = states[now.state]!.box;
      const inside = ([x, y]: readonly [number, number]) => x > home[0] && x < home[2] && y > home[1] && y < home[3];
      const towns = marks.flatMap((m) => (m.spot && m.at && clubs[m.club]!.state === now.state && (m.i < clubs.length || inside(m.at)) ? [m.at] : []));
      const box = frameOf(home, towns);
      const gutter = desk ? parseFloat(getComputedStyle(part('say')).left) : 16;
      const under = fit(box, W, H, desk ? [gutter, 118, 24, 16] : [16, 84, 16, 14]);
      const right = fit(box, W, H, desk ? [gutter + 150, 20, 24, 16] : [128, 10, 12, 10]);
      beside = right.k > under.k * 1.08;
      view = beside ? right : under;
    } else {
      view = fit(COUNTRY, W, H, desk ? [8, 84, tight ? 70 : 92, 4] : [2, W > 600 ? 8 : 12, 66, 2]);
    }
    stage.toggleAttribute('data-side', beside);
    geo.style.transform = `translate(${view.x}px,${view.y}px) scale(${view.k})`;
    geo.style.strokeWidth = String(1 / view.k);

    // Between a phone and a desktop New England reaches under the names: the seven of a phone go below its coast.
    const covered = !desk && !tight && view.x + COUNTRY[2] * view.k > W - NAMES;
    const column = tally.filter((b) => b.dataset.s !== 'CA' && (!(tight || covered) || b.dataset.phone !== undefined));
    const low = desk || covered;
    shelf = low ? Math.min(view.y + COAST * view.k, H - column.length * ROW - 4) : 4;
    const step = low ? Math.max(24, Math.min(34, (H - shelf - 4) / column.length)) : Math.min(40, (H - 6) / column.length);
    for (const b of tally) {
      const j = column.indexOf(b);
      const west = b.dataset.s === 'CA';
      b.hidden = now.state !== '' || now.searching || (j < 0 && !west);
      b.style.left = west ? `${view.x + NEVADA[0] * view.k}px` : '';
      b.style.right = west ? '' : '0';
      b.style.top = `${west ? view.y + NEVADA[1] * view.k : shelf + j * step}px`;
    }
  }

  /** Draws the state of the list. `glide`: the place on the map changed, not only the numbers. */
  function draw(now: MapState, glide: boolean): void {
    const { ranked, rest, waiting, sel, seen, state } = now;
    const desk = wide.matches;
    /** Room for names on the country: a phone has not. */
    const roomy = W >= 600;
    const place = (i: number) => clubs[i]!.views[now.view];
    const order = new Map(ranked.map((i, j) => [i, j]));
    const listed = new Set([...ranked, ...rest, ...waiting]);
    const range = sel >= 0 ? place(sel)?.range : undefined;
    const within = (i: number): boolean => {
      const rank = place(i)?.rank;
      return range !== undefined && rank !== undefined && rank >= range[0] && rank <= range[1];
    };
    /** Passed by the scroll, or on the screen. */
    const reached = (i: number): boolean => seen.rest || (order.get(i) ?? Infinity) <= seen.to;
    const current = hover >= 0 ? hover : sel >= 0 ? sel : roomy || state || seen.rest ? -1 : (ranked[seen.from] ?? -1);
    const others = range ? ranked.filter(within).length : 0;
    const numbers = others <= (roomy ? 20 : 9);
    /** Without a place, and on the screen, or found. */
    const rings = new Set(now.searching && listed.size <= 20 ? [...rest, ...waiting] : !state && seen.rest ? rest.slice(seen.from, seen.to + 1) : []);

    // The words first: marks and names keep clear of them.
    const words = wordsOf(now, range && desk && !state && others > 1 ? (numbers ? 'numbers' : 'dots') : null);
    say(big, words[0]);
    say(hint, words[1]);
    const o = stage.getBoundingClientRect();
    const taken: Box[] = [back, big, hint].filter((e) => !e.hidden && e.textContent).map((e) => {
      const text = document.createRange();
      text.selectNodeContents(e);
      const b = text.getBoundingClientRect();
      return [b.left - o.left - 6, b.top - o.top - 4, b.right - o.left + 8, b.bottom - o.top + 4];
    });

    const discs: DrawnMark[] = [];
    for (const m of marks) {
      const i = m.club;
      const j = order.get(i);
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
        // In the country a club without a place shows only with its row; one ranked last season, and a squad's other town, always.
        // In a state no neighbour's lies under the words.
        const none = state ? !listed.has(i) && taken.some(([l, t, r, b]) => m.tx > l && m.tx < r && m.ty > t && m.ty < b) : !has && !other && !clubs[i]!.last && !rings.has(i);
        face(m.dot, none ? 'none' : solid ? 'on' : (state ? !listed.has(i) : has && j === undefined) && 'dim');
        m.dot.style.transform = `translate(${m.tx}px,${m.ty}px) scale(${size})`;
      }
      say(m.g.lastElementChild!, has ? String(place(i)!.rank) : '');
    }

    const tight = W < 760;
    const right = state ? W - 6 : tight ? W - 66 : W - 8;
    /** Whose name has the first choice of room: by rank, then last season's best, then the rest. */
    const turn = new Map([...ranked, ...waiting, ...rest].map((i, n) => [i, n]));
    discs.sort((a, b) => turn.get(a.club)! - turn.get(b.club)! || a.i - b.i);
    // Any of them may be the larger one, where it stands.
    const bounds: Box = [2 + LARGER, (state ? 8 : 2) + LARGER, (state || tight ? right : view.x + COUNTRY[2] * view.k + 40) - LARGER, H - 2 - LARGER];
    spread(discs, bounds, state || tight ? taken : [...taken, [W - NAMES - LARGER, shelf - LARGER, W, H]]);
    // Only now, or every mark near it would move under the pointer.
    if (current >= 0) marks[current]!.r += LARGER;
    for (const m of marks) {
      face(m.g, 'sx-rk-mk', !m.spot && 'sq', m.club === current && (m.i === current || !place(current)) && 'cur', !m.on && 'off', !m.g.textContent && 'empty');
      m.g.style.transform = `translate(${m.x.toFixed(1)}px,${m.y.toFixed(1)}px)`;
      (m.g.firstElementChild as SVGElement).style.transform = `scale(${m.on ? m.r : 2})`;
    }

    for (const b of tally) {
      if (!b.hidden) taken.push([b.offsetLeft - 6, b.offsetTop - 2, b.offsetLeft + b.offsetWidth, b.offsetTop + b.offsetHeight + 2]);
    }
    if (!state) {
      for (const m of marks) if (m.spot && !m.on && order.has(m.club) && reached(m.club)) taken.push([m.tx - 4, m.ty - 4, m.tx + 4, m.ty + 4]);
    }
    const first = current >= 0 && marks[current]!.on ? marks[current]! : null;
    // The country on a phone names one club at most, and none when one is open: the headline names it.
    const one = !roomy && !state;
    const named = one ? (first && sel < 0 ? [first] : []) : first ? [first, ...discs.filter((m) => m !== first)] : discs;
    const { names, lines } = placeNames({ marks: discs, named, current: first, width, taken, bounds: [0, 0, right, H], lead: roomy ? 104 : state ? 56 : 0 });
    const draws = (all: readonly Line[], name: string) => all.map(([x1, y1, x2, y2]) => svgOf('line', { x1, y1, x2, y2, class: name }));
    // A joint squad's towns, joined.
    const joint = discs.filter((m) => m.i >= clubs.length && marks[m.club]!.on).map((m): Line => [marks[m.club]!.x, marks[m.club]!.y, m.x, m.y]);
    part('lines').replaceChildren(...draws(joint, 'joint'), ...draws(lines, ''));
    part('names').replaceChildren(...names.map((n) => svgOf('text', { x: n.x, y: n.y, class: n.i === first?.i ? 'cur' : '' }, marks[n.i]!.name)));

    for (const s of shapes) {
      const code = s.dataset.s!;
      const held = first !== null && !first.spot && clubs[first.club]!.state === code;
      face(s, homes.has(code) && 'has', (code === state || code === hoverState || held) && 'on');
    }
    for (const b of tally) {
      const all = ranked.filter((i) => clubs[i]!.state === b.dataset.s);
      const n = all.filter(range ? within : reached).length;
      b.style.setProperty('--n', String(all.length));
      b.style.setProperty('--k', String(n));
      b.toggleAttribute('data-nil', n === 0);
      say(b.querySelector('[data-t]')!, all.length ? `${n}/${all.length}` : EM_DASH);
      say(b.querySelector('[data-n]')!, tallyWords(all.length));
    }

    land.toggleAttribute('data-tick', !glide);
    if (glide && land.dataset.go !== undefined && !calm.matches) {
      stage.dataset.gliding = '';
      clearTimeout(timer);
      timer = window.setTimeout(() => delete stage.dataset.gliding, 500);
    }
  }

  /** The headline and its line. */
  function wordsOf({ view: v, state, sel, ranked, rest, waiting, seen, searching, moved }: MapState, others: 'numbers' | 'dots' | null): MapWords {
    const name = (code: string) => states[code]!.name;
    /** A state's line in this view, chosen or pointed at. */
    const line = (code: string): string => {
      if (!homes.has(code)) return noClub(name(code));
      const home = clubs.filter((c) => c.state === code && !c.last);
      const places = home.flatMap((c) => c.views[v]?.rank ?? []);
      return stateLine(v, places.length, home.length - places.length, Math.min(...places));
    };
    if (note) return [note, ''];
    if (sel >= 0) {
      const c = clubs[sel]!;
      if (c.last) return [c.name, wide.matches ? sentence(c, v).slice(0, -1) : `${cells(c, v)[0]}, not yet this one`];
      return clubWords(v, c.name, c.views[v] ?? null, others);
    }
    if (state) return [name(state), [line(state), bestWaiting(page, v, state)].filter(Boolean).join('. ')];
    if (searching) return [`${ranked.length + rest.length + waiting.length} found`, ''];
    const words = nationalWords({
      view: v,
      seen: ranked.slice(0, seen.to + 1).map((i) => (clubs[i]!.state === null ? '' : name(clubs[i]!.state!))),
      all: ranked.length,
      moved,
      wide: wide.matches,
      rest: seen.rest ? rest.length : 0,
    });
    if (hoverState) words[1] = homes.has(hoverState) ? `${name(hoverState)}: ${line(hoverState)}` : line(hoverState);
    return words;
  }

  /** What is under the pointer: a club, or -1, and a state, or ''. A finger can press only a disc, a mouse any dot. */
  function under(e: MouseEvent): [club: number, state: string] {
    const o = stage.getBoundingClientRect();
    let club = -1;
    let best = Infinity;
    for (const m of marks) {
      if (!m.on && !(mouse && m.dot && m.dot.getAttribute('class') !== 'none')) continue;
      const d = Math.hypot(m.x + o.left - e.clientX, m.y + o.top - e.clientY);
      // A disc wins over a dot as near.
      const rank = m.on ? d - 6 : d;
      if (d <= (m.on ? m.r + (mouse ? 2 : 6) : 7) && rank < best) {
        club = m.club;
        best = rank;
      }
    }
    const shape = document.elementsFromPoint(e.clientX, e.clientY).find((s) => geo.contains(s)) as SVGElement | undefined;
    return [club, shape?.dataset.s ?? ''];
  }

  const again = (glide = false): void => {
    if (st) draw(st, glide);
  };
  const rows: HTMLElement[] = [];
  for (const e of root.querySelectorAll<HTMLElement>('[data-c]')) rows[Number(e.dataset.c)] = e;
  const light = (club: number): void => rows.forEach((e, i) => e.toggleAttribute('data-lit', i === club));
  const point = (club: number, state: string): void => {
    if (club === hover && state === hoverState) return;
    hover = club;
    hoverState = state;
    again();
  };

  const listen = <E extends Event>(where: Element, type: string, act: (e: E) => void): void =>
    where.addEventListener(type, act as EventListener, { signal: off.signal });
  // Not every browser's click says what pressed it.
  listen<PointerEvent>(svg, 'pointerdown', (e) => {
    mouse = e.pointerType === 'mouse';
  });
  listen<MouseEvent>(svg, 'click', (e) => {
    const [club, state] = under(e);
    note = '';
    if (club >= 0) on.club(club);
    else if (!state) {
      if (st?.state) on.state('');
    } else if (homes.has(state)) {
      if (state !== st?.state) on.state(state);
    } else {
      note = noClub(states[state]!.name);
      again();
    }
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
  listen(part('tally'), 'click', (e) => {
    const b = (e.target as Element).closest('button');
    if (b) on.state(b.dataset.s!);
  });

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
        measure(next);
      }
      st = next;
      note = '';
      draw(next, glide);
      if (!first) return;
      // Names are placed by their width: again in the page's own type, and only then may anything move.
      void document.fonts.ready.then(() => {
        if (off.signal.aborted) return;
        again(true);
        requestAnimationFrame(() => {
          land.dataset.go = '';
        });
      });
    },
    window(seen, moved) {
      if (!st) return;
      const same = seen.from === st.seen.from && seen.to === st.seen.to && seen.rest === st.seen.rest && moved === st.moved;
      if (same) return;
      st = { ...st, seen, moved };
      note = '';
      again();
    },
    slide(from) {
      if (calm.matches) return;
      const on = (y: number) => y > -80 && y < innerHeight;
      for (const [row, y] of from) {
        if (row.hidden) continue;
        const z = row.getBoundingClientRect().top;
        if (z === y || !(on(z) || on(y))) continue;
        const d = Math.max(-innerHeight, Math.min(innerHeight, y - z));
        row.animate([{ transform: `translateY(${d}px)` }, { transform: 'none' }], { duration: 460, easing: 'cubic-bezier(.3,0,.1,1)' });
      }
    },
    destroy() {
      off.abort();
      sized.disconnect();
      clearTimeout(timer);
    },
  };
}
