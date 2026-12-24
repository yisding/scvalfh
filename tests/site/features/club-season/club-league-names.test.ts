/**
 * A club team's name is read whole on a phone (DESIGN §41.3, "A team's name is never cut").
 *
 * The 14s' season standings have eight round columns. On a 375px phone they left the team column one or two letters
 * wide and pushed the points column off the page (the page clips sideways overflow), and every other league table and
 * match row ended a long name in an ellipsis: the end of a club team's name is what tells one club's teams apart. So:
 *
 *   - a standings table with more than three round columns is marked `data-stack`, and each of its round cells
 *     carries its round's abbreviation (`data-r`): while the table is narrow the stylesheet lays each row out as the
 *     place, the name and the total on one line with the rounds under them, the abbreviation printed before each. It
 *     is the same table, in the HTML once; a table with three or fewer keeps its columns at every width;
 *   - the league's tables (`.sx-clubtable`) and match rows (`.sx-club-games`) wrap a name, and no name in them is
 *     set in a box that cuts it.
 *
 * Structural only: the markup the stylesheet's rules need and the rules themselves. What it looks like at a width is
 * checked in a browser.
 */
import { readFileSync } from 'node:fs';
import path from 'node:path';
import { createElement } from 'react';
import { renderToStaticMarkup } from 'react-dom/server';
import { afterAll, beforeAll, describe, expect, it } from 'vitest';

import { restoreBuild, stubBuild } from '../../../support/home-build';
import { REPO } from '../../../support/helpers';

const CSS = readFileSync(path.join(REPO, 'app/globals.css'), 'utf8');

/** The body of the first rule whose selector is exactly `selector`. */
function rule(selector: string): string {
  const at = CSS.indexOf(`${selector} {`);
  expect(at, `globals.css has a rule for ${selector}`).toBeGreaterThan(-1);
  return CSS.slice(at + selector.length + 2, CSS.indexOf('}', at));
}

