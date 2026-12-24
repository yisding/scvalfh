/**
 * The header row fits, for every sport a build can cover (DESIGN §33).
 *
 * The header holds three things that never shrink (the wordmark, the nav's six links, or seven in field
 * hockey's build and in the one whose home is the club season, and the team search), so whether it fits
 * is arithmetic, and this suite does it at the three widths where the row is tightest:
 *
 *   320   wordmark + the magnifier link                      inside 288px (16px gutters)
 *   768   wordmark + nav (10px link padding) + magnifier     inside 720px (24px gutters)
 *   1024  wordmark + nav (12px link padding) + search field  inside 976px (24px gutters)
 *
 * Every number the sums use is either a measured text width in the tables below or a length read
 * from the header's own rules in app/globals.css, so a CSS edit moves the sum.
 *
 * The widths were measured ONCE in Chromium (2026-11-12) against the faces the site ships, on the
 * running site: "NorCal HS" in Barlow Semi Condensed 700 at 22px and 24px; the sport label in
 * Public Sans 500 at 14px and 15px WITH its leading space (the wordmark is `white-space: pre`);
 * the nav labels in Public Sans 700 at 15px (the weight the label reserves, `.sx-weight-hold`).
 * Nothing is measured at test time. A sport or a nav label with no measured width FAILS here, so
 * adding either means measuring it.
 *
 * In the browser the basketball header (the widest wordmark) has 30.2px to spare at 768, 78.2px at
 * 1024 and 56.4px at 320.
 *
 * A seventh link does not fit those rules: volleyball's "Club season" (while the club season is its home,
 * src/catalog/sports/home.ts; DESIGN §40) is 70.59px over at 768 and 26.59px over at 1024. A row of more than six links
 * carries `data-tight` (src/site/shell/TopNav.tsx), and globals.css draws it tighter from 768 to 1279
 * (`.sx-mast-nav[data-tight]`: 5px link padding and a 12px nav margin at 768; 10px padding and an 11rem search field at
 * 1024; the normal 12px and 13rem from 1280). The last describe does those three sums for field hockey's "Tournaments"
 * (DESIGN §74.6) and for the volleyball build, with the home forced to the club season (tests/support/home-build.ts), so
 * they hold whichever way the switch stands.
 */
import { readFileSync } from 'node:fs';
import path from 'node:path';

import { afterAll, beforeAll, describe, expect, it } from 'vitest';

import { WORDMARK_SHORT, WORDMARK_TAIL } from '../../../src/site/metadata/site';
import { TOP_LINKS } from '../../../src/site/shell/nav-links';
import { BASKETBALL_BOYS_SEASON } from '../../../src/catalog/sports/basketball';
import { IS_FIELD_HOCKEY, SPORT_ID, SPORT_IDS, type SportId } from '../../../src/catalog/sports/current';
import { FIELD_HOCKEY_GIRLS_SEASON } from '../../../src/catalog/sports/field-hockey';
import { SOCCER_GIRLS_SEASON } from '../../../src/catalog/sports/soccer';
import { VOLLEYBALL_GIRLS_SEASON } from '../../../src/catalog/sports/volleyball';
import { VAL_SOCCER_GIRLS_SEASON } from '../../../src/catalog/sports/val-soccer';

import { REPO } from '../../support/helpers';
import { restoreBuild, stubBuild } from '../../support/home-build';

const CSS = readFileSync(path.join(REPO, 'app', 'globals.css'), 'utf8');

/** "NorCal HS", Barlow Semi Condensed 700: [22px (below 768), 24px (from 768)]. */
const SHORT_PX: Readonly<Record<string, readonly [number, number]>> = {
  'NorCal HS': [87.34, 95.28],
};

/** The sport label with its leading space, Public Sans 500: [14px (below 768), 15px (from 768)]. */
const TAIL_PX: Readonly<Record<string, readonly [number, number]>> = {
  'Field Hockey': [88.08, 94.38],
  'Girls Soccer': [83.53, 89.5],
  'Boys Basketball': [108.25, 115.98],
  // Measured the same way on the running volleyball build, 2026-11-14.
  'Girls Volleyball': [102.09, 109.39],
};

