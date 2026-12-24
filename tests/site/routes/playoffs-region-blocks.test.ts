/**
 * app/playoffs/page.tsx puts each no-postseason league inside its own region's block. In the basketball build the
 * CCS independents are a NorCal group: inside `#socal`, which the region switch hides once JavaScript runs for a
 * NorCal reader, their card would never show. In field hockey the LA independents and the Sunset stay in `#socal`.
 */

import type { ReactElement } from 'react';
import { renderToStaticMarkup } from 'react-dom/server';
import { afterEach, describe, expect, it, vi } from 'vitest';

import { elementById } from '../../../scripts/checks/lib/copy-rules';

async function render(sport: string): Promise<string> {
  vi.stubEnv('SCVAL_SPORT', sport);
  vi.resetModules();
  const Page = (await import('../../../app/playoffs/page')).default;
  return renderToStaticMarkup(Page() as ReactElement);
}

afterEach(() => {
  vi.unstubAllEnvs();
  vi.resetModules();
});

describe('/playoffs: no-postseason leagues sit in their own region’s block', () => {
  it('basketball: the CCS independents’ card is inside #norcal, not #socal', async () => {
    const html = await render('basketball');
    const norcal = elementById(html, 'norcal', 'div');
    const socal = elementById(html, 'socal', 'div');
    expect(norcal).toMatch(/\sid="independents"/);
    expect(socal).not.toMatch(/\sid="independents"/);
    expect([...html.matchAll(/\sid="independents"/g)]).toHaveLength(1);
  }, 600_000);

  it('field hockey: the Sunset and the LA independents stay inside #socal', async () => {
    const html = await render('field-hockey');
    const norcal = elementById(html, 'norcal', 'div');
    const socal = elementById(html, 'socal', 'div');
    for (const id of ['sunset', 'independents']) {
      expect(socal, id).toMatch(new RegExp(`\\sid="${id}"`));
      expect(norcal, id).not.toMatch(new RegExp(`\\sid="${id}"`));
    }
  }, 600_000);
});
