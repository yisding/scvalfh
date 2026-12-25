import { plural } from '../../../../core/words';
import type { RankingView } from '../../../../domain/club-rating/rankings-schema';
import { EVERYWHERE, LABEL, at } from './map-words';
import type { MapEvents, RankingsMap, Seen } from './rankings-map';
import { VIEWS, cells, clubAt, columns, inRange, order, rankText, restHeading, sentence, span, standing, tags, track, type PageRankings } from './rankings-view';

/**
 * The list of /rankings as the reader works it (DESIGN §78): the switch of age groups, a state, one open club and the
 * search. The rows are the server's; this rewrites, reorders and hides them, keeps the address and tells the map. All of
 * the page's state is `view`, `state`, `sel` and `q` below, and every change of it ends in `apply`.
 */

/** What the address says: a view, a state's postal code or '', a club's index or -1. */
export interface Choice {
  view: RankingView;
  state: string;
  sel: number;
}

/** `?age=`, `?state=` and `?club=`, or `#c-<slug>` for the club. What the page does not know is ignored, and a club outside the state drops the state. */
export function readAddress({ search, hash }: { search: string; hash: string }, clubs: PageRankings['clubs']): Choice {
  const p = new URLSearchParams(search);
  const linked = hash.startsWith('#c-') ? clubAt(clubs, hash.slice(3)) : -1;
  const sel = linked < 0 ? clubAt(clubs, p.get('club')) : linked;
  const state = (p.get('state') ?? '').toUpperCase();
  const known = sel < 0 ? clubs.some((c) => c.state === state) : clubs[sel]!.state === state;
  return { view: VIEWS.find((v) => v === p.get('age')) ?? 'overall', state: known ? state : '', sel };
}

/**
 * The query and fragment that say `choice`; every parameter that is not the page's own stays as it came. A fragment of the
 * page's own is spent once it has been followed.
 */