/** The nav labels every build has, Public Sans 700 at 15px. */
const LABEL_PX: Readonly<Record<string, number>> = {
  Scores: 49.81,
  Standings: 73.06,
  Playoffs: 59.13,
  Teams: 46.47,
  Leaders: 57.47,
  JV: 16.59,
};

/** A build's seventh link, measured the same way: "Club season" on 2026-12-06, "Tournaments" on 2026-12-24. */
const SEVENTH_PX: Readonly<Record<string, number>> = { 'Club season': 87.39, Tournaments: 93.98 };

const SEASONS = {
  'field-hockey': FIELD_HOCKEY_GIRLS_SEASON,
  soccer: SOCCER_GIRLS_SEASON,
  basketball: BASKETBALL_BOYS_SEASON,
  volleyball: VOLLEYBALL_GIRLS_SEASON,
  'val-soccer': VAL_SOCCER_GIRLS_SEASON,
} satisfies Record<SportId, unknown>;

/** The wordmark's sport label, as src/site/metadata/site.ts builds it (PROGRAM_TITLE). */
function tailOf(id: SportId): string {
  const season = SEASONS[id];
  if (id === 'field-hockey') return season.sport.name;
  const gender = `${season.gender.charAt(0).toUpperCase()}${season.gender.slice(1)}`;
  return `${gender} ${season.sport.name}`;
}

/** A length in px from a rule body: `1.25rem` → 20. */
function px(body: string, property: string): number {
  const m = new RegExp(`(?:^|[;{\\s])${property}:\\s*(-?[\\d.]+)(rem|px)`).exec(body);
  if (!m) throw new Error(`globals.css: no ${property} in "${body.trim().slice(0, 80)}"`);
  return Number(m[1]) * (m[2] === 'rem' ? 16 : 1);
}

/** The body of the first rule for `selector` at the top level of the base layer (not in a media block). */
function base(selector: string): string {
  const escaped = selector.replace(/[.*+?^${}()|[\]\\]/g, '\\$&');
  const m = new RegExp(`^  ${escaped} \\{([^}]*)\\}`, 'm').exec(CSS);
  if (!m) throw new Error(`globals.css: no base rule for ${selector}`);
  return m[1];
}

/** The body of the rule for `selector` inside the header's `@media (min-width: <rem>)` block. */
function from(minRem: number, selector: string): string {
  const start = CSS.indexOf('.sx-mast-find {');
  const at = CSS.indexOf(`@media (min-width: ${minRem}rem) {`, start);
  if (start < 0 || at < 0) throw new Error(`globals.css: no header media block at ${minRem}rem`);
  const end = CSS.indexOf('\n  }', at);
  const blockText = CSS.slice(at, end < 0 ? at + 400 : end + 4);
  const escaped = selector.replace(/[.*+?^${}()|[\]\\]/g, '\\$&');
  const m = new RegExp(`${escaped} \\{([^}]*)\\}`).exec(blockText);
  if (!m) throw new Error(`globals.css: no ${selector} rule at ${minRem}rem`);
  return m[1];
}

const GUTTER = { phone: px(base('.sx-mast-row'), 'padding-inline'), wide: px(from(48, '.sx-mast-row'), 'padding-inline') };
const TAIL_MARGIN = px(base('.sx-wordmark-tail'), 'margin-left');
const NAV_MARGIN = { at768: px(base('.sx-mast-nav'), 'margin-left'), at1024: px(from(64, '.sx-mast-nav'), 'margin-left') };
const LINK_PAD = { at768: px(base('.sx-navtop'), 'padding-inline'), at1024: px(from(64, '.sx-navtop'), 'padding-inline') };
const FIND = px(base('.sx-mast-find'), 'width') + px(base('.sx-mast-find'), 'margin-right');
const FIELD = px(base('.sx-mast-search > input'), 'width');

