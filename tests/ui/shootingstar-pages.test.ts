/**
 * The /shootingstar pages (app/shootingstar/**, DESIGN §37), rendered on the committed data: the same pages as
 * /festival's (components/festival/pages/*), with the event's own params, metadata, links, follow hooks and copy.
 * What the festival has and Shooting Star does not (finals, California teams, a stated game length) is absent, and
 * what it has and the festival does not (two sites, crossover games) is said.
 */

import type { Metadata } from 'next';
import { createElement } from 'react';
import { renderToStaticMarkup } from 'react-dom/server';
import { describe, expect, it } from 'vitest';

import StarLayout from '../../app/shootingstar/layout';
import HubPage, { generateMetadata as hubMetadata } from '../../app/shootingstar/page';
import DivisionPage, { generateMetadata as divisionMetadata, generateStaticParams as divisionParams } from '../../app/shootingstar/[division]/page';
import ClubsPage, { generateMetadata as clubsMetadata } from '../../app/shootingstar/clubs/page';
import ClubPage, { generateMetadata as clubMetadata, generateStaticParams as clubParams } from '../../app/shootingstar/clubs/[club]/page';
import SchedulePage, { generateMetadata as scheduleMetadata } from '../../app/shootingstar/schedule/page';
import TeamPage, { generateMetadata as teamMetadata, generateStaticParams as teamParams } from '../../app/shootingstar/teams/[team]/page';
import { festivalClubSlugs, festivalDivisionSlugs, festivalTeamSlugs, getFestival } from '../../lib/festival/festival';
import { stripTags } from './html-text';

const FILE = getFestival('shootingstar');
const params = <T extends Record<string, string>>(p: T) => ({ params: Promise.resolve(p) }) as never;
const render = (node: React.ReactElement) => renderToStaticMarkup(node);

const crossover = FILE.games.find((g) => g.kind === 'crossover')!;
const crossTeam = FILE.teams.find((t) => t.id === crossover.sides[0].teamId)!;
const crossDivision = FILE.divisions.find((d) => d.key === crossover.divisionKey)!;

const hub = render(createElement(HubPage));
const schedule = render(createElement(SchedulePage));
const clubs = render(createElement(ClubsPage));
const division = render(await DivisionPage(params({ division: crossDivision.slug })));
const club = render(await ClubPage(params({ club: 'relentless' })));
const team = render(await TeamPage(params({ team: crossTeam.slug })));
const PAGES = { hub, schedule, clubs, division, club, team };

describe('params', () => {
  it('prerenders every division, club and team of the event, and nothing else', () => {
    expect(divisionParams().map((p) => p.division)).toEqual(festivalDivisionSlugs('shootingstar'));
    expect(divisionParams().map((p) => p.division)).toEqual(['u12', 'u14-coed', 'u14-7v7', 'u14-11v11', 'u16', 'u19']);
    expect(clubParams().map((p) => p.club)).toEqual(festivalClubSlugs('shootingstar'));
    expect(teamParams().map((p) => p.team)).toEqual(festivalTeamSlugs('shootingstar'));
    expect(teamParams().length).toBe(FILE.teams.length);
  });
});

describe('metadata', () => {
  const all: Array<[string, Promise<Metadata> | Metadata]> = [
    ['/shootingstar', hubMetadata()],
    ['/shootingstar/schedule', scheduleMetadata()],
    ['/shootingstar/clubs', clubsMetadata()],
    [`/shootingstar/${crossDivision.slug}`, divisionMetadata(params({ division: crossDivision.slug }))],
    ['/shootingstar/clubs/relentless', clubMetadata(params({ club: 'relentless' }))],
    [`/shootingstar/teams/${crossTeam.slug}`, teamMetadata(params({ team: crossTeam.slug }))],
  ];

  it('every page: its title, an "Unofficial." description, its own canonical, and the root OG card', async () => {
    for (const [path, pending] of all) {
      const meta = await pending;
      expect(meta.title, path).toBeTruthy();
      expect(String(meta.title), path).not.toContain('National Hockey Festival');
      expect(String(meta.description), path).toMatch(/Unofficial\.$/);
      expect(String(meta.description), path).not.toMatch(/finals|California/);
      expect(meta.alternates?.canonical, path).toBe(path);
      expect(meta.openGraph?.url, path).toBe(path);
      expect(meta.openGraph?.images, path).toBeTruthy();
    }
    expect((await all[0][1]).title).toBe('Shooting Star Thanksgiving');
  });

  it('an unknown param gets a not-found title, not a throw', async () => {
    expect((await divisionMetadata(params({ division: 'nope' }))).title).toBe('Division not found');
    expect((await clubMetadata(params({ club: 'nope' }))).title).toBe('Club not found');
    expect((await teamMetadata(params({ team: 'nope' }))).title).toBe('Team not found');
  });
});

