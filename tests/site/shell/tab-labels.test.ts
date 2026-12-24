/**
 * The phone bar's labels fit their cells (SPEC §8.3, DESIGN §33).
 *
 * The bar is four text tabs and a More cell: Scores, Standings, Playoffs, Teams, More. They are the
 * first four header links, in the header's order, so the two bars never disagree. A cell is NOT an
 * equal fifth of the bar: the list is a flex row whose items are as wide as their word plus an equal
 * share of the spare width, so the gaps between the five words are equal and "Standings" and
 * "Playoffs" cannot touch. What has to hold is the SUM: five labels plus each cell's 4px of inline
 * padding fit a 320px phone.
 *
 * Widths come from tests/support/text-metrics.ts: a static Public Sans 500 @ 12px advance-width table,
 * measured once in Chromium against the face the site ships and committed. Nothing is measured at
 * test time. The 1.06 factor covers the 700-weight selected label (measured: Public Sans 700 is
 * 2.1% to 2.5% wider than 500 over these five words) with room to spare, and is applied to all
 * five although only one is bold at a time.
 *
 * Measured in Chromium at 320: the five words total 225px at 13px/500 and 265px with padding; the
 * cells are 62 / 81 / 69 / 58 / 50px; 19px between neighbouring words.
 *
 * Large text: the label follows the reader's text size but stops at a px cap in globals.css
 * (`min(…rem, 15px)`), because at 200% five 26px words cannot share a 320px bar. At the cap the
 * five labels must still fit 320px.
 */
import { readFileSync } from 'node:fs';

import { describe, expect, it } from 'vitest';

import { TABS } from '../../../src/site/shell/nav-links';
import { isActive } from '../../../src/site/shell/NavLink';
import { TOP_LINKS } from '../../../src/site/shell/nav-links';
import { homeExact } from '../../../src/catalog/sports/home';

import { width } from '../../support/text-metrics';

/** The narrowest supported phone. */
const PHONE_PX = 320;
/** `.sx-tabbar-tab { padding: 0 0.25rem }`: 4px each side of every cell. */
const CELL_PADDING_PX = 8;
/** The selected label is 700; this over-covers its extra width (see the header comment). */
const BOLD_FACTOR = 1.06;
/** The label size under 360px of viewport, and the px cap every size shares. */
const SMALL_PX = 13;

const CSS = readFileSync(new URL('../../../app/globals.css', import.meta.url), 'utf8');

/** The five words on the bar: the four tabs and the More cell's summary. */
const LABELS = [...TABS.map((t) => t.label), 'More'];

const sumAt = (px: number) =>
  LABELS.reduce((total, label) => total + width(label) * (px / 12) * BOLD_FACTOR + CELL_PADDING_PX, 0);

describe('bottom tab labels', () => {
  it('has the four tabs, in order: Scores, Standings, Playoffs, Teams (home is Scores; no Home tab)', () => {
    expect(TABS.map((t) => t.label)).toEqual(['Scores', 'Standings', 'Playoffs', 'Teams']);
    expect(TABS.map((t) => t.href)).toEqual(['/schedule', '/standings', '/playoffs', '/teams']);
  });

  it('is the start of the header nav, label for label and href for href', () => {
    const head = TOP_LINKS.slice(0, 4);
    expect(TABS.map((t) => t.label)).toEqual(head.map((l) => l.label));
    expect(TABS.map((t) => t.href)).toEqual(head.map((l) => l.href));
  });

  it('the five labels and their padding fit a 320px phone at 13px', () => {
    expect(sumAt(SMALL_PX)).toBeLessThanOrEqual(PHONE_PX);
  });

  it('the label size is capped in px, and at the cap (large text) the five labels still fit 320px', () => {
    const caps = [...CSS.matchAll(/\.sx-tabbar-tab \{[^}]*?font-size:\s*min\([\d.]+rem, (\d+(?:\.\d+)?)px\)/g)].map(
      (m) => Number(m[1]),
    );
    // Both the base rule and the small-viewport rule carry it (at 200% text every phone is "small").
    expect(caps).toHaveLength(2);
    for (const cap of caps) {
      expect(cap).toBeGreaterThan(SMALL_PX);
      expect(cap).toBeLessThanOrEqual(18);
      expect(sumAt(cap)).toBeLessThanOrEqual(PHONE_PX);
    }
  });

  it('Scores is the current tab on the home page (home is the Scores page in this build; src/catalog/sports/home.ts)', () => {
    const scores = TABS[0];
    expect(isActive('/', scores.href, undefined, homeExact(scores.href))).toBe(true);
    for (const tab of TABS.slice(1)) expect(isActive('/', tab.href, undefined, homeExact(tab.href)), tab.label).toBe(false);
  });
});