function wordmark(id: SportId, wide: boolean): number {
  const short = SHORT_PX[WORDMARK_SHORT];
  const tail = TAIL_PX[tailOf(id)];
  if (!short) throw new Error(`header-fit: "${WORDMARK_SHORT}" has no measured width`);
  if (!tail) throw new Error(`header-fit: the ${id} label "${tailOf(id)}" has no measured width`);
  const i = wide ? 1 : 0;
  return short[i] + TAIL_MARGIN + tail[i];
}

/** The width of a nav's labels. */
function labels(links: ReadonlyArray<{ label: string }>): number {
  return links.reduce((total, link) => {
    const w = LABEL_PX[link.label] ?? SEVENTH_PX[link.label];
    if (w === undefined) throw new Error(`header-fit: the nav label "${link.label}" has no measured width`);
    return total + w;
  }, 0);
}

/** The links every build has. */
const SIX = Object.keys(LABEL_PX).map((label) => ({ label }));

describe('the lengths the sums use are the header rules’ own', () => {
  it('sets the wordmark and the labels at the sizes that were measured', () => {
    expect(base('.sx-wordmark')).toMatch(/font-size:\s*1\.375rem/);
    expect(base('.sx-wordmark')).toMatch(/font-weight:\s*700/);
    expect(base('.sx-wordmark')).toMatch(/font-family:\s*var\(--font-num\)/);
    expect(from(48, '.sx-wordmark')).toMatch(/font-size:\s*1\.5rem/);
    expect(base('.sx-wordmark-tail')).toMatch(/font-size:\s*0\.875rem/);
    expect(base('.sx-wordmark-tail')).toMatch(/font-weight:\s*500/);
    expect(from(48, '.sx-wordmark-tail')).toMatch(/font-size:\s*0\.9375rem/);
    expect(base('.sx-navtop')).toMatch(/font-size:\s*0\.9375rem/);
    // Nothing in the row may shrink or wrap: that is what makes the sum the whole story.
    expect(base('.sx-wordmark')).toMatch(/flex:\s*none/);
    expect(base('.sx-wordmark')).toMatch(/white-space:\s*pre/);
    expect(base('.sx-mast-end')).toMatch(/flex:\s*none/);
    expect(base('.sx-navtop')).toMatch(/white-space:\s*nowrap/);
  });

  it('shows the nav from 768, and swaps the magnifier for the field at 1024', () => {
    expect(base('.sx-mast-nav')).toMatch(/display:\s*none/);
    expect(from(48, '.sx-mast-nav')).toMatch(/display:\s*block/);
    expect(base('.sx-mast-search')).toMatch(/display:\s*none/);
    expect(from(64, '.sx-mast-search')).toMatch(/display:\s*block/);
    expect(from(64, '.sx-mast-find')).toMatch(/display:\s*none/);
  });
});

describe('the measured tables cover what the header prints', () => {
  it('has a measured width for every nav link, and no stale row', () => {
    expect(TOP_LINKS.slice(0, 6).map((l) => l.label)).toEqual(Object.keys(LABEL_PX));
    expect(TOP_LINKS.slice(6).map((l) => l.label)).toEqual(IS_FIELD_HOCKEY ? ['Tournaments'] : []);
  });

  it('has a measured wordmark for every build, and this build prints one of them', () => {
    // The VAL's label is 'Girls Soccer' after its own shorter head ('VAL MS').
    for (const id of SPORT_IDS) expect(TAIL_PX[tailOf(id)], `${id}: "${tailOf(id)}"`).toBeDefined();
    expect(SHORT_PX[WORDMARK_SHORT], WORDMARK_SHORT).toBeDefined();
    expect(WORDMARK_TAIL).toBe(tailOf(SPORT_ID));
  });
});

