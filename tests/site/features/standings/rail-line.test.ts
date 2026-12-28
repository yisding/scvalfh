/**
 * The labelled line in the compact tables beside other content (the Scores page's rail, a team page's): under every team
 * level on its place, as in the full table (src/site/features/standings/ladder-line.ts), never through a tie.
 */
import type { ReactElement } from 'react';
import { renderToStaticMarkup } from 'react-dom/server';
import { expect, it } from 'vitest';

import { stubCorpusSnapshot } from '../../../support/helpers';

stubCorpusSnapshot('all-2026-10-02');

/** The whole table with this caption (the rail has a top three of it too): the teams above the line, and all of them. */
function teamsAboveTheLine(html: string, caption: string): [above: number, all: number] {
  const teams = (part: string) => part.match(/<th scope="row"/g)?.length ?? 0;
  const tables = html.split('<table').filter((t) => t.includes(caption)).map((t) => t.split('</table>')[0]);
  const [whole] = tables.sort((a, b) => teams(b) - teams(a));
  return [teams(whole.split('<tr class="sx-cutline"')[0]), teams(whole)];
}

it('the Scores rail and a team page draw the line under both teams level on it', async () => {
  const { default: Scores } = await import('../../../../app/schedule/page');
  const { default: TeamPage } = await import('../../../../app/teams/[slug]/page');
  const { getDivision } = await import('../../../../src/catalog/leagues/leagues');
  const { getStandings } = await import('../../../../src/store/season/standings');
  const rows = getStandings('de-anza');
  expect(getDivision('de-anza').ladderLine?.after).toBe(3);
  expect(rows.map((r) => r.computed.place).slice(0, 5)).toEqual([1, 2, 3, 3, 5]);

  const rail = renderToStaticMarkup((await Scores()) as ReactElement);
  const teamPage = renderToStaticMarkup((await TeamPage({ params: Promise.resolve({ slug: rows[0].slug }) } as never)) as ReactElement);
  for (const html of [rail, teamPage]) expect(teamsAboveTheLine(html, 'SCVAL De Anza standings, league games only')).toEqual([4, rows.length]);
});
