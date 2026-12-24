/**
 * The club pages' reading aids on the volleyball build (DESIGN §46), over the committed event file:
 *
 *   - the team finder's matcher (src/site/features/club-season/follow/FindClubTeam.tsx), pure;
 *   - the followed teams' page carries the finder's section and what the finder reads off each card;
 *   - a team page counts its matches won and lost and names a one-site day's site once, in the day's strip;
 *   - a day page with several age groups links each one's matches on the page itself;
 *   - a stacked standings table ships the "Show each round" control and its rule; a table that does not stack ships neither;
 *   - the clubs list of a league build has no "Schools:" line.
 *
 * Structural: no count of the file is pinned.
 */
import { createElement } from 'react';
import { renderToStaticMarkup } from 'react-dom/server';
import { afterAll, beforeAll, describe, expect, it } from 'vitest';

import { FIND_LIMIT, matchTeams, normalizeTeamText, type FoundTeam } from '../../../../src/site/features/club-season/follow/FindClubTeam';
import { restoreBuild, stubBuild } from '../../../support/home-build';
import { renderAsync } from '../../../support/render-async';

const team = (name: string, facts: string): FoundTeam => ({
  entry: `2025-26/${normalizeTeamText(name).replace(/ /g, '')}`,
  former: [],
  name,
  href: `/clubs/x/2025-26/${normalizeTeamText(name).replace(/ /g, '')}`,
  facts,
  text: normalizeTeamText(`${name} ${facts}`),
});

describe('the team finder’s matcher', () => {
  const teams = [
    team('Vision 15 Gold', '15s · Vision'),
    team('Vision 15 Blue', '15s · Vision'),
    team('Vision 16 Gold', '16s · Vision'),
    team('Sláinte 15-NATIONAL', '15s · Sláinte'),
    team('Apex 115 Black', '14s · Apex'),
  ];

  it('finds nothing for an empty query', () => {
    expect(matchTeams(teams, '')).toEqual([]);
    expect(matchTeams(teams, '  ·  ')).toEqual([]);
  });

  it('needs every word, each at the start of a word of the name or the facts, in the page’s order', () => {
    expect(matchTeams(teams, 'vision 15').map((t) => t.name)).toEqual(['Vision 15 Gold', 'Vision 15 Blue']);
    expect(matchTeams(teams, 'gold vis').map((t) => t.name)).toEqual(['Vision 15 Gold', 'Vision 16 Gold']);
    // "15" is the 15s, not a team numbered 115.
    expect(matchTeams(teams, '15').map((t) => t.name)).not.toContain('Apex 115 Black');
    expect(matchTeams(teams, 'vision 17')).toEqual([]);
  });

  it('reads an accent and a hyphen as a reader types them', () => {
    expect(matchTeams(teams, 'slainte national').map((t) => t.name)).toEqual(['Sláinte 15-NATIONAL']);
  });

  it('lists a bounded number of results', () => {
    expect(FIND_LIMIT).toBeGreaterThan(0);
    expect(FIND_LIMIT).toBeLessThanOrEqual(40);
  });
});

