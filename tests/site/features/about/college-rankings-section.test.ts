/**
 * /about#college-rankings (DESIGN §83), where /college-rankings sends a reader for its method: on field hockey's build and
 * no other, in the jump list, and in words whose numbers are the rating's own (src/ingest/college-rating/), which the site
 * cannot import. Each build is its own module graph, so each is imported fresh under its SCVAL_SPORT.
 */
import type { ReactElement } from 'react';
import { renderToStaticMarkup } from 'react-dom/server';
import { afterEach, describe, expect, it, vi } from 'vitest';

import { elementById } from '../../../../scripts/checks/lib/built-html';
import { numberWord } from '../../../../src/core/words';
import { DEFAULT_BUILD } from '../../../../src/ingest/college-rating/build';
import { COLLEGE_PARAMS } from '../../../../src/ingest/college-rating/params';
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

describe('how the college rankings are worked out', () => {
  it('is on field hockey’s build, with the rating’s own numbers', async () => {
    const { html, jumps } = await load('field-hockey');
    expect(jumps).toContain('college-rankings');
    const section = elementById(html, 'college-rankings', 'section');
    expect(section).toContain('href="/college-rankings"');
    const words = textOf(section).replace(/\s+/g, ' ');
    const cap = numberWord(COLLEGE_PARAMS.marginCap);
    expect(words).toContain(`A margin over ${cap} goals counts as ${cap}`);
    expect(words).toContain(`${COLLEGE_PARAMS.eloPerGoal} points to a goal`);
    // "starts level with where it ended the last": the whole of it is carried.
    expect(COLLEGE_PARAMS.carryover).toBe(1);
    expect(words).toContain(`as much as ${numberWord(COLLEGE_PARAMS.carryWeight)} games`);
    expect(words).toContain(`once it has played ${DEFAULT_BUILD.minGames} games`);
    expect(DEFAULT_BUILD.draws).toBe(1000);
    expect(words).toContain('working the rankings out a thousand times');
  }, 60_000);

  it('is not on the volleyball build', async () => {
    const { html, jumps } = await load('volleyball');
    expect(jumps).not.toContain('college-rankings');
    expect(html).not.toMatch(/college-rankings/);
  }, 60_000);
});
