/**
 * si.com as a source of scores (src/catalog/leagues/leagues.ts READS_SBLIVE): /about and the footer name it on a build
 * some league of which takes a score from it, and never on the volleyball build, which reads no si.com page. Each build
 * is its own module graph, so each is imported fresh under its SCVAL_SPORT.
 */
import type { ReactElement } from 'react';
import { renderToStaticMarkup } from 'react-dom/server';
import { afterEach, describe, expect, it, vi } from 'vitest';

import { textOf } from '../../../support/html-text';

/** What each section of /about says of si.com on a build that reads it. */
const SAID = [
  'High School on SI (si.com)',
  'checked against si.com, cifsshome.org',
  'the others this site reads: si.com, cifsshome.org',
  'A score published from si.com carries a †',
  'vs. si.com scores',
  'Scores taken from si.com',
  'si.com’s or the school’s score',
];

async function load(sport: string) {
  vi.stubEnv('SCVAL_SPORT', sport);
  vi.resetModules();
  const { AboutPage } = await import('../../../../src/site/features/about/pages/AboutPage');
  const { buildAboutView } = await import('../../../../src/site/features/about/about-view');
  const { SOURCE_LINE } = await import('../../../../src/site/metadata/site');
  const { READS_SBLIVE } = await import('../../../../src/catalog/leagues/leagues');
  const html = renderToStaticMarkup(AboutPage() as ReactElement);
  return {
    reads: READS_SBLIVE,
    html,
    text: textOf(html).replace(/ \(opens in a new tab\)/g, '').replace(/\s+/g, ' ').replace(/ ([.,;])/g, '$1'),
    jumps: buildAboutView().jumpList.map((item) => item.id),
    footer: SOURCE_LINE,
  };
}

afterEach(() => {
  vi.unstubAllEnvs();
  vi.resetModules();
});

describe('si.com on /about and in the footer', () => {
  it('is nowhere on the volleyball build', async () => {
    const { reads, html, text, jumps, footer } = await load('volleyball');
    expect(reads).toBe(false);
    expect(text).not.toMatch(/\bsi\.com|High School on SI/i);
    expect(html).not.toMatch(/www\.si\.com|#backfills|id="backfills"/);
    expect(jumps).not.toContain('backfills');
    expect(footer).toMatch(/^Scores come from MaxPreps, club results from the NCVA on TM2Sign\./);
    // What the page says without it.
    expect(text).toContain('Data from MaxPreps; scores cross-checked against cifsshome.org.');
    expect(text).toContain('checked against cifsshome.org and each league’s own documents');
    expect(text).toContain('the school’s score is shown where there is one');
  }, 60_000);

  for (const sport of ['field-hockey', 'soccer', 'basketball']) {
    it(`is a source on the ${sport} build`, async () => {
      const { reads, html, text, jumps, footer } = await load(sport);
      expect(reads).toBe(true);
      for (const words of SAID) expect(text, words).toContain(words);
      expect(html).toContain('id="backfills"');
      expect(jumps).toContain('backfills');
      // Field hockey's build has the clubs' and the colleges' scores too, from elsewhere.
      expect(footer.startsWith(`${sport === 'field-hockey' ? 'High school scores' : 'Scores'} come from MaxPreps and SI.com.`)).toBe(true);
    }, 60_000);
  }
});
