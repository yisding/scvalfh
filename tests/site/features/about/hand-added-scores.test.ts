/**
 * What /about says of the scores added by hand: the schools' own JV pages (JvSection.tsx), named on every build that has
 * one, and a score only cifsshome.org has (CifssCrossCheckSummary.tsx), said to be shown when it is and not when it
 * is not (docs/DATA-SOURCES.md §1.2a).
 */
import { createElement } from 'react';
import { renderToStaticMarkup } from 'react-dom/server';
import { afterEach, describe, expect, it, vi } from 'vitest';

import type { CifssCrossCheck } from '../../../../src/model/run-report';
import { CifssCrossCheckSummary } from '../../../../src/site/features/about/CifssCrossCheckSummary';
import { textOf } from '../../../support/html-text';

const plain = (html: string) => textOf(html).replace(/ \(opens in a new tab\)/g, '').replace(/\s+/g, ' ').replace(/ ([.,;:])/g, '$1');

afterEach(() => {
  vi.unstubAllEnvs();
  vi.resetModules();
});

describe('the schools’ own JV pages on /about#jv', () => {
  for (const sport of ['field-hockey', 'soccer', 'basketball', 'volleyball']) {
    it(`names and links each on the ${sport} build, with what it gave`, async () => {
      vi.stubEnv('SCVAL_SPORT', sport);
      vi.resetModules();
      const { JV_SCHOOL_SITES } = await import('../../../../src/domain/levels/jv-school-sites');
      const { getJvGames, getJvSchoolSiteMerge } = await import('../../../../src/store/levels/jv');
      const { buildAboutView } = await import('../../../../src/site/features/about/about-view');
      const { JvSection } = await import('../../../../src/site/features/about/sections/JvSection');
      const { jv } = buildAboutView();
      const html = renderToStaticMarkup(createElement(JvSection, { jv }));
      const text = plain(html);
      expect(JV_SCHOOL_SITES.length).toBeGreaterThan(0);
      for (const s of JV_SCHOOL_SITES) expect(html).toContain(`href="${s.url.replace(/&/g, '&amp;')}"`);
      const { filled, added } = getJvSchoolSiteMerge();
      expect(text).toMatch(JV_SCHOOL_SITES.length === 1 ? /One school publishes/ : /schools publish/);
      expect(text).toContain(`fill ${filled.length} score${filled.length === 1 ? '' : 's'}`);
      if (added.length > 0) expect(text).toContain(`add ${added.length} game${added.length === 1 ? '' : 's'}`);
      // The count over the section and the one in its text are the games the site lists, nothing else.
      const games = `${getJvGames().length} games`;
      expect(text).toContain(`JV games ${games} `);
      expect(text).toContain(`Today there are ${games} for `);
    }, 60_000);
  }
});

describe('a score only cifsshome.org has', () => {
  const row = {
    contestId: 'c1',
    dateKey: '2026-12-22',
    label: 'Lincoln at MacDonald',
    cifss: { home: 56, away: 58 },
    cifssDateKey: '2026-12-22',
    cifssUrl: 'https://www.cifsshome.org/widget/schedule-score',
    maxprepsUrl: 'https://www.maxpreps.com/',
    note: 'MaxPreps lists the game with no score yet, so it stays unreported here.',
  };
  const cross = {
    cifssFetchedAt: '2026-12-24T14:00:00.000Z',
    compared: 1,
    agreements: 1,
    conflicts: [],
    cifssOnlyScored: [row],
    notOnMaxPreps: [],
  } as unknown as CifssCrossCheck;
  const summary = (shown: ReadonlyMap<string, string>) => plain(renderToStaticMarkup(createElement(CifssCrossCheckSummary, { cross, shown })));

  it('is said to be added by hand when the site shows it, and to be unreported when it does not', () => {
    const added = summary(new Map([['c1', '58–56']]));
    expect(added).toContain('Added here by hand, as a reported score: 58–56.');
    expect(added).not.toContain('unreported');
    expect(summary(new Map())).toContain('so it stays unreported here.');
  });

  it('is shown for field hockey’s Helix-Bonita Vista, from the ledger', async () => {
    vi.stubEnv('SCVAL_SPORT', 'field-hockey');
    vi.resetModules();
    const { buildAboutView } = await import('../../../../src/site/features/about/about-view');
    const { cifssCross, cifssShown } = buildAboutView().crossCheck;
    expect(cifssCross?.cifssOnlyScored.map((r) => cifssShown.get(r.contestId))).toEqual(['1–2']);
  }, 60_000);
});
