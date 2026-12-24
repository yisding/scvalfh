/**
 * The home page's pointer to the 2026 NCFH.net Awards on Stick Together (src/site/features/home/AwardsNotice.tsx): a
 * section head, like the festival notice, whose one link is off-site. The site has no page of the post: /draft/awards,
 * the draft's address, redirects there (src/store/redirects/awards.ts).
 */
import { existsSync, readFileSync } from 'node:fs';
import path from 'node:path';

import { createElement } from 'react';
import { renderToStaticMarkup } from 'react-dom/server';
import { afterEach, describe, expect, it, vi } from 'vitest';

import AwardsNotice from '../../../../src/site/features/home/AwardsNotice';
import { AWARDS_DRAFT_PATH, AWARDS_URL } from '../../../../src/store/redirects/awards';
import { SPORT_IDS } from '../../../../src/catalog/sports/current';
import EventNotice from '../../../../src/site/features/home/EventNotice';
import { REPO } from '../../../support/helpers';
import { textOf } from '../../../support/html-text';

describe('the awards notice on /', () => {
  it('is a section head with one off-site link to the published post', () => {
    const html = renderToStaticMarkup(createElement(AwardsNotice));
    expect(html).toMatch(/^<section class="sx-section" data-first="" data-awards-notice="">/);
    expect(html).toMatch(/<h2[^>]*>2026 NCFH\.net Awards<\/h2>/);
    expect(AWARDS_URL).toBe('https://www.sticktogetherfh.com/ncfh-awards-2026/');
    const anchors = [...html.matchAll(/<a\s([^>]*)>/g)].map((m) => m[1]);
    expect(anchors).toHaveLength(1);
    // The one anchor's own attributes, together: the post, a new tab, no opener, the section head's action style.
    const attrs = Object.fromEntries([...anchors[0].matchAll(/([\w-]+)="([^"]*)"/g)].map((m) => [m[1], m[2]]));
    expect(attrs.href).toBe(AWARDS_URL);
    expect(attrs.target).toBe('_blank');
    expect(attrs.rel).toBe('noopener noreferrer');
    expect(attrs.class.split(' ')).toContain('sx-action');
    expect(textOf(html)).toContain('On Stick Together · Dec 8');
    expect(textOf(html)).toContain('Read the awards');
    expect(html).not.toMatch(/sx-band|bg-/);
  });

  it('alone takes the first-section spacing: the festival notices under it keep the regular spacing', () => {
    for (const event of ['festival', 'shootingstar'] as const) {
      const html = renderToStaticMarkup(createElement(EventNotice, { now: '2026-11-26T15:00:00Z', event }));
      expect(html, event).toMatch(/^<section class="sx-section"/);
      expect(html, event).not.toContain('data-first');
    }
    const css = readFileSync(path.join(REPO, 'app', 'globals.css'), 'utf8');
    expect(css).toContain('html[data-fest-over] [data-star-notice]:not([data-awards-notice] ~ *) { margin-top: 1.25rem; }');
  });

  it('replaces the draft, which is no longer a page', () => {
    expect(existsSync(path.join(REPO, 'app', 'draft'))).toBe(false);
  });

});

describe('the draft’s old address', () => {
  afterEach(() => {
    vi.unstubAllEnvs();
    vi.resetModules();
  });

  // Each sport's build as next.config.ts gives it: SCVAL_SPORT set, modules loaded fresh.
  it.each(SPORT_IDS)('%s: a temporary redirect to the post in field hockey’s build, nothing in the others', async (sport) => {
    vi.stubEnv('SCVAL_SPORT', sport);
    vi.resetModules();
    const { default: config } = await import('../../../../next.config');
    const rules = (await config.redirects!()).filter((r) => r.source === AWARDS_DRAFT_PATH);
    expect(AWARDS_DRAFT_PATH).toBe('/draft/awards');
    expect(rules).toEqual(
      sport === 'field-hockey' ? [{ source: '/draft/awards', destination: AWARDS_URL, permanent: false }] : [],
    );
  }, 120_000);
});
