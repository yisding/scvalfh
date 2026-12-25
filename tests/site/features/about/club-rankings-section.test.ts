/**
 * /about#club-rankings (DESIGN §78), where /rankings sends a reader for its method: on field hockey's build and no other,
 * in the jump list, and in words whose numbers are the rating's own (src/ingest/club-rating/), which the site cannot
 * import. Each build is its own module graph, so each is imported fresh under its SCVAL_SPORT.
 */
import type { ReactElement } from 'react';
import { renderToStaticMarkup } from 'react-dom/server';
import { afterEach, describe, expect, it, vi } from 'vitest';

import { numberWord } from '../../../../src/core/words';
import { DEFAULT_BUILD } from '../../../../src/ingest/club-rating/build';
import { MIN_AGES, OVERALL_AGES } from '../../../../src/ingest/club-rating/overall';
import { DEFAULT_PARAMS } from '../../../../src/ingest/club-rating/params';
import { elementById } from '../../../../scripts/checks/lib/built-html';
import { textOf } from '../../../support/html-text';

async function load(sport: string) {
  vi.stubEnv('SCVAL_SPORT', sport);
  vi.resetModules();
  const { AboutPage } = await import('../../../../src/site/features/about/pages/AboutPage');
  const { buildAboutView } = await import('../../../../src/site/features/about/about-view');
  const html = renderToStaticMarkup(AboutPage() as ReactElement);
  return { html, jumps: buildAboutView().jumpList.map((item) => item.id) };
}

afterEach(() => {
  vi.unstubAllEnvs();
  vi.resetModules();
});

describe('how the club rankings are worked out', () => {
  it('is on field hockey’s build, with the rating’s own numbers', async () => {
    const { html, jumps } = await load('field-hockey');
    expect(jumps).toContain('club-rankings');
    const section = elementById(html, 'club-rankings', 'section');
    expect(section).toContain('href="/rankings"');
    const words = textOf(section).replace(/\s+/g, ' ');
    expect(words).toContain(`A margin over ${numberWord(DEFAULT_PARAMS.cap)} goals counts as ${numberWord(DEFAULT_PARAMS.cap)}`);
    expect(words).toContain(`once it has played ${DEFAULT_PARAMS.minGames} games at the age group this season`);
    expect(words).toContain(`A club needs a rank at ${numberWord(MIN_AGES)} age groups`);
    expect(OVERALL_AGES.hs).toEqual(['u16', 'u19']);
    expect(DEFAULT_BUILD.draws).toBe(1000);
    expect(words).toContain('working the rankings out a thousand times');
    // The licence of the Canadian towns' coordinates asks for these words and the link (docs/legal.md).
    expect(words).toContain('contains information licensed under the Open Government Licence – Canada');
    expect(section).toContain('href="https://open.canada.ca/en/open-government-licence-canada"');
  }, 60_000);

  for (const sport of ['volleyball', 'soccer']) {
    it(`is not on the ${sport} build`, async () => {
      const { html, jumps } = await load(sport);
      expect(jumps).not.toContain('club-rankings');
      expect(html).not.toMatch(/club-rankings|href="\/rankings"/);
    }, 60_000);
  }
});