describe('the header row of six links fits, for every sport', () => {
  it('wordmark + magnifier fit a 320px phone', () => {
    for (const id of SPORT_IDS) expect(wordmark(id, false) + FIND, id).toBeLessThanOrEqual(320 - 2 * GUTTER.phone);
  });

  it('wordmark + six links + magnifier fit at 768', () => {
    for (const id of SPORT_IDS) {
      const sum = wordmark(id, true) + NAV_MARGIN.at768 + labels(SIX) + SIX.length * 2 * LINK_PAD.at768 + FIND;
      expect(sum, id).toBeLessThanOrEqual(768 - 2 * GUTTER.wide);
    }
  });

  it('wordmark + six links + the search field fit at 1024', () => {
    for (const id of SPORT_IDS) {
      const sum = wordmark(id, true) + NAV_MARGIN.at1024 + labels(SIX) + SIX.length * 2 * LINK_PAD.at1024 + FIELD;
      expect(sum, id).toBeLessThanOrEqual(1024 - 2 * GUTTER.wide);
    }
  });
});

describe('a header of seven links fits (data-tight): field hockey’s, and volleyball’s with the club season its home', () => {
  let volleyball: ReadonlyArray<{ label: string }>;

  beforeAll(async () => {
    stubBuild('volleyball', 'club-season');
    ({ TOP_LINKS: volleyball } = await import('../../../src/site/shell/nav-links'));
  });

  afterAll(restoreBuild);

  /** Each build with seven links. */
  const rows = (): Array<{ id: SportId; links: ReadonlyArray<{ label: string }> }> => [
    { id: 'field-hockey', links: [...SIX, { label: 'Tournaments' }] },
    { id: 'volleyball', links: volleyball },
  ];

  it('prints the six measured links and "Club season", last, in volleyball’s', () => {
    expect(volleyball.map((l) => l.label)).toEqual([...Object.keys(LABEL_PX), 'Club season']);
  });

  it('marks a row of more than six links tight', () => {
    const source = readFileSync(path.join(REPO, 'src', 'site', 'shell', 'TopNav.tsx'), 'utf8');
    expect(source).toContain("data-tight={TOP_LINKS.length > 6 ? '' : undefined}");
  });

  const TIGHT_NAV = '.sx-mast-nav[data-tight]';
  const TIGHT_LINK = '.sx-mast-nav[data-tight] .sx-navtop';
  const TIGHT_FIELD = '.sx-mast-nav[data-tight] ~ .sx-mast-end .sx-mast-search > input';

  it('wordmark + seven links + magnifier fit at 768', () => {
    for (const { id, links } of rows()) {
      const sum = wordmark(id, true) + px(from(48, TIGHT_NAV), 'margin-left') + labels(links) + links.length * 2 * px(from(48, TIGHT_LINK), 'padding-inline') + FIND;
      expect(sum, id).toBeLessThanOrEqual(768 - 2 * GUTTER.wide);
    }
  });

  it('wordmark + seven links + the narrower search field fit at 1024', () => {
    for (const { id, links } of rows()) {
      const sum =
        wordmark(id, true) +
        px(from(64, TIGHT_NAV), 'margin-left') +
        labels(links) +
        links.length * 2 * px(from(64, TIGHT_LINK), 'padding-inline') +
        px(from(64, TIGHT_FIELD), 'width');
      expect(sum, id).toBeLessThanOrEqual(1024 - 2 * GUTTER.wide);
    }
  });

  it('wordmark + seven links at the normal padding + the full search field fit the 1200px row from 1280', () => {
    // The row's max-width is 75rem (`.sx-mast-row`), so from 1280 the row is 1200px less its 2rem gutters.
    expect(base('.sx-mast-row')).toMatch(/max-width:\s*75rem/);
    for (const { id, links } of rows()) {
      const sum =
        wordmark(id, true) +
        px(from(64, TIGHT_NAV), 'margin-left') +
        labels(links) +
        links.length * 2 * px(from(80, TIGHT_LINK), 'padding-inline') +
        px(from(80, TIGHT_FIELD), 'width');
      expect(sum, id).toBeLessThanOrEqual(1200 - 2 * px(from(80, '.sx-mast-row'), 'padding-inline'));
    }
  });
});
