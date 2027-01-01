/**
 * What /about says of where a league's games come from (SourcesSection.tsx), in the builds whose leagues differ, and of
 * the updates while the season runs and once it is over (FreshnessSection.tsx).
 */
import { createElement } from 'react';
import { renderToStaticMarkup } from 'react-dom/server';
import { afterEach, describe, expect, it, vi } from 'vitest';

import { FINAL_2026_SNAPSHOT } from '../../../support/helpers';
import { textOf } from '../../../support/html-text';

afterEach(() => {
  vi.unstubAllEnvs();
  vi.resetModules();
});

/** The two sections' text in one sport's build, made at `builtAt`. */
async function sections(sport: string, builtAt = '2026-12-01T20:00:00.000Z'): Promise<{ sources: string; freshness: string }> {
  vi.stubEnv('SCVAL_SPORT', sport);
  if (sport === 'field-hockey') vi.stubEnv('SCVAL_SNAPSHOT', FINAL_2026_SNAPSHOT);
  vi.stubEnv('SCVAL_BUILD_AT', builtAt);
  vi.resetModules();
  const view = (await import('../../../../src/site/features/about/about-view')).buildAboutView();
  const { SourcesSection } = await import('../../../../src/site/features/about/sections/SourcesSection');
  const { FreshnessSection } = await import('../../../../src/site/features/about/sections/FreshnessSection');
  const text = (html: string) => textOf(html).replace(/\s+/g, ' ');
  return {
    sources: text(renderToStaticMarkup(createElement(SourcesSection, { sources: view.sources }))),
    freshness: text(renderToStaticMarkup(createElement(FreshnessSection, { freshness: view.freshness }))),
  };
}

describe('a league’s row of /about#sources', () => {
  it('says its games come from its own schedule only where this site reads that schedule', async () => {
    const { sources } = await sections('soccer');
    const copied = (league: string) => `${league} rules and every scheduled league game come from ${league}’s own documents, not from MaxPreps.`;
    expect(sources).toContain(copied('SCVAL'));
    expect(sources).not.toContain(copied('WCAL'));
    expect(sources).toContain(
      'League membership and the rules quoted under WCAL rules come from WCAL’s own documents. Its games come from MaxPreps, not from its own schedule.',
    );
  }, 60_000);

  it('names a group of independents’ own section', async () => {
    expect((await sections('soccer')).sources).toContain('The Central Coast Section rules that apply to their games');
    expect((await sections('field-hockey')).sources).toContain('The Southern Section rules that apply to their games');
  }, 60_000);
});

describe('/about#updates', () => {
  it('warns of an old stamp only until the season is over', async () => {
    const warning = 'more than 36 hours old means this site’s update may be failing';
    const over = 'The season is over, so the automatic update has stopped.';
    const during = (await sections('field-hockey', '2026-10-15T20:00:00.000Z')).freshness;
    expect([during.includes(warning), during.includes(over)]).toEqual([true, false]);
    const after = (await sections('field-hockey', '2027-01-15T20:00:00.000Z')).freshness;
    expect([after.includes(warning), after.includes(over)]).toEqual([false, true]);
  }, 60_000);
});
