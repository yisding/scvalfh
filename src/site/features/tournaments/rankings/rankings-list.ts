import { clubAt, inRange, listedIn, rankText, span, stateOption, track, type Entry, type Page, type RankingsKind } from './listing';
import type { MapEvents, RankingsMap } from './rankings-map';

/**
 * A ranked list as the reader works it (DESIGN §78), /rankings' clubs or the college teams (listing.ts): the switch of age
 * groups or divisions, a state, one open club and the search. The rows are the server's; this rewrites, reorders and hides them, keeps the address and tells the map. All of
 * the page's state is `view`, `state`, `sel` and `q` below, and every change of it ends in `apply`.
 *
 * Back (DESIGN §78.13): a press that takes the reader somewhere else makes a history entry, and one that changes what is in
 * front of them is written into the entry they are at.
 */

/** What the address says: a view, a state's postal code or '', a club's index or -1. */
export interface Choice<V extends string> {
  view: V;
  state: string;
  sel: number;
}

/** What the address needs to know of the list. */
type Addressed<V extends string> = Pick<RankingsKind<V, Entry<V>>, 'views' | 'param' | 'one'>;

/**
 * `?age=`, `?state=` and `?club=`, or `#c-<slug>` for the club. What the page does not know is ignored, a club outside the
 * state drops the state, and a view that does not list the club gives way to the first.
 */
export function readAddress<V extends string>({ search, hash }: { search: string; hash: string }, clubs: readonly Entry<V>[], { views, param, one }: Addressed<V>): Choice<V> {
  const p = new URLSearchParams(search);
  const linked = hash.startsWith('#c-') ? clubAt(clubs, hash.slice(3)) : -1;
  const sel = linked < 0 ? clubAt(clubs, p.get(one)) : linked;
  const state = (p.get('state') ?? '').toUpperCase();
  const known = sel < 0 ? clubs.some((c) => c.state === state) : clubs[sel]!.state === state;
  const view = views.find((v) => v === p.get(param) && (sel < 0 || listedIn(clubs[sel]!, v)));
  return { view: view ?? views[0], state: known ? state : '', sel };
}

/**
 * The query and fragment that say `choice`; every parameter that is not the page's own stays as it came. A fragment of the
 * page's own is spent once it has been followed.
 */
