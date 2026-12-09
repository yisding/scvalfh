/**
 * The home page's pointer to the 2026 NCFH.net Awards on Stick Together (components/home/AwardsNotice.tsx): a section
 * head, like the festival notice, whose one link is off-site. The draft it replaces (app/draft/awards) is gone.
 */
import { existsSync } from 'node:fs';
import path from 'node:path';

import { createElement } from 'react';
import { renderToStaticMarkup } from 'react-dom/server';
import { describe, expect, it } from 'vitest';

import AwardsNotice, { AWARDS_URL } from '../../components/home/AwardsNotice';
import { REPO } from '../helpers';
import { textOf } from './html-text';

describe('the awards notice on /', () => {
  it('is a section head with one off-site link to the published post', () => {
    const html = renderToStaticMarkup(createElement(AwardsNotice));
    expect(html).toMatch(/^<section class="sx-section" data-first="" data-awards-notice="">/);
    expect(html).toMatch(/<h2[^>]*>2026 NCFH\.net Awards<\/h2>/);
    expect(AWARDS_URL).toBe('https://www.sticktogetherfh.com/ncfh-awards-2026/');
    expect(html.match(/<a /g)).toHaveLength(1);
    expect(html).toContain(`href="${AWARDS_URL}"`);
    expect(html).toContain('target="_blank"');
    expect(html).toContain('rel="noopener noreferrer"');
    expect(html).toMatch(/<a [^>]*class="[^"]*\bsx-action\b/);
    expect(textOf(html)).toContain('On Stick Together · Dec 8');
    expect(textOf(html)).toContain('Read the awards');
    expect(html).not.toMatch(/sx-band|bg-/);
  });

  it('replaces the draft, which is no longer a page', () => {
    expect(existsSync(path.join(REPO, 'app', 'draft'))).toBe(false);
  });
});