describe('the club pages’ reading aids in the volleyball build', () => {
  let view: typeof import('../../../../src/site/features/club-season/league-view');
  let parts: typeof import('../../../../src/site/features/club-season/league/LeagueParts');

  beforeAll(async () => {
    stubBuild('volleyball');
    view = await import('../../../../src/site/features/club-season/league-view');
    parts = await import('../../../../src/site/features/club-season/league/LeagueParts');
  });

  afterAll(restoreBuild);

  it('gives the followed teams’ page a "Find a team" section, and each card the facts the finder reads', async () => {
    const { YourTeamsPage } = await import('../../../../src/site/features/club-season/pages/YourTeamsPage');
    const html = await renderAsync(createElement(YourTeamsPage));
    expect(html).toMatch(/<h2[^>]*>Find a team<\/h2>/);
    expect(html).toContain('id="find"');
    const cards = [...html.matchAll(/<li hidden="" data-club-card="[^"]+"[^>]*>([\s\S]*?)<\/li>/g)].map((m) => m[1]);
    expect(cards.length).toBeGreaterThan(0);
    for (const c of cards) {
      expect(c).toMatch(/<a [^>]*href="\/clubs\/[^"]+"/);
      expect(c).toContain('data-club-facts=""');
    }
    // The finder itself is a client piece, drawn only with JavaScript.
    expect(html).toMatch(/<search class="sx-js-only block">/);
  }, 120_000);

  it('counts a team’s matches won and lost, and names a one-site day’s site once', async () => {
    const { TeamSeasonPage } = await import('../../../../src/site/features/club-season/pages/TeamSeasonPage');
    const { rostersWords } = await import('../../../../src/site/features/clubs/club-view');
    let checked = 0;
    for (const p of view.teamParams().slice(0, 40)) {
      const v = view.buildTeamView(p.slug, p.season, p.team, rostersWords());
      if (!v || v.events.length !== 1) continue;
      const ev = v.events[0];
      const results = ev.days.flatMap((d) => d.matches.map((m) => m.result));
      const won = results.filter((r) => r === 'Won').length;
      const lost = results.filter((r) => r === 'Lost').length;
      if (won + lost === 0) continue;
      const html = await renderAsync(createElement(TeamSeasonPage, { slug: p.slug, season: p.season, team: p.team }));
      expect(html, p.team).toContain(`Won ${won}, lost ${lost}`);
      for (const d of ev.days) {
        const sites = new Set(d.matches.map((m) => m.site));
        const strip = html.slice(html.indexOf(`id="day-${d.day}"`));
        const head = strip.slice(0, strip.indexOf('<ul'));
        if (sites.size === 1) expect(head.replace(/&amp;/g, '&'), `${p.team} ${d.day}`).toContain(`At ${[...sites][0]}`);
        else expect(head).not.toContain('>At ');
        expect(head).toContain('Whole day');
      }
      checked += 1;
    }
    expect(checked).toBeGreaterThan(0);
  }, 120_000);

  it('links each age group’s matches of a day on the page itself', async () => {
    const dayView = await import('../../../../src/site/features/club-season/day-view');
    const { DayPage } = await import('../../../../src/site/features/club-season/pages/DayPage');
    let several = 0;
    for (const p of dayView.dayParams().slice(0, 4)) {
      const v = dayView.buildDayView(p.season, p.date)!;
      const html = renderToStaticMarkup(createElement(DayPage, { season: p.season, date: p.date }));
      for (const e of v.events) {
        if (e.ageGroups.length < 2) continue;
        several += 1;
        for (const g of e.ageGroups) {
          const id = `ag-${e.key}-${g.key}`;
          expect(html, id).toContain(`href="#${id}"`);
          expect(html.split(`id="${id}"`), id).toHaveLength(2);
        }
      }
    }
    expect(several).toBeGreaterThan(0);
  }, 120_000);

  it('ships "Show each round" with a stacked standings table, and neither the control nor its rule with one that does not stack', async () => {
    const { AgeGroupPage } = await import('../../../../src/site/features/club-season/pages/AgeGroupPage');
    let stacked = 0;
    let whole = 0;
    for (const p of view.ageGroupParams()) {
      const v = view.buildAgeGroupView(p.season, p.key, p.ageGroup)!;
      if (v.standings.length === 0) continue;
      const html = renderToStaticMarkup(createElement(AgeGroupPage, { season: p.season, keyParam: p.key, ageGroup: p.ageGroup }));
      if (v.columns.length > 3) {
        stacked += 1;
        expect(html, p.ageGroup).toContain('<input type="checkbox"/> Show each round');
        expect(html, p.ageGroup).toContain('@container tablewrap (max-width:39.99rem){.sx-tablewrap[data-stack]');
        expect(html).toContain('data-rounds=""');
        // One table, its round cells in the HTML once (DESIGN §41.3).
        expect(html.match(/<table/g)).toHaveLength(1);
      } else {
        whole += 1;
        expect(html, p.ageGroup).not.toContain('data-rounds');
        expect(html).not.toContain('Show each round');
      }
    }
    expect(stacked).toBeGreaterThan(0);
    expect(whole).toBeGreaterThanOrEqual(0);
    // The rule hides nothing until the table is stacked, and shows the rounds once the box is checked.
    expect(parts.ROUNDS_TOGGLE_CSS).toMatch(/^@container tablewrap \(max-width:39\.99rem\)\{/);
    expect(parts.ROUNDS_TOGGLE_CSS).toContain(':not(:has([data-rounds] input:checked)) td[data-r]{display:none}');
  }, 120_000);

  it('lists a league club without its schools, links the team finder and jumps to each area', async () => {
    const { default: ClubsPage } = await import('../../../../app/clubs/page');
    const html = renderToStaticMarkup(createElement(ClubsPage));
    expect(html).not.toContain('Schools: ');
    expect(html).toContain('href="/club-season/your-teams#find"');
    const nav = /<nav aria-label="Clubs by area"[^>]*>([\s\S]*?)<\/nav>/.exec(html);
    expect(nav).not.toBeNull();
    const jumps = [...nav![1].matchAll(/href="#([^"]+)"/g)].map((m) => m[1]);
    expect(jumps.length).toBeGreaterThan(1);
    for (const id of jumps) expect(html.split(`id="${id}"`), id).toHaveLength(2);
  }, 120_000);
});
