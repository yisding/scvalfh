/**
 * /commits with no commitment in the file (DESIGN §21.1: "Nothing found is a real state"). The
 * committed data/commitments.json has commitments, so this file swaps in an empty one before
 * src/store/players/commits.ts loads it: the same file with `colleges` and `commitments` emptied, which still
 * passes the schema and the join. It lives apart from tests/site/features/commits/commit-view.test.ts so that file
 * keeps testing the real data.
 */

import { createElement } from 'react';
import { renderToStaticMarkup } from 'react-dom/server';
import { describe, expect, it, vi } from 'vitest';

import CommitsPage from '../../../../app/commits/page';
import { buildCommitsView } from '../../../../src/site/features/commits/commit-view';
import { buildRosterView } from '../../../../src/site/features/teams/roster-view';
import { TEAMS } from '../../../../src/catalog/teams/teams';
import { textOf } from '../../../support/html-text';

vi.mock('../../../../data/commitments.json', async (importOriginal) => {
  const real = (await importOriginal()) as { default: Record<string, unknown> };
  return { default: { ...real.default, colleges: [], commitments: [] } };
});

describe('/commits with nothing found', () => {
  const html = renderToStaticMarkup(createElement(CommitsPage));
  const text = textOf(html);

  it('says so in the view’s lede and in one plain line on the page, and leaves the regions and colleges out', () => {
    expect(buildCommitsView().regions.flatMap((r) => [...r.classes, ...r.colleges])).toEqual([]);
    // No sentence under a title (DESIGN §33): the page prints the one empty line, not the lede.
    expect(buildCommitsView().lede).toContain('No public page we found shows a commitment by a player here yet.');
    expect(html).toContain('<p class="sx-empty mt-4">No commitment found yet.</p>');
    expect(text).toContain('No commitment found yet.');
    expect(html).not.toMatch(/id="(norcal|socal)-colleges"/);
    expect(html).not.toMatch(/id="(norcal|socal)-class-/);
    // No region to switch between: the switcher and the region blocks are left out.
    expect(html).not.toContain('data-region-scope');
    expect(html).not.toContain('aria-label="Region"');
  });

  it('keeps one h1 with no level skipped, and still links how commitments are matched', () => {
    const levels = [...html.matchAll(/<h([1-6])[\s>]/g)].map((m) => Number(m[1]));
    expect(levels[0]).toBe(1);
    expect(levels.filter((l) => l === 1)).toHaveLength(1);
    for (let i = 1; i < levels.length; i++) expect(levels[i] - levels[i - 1]).toBeLessThanOrEqual(1);
    expect(html).toContain('href="/about#commits-matched"');
  });

  it('gives no roster a commitment line or its footnote', () => {
    for (const t of TEAMS) {
      const view = buildRosterView(t.slug)!;
      expect(view.hasCommitments, t.slug).toBe(false);
      expect(view.rows.every((r) => r.commitment === null), t.slug).toBe(true);
    }
  });
});