export function writeAddress({ search, hash }: { search: string; hash: string }, { view, state, sel }: Choice, clubs: PageRankings['clubs']): string {
  const query = [
    view !== 'overall' && `age=${view}`,
    state && `state=${state.toLowerCase()}`,
    sel >= 0 && `club=${clubs[sel]!.slug}`,
    ...search.slice(1).split('&').filter((p) => !/^(age|state|club)(=|$)/.test(p)),
  ].filter(Boolean);
  return (query.length ? `?${query.join('&')}` : '') + (/^#(c-|how)/.test(hash) ? '' : hash);
}

/** What a change does besides showing the new list. */
interface Move {
  /**
   * The page: `hold` keeps the open row at its height on the screen, `open` does and then lifts it clear of the phone bar,
   * `bring` puts `row` on the screen, `top` goes to the first row (a state on a phone: to the map), and without one the
   * page stays.
   */
  scroll?: 'hold' | 'open' | 'bring' | 'top';
  /** The row to bring, when it is not the open one. */
  row?: number;
  /** The rows slide to their new places, once the map's code is there. */
  slide?: boolean;
  /** What the status line says. */
  say?: () => string;
  /**
   * Who takes the focus, the first of them that shows, else the select or "Find a club": `always`, or only when what had it
   * has gone.
   */
  focus?: ReadonlyArray<Element | null>;
  always?: boolean;
  /** The address is left as it is: the router is about to write it itself. */
  quiet?: boolean;
}

/** Shown: not hidden, nor inside a closed row. */
const shows = (e: Element): boolean => e.getClientRects().length > 0 && !e.matches('details:not([open]) > :not(summary) *');
/** The focus alone: the page has its own place to be. */
const STILL = { preventScroll: true };
/** The height of a bar of the site's, 0 where it has none. */
const tall = (bar: string): number => document.querySelector<HTMLElement>(bar)?.offsetHeight ?? 0;
/** A press that stays in this tab. */
const plain = (e: MouseEvent): boolean => !(e.button || e.metaKey || e.ctrlKey || e.shiftKey || e.altKey);

/** One `span` a word, a space between; an empty one prints the no-value dash (app/globals.css). */
function spans(into: Element, words: ReadonlyArray<string | null>): void {
  into.replaceChildren(
    ...words.flatMap((word, i) => {
      const s = document.createElement('span');
      s.textContent = word;
      return i ? [' ', s] : [s];
    }),
  );
}

export interface RankingsList {
  /** Takes the map once its code has come. The page does not move for it. */
  attach: (create: (on: MapEvents) => RankingsMap) => void;
  stop: () => void;
}

// Functions and not arrows: the minifier copies an arrow into every place that calls it, and this page's first script is at its limit.
function topOf(e: Element): number {
  return e.getBoundingClientRect().top;
}
/** The upper edge of the phone bar, or the screen's own. */
function foot(): number {
  return innerHeight - tall('.sx-tabbar');
}

export function startRankings(root: HTMLElement, page: PageRankings): RankingsList {
  const { clubs, counts, states } = page;
  const part = <T extends HTMLElement>(name: string): T => root.querySelector<T>(`[data-rk="${name}"]`)!;
  const [list, head, tabs] = [part('list'), part('head'), part('tabs')];
  /** Clubs with a place, without one, and ranked last season alone. */
  const groups = [part('rows'), part('rest'), part('waiting')] as const;
  const find = part<HTMLInputElement>('find');
  const select = part<HTMLSelectElement>('state');
  const [back, findbtn] = [part('back'), part('findbtn')];
  const li: HTMLElement[] = [];
  for (const e of root.querySelectorAll<HTMLElement>('[data-c]')) li[Number(e.dataset.c)] = e;
  const detailsOf = (i: number) => li[i]!.firstElementChild as HTMLDetailsElement;
  const summaryOf = (i: number) => detailsOf(i).firstElementChild as HTMLElement;

  const wide = matchMedia('(min-width: 64rem)');
  const off = new AbortController();
  const { signal } = off;
  const path = location.pathname;

  let { view, state, sel } = readAddress(location, clubs);
  let q = '';
  /** The phone's search is open. */
  let finding = false;
  /** The state select's last change came from a key: the next key may change it again. */
  let typed = false;
  /** What the rows are now: at first the server's list. */
  let shown = order(page, 'overall');
  const lists = () => [shown.ranked, shown.rest, shown.waiting];
  const listed = (): number[] => lists().flat();
  let seen: Seen;
  let map: RankingsMap | null = null;
  let moved = false;
  /** Where this code last left the page: any other place is the reader's scrolling. */
  let left = scrollY;
  let frame = 0;

  /** The lower edge of what is pinned at the top of the screen. */
  const pinned = (): number => {
    const s = getComputedStyle(head);
    return s.position === 'sticky' ? parseFloat(s.top) + head.offsetHeight : mast();
  };
  const mast = (): number => tall('.sx-mast');
  /** By nothing, too: that ends a smooth scroll the browser is still on. */
  const scroll = (by: number): void => {
    scrollBy({ top: Math.abs(by) < 1 ? 0 : by, behavior: 'instant' });
    left = scrollY;
  };

  /** The words and figures of every row for the view. */
  function paint(): void {
    root.dataset.view = view;
    spans(part('cols'), columns(view));
    clubs.forEach((c, i) => {
      const e = li[i]!;
      const s = c.views[view];
      const no = e.querySelector('.sx-rk-no')!;
      no.firstElementChild!.textContent = rankText(c, view);
      no.lastElementChild!.textContent = s ? span(s.range) : '';
      spans(e.querySelector('.sx-rk-tg')!, tags(c, view));
      e.querySelector('[data-say]')!.textContent = sentence(c, view);
      spans(e.querySelector('.sx-rk-co')!, cells(c, view));
      e.toggleAttribute('data-un', !s);
      if (s) track(s, counts[view]).forEach((v, n) => e.style.setProperty(['--a', '--b', '--p'][n]!, String(v)));
    });
    for (const b of tabs.querySelectorAll('button')) b.setAttribute('aria-pressed', String(b.dataset.v === view));
  }

  /** Which clubs the list has now, in which order, and what is said around them. */
  function arrange(): void {
    const had = document.activeElement as HTMLElement | null;
    const before = lists().join('|');
    shown = order(page, view, { state, q, sel });
    const now = lists();
    const on = new Set(listed());
    if (before !== now.join('|')) {
      groups.forEach((group, n) => group.append(...now[n]!.map((i) => li[i]!)));
      // A moved row loses the focus.
      if (had !== document.activeElement) had?.focus(STILL);
    }
    part('resthead').hidden = !shown.rest.length || q !== '';
    part('resthead').textContent = restHeading(view, shown.rest.length);
    part('waithead').hidden = !shown.waiting.length || q !== '';
    part('none').hidden = on.size > 0;
    part('noneq').textContent = q;
    const range = clubs[sel]?.views[view]?.range;
    li.forEach((e, i) => {
      e.hidden = !on.has(i);
      e.toggleAttribute('data-band', inRange(clubs[i]!.views[view], range));
      detailsOf(i).open = i === sel;
    });
    if (sel < 0) return;
    if (!clubs[sel]!.was) standing(clubs[sel]!, view, page).forEach((text, n) => (li[sel]!.querySelector('.sx-rk-st')!.children[n]!.textContent = text));
    for (const line of li[sel]!.querySelectorAll<HTMLElement>('tr[data-v]')) line.toggleAttribute('data-on', line.dataset.v === view);
  }

  /**
   * Reads which rows are on the screen, by the middle of each; with none there, the last that went by (`from` is past `to`), or
   * the first while the list is still below: a phone on its side opens on the map alone.
   */
  function look(): void {
    const low = pinned();
    const high = foot();
    // offsetTop, not the row's box: a row that is sliding counts where it is going.
    const shift = topOf(groups[0]) - groups[0].offsetTop;
    seen = { from: 0, to: 0, rest: false };
    for (const part of [shown.ranked, shown.rest]) {
      let from = 0;
      let to = -1;
      for (const [j, i] of part.entries()) {
        const middle = shift + li[i]!.offsetTop + summaryOf(i).offsetHeight / 2;
        if (middle >= high) break;
        to = j;
        if (middle <= low) from = j + 1;
      }
      if (to >= 0) seen = { from, to, rest: part === shown.rest };
      if (from <= to) return;
    }
  }

  /** Puts a row on the screen with room above it, unless it is there. */
  function bring(i: number): void {
    const { top, bottom, height } = li[i]!.getBoundingClientRect();
    const low = pinned();
    const high = foot();
    const above = (high - low - height) / 2;
    // Too little for the row or the heading above it: better none of it than its lower edge.
    scroll(top < low || bottom > high ? top - low - (above < 40 ? 0 : Math.min(120, above)) : 0);
  }

  function toTop(): void {
    const narrow = !wide.matches;
    const y = Math.min(
      topOf(list) - (narrow ? pinned() - head.offsetHeight : mast()),
      state && !finding ? topOf(part('stage')) - mast() - tabs.offsetHeight : Infinity,
    );
    if (y < 0 || (state && narrow)) scroll(y);
  }

  /** Shows what `view`, `state`, `sel`, `q` and `finding` say. */
  function apply({ scroll: how, row = sel, slide = false, say, focus = [], always = false, quiet = false }: Move = {}): void {
    const had = document.activeElement;
    // Where things are is read first: new words change the rows' heights.
    const held = sel >= 0 && !li[sel]!.hidden ? topOf(li[sel]!) : null;
    const from = new Map(slide ? listed().map((i) => [li[i]!, topOf(li[i]!)]) : []);
    for (const a of list.getAnimations({ subtree: true })) a.cancel();

    if (root.dataset.view !== view) paint();
    root.toggleAttribute('data-instate', state !== '');
    root.toggleAttribute('data-finding', finding);
    findbtn.setAttribute('aria-expanded', String(finding));
    findbtn.firstChild!.textContent = states[state]?.name ?? 'Find a club';
    back.hidden = !state;
    select.value = state;
    if (!q) find.value = '';
    arrange();

    if (how === 'top') toTop();
    else if (how === 'bring' && row >= 0) bring(row);
    else if (how && sel >= 0 && held !== null) {
      if (held > innerHeight || held < 0) bring(sel);
      else scroll(topOf(li[sel]!) - held);
      if (how === 'open') {
        const r = li[sel]!.getBoundingClientRect();
        scroll(Math.max(0, Math.min(r.bottom - foot(), r.top - pinned())));
      }
    }
    look();
    map?.slide(from);
    tell();
    const url = writeAddress(location, { view, state, sel }, clubs);
    // Only a new address: Safari refuses the hundredth call in half a minute.
    if (!quiet && url !== location.search + location.hash) history.replaceState(history.state, '', path + url);
    part('live').textContent = say?.() ?? '';
    if (always || (had && root.contains(had) && !shows(had))) {
      ([...focus, select, findbtn].find((e) => e && shows(e)) as HTMLElement | undefined)?.focus(STILL);
    }
  }
  const tell = (): void => map?.update({ view, state, sel, ...shown, searching: q !== '', seen, moved });
  /** What the status line says of a state; '' when there is none. */
  const inState = (): string => state && `${states[state]!.name}: ${shown.ranked.length} ranked ${at(view)}`;

  function setView(next: RankingView): void {
    if (next === view) return;
    view = next;
    apply({
      slide: true,
      scroll: sel >= 0 ? 'hold' : state ? undefined : 'top',
      say: () => inState() || `${LABEL[view]}: ${plural(counts[view], 'club')} ranked`,
    });
  }

  function setState(next: string): void {
    const was = state;
    state = next;
    q = '';
    finding &&= typed;
    typed = false;
    if (next && clubs[sel]?.state !== next) sel = -1;
    apply({
      scroll: sel >= 0 && (wide.matches || !next) ? 'bring' : 'top',
      say: () => inState() || EVERYWHERE,
      focus: [next ? back : part('tally').querySelector(`[data-s="${was}"]`)],
    });
  }

  /** Opens a club, or closes the open one. One found by the search or by a link opens at its place in the whole list. */
  function pick(i: number, by: 'row' | 'map' | 'link'): void {
    const far = q !== '' || by === 'link';
    const closes = sel === i && !far;
    sel = closes ? -1 : i;
    if (q || (state && clubs[i]!.state !== state)) state = q = '';
    finding &&= !far;
    if (closes) apply();
    else if (far) apply({ scroll: 'bring', focus: [summaryOf(i)], always: true });
    // On a phone in a state the map keeps its place: its headline names the club.
    else if (by === 'map') apply({ scroll: state && !wide.matches ? undefined : 'bring' });
    else apply({ scroll: 'open' });
  }

  /**
   * Takes up an address the page did not write: Back, Forward, or a link to this page. The link ends a search too; the others
   * do not, or going to the words below and back would.
   */
  function follow(where: { search: string; hash: string }, move: Move): void {
    const next = readAddress(where, clubs);
    if (next.view === view && next.state === state && next.sel === sel && !(q && move.quiet)) return;
    ({ view, state, sel } = next);
    q = '';
    finding = false;
    apply({ scroll: sel >= 0 ? 'bring' : undefined, ...move });
  }

  function escape(e: KeyboardEvent): void {
    if (q) {
      q = '';
      apply({ scroll: 'top' });
    } else if (sel >= 0) {
      const row = sel;
      const inside = li[row]!.contains(document.activeElement);
      sel = -1;
      apply(inside ? { scroll: 'bring', row, focus: [summaryOf(row)] } : {});
    } else if (state) setState('');
    else return;
    e.preventDefault();
  }

  const listen = <E extends Event>(on: EventTarget, type: string, act: (e: E) => void, options: AddEventListenerOptions = {}): void =>
    on.addEventListener(type, act as EventListener, { signal, ...options });
  const target = (e: Event) => e.target as HTMLElement;

  listen(tabs, 'click', (e) => {
    const b = target(e).closest('button');
    if (b) setView(b.dataset.v as RankingView);
  });
  listen<MouseEvent>(list, 'click', (e) => {
    const near = target(e).closest<HTMLElement>('[data-near]');
    const summary = target(e).closest('summary');
    if (!(near ? plain(e) : summary)) return;
    // The site's own script for a row that opens under the phone bar does not know what is pinned here.
    e.preventDefault();
    e.stopPropagation();
    if (near) pick(clubAt(clubs, near.dataset.near!), 'link');
    else pick(Number(summary!.closest<HTMLElement>('[data-c]')!.dataset.c), 'row');
  });
  // Find in page opens a row by itself.
  listen(list, 'toggle', (e) => {
    const i = Number(target(e).closest<HTMLElement>('[data-c]')?.dataset.c ?? -1);
    if (i < 0 || i === sel || !detailsOf(i).open) return;
    sel = i;
    apply();
  }, { capture: true });
  listen(find, 'input', () => {
    const next = find.value.trim();
    if (next === q) return;
    q = next;
    if (q) {
      state = '';
      sel = -1;
    }
    apply({ scroll: 'top', say: () => (q ? `${listed().length} found` : '') });
  });
  listen<KeyboardEvent>(find, 'keydown', (e) => {
    const [first] = listed();
    if (e.key !== 'Enter' || !q || first === undefined) return;
    // Or the key goes on to close the row it has just given the focus to.
    e.preventDefault();
    pick(first, 'link');
  });
  listen<KeyboardEvent>(select, 'keydown', (e) => (typed = e.key !== 'Tab'));
  listen(select, 'change', () => setState(select.value));
  listen(back, 'click', () => setState(''));
  listen(findbtn, 'click', () => {
    finding = !finding;
    apply();
    if (finding) find.focus(STILL);
  });
  listen<KeyboardEvent>(document, 'keydown', (e) => {
    // From the list, or from nowhere in particular: not from the More sheet or the header's search.
    if (e.key === 'Escape' && (root.contains(target(e)) || target(e).contains(root))) escape(e);
  });
  // The page's own link in the More sheet or the footer: the page stays mounted, and the router writes the address. A link to
  // some words of the page is the browser's.
  listen<MouseEvent>(document, 'click', (e) => {
    const a = target(e).closest?.('a');
    if (a && plain(e) && a.origin === location.origin && a.pathname === path && !a.hash) follow(a, { scroll: 'top', quiet: true });
  });
  listen(window, 'popstate', () => {
    if (location.pathname === path) follow(location, {});
  });

  const soon = (): void => {
    frame ||= requestAnimationFrame(() => {
      frame = 0;
      moved ||= Math.abs(scrollY - left) > 1;
      look();
      map?.window(seen, moved);
    });
  };
  listen(window, 'scroll', soon, { passive: true });
  listen(window, 'resize', soon);

  // A reader who has scrolled before this code came stays there, unless it was the browser on its way to `#c-<slug>`.
  const brings = left < 1 || location.hash.startsWith('#c-');
  // An address of the words below stays until a change: the browser is still on its way there.
  apply({ scroll: brings ? 'bring' : undefined, quiet: location.hash.startsWith('#how') });
  // Again a frame later: the browser may still be on its own smooth way.
  requestAnimationFrame(() => {
    if (brings && sel >= 0 && !signal.aborted) bring(sel);
  });

  return {
    attach(create) {
      map = create({
        club: (i) => pick(i, 'map'),
        state: setState,
        see: () => pick(sel, 'link'),
      });
      look();
      tell();
    },
    stop() {
      off.abort();
      cancelAnimationFrame(frame);
      map?.destroy();
    },
  };
}
