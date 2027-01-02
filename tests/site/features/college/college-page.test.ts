/**
 * /college-rankings (app/college-rankings, DESIGN §83) as the server writes it from the committed file: a row a team in the
 * Overall order, no link out of a row, the parts the browser's code looks for, the ways in, and no page in another sport's
 * build or without the file. The words of a row are college-view.test.ts's.
 */

import { createElement } from 'react';
import { renderToStaticMarkup } from 'react-dom/server';
import { afterEach, describe, expect, it, vi } from 'vitest';

import CollegeRankingsRoute, { generateMetadata } from '../../../../app/college-rankings/page';
import sitemap from '../../../../app/sitemap';
import { COLLEGES, pack, unpack } from '../../../../src/site/features/college/college-view';
import { MAP_STATES, US_STATES } from '../../../../src/site/features/tournaments/rankings/us-states';
import { FOOTER_LINKS, MORE_LINKS, TOP_LINKS } from '../../../../src/site/shell/nav-links';
import { getCollegeRankings } from '../../../../src/store/college/rankings';
import { textOf } from '../../../support/html-text';

const render = (node: React.ReactElement) => renderToStaticMarkup(node);
const file = getCollegeRankings()!;
const html = render(createElement(CollegeRankingsRoute));
const rows = [...html.matchAll(/<li id="c-([^"]+)" data-c="(\d+)"([^>]*)>([^]*?)<\/details>/g)].map((m) => ({ slug: m[1]!, index: Number(m[2]), unplaced: m[3]!.includes('data-un'), html: m[4]! }));

describe('the list', () => {
  it('has a row for each team of the file: those with a place in order, then the rest', () => {
    expect(rows.map((r) => r.slug)).toEqual(file.teams.map((t) => t.slug));
    expect(rows.map((r) => r.index)).toEqual(file.teams.map((_, i) => i));
    expect(rows.filter((r) => !r.unplaced)).toHaveLength(file.counts.overall);
    for (const r of rows) expect(textOf(r.html), r.slug).toContain(file.teams[r.index]!.name);
  });

  it('opens on a team’s places overall and in its division, and last season’s', () => {
    for (const r of rows) {
      const t = file.teams[r.index]!;
      const lines = [...r.html.matchAll(/<tr data-v="(\w+)"[^>]*>([^]*?)<\/tr>/g)];
      expect(lines.map((m) => m[1]), r.slug).toEqual(['overall', t.division]);
      const [all, own] = lines.map((m) => [...m[2]!.matchAll(/<td>([^<]*)<\/td>/g)].map((c) => c[1]));
      expect(all![0], r.slug).toBe(String(t.views.overall?.rank ?? ''));
      expect(own![0], r.slug).toBe(String(t.views[t.division]?.rank ?? ''));
      expect(all![3], r.slug).toBe(String(t.last?.overall ?? ''));
      expect(own![3], r.slug).toBe(t.last?.division === t.division ? String(t.last.rank) : '');
    }
  });

  it('links a row to nothing: no college team has a page here', () => {
    for (const r of rows) expect(r.html, r.slug).not.toContain('<a ');
  });
});

describe('the browser’s contract', () => {
  it('has every part the list and the map look for, and a button a view', () => {
    for (const name of ['root', 'live', 'land', 'tabs', 'map', 'geo', 'dots', 'head', 'tools', 'find', 'state', 'cols', 'findbtn', 'list', 'rows', 'resthead', 'rest', 'waithead', 'waiting', 'none', 'noneq', 'nowhere']) {
      expect(html, name).toContain(`data-rk="${name}"`);
    }
    expect([...html.matchAll(/<button type="button" data-v="(\w+)"/g)].map((m) => m[1])).toEqual([...COLLEGES.views]);
    expect(html).toContain('data-kind="team"');
  });

  it('puts each team’s dot on the map, in a state the select lists', () => {
    expect([...html.matchAll(/<circle [^>]*data-i="(\d+)"/g)]).toHaveLength(file.teams.length);
    for (const t of file.teams) expect(US_STATES[t.state], t.slug).toBeDefined();
    expect(Object.keys(MAP_STATES).length).toBeGreaterThan(Object.keys(US_STATES).length);
    const options = [...html.matchAll(/<option value="([A-Z]{2})"/g)].map((m) => m[1]!);
    expect(new Set(options)).toEqual(new Set([...file.teams.map((t) => t.state), 'CA']));
  });

  it('packs the teams for the browser as the server reads them', () => {
    const page = unpack(JSON.parse(JSON.stringify(pack(file, US_STATES))));
    expect(page.clubs).toHaveLength(file.teams.length);
    page.clubs.forEach((c, i) => {
      const t = file.teams[i]!;
      expect(c).toMatchObject({ slug: t.slug, name: t.name, state: t.state, elo: t.elo, division: t.division });
      expect(c.views.overall).toEqual(t.views.overall);
      if (t.views[t.division]) expect(c.views[t.division]).toEqual({ ...t.views[t.division], goals: t.goals });
    });
  });
});

describe('the way in', () => {
  it('is the More sheet and the footer, not the header, and the sitemap has the page', async () => {
    for (const links of [MORE_LINKS, FOOTER_LINKS]) expect(links.filter((l) => l.href === '/college-rankings')).toEqual([{ href: '/college-rankings', label: 'College rankings' }]);
    expect(TOP_LINKS.some((l) => l.href === '/college-rankings')).toBe(false);
    expect((await sitemap()).filter((e) => e.url.endsWith('/college-rankings')).map((e) => e.lastModified)).toEqual([new Date(file.through)]);
    expect(generateMetadata().alternates?.canonical).toBe('/college-rankings');
  }, 30_000);
});

describe('a build without the page', () => {
  const STORE = '../../../../src/store/college/rankings';
  afterEach(() => {
    vi.doUnmock('../../../../src/store/college/rankings');
    vi.unstubAllEnvs();
    vi.resetModules();
  });
  const pageNow = () => import('../../../../src/site/features/college/CollegeRankingsPage');

  it('is a 404 where the store has no file, as on the Worker', async () => {
    vi.resetModules();
    vi.doMock('../../../../src/store/college/rankings', () => ({ getCollegeRankings: () => null }));
    const { CollegeRankingsPage, collegeRankingsMetadata } = await pageNow();
    expect(collegeRankingsMetadata()).toEqual({ title: 'Page not found' });
    expect(() => render(createElement(CollegeRankingsPage))).toThrow(/404/);
  });

  it.each(['soccer', 'volleyball', 'val-soccer'])('is a 404 in the %s build, which links to none', async (sport) => {
    vi.stubEnv('SCVAL_SPORT', sport);
    vi.resetModules();
    const { CollegeRankingsPage, collegeRankingsMetadata } = await pageNow();
    const { rankingEntries } = await import('../../../../src/site/shell/sitemap/tournament-entries');
    const nav = await import('../../../../src/site/shell/nav-links');
    expect((await import(STORE)).getCollegeRankings()).toBeNull();
    expect(collegeRankingsMetadata()).toEqual({ title: 'Page not found' });
    expect(() => render(createElement(CollegeRankingsPage))).toThrow(/404/);
    expect(rankingEntries()).toEqual([]);
    for (const links of [nav.MORE_LINKS, nav.FOOTER_LINKS, nav.TOP_LINKS]) expect(links.some((l) => l.href === '/college-rankings')).toBe(false);
  }, 60_000);
});