describe('every page', () => {
  it('links only within /shootingstar among the event pages, never to /festival', () => {
    for (const [name, html] of Object.entries(PAGES)) {
      expect(html, name).not.toMatch(/href="\/festival/);
      expect(html, name).toMatch(/href="\/shootingstar\/schedule"/);
    }
  });

  it('never "eliminat…" but in a team’s or club’s own name, never "undefined" or "NaN"', () => {
    for (const [name, html] of Object.entries(PAGES)) {
      const text = stripTags(html).replace(/SOMD Eliminators|somd-eliminators/g, '');
      expect(text, name).not.toMatch(/eliminat/i);
      expect(text, name).not.toMatch(/\bundefined\b|\bNaN\b/);
    }
  });

  it('claims no finals, no stated game length, no pool champion', () => {
    for (const [name, html] of Object.entries(PAGES)) {
      const text = stripTags(html);
      expect(text, name).not.toMatch(/-minute games|Saturday final|champion|shoot-out/i);
      expect(html, name).not.toContain('id="bracket"');
      expect(html, name).not.toContain('id="placement"');
    }
  });

  it('names each game’s site beside its field', () => {
    expect(schedule).toMatch(/Glover Park Field \d+/);
    expect(schedule).toMatch(/River City Field \d+/);
    expect(schedule).not.toMatch(/>Field \d+</);
  });
});

describe('the hub', () => {
  it('ships a hidden "Your teams" card for every team, keyed off the event’s own <html> stamp', () => {
    expect(hub.match(/data-fest-card="/g)?.length).toBe(FILE.teams.length);
    expect(hub).toContain('html[data-star-follow] [data-fest-empty]{display:none!important}');
    expect(hub).not.toContain('[data-fest-follow');
  });

  it('has no California section (no California club is there), and says where and when', () => {
    expect(hub).not.toContain('id="california"');
    expect(stripTags(hub)).toContain('Glen Allen and Midlothian, Va.');
    expect(stripTags(hub)).toContain('Nov 27–29');
    expect(stripTags(hub)).toContain('Performance Sport Events’ site');
  });
});

describe('crossover games', () => {
  it('are named by their two pools on the schedule and the division page, and said to count in no table', () => {
    const pools = crossover.sides.map((s) => {
      const t = FILE.teams.find((x) => x.id === s.teamId)!;
      return FILE.divisions.flatMap((d) => d.pools).find((p) => p.id === t.poolId)!.name;
    });
    expect(schedule).toContain(`${pools[0]} v ${pools[1]}`);
    expect(stripTags(division)).toMatch(/crossover games?, between two pools, counts? in neither table/);
    expect(stripTags(team)).toContain(`Crossover, ${pools[0]} v ${pools[1]}: not in the pool table`);
  });
});

describe('the layout', () => {
  it('ships the follow stylesheet keyed off data-star-follow', () => {
    const html = render(createElement(StarLayout, { children: createElement('main') } as never));
    expect(html).toContain('[data-star-follow~=');
    expect(html).not.toContain('[data-fest-follow');
  });
});

/**
 * What the copy says of the event, held against the data here (ci) and not in tests/shootingstar-file.test.ts (which
 * every refresh runs): a Sunday final, a forfeit's points or a repeat pairing must not stop the scores updating, but
 * should fail ci so the copy is fixed.
 */
describe('the event as the copy describes it', () => {
  const raw = FILE;
  it('has no placement game: "every game is a pool game"', () => {
    expect(raw.games.every((g) => g.kind !== 'placement')).toBe(true);
  });

  it('counts crossover games in no pool record: a team has played no more pool games than its pool gives it', () => {
    const size = new Map(raw.divisions.flatMap((d) => d.pools.map((p) => [p.id, p.teamIds.length] as const)));
    for (const t of raw.teams) {
      const r = t.record;
      expect(r.w + r.l + r.t, t.name).toBeLessThanOrEqual(size.get(t.poolId)! - 1);
      expect(r.pts, t.name).toBe(3 * r.w + r.t);
    }
  });

});