export function writeAddress<V extends string>({ search, hash }: { search: string; hash: string }, { view, state, sel }: Choice<V>, clubs: readonly Entry<V>[], { views, param, one }: Addressed<V>): string {
  const query = [
    view !== views[0] && `${param}=${view}`,
    state && `state=${state.toLowerCase()}`,
    sel >= 0 && `${one}=${clubs[sel]!.slug}`,
    ...search.slice(1).split('&').filter((p) => p && ![param, 'state', one].includes(p.split('=')[0]!)),
  ].filter(Boolean);
  return (query.length ? `?${query.join('&')}` : '') + (/^#(c-|how)/.test(hash) ? '' : hash);
}

/** What the page keeps with a history entry, beside the router's own. */
interface Kept {
  /** The search, which the address does not say. */
  q?: string;
  /** The query of the entry behind, where this page made this one from it, and from a list that was not a search's. */
  from?: string;
}

/** What a change does besides showing the new list. */
interface Move {
  /** It takes the reader somewhere else: Back returns to where they are now. */
  enter?: boolean;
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

export interface RankingsList<V extends string> {
  /** Takes the map once its code has come. The page does not move for it. */
  attach: (create: (on: MapEvents) => RankingsMap<V>) => void;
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

export function startRankings<V extends string, E extends Entry<V>, P extends Page<V, E>>(root: HTMLElement, page: P, kind: RankingsKind<V, E, P>): RankingsList<V> {
  const { clubs, counts, states } = page;
  const { order, one, everywhere } = kind;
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

  const kept = (): Kept => history.state ?? {};
  let { view, state, sel } = readAddress(location, clubs, kind);
  let q = (find.value = kept().q ?? '');
  /** The phone's search is open. */
  let finding = q !== '';
  /** The state select's last change came from a key: the next key may change it again. */
  let typed = false;
  /** The state on show was come to by such a key: the next one goes on from it, in the same history entry. */
  let passing = false;
  /** What the rows are now: at first the server's list. */
  let shown = order(page, kind.views[0]);
  const lists = () => (q ? [shown.found, [], []] : [shown.ranked, shown.rest, shown.waiting]);
  const listed = (): number[] => lists().flat();
  let map: RankingsMap<V> | null = null;
  /** Where this code last left the page: any other place is the reader's scrolling. */
  let left = scrollY;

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
    spans(part('cols'), kind.columns(view));
    clubs.forEach((c, i) => {
      const e = li[i]!;
      const s = c.views[view];
      const no = e.querySelector('.sx-rk-no')!;
      no.firstElementChild!.textContent = rankText(c, view);
      no.lastElementChild!.textContent = s ? span(s.range) : '';
      spans(e.querySelector('.sx-rk-tg')!, kind.tags(c, view));
      e.querySelector('[data-say]')!.textContent = kind.sentence(c, view);
      spans(e.querySelector('.sx-rk-co')!, kind.cells(c, view));
      e.toggleAttribute('data-un', !s);
      if (s) track(s, counts[view]).forEach((v, n) => e.style.setProperty(['--a', '--b', '--p'][n]!, String(v)));
    });
    for (const b of tabs.querySelectorAll('button')) b.setAttribute('aria-pressed', String(b.dataset.v === view));
    for (const o of select.options) if (o.value) o.textContent = stateOption(page, view, o.value);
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
    part('resthead').textContent = kind.restHeading(view, shown.rest.length);
    part('waithead').hidden = !shown.waiting.length || q !== '';
    part('none').hidden = on.size > 0 || !q;
    part('noneq').textContent = q;
    // Without a search an empty list is a state's whose own are all in other views' lists.
    part('nowhere').textContent = on.size || q ? '' : `${states[state]!.name} has no ${one} ${kind.at(view)}, but ${clubs.filter((c) => c.state === state).length} ${kind.at(kind.views[0])}.`;
    const range = clubs[sel]?.views[view]?.range;
    li.forEach((e, i) => {
      e.hidden = !on.has(i);
      e.toggleAttribute('data-band', inRange(clubs[i]!.views[view], range));
      detailsOf(i).open = i === sel;
    });
    if (sel < 0) return;
    if (!clubs[sel]!.was) kind.standing(clubs[sel]!, view, page).forEach((text, n) => (li[sel]!.querySelector('.sx-rk-st')!.children[n]!.textContent = text));
    for (const line of li[sel]!.querySelectorAll<HTMLElement>('tr[data-v]')) line.toggleAttribute('data-on', line.dataset.v === view);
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

  /** The address that says what is shown, or would with `next` for the state. */
  function address(next = state): string {
    return writeAddress(location, { view, state: next, sel }, clubs, kind);
  }

  /** Writes what is shown into the history entry, or into a new one when the address changes and the reader `enter`s it. */
  function keep(enter: boolean): void {
    const url = address();
    const same = url === location.search + location.hash;
    const was = kept();
    // Only what is new, and never to fail: Safari refuses the hundredth call in half a minute.
    if (same && q === (was.q ?? '')) return;
    enter &&= !same;
    // The state is the page's own alone: the router adds its part, and learns the address.
    try {
      history[enter ? 'pushState' : 'replaceState']({ q, from: !enter ? was.from : was.q ? undefined : location.search }, '', path + url);
    } catch {}
  }

  /** Shows what `view`, `state`, `sel`, `q` and `finding` say. */
  function apply({ enter = false, scroll: how, row = sel, slide = false, say, focus = [], always = false, quiet = false }: Move = {}): void {
    const had = document.activeElement;
    // Before anything moves: the browser keeps the scroll with the entry that is left, and gives it back.
    if (!quiet) keep(enter);
    passing = false;
    // Where things are is read first: new words change the rows' heights.
    const held = sel >= 0 && !li[sel]!.hidden ? topOf(li[sel]!) : null;
    const from = new Map(slide ? listed().map((i) => [li[i]!, topOf(li[i]!)]) : []);
    for (const a of list.getAnimations({ subtree: true })) a.cancel();

    if (root.dataset.view !== view) paint();
    root.toggleAttribute('data-instate', state !== '');
    root.toggleAttribute('data-finding', finding);
    findbtn.setAttribute('aria-expanded', String(finding));
    findbtn.firstChild!.textContent = states[state]?.name ?? find.placeholder;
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
    map?.slide(from);
    tell();
    part('live').textContent = say?.() ?? '';
    if (always || (had && root.contains(had) && !shows(had))) {
      ([...focus, select, findbtn].find((e) => e && shows(e)) as HTMLElement | undefined)?.focus(STILL);
    }
  }
  const tell = (): void => map?.update({ view, state, sel, ...shown, searching: q !== '' });
  /** What the status line says of the list. */
  const told = (): string => (q ? `${listed().length} found` : `${states[state]?.name ?? everywhere}: ${shown.ranked.length} ranked ${kind.at(view)}`);

  function setView(next: V): void {
    if (next === view) return;
    view = next;
    if (sel >= 0 && !listedIn(clubs[sel]!, view)) sel = -1;
    apply({ enter: true, slide: true, scroll: sel >= 0 ? 'hold' : state ? undefined : 'top', say: told });
  }

  /** A state's button on the map. */
  const button = (code: string): Element | null => part('tally').querySelector(`[data-s="${code}"]`);

  function setState(next: string): void {
    // Out of a state is back to where the reader came from, when that is the list they ask for: looking into one state after
    // another leaves no trail. Once, however often it is pressed, and `follow` does the rest.
    if (!next && address('') === kept().from) {
      if (!back.hidden) history.back();
      back.hidden = true;
      return;
    }
    const was = state;
    const goes = typed;
    const enter = !(goes && passing);
    state = next;
    q = '';
    finding &&= typed;
    typed = false;
    if (next && clubs[sel]?.state !== next) sel = -1;
    apply({ enter, scroll: sel >= 0 && (wide.matches || !next) ? 'bring' : 'top', say: told, focus: [next ? back : button(was)] });
    passing = goes;
  }

  /** Opens a club, or closes the open one. One found by the search or by a link opens at its place in the whole list. */
  function pick(i: number, by: 'row' | 'map' | 'link'): void {
    const far = q !== '' || by === 'link';
    const closes = sel === i && !far;
    // A row that is not in the list has its top at 0, under what is pinned.
    const y = topOf(li[i]!);
    const enter = far || y < pinned() || y > foot();
    sel = closes ? -1 : i;
    if (q || (state && clubs[i]!.state !== state)) state = q = '';
    // A search finds what the view does not list.
    if (!listedIn(clubs[i]!, view)) view = kind.views[0];
    finding &&= !far;
    if (closes) apply();
    else if (far) apply({ enter, scroll: 'bring', focus: [summaryOf(i)], always: true });
    // On a phone in a state the map keeps its place: its headline names the club.
    else if (by === 'map') apply(state && !wide.matches ? {} : { enter, scroll: 'bring' });
    else apply({ scroll: 'open' });
  }

  /**
   * Takes up an address: Back, Forward, or a link to this page. The link ends a search too; an entry has its own, or none.
   * Only the browser's own, on the way to the words below, leaves the search as it is. Out of a state by its button, the
   * whole list is what was asked for, whatever has been searched for there since. Where the page was scrolled to is the
   * browser's to restore, after this.
   */
  function follow(where: { search: string; hash: string }, move: Move): void {
    const next = readAddress(where, clubs, kind);
    const same = next.view === view && next.state === state && next.sel === sel;
    const search = move.quiet || (state && back.hidden) ? '' : (kept().q ?? (same && where.hash ? q : ''));
    passing = false;
    if (same && search === q) return;
    const focus = [button(state)];
    ({ view, state, sel } = next);
    q = find.value = search;
    finding = q !== '' || (finding && typed);
    apply({ scroll: sel >= 0 ? 'bring' : undefined, say: told, focus, ...move });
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
    if (b) setView(b.dataset.v as V);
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
    // Typing goes nowhere, but the first letter leaves the state.
    const enter = state !== '';
    if (q) {
      state = '';
      sel = -1;
    }
    apply({ enter, scroll: 'top', say: told });
  });
  listen<KeyboardEvent>(find, 'keydown', (e) => {
    const [first] = listed();
    if (e.key !== 'Enter' || !q || first === undefined) return;
    // Or the key goes on to close the row it has just given the focus to.
    e.preventDefault();
    pick(first, 'link');
  });
  listen<KeyboardEvent>(select, 'keydown', (e) => (typed = e.key !== 'Tab'));
  // Whoever has left the select has come to the state they meant: the next one is another place.
  listen(select, 'blur', () => (typed = passing = false));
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

  // A reader who has scrolled before this code came stays there, unless it was the browser on its way to `#c-<slug>`.
  const brings = left < 1 || location.hash.startsWith('#c-');
  // An address of the words below stays until a change: the browser is still on its way there.
  apply({ scroll: brings ? 'bring' : undefined, quiet: location.hash.startsWith('#how') });

  return {
    attach(create) {
      map = create({
        club: (i) => pick(i, 'map'),
        state: setState,
        see: () => pick(sel, 'link'),
        room: () => [pinned(), foot(), left],
      });
      tell();
    },
    stop() {
      off.abort();
      map?.destroy();
    },
  };
}
