import { gameWord } from '../../words/form-words';

import type { FilterState } from '../../shared/game-list/filter-data';
import { railLabel, railSr, railTargets, type RailKind, type RailMarker } from './rail-targets';

/**
 * What the schedule's filters do to the server's list (ScheduleFilters.tsx): `hidden` on the `[data-game]` items and
 * the `[data-dategroup]` sections (the contract is src/site/shared/game-list/filter-data.ts), the group counts, and
 * the timeline rail's date chips. Runs only in the browser; imported only by the client component.
 */

function matches(row: HTMLElement, f: FilterState): boolean {
  if (f.team !== 'all' && !(row.dataset.slugs ?? '').includes(` ${f.team} `)) return false;
  if (f.division !== 'all' && !(row.dataset.divisions ?? '').includes(` ${f.division} `)) {
    return false;
  }
  if (f.type === 'league' && row.dataset.league !== '1') return false;
  if (f.type === 'non-league' && row.dataset.league !== '0') return false;
  if (f.state !== 'all' && row.dataset.state !== f.state) return false;
  return true;
}

/** Hides what does not match, hides a group whose every child is hidden, returns what is left. */
export function applyFilters(listId: string, f: FilterState): number {
  const root = document.getElementById(listId);
  if (!root) return 0;
  let visible = 0;
  root.querySelectorAll<HTMLElement>('[data-game]').forEach((row) => {
    const show = matches(row, f);
    row.hidden = !show;
    if (show) visible += 1;
  });
  root.querySelectorAll<HTMLElement>('[data-dategroup]').forEach((group) => {
    const shown = group.querySelectorAll('[data-game]:not([hidden])').length;
    group.hidden = shown === 0;
    const badge = group.querySelector<HTMLElement>('[data-date-count]');
    if (badge) {
      const total = Number(badge.dataset.total ?? shown);
      badge.textContent =
        shown === total ? `${total} ${gameWord(total)}` : `${shown} of ${total} ${gameWord(total)}`;
    }
  });
  retargetRail(
    root.querySelectorAll('[data-dategroup]').length,
    [...root.querySelectorAll<HTMLElement>('[data-dategroup]:not([hidden])')].map(
      (group) => group.dataset.dategroup ?? '',
    ),
  );
  return visible;
}

/** Replaces a span's text in place, keeping the text node React rendered. */
function setText(el: HTMLElement, text: string) {
  const node = el.firstChild;
  if (node && node.nodeType === Node.TEXT_NODE && !node.nextSibling) node.nodeValue = text;
  else el.textContent = text;
}

/**
 * Re-aims the timeline rail's date chips (TimelineRail.tsx) at the date groups still shown, or
 * restores them once every group is shown. The server's href, label and screen-reader text are
 * saved to `data-*-orig` the first time a chip is touched, so "restore" is exact. A chip with
 * nothing shown to jump to (no shown contest in its month, none after today) hides its `<li>`.
 */
function retargetRail(totalGroups: number, shownDates: string[]) {
  const links = document.querySelectorAll<HTMLAnchorElement>(
    "nav[aria-label='Jump to a date'] a[data-rail-date]",
  );
  const markers: RailMarker[] = [...links].map((link) => ({
    date: link.dataset.railDate ?? '',
    kind: (link.dataset.railKind ?? 'up') as RailKind,
  }));
  const allShown = shownDates.length === totalGroups;
  const targets = railTargets(shownDates, markers);
  links.forEach((link, i) => {
    const sr = link.querySelector<HTMLElement>('[data-rail-sr]');
    const label = link.querySelector<HTMLElement>('[data-rail-label]');
    const item = link.closest('li');
    if (link.dataset.hrefOrig === undefined) {
      link.dataset.hrefOrig = link.getAttribute('href') ?? '';
      if (sr) sr.dataset.srOrig = sr.textContent ?? '';
      if (label) label.dataset.labelOrig = label.textContent ?? '';
    }
    const target = targets[i];
    if (allShown || target === null) {
      link.setAttribute('href', link.dataset.hrefOrig);
      if (sr) setText(sr, sr.dataset.srOrig ?? '');
      if (label) setText(label, label.dataset.labelOrig ?? '');
      if (item) item.hidden = !allShown;
      return;
    }
    if (item) item.hidden = false;
    link.setAttribute('href', `#${target}`);
    if (sr) setText(sr, railSr(markers[i], target));
    const text = railLabel(markers[i], target);
    if (label) setText(label, text ?? label.dataset.labelOrig ?? '');
  });
}
