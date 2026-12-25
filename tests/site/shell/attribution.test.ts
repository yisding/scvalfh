/**
 * The footer (src/site/shell/Attribution.tsx) on every page, and the long-form prose of
 * src/site/features/about/site-prose.tsx, which /about carries (DESIGN §33; docs/legal.md).
 *
 * Saying where the numbers come from on every page is not negotiable: the footer's short line names
 * both sources and says the site is unofficial. The long forms — every source and league rules
 * link, the scope note, the full not-affiliated line — are the three prose components, built from
 * the league config: this suite holds them to that config (every league and section named, a league
 * that publishes no rules said to be one "we found no published league rules" for: what we found,
 * not a claim that none exist), not to their wording.
 */
import { createElement } from 'react';
import { renderToStaticMarkup } from 'react-dom/server';
import { describe, expect, it } from 'vitest';

import Attribution from '../../../src/site/shell/Attribution';
import { DisclaimerProse, ScopeProse, SourcesProse } from '../../../src/site/features/about/site-prose';
import { DATA_CORRECTIONS_URL, SITE_SCOPE_NOTE } from '../../../src/site/metadata/site';
import { TOP_LINKS } from '../../../src/site/shell/nav-links';
import { getFetchedAt } from '../../../src/store/season/snapshot';
import { formatStamp } from '../../../src/core/dates';
import { SECTIONS } from '../../../src/catalog/leagues/config/sections';
import { LEAGUES_PROPER } from '../../../src/catalog/leagues/leagues';
import { textOf } from '../../support/html-text';

const clean = (html: string) =>
  textOf(html)
    // ExternalLink's sr-only "(opens in a new tab)" is not part of the sentence a sighted reader sees.
    .replace(/ \(opens in a new tab\)/g, '')
    .replace(/\s+/g, ' ')
    .replace(/ ([.,;:])/g, '$1')
    .trim();

describe('the footer', () => {
  const html = renderToStaticMarkup(createElement(Attribution, { snapshotAt: getFetchedAt() }));
  const text = clean(html);

  it('says where the scores come from and that the site is unofficial, on every page', () => {
    expect(html).toMatch(/^<footer\b/);
    for (const word of ['MaxPreps', 'SI.com', 'unofficial', 'not affiliated']) expect(text, word).toContain(word);
  });

  it('carries the long stamp, linked to how updates work, and the time zone', () => {
    expect(text).toContain(`Updated ${formatStamp(getFetchedAt())}. All times Pacific.`);
    expect(html).toContain(`<span class="sx-stamp"><a href="/about#updates">Updated <time dateTime="${getFetchedAt()}">`);
  });

  it('indexes the site in the header’s own words, then the clubs, their rankings, History, About and the corrections thread', () => {
    const index = /<ul class="sx-foot-index" id="site-index">([\s\S]*?)<\/ul>/.exec(html);
    expect(index, 'the site index').not.toBeNull();
    const links = [...index![1].matchAll(/<a\b[^>]*href="([^"]+)"[^>]*>([\s\S]*?)<\/a>/g)].map((m) => ({
      href: m[1],
      label: clean(m[2]),
    }));
    expect(links).toEqual([
      ...TOP_LINKS.map((l) => ({ href: l.href, label: l.label })),
      { href: '/clubs', label: 'Clubs' },
      { href: '/rankings', label: 'Club rankings' },
      { href: '/history/2025-26', label: 'History' },
      { href: '/about', label: 'About' },
      { href: DATA_CORRECTIONS_URL, label: 'Report an error' },
    ]);
  });
});

describe('the long-form prose /about carries (site-prose.tsx)', () => {
  const sources = renderToStaticMarkup(createElement(SourcesProse, {}));
  const disclaimerHtml = renderToStaticMarkup(createElement(DisclaimerProse, {}));
  const noRules = LEAGUES_PROPER.filter((l) => l.rules.orderScope === 'site');

  it('names both data sources and the cross-check, each linked', () => {
    const text = clean(sources);
    for (const name of ['MaxPreps', 'High School on SI (si.com)', 'cifsshome.org']) expect(text, name).toContain(name);
    expect(sources.match(/<a\b/g)!.length).toBeGreaterThanOrEqual(3);
  });

  it('names every league in the rules clause, and says what we did not find, never that none exist', () => {
    const text = clean(sources);
    const rules = text.slice(text.indexOf('League alignment and rules from'));
    expect(rules).not.toBe('');
    for (const league of LEAGUES_PROPER) expect(rules, league.id).toContain(league.shortName);
    // A league whose table order is this site's own publishes no rules we could find: it is named in a clause that
    // says so, with its section's rules source, and is never credited with rules of its own.
    expect(noRules.length).toBeGreaterThan(0);
    const credited = rules.slice(0, rules.indexOf(';'));
    for (const league of noRules) {
      expect(credited, league.id).not.toContain(league.shortName);
      expect(rules, league.id).toMatch(new RegExp(`\\b${league.shortName}\\b[^;]*: we found no published league rules`));
    }
    expect(text).not.toContain('no league rules are published');
  });

  it('names every league and section in the disclaimer, each CIF code unbreakable at its plain hyphen', () => {
    const text = clean(disclaimerHtml);
    expect(text).toMatch(/unofficial site, not affiliated with/);
    for (const league of LEAGUES_PROPER) expect(text, league.id).toContain(league.shortName);
    expect(SECTIONS.length).toBeGreaterThan(0);
    for (const section of SECTIONS) {
      expect(disclaimerHtml).toContain(`<span class="whitespace-nowrap">CIF-${section.shortName}</span>`);
    }
    for (const source of ['MaxPreps', 'SI']) expect(text, source).toContain(source);
  });

  it('says records are computed and may differ from official standings', () => {
    expect(clean(disclaimerHtml)).toMatch(/Records are computed from published game results and may differ from official standings/);
  });

  it('carries the scope note', () => {
    expect(clean(renderToStaticMarkup(createElement(ScopeProse, {})))).toBe(SITE_SCOPE_NOTE);
  });
});
