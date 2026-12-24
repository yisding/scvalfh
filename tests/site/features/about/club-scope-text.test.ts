/**
 * The club season's scope and "not affiliated" text (docs/MULTI-SPORT.md, "Club volleyball on the volleyball build",
 * item 8; DESIGN §42.4): on the volleyball build the NCVA, USA Volleyball and TM2Sign join the "Unofficial, not
 * affiliated" text, and the scope note, the site description and /about say the site also follows the club season.
 * Every other build's text stays word for word what it was, which this suite pins sport by sport (each build is its
 * own module graph, so each is imported fresh under its SCVAL_SPORT).
 */
import { readFileSync } from 'node:fs';
import path from 'node:path';

import { createElement } from 'react';
import { renderToStaticMarkup, renderToString } from 'react-dom/server';
import { afterEach, describe, expect, it, vi } from 'vitest';

import { REPO } from '../../../support/helpers';
import { textOf } from '../../../support/html-text';

const text = (html: string) => textOf(html).replace(/ \(opens in a new tab\)/g, '').replace(/\s+/g, ' ').trim();

async function load(sport: string) {
  vi.stubEnv('SCVAL_SPORT', sport);
  vi.resetModules();
  const site = await import('../../../../src/site/metadata/site');
  const prose = await import('../../../../src/site/features/about/site-prose');
  const { NotAffiliatedSection } = await import('../../../../src/site/features/about/sections/NotAffiliatedSection');
  const { buildAboutView } = await import('../../../../src/site/features/about/about-view');
  const { HAS_MAXPREPS } = await import('../../../../src/catalog/sports/current');
  const view = HAS_MAXPREPS ? buildAboutView() : null;
  return {
    site,
    // The markup a page carries (renderToString keeps the text-node markers a static render drops).
    disclaimerHtml: renderToString(createElement(prose.DisclaimerProse, {})),
    notAffiliatedHtml: view === null ? null : renderToString(createElement(NotAffiliatedSection, { disclaimer: view.disclaimer, noDocument: view.noDocument })),
    disclaimer: text(renderToStaticMarkup(createElement(prose.DisclaimerProse, {}))),
    scope: text(renderToStaticMarkup(createElement(prose.ScopeProse, {}))),
    notAffiliated:
      view === null
        ? null
        : text(renderToStaticMarkup(createElement(NotAffiliatedSection, { disclaimer: view.disclaimer, noDocument: view.noDocument }))),
  };
}

const CLUB_WORDS = /NCVA|USA Volleyball|TM2Sign|club season|Power League|clubs/;
/** Every other build's text and markup as it was before item 8, before the club season (review S6). */
const BEFORE = (
  JSON.parse(readFileSync(path.join(REPO, 'tests/fixtures/club-scope-text-before.json'), 'utf8')) as {
    builds: Record<string, { SOURCE_LINE: string; SITE_DESCRIPTION: string; SITE_SCOPE_NOTE: string; disclaimer: string; notAffiliated: string | null }>;
  }
).builds;
const HIGH_SCHOOL_SOURCE_LINE =
  'Scores come from MaxPreps and SI.com. This is an unofficial site, not affiliated with any school, league or CIF section.';

afterEach(() => {
  vi.unstubAllEnvs();
  vi.resetModules();
});

describe('the volleyball build', () => {
  it('names the NCVA, USA Volleyball and TM2Sign in every "not affiliated" text', async () => {
    const { site, disclaimer, notAffiliated } = await load('volleyball');
    expect(site.SOURCE_LINE).toBe(
      'Scores come from MaxPreps and SI.com, club results from the NCVA on TM2Sign. This is an unofficial site, not affiliated with any school, league, CIF section, the NCVA, USA Volleyball or TM2Sign.',
    );
    // One "or", before the last name (review S6).
    expect(site.SOURCE_LINE.match(/\bor\b/g)).toHaveLength(1);
    expect(disclaimer).toMatch(/, MaxPreps, SI, the NCVA, USA Volleyball or TM2Sign\. Records are computed/);
    expect(notAffiliated).toContain(
      'MaxPreps, Sports Illustrated, the Northern California Volleyball Association (NCVA), USA Volleyball and TM2Sign; none of them endorses or operates this site.',
    );
    expect(notAffiliated).toContain('On the club season pages, the NCVA’s own results and standings are the source of truth');
    // Club names appear on its pages, so the marks are the clubs' too (review S6).
    expect(notAffiliated).toContain('All team names, colors and marks belong to their respective schools and clubs.');
  });

  it('says in the scope note, the description and /about that the site also follows the club season', async () => {
    const { site, scope } = await load('volleyball');
    // The schools' part (since 2026-12-13 the whole CCS, the AAA and the independents) still ends with its opponents
    // sentence; the club season follows it.
    expect(site.SITE_SCOPE_NOTE).toMatch(
      /^Covers the CIF Central Coast Section \(.*\)[^.]*\. Other teams appear only as opponents\. The club season pages follow the NCVA’s Girls Power League: last season’s results, and this season’s once the NCVA makes them public\.$/,
    );
    // /about#sources carries the scope note (ScopeProse), so /about says it too.
    expect(scope).toBe(site.SITE_SCOPE_NOTE);
    expect(site.SITE_DESCRIPTION).toMatch(
      /independents\. Also the club season, the NCVA’s Girls Power League\. Built from MaxPreps and the NCVA’s results on TM2Sign; unofficial\.$/,
    );
    // True whatever the month (review S6): no cadence (the league is read only in its window), and nothing promised
    // "in full".
    expect(site.SITE_DESCRIPTION).not.toMatch(/twice daily|daily|hourly|in full/);
    expect(site.SITE_SCOPE_NOTE).not.toMatch(/in full/);
  });

  it('lists the bodies once each, in the order the texts name them', async () => {
    const { site } = await load('volleyball');
    expect(site.CLUB_SEASON_BODIES.map((b) => b.short)).toEqual(['the NCVA', 'USA Volleyball', 'TM2Sign']);
  });
});

describe('every other build is unchanged', () => {
  for (const sport of ['field-hockey', 'soccer', 'basketball', 'val-soccer']) {
    it(`${sport}: no club season, and its text and markup byte for byte as before the club season (review S6)`, async () => {
      const { site, disclaimerHtml, notAffiliatedHtml, disclaimer, scope, notAffiliated } = await load(sport);
      const before = BEFORE[sport];
      expect(site.CLUB_SEASON_BODIES).toEqual([]);
      expect(site.SOURCE_LINE).toBe(before.SOURCE_LINE);
      expect(site.SITE_DESCRIPTION).toBe(before.SITE_DESCRIPTION);
      expect(site.SITE_SCOPE_NOTE).toBe(before.SITE_SCOPE_NOTE);
      expect(disclaimerHtml).toBe(before.disclaimer);
      expect(notAffiliatedHtml).toBe(before.notAffiliated);
      for (const [name, value] of Object.entries({ SOURCE_LINE: site.SOURCE_LINE, description: site.SITE_DESCRIPTION, scope, disclaimer, notAffiliated })) {
        if (value !== null) expect(value, `${sport} ${name}`).not.toMatch(CLUB_WORDS);
      }
    });
  }

  it('pins the high school builds’ sources line as it always read', async () => {
    const { site } = await load('soccer');
    expect(site.SOURCE_LINE).toBe(HIGH_SCHOOL_SOURCE_LINE);
  });
});