describe('a club team’s name on a phone', () => {
  type View = typeof import('../../../../src/site/features/club-season/league-view');
  let view: View;
  const ageGroups: { path: string; html: string; columns: number; teams: number; hasScore: boolean }[] = [];
  let roundHtml = '';
  let dayHtml = '';

  beforeAll(async () => {
    stubBuild('volleyball');
    view = await import('../../../../src/site/features/club-season/league-view');
    const age = await import('../../../../src/site/features/club-season/pages/AgeGroupPage');
    const round = await import('../../../../src/site/features/club-season/pages/RoundPage');
    const day = await import('../../../../src/site/features/club-season/pages/DayPage');
    const dayView = await import('../../../../src/site/features/club-season/day-view');
    for (const p of view.ageGroupParams()) {
      const v = view.buildAgeGroupView(p.season, p.key, p.ageGroup)!;
      if (v.standings.length === 0) continue;
      ageGroups.push({
        path: `/club-season/${p.season}/${p.key}/${p.ageGroup}`,
        html: renderToStaticMarkup(createElement(age.AgeGroupPage, { season: p.season, keyParam: p.key, ageGroup: p.ageGroup })),
        columns: v.columns.length,
        teams: v.standings.length,
        hasScore: v.hasScore,
      });
    }
    const r = view.roundParams()[0];
    roundHtml = renderToStaticMarkup(createElement(round.RoundPage, { season: r.season, keyParam: r.key, ageGroup: r.ageGroup, round: r.round }));
    const d = dayView.dayParams()[0];
    dayHtml = renderToStaticMarkup(createElement(day.DayPage, { season: d.season, date: d.date }));
  }, 120_000);

  afterAll(restoreBuild);

  it('marks a standings table with more than three round columns to stack, and only that one', () => {
    expect(ageGroups.length).toBeGreaterThan(0);
    expect(ageGroups.some((a) => a.columns > 3), 'the committed file has an age group with many rounds').toBe(true);
    for (const a of ageGroups) {
      const stacked = a.columns > 3;
      const wrap = a.html.match(/<div class="sx-tablewrap"( data-stack="")?>/);
      expect(wrap, a.path).not.toBeNull();
      expect(wrap![1] !== undefined, `${a.path}: data-stack`).toBe(stacked);
      // Every round's head is marked, so the stylesheet can take it out of the stacked table's first line.
      const heads = [...a.html.matchAll(/<th scope="col" class="sx-col-round relative"><span aria-hidden="true">([^<]*)<\/span>/g)].map((m) => m[1]);
      expect(heads.length, `${a.path}: round heads`).toBe(a.columns);
      // Every round cell of a stacked table names its round, in the head's order; a table that keeps its columns names none.
      const cells = [...a.html.matchAll(/<td class="sx-num" data-r="([^"]*)">/g)].map((m) => m[1]);
      expect(cells.length, `${a.path}: round cells with data-r`).toBe(stacked ? a.columns * a.teams : 0);
      for (let i = 0; i < cells.length; i += 1) expect(cells[i], `${a.path}: cell ${i}`).toBe(heads[i % a.columns]);
      // The rounds are in the HTML once: no second copy for the phone.
      expect(a.html).not.toContain('sx-rounds');
    }
  });

  it('lays a stacked row out as a wrapping line: place, name and total, then the rounds with their abbreviations', () => {
    const narrow = CSS.match(/@container tablewrap \(max-width: 39\.99rem\) \{([\s\S]*?)\n {2}\}/);
    expect(narrow, 'the narrow table’s container query').not.toBeNull();
    const css = narrow![1];
    // Every rule inside applies to a marked table only.
    for (const line of css.split('\n').filter((l) => l.includes('{'))) expect(line.trim()).toMatch(/^\.sx-tablewrap\[data-stack\] /);
    expect(css).toMatch(/\.sx-tablewrap\[data-stack\] tr \{[^}]*display: flex;[^}]*flex-wrap: wrap;/);
    // The name takes what the total leaves, whatever the base table's `max-width: 0` says.
    expect(css).toMatch(/tr > \.sx-col-team \{[^}]*flex: 1 1 0;[^}]*max-width: none;/);
    // An empty full-width item ends the first line, and the round cells are ordered after it.
    expect(css).toMatch(/tr::after \{ content: ""; flex: 0 0 100%; \}/);
    expect(css).toMatch(/td\[data-r\] \{ order: 1;/);
    expect(css).toMatch(/td\[data-r\]::before \{ content: attr\(data-r\) "\\a0";/);
    // A round's head is clipped, never `display: none`: a screen reader keeps a column head for every cell.
    const head = css.match(/thead \.sx-col-round \{([^}]*)\}/);
    expect(head).not.toBeNull();
    expect(head![1]).toMatch(/clip-path: inset\(50%\)/);
    expect(head![1]).not.toMatch(/display:\s*none/);
    // The round's points: under the finish in the columns, in parentheses after it in the stack.
    expect(rule('.sx-roundpts')).toMatch(/display:\s*block/);
    expect(css).toMatch(/\.sx-roundpts \{ display: inline;/);
    expect(css).toMatch(/\.sx-roundpts::before \{ content: "\("; \}/);
  });

  it('wraps a name in the league’s tables and match rows, and cuts none', () => {
    expect(rule('.sx-clubtable tbody th.sx-col-team')).toMatch(/white-space:\s*normal/);
    expect(rule('.sx-club-games .sx-game-name')).toMatch(/white-space:\s*normal/);
    for (const [name, html] of [...ageGroups.map((a) => [a.path, a.html] as const), ['a round', roundHtml] as const, ['a day', dayHtml] as const]) {
      for (const table of html.match(/<table class="sx-table[^"]*"/g) ?? []) expect(table, name).toBe('<table class="sx-table sx-clubtable"');
      for (const list of html.match(/<div class="sx-gamelist[^"]*"/g) ?? []) expect(list, name).toContain('sx-club-games');
      // A team's name in a table: the block that holds it has no clipping class. (The club under it, drawn from 768px, still ends in an ellipsis.)
      for (const cell of html.match(/<th scope="row" class="sx-col-team"><span class="[^"]*"/g) ?? []) {
        expect(cell, name).not.toMatch(/text-ellipsis|overflow-hidden|whitespace-nowrap|truncate/);
      }
    }
    expect(roundHtml).toContain('<table class="sx-table sx-clubtable"');
    expect(roundHtml + dayHtml).toContain('sx-club-games');
  });

  it('wraps the sentence-long link to the club calendar on /clubs', () => {
    const page = readFileSync(path.join(REPO, 'src/site/features/clubs/pages/ClubsPage.tsx'), 'utf8');
    expect(page).toMatch(/className="sx-action whitespace-normal">\s*Club calendar: when and where/);
  });
});
