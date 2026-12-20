/**
 * The /nitq pages (app/nitq/**, DESIGN §49), rendered on the committed data: the same pages as /festival's
 * (components/festival/pages/*), with the event's own params, metadata, links, follow hooks and copy. Its placement
 * games are crossovers, never "finals"; its rules are USA Field Hockey's indoor regulations; and SF Hawks, its one
 * California club, gets the hub's California section.
 */

import type { Metadata } from 'next';
import { createElement } from 'react';
import { renderToStaticMarkup } from 'react-dom/server';
import { describe, expect, it } from 'vitest';

import NitqLayout from '../../app/nitq/layout';
import HubPage, { generateMetadata as hubMetadata } from '../../app/nitq/page';
import DivisionPage, { generateMetadata as divisionMetadata, generateStaticParams as divisionParams } from '../../app/nitq/[division]/page';
import ClubsPage, { generateMetadata as clubsMetadata } from '../../app/nitq/clubs/page';
import ClubPage, { generateMetadata as clubMetadata, generateStaticParams as clubParams } from '../../app/nitq/clubs/[club]/page';
import SchedulePage, { generateMetadata as scheduleMetadata } from '../../app/nitq/schedule/page';
import TeamPage, { generateMetadata as teamMetadata, generateStaticParams as teamParams } from '../../app/nitq/teams/[team]/page';
import { crossoversSummary } from '../../components/festival/division-view';
import { FESTIVAL_EVENTS, festivalClubSlugs, festivalDivisionSlugs, festivalTeamSlugs, getFestival } from '../../lib/festival/festival';
import { stripTags } from './html-text';

const FILE = getFestival('nitq');
const EVENT = FESTIVAL_EVENTS.nitq;
const params = <T extends Record<string, string>>(p: T) => ({ params: Promise.resolve(p) }) as never;
const render = (node: React.ReactElement) => renderToStaticMarkup(node);

const hub = render(createElement(HubPage));
const schedule = render(createElement(SchedulePage));
const clubs = render(createElement(ClubsPage));
const division = render(await DivisionPage(params({ division: 'u16' })));
const club = render(await ClubPage(params({ club: 'san-francisco-hawks' })));
const team = render(await TeamPage(params({ team: 'u16-sf-hawks' })));
const PAGES = { hub, schedule, clubs, division, club, team };

describe('params', () => {
  it('prerenders every division, club and team of the event, and nothing else', () => {
    expect(divisionParams().map((p) => p.division)).toEqual(festivalDivisionSlugs('nitq'));
    expect(divisionParams().map((p) => p.division)).toEqual(['u16', 'u19']);
    expect(clubParams().map((p) => p.club)).toEqual(festivalClubSlugs('nitq'));
    expect(clubParams().map((p) => p.club)).toContain('san-francisco-hawks');
    expect(teamParams().map((p) => p.team)).toEqual(festivalTeamSlugs('nitq'));
    expect(teamParams().length).toBe(FILE.teams.length);
  });
});

describe('metadata', () => {
  const all: Array<[string, Promise<Metadata> | Metadata]> = [
    ['/nitq', hubMetadata()],
    ['/nitq/schedule', scheduleMetadata()],
    ['/nitq/clubs', clubsMetadata()],
    ['/nitq/u16', divisionMetadata(params({ division: 'u16' }))],
    ['/nitq/clubs/san-francisco-hawks', clubMetadata(params({ club: 'san-francisco-hawks' }))],
    ['/nitq/teams/u16-sf-hawks', teamMetadata(params({ team: 'u16-sf-hawks' }))],
  ];

  it('every page: its title, an "Unofficial." description, its own canonical, and the root OG card', async () => {
    for (const [path, pending] of all) {
      const meta = await pending;
      expect(meta.title, path).toBeTruthy();
      expect(String(meta.title), path).not.toMatch(/National Hockey Festival|Shooting Star/);
      expect(String(meta.description), path).toMatch(/Unofficial\.$/);
      expect(String(meta.description), path).not.toMatch(/finals/i);
      expect(meta.alternates?.canonical, path).toBe(path);
      expect(meta.openGraph?.url, path).toBe(path);
      expect(meta.openGraph?.images, path).toBeTruthy();
    }
    expect((await all[0][1]).title).toBe('National Indoor Tournament Qualifier');
  });

  it('an unknown param gets a not-found title, not a throw', async () => {
    expect((await divisionMetadata(params({ division: 'nope' }))).title).toBe('Division not found');
    expect((await clubMetadata(params({ club: 'nope' }))).title).toBe('Club not found');
    expect((await teamMetadata(params({ team: 'nope' }))).title).toBe('Team not found');
  });
});

describe('every page', () => {
  it('links only within /nitq among the event pages', () => {
    for (const [name, html] of Object.entries(PAGES)) {
      expect(html, name).not.toMatch(/href="\/(festival|shootingstar)/);
      expect(html, name).toMatch(/href="\/nitq\/schedule"/);
    }
  });

  it('calls the placement games crossovers, never finals, and names no champion', () => {
    for (const [name, html] of Object.entries(PAGES)) {
      const text = stripTags(html);
      // "final" is a game's status ("0 of 41 games final") and a pool's "final order"; a placement game is never one.
      expect(text, name).not.toMatch(/\bfinals\b|\bFinal:|\b(?:1st|2nd|3rd|4th) v \S+ final\b/i);
      expect(text, name).not.toMatch(/champion|eliminat/i);
      expect(text, name).not.toMatch(/\bundefined\b|\bNaN\b/);
    }
    expect(stripTags(schedule)).toContain('1st v 1st crossover');
  });

  it('prints the venue’s single site nowhere on a game row: "Field 1" alone', () => {
    const statuses = [...schedule.matchAll(/<div class="sx-game-status"><span>([^<]*)<\/span>/g)].map((x) => x[1]);
    expect(statuses.length).toBe(FILE.games.length);
    for (const s of statuses) expect(s).toMatch(/^Field \d+$/);
  });
});

describe('the hub', () => {
  it('ships a hidden "Your teams" card for every team, keyed off the event’s own <html> stamp', () => {
    expect(hub.match(/data-fest-card="/g)?.length).toBe(FILE.teams.length);
    expect(hub).toContain('html[data-nitq-follow] [data-fest-empty]{display:none!important}');
    expect(hub).not.toMatch(/\[data-(fest|star)-follow/);
  });

  it('has a California section with SF Hawks’ two teams', () => {
    expect(hub).toContain('id="california"');
    const text = stripTags(hub);
    expect(text).toContain('Northern California');
    expect(text).toContain('SF Hawks U16');
    expect(text).toContain('SF Hawks U19');
  });

  it('says what the qualifier is, where its rules come from, and that it has no live state', () => {
    const text = stripTags(hub).replace(/\s+/g, ' ');
    expect(text).toContain('12 teams of each age group at each site go to the NIT');
    expect(text).not.toContain('across all qualifiers');
    expect(text).toContain('U-16 plays Saturday, U-19 Sunday');
    expect(text).toContain('two 12.5-minute halves');
    expect(text).toContain('Tied — shoot-out');
    expect(text).toContain('only as to come or final');
    expect(hub).toContain(`href="${EVENT.rulesUrl}"`);
    expect(hub).toContain(`href="${EVENT.infoUrl}"`);
  });
});

describe('who has qualified for the NIT (DESIGN §49.7)', () => {
  it('the hub opens with each age group’s 12, pool winners first, and links USA Field Hockey’s list', () => {
    const text = stripTags(hub).replace(/\s+/g, ' ');
    expect(hub.indexOf('id="qualified"')).toBeGreaterThan(-1);
    expect(hub.indexOf('id="qualified"')).toBeLessThan(hub.indexOf('id="your-teams"'));
    expect(text).toContain('Qualified for the NIT 24 of 24 places decided');
    expect(text).toContain('each pool’s winner and the winner of each 2nd v 3rd crossover');
    expect(text).toContain('U16 12 of 12 places decided Texas Pride Red 1st in Pool A');
    expect(text).toContain('SF Hawks U19 Won 2nd v 3rd crossover, 4–1 v FDL U19 White');
    expect(hub).toContain(`href="${EVENT.qualifying!.listUrl}"`);
  });

  it('every card and team page says whether its team qualified, and how', () => {
    expect(hub.match(/data-nit-qualify="qualified"/g)?.length).toBeGreaterThanOrEqual(24);
    const california = stripTags(hub.slice(hub.indexOf('id="california"'), hub.indexOf('id="latest"'))).replace(/\s+/g, ' ');
    expect(california).toContain('Qualified for the NIT · Won 2nd v 3rd crossover');
    expect(california).toContain('Did not qualify for the NIT · 4th in Pool E');
    expect(stripTags(team).replace(/\s+/g, ' ')).toContain('NIT Did not qualify · 4th in Pool E');
  });

  it('the division page lists its own age group’s 12', () => {
    const text = stripTags(division).replace(/\s+/g, ' ');
    expect(division).toContain('href="#qualified"');
    expect(text).toContain('Qualified for the NIT 12 of 12 places decided');
    expect(text).not.toContain('SF Hawks U19');
  });
});

describe('last weekend: Collegeville', () => {
  it('the hub shows each age group’s qualified teams, its crossovers and its pool tables, after Up next', () => {
    const text = stripTags(hub).replace(/\s+/g, ' ');
    expect(hub).toContain('id="last-weekend"');
    expect(hub.indexOf('id="last-weekend"')).toBeLessThan(hub.indexOf('id="divisions"'));
    expect(text).toContain('Last weekend: Collegeville Collegeville, Pa. · Dec 12–13');
    expect(text).toContain('U-16 Girls Sat Dec 12');
    expect(text).toContain('U-19 Girls Sun Dec 13');
    expect(text.match(/Qualified for the NIT \(12\)/g)?.length).toBe(2);
    expect(text).toContain('Electric Surge Q 7–0 PA United U16 Silver Q 1st v 1st crossover · Pool A v Pool F · B1');
    expect(text).toContain('Pool tables');
    expect(hub).toContain('href="#last-weekend"');
  });
});

describe('crossovers', () => {
  it('the division page lists each pair of pools’ pairings, the mirrored 2nd v 3rd once', () => {
    const text = stripTags(division).replace(/\s+/g, ' ');
    expect(text).toContain('Pool A v Pool F: 1st v 1st, 2nd v 3rd both ways and 4th v 4th');
    expect(text).toContain('A crossover level at the end goes straight to a shoot-out.');
    expect(division).toContain('id="bracket"');
    // Level teams are not listed A–Z on the NITQ's pages (Pool A at 0-0 starts with Texas Pride Red).
    expect(text).toContain('TourneyMachine’s order among them settles nothing.');
    expect(text).not.toContain('alphabetically');
  });

  it('a team page says which crossover each place in its pool feeds, or, once named in one, that crossover', () => {
    const text = stripTags(team).replace(/\s+/g, ' ');
    // The committed data is a refresh of the live event: before TourneyMachine names SF Hawks U16 in a crossover the
    // page lists every place's crossover; after, the one it plays.
    const sf = FILE.teams.find((t) => t.slug === 'u16-sf-hawks')!;
    const named = FILE.games.find((g) => g.number.startsWith('B') && g.sides.some((x) => x.teamId === sf.id));
    if (!named) {
      expect(text).toContain('If 1st in Pool E: 1st v 1st crossover v Pool B 1st');
      expect(text).toContain('If 4th in Pool E: 4th v 4th crossover v Pool B 4th');
    } else {
      const own = named.sides.find((x) => x.teamId === sf.id)!;
      const other = named.sides.find((x) => x !== own)!;
      const place = own.source!.place;
      const ordinal = ['1st', '2nd', '3rd', '4th'][place - 1]!;
      const pairing = ['1st v 1st', '2nd v 3rd', '3rd v 2nd', '4th v 4th'][place - 1]!;
      expect(text).toMatch(
        new RegExp(`(Finished )?${ordinal} in Pool E: ${pairing} crossover v ${other.label.replace(/[.*+?^${}()|[\]\\]/g, '\\$&')}`),
      );
      expect(text).not.toContain('If 1st in Pool E');
      expect(text).toContain(`${named.number} in the crossovers`);
    }
  });

  it('crossoversSummary of no columns says only what holds for any', () => {
    expect(crossoversSummary([])).toMatch(/^No knockout bracket\./);
  });
});

describe('the layout', () => {
  it('ships the follow stylesheet keyed off data-nitq-follow', () => {
    const html = render(createElement(NitqLayout, { children: createElement('main') } as never));
    expect(html).toContain('[data-nitq-follow~=');
    expect(html).not.toMatch(/\[data-(fest|star)-follow/);
  });
});

/**
 * What the copy says of the event, held against the data here (ci) and not in tests/nitq-file.test.ts (which every
 * refresh runs): a game moved to the other day or a crossover pairing redrawn must not stop the scores updating, but
 * should fail ci so the copy is fixed.
 */
describe('the event as the copy describes it', () => {
  it('plays U-16 on Saturday and U-19 on Sunday', () => {
    const day = new Map([
      [1, '2026-12-19'],
      [2, '2026-12-20'],
    ]);
    for (const g of FILE.games) expect(g.start.slice(0, 10), `${g.divisionKey} ${g.number}`).toBe(day.get(g.divisionKey));
  });

  it('pairs pools for the crossovers by place: 1st v 1st, 2nd v 3rd both ways, 4th v 4th', () => {
    for (const g of FILE.games.filter((x) => x.kind === 'placement')) {
      const [a, b] = g.sides.map((s) => s.source!);
      expect(a.poolId, g.number).not.toBe(b.poolId);
      expect([a.place, b.place].sort().join(' v '), g.number).toMatch(/^(1 v 1|2 v 3|4 v 4)$/);
    }
  });

  it('has no crossover game between named teams of two pools (all of them are fed from places)', () => {
    expect(FILE.games.every((g) => g.kind !== 'crossover')).toBe(true);
  });
});

/** The names the pages print (ci only), as TourneyMachine and USA Field Hockey published them on 2026-12-18. */
describe('the event’s names as published on 2026-12-18', () => {
  it('is the 2026 Legacy Center Sports Complex NITQ, Dec 19–20, at the Legacy Center in Brighton, Mich.', () => {
    const t = FILE.tournament;
    expect([t.id, t.name, t.startDate, t.endDate, t.timeZone, t.utcOffset]).toEqual([
      EVENT.tournamentId,
      '2026 Legacy Center Sports Complex NITQ',
      '2026-12-19',
      '2026-12-20',
      'America/New_York',
      '-05:00',
    ]);
    expect([t.venue.name, t.venue.city, t.venue.state]).toEqual(['Legacy Center', 'Brighton', 'MI']);
    expect(stripTags(hub)).toContain('Brighton, MI');
  });

  it('has the U-16 and U-19 girls’ divisions, indoors', () => {
    expect(FILE.divisions.map((d) => [d.slug, d.name, d.short, d.format])).toEqual([
      ['u16', 'U-16 Girls', 'U16', 'Indoor'],
      ['u19', 'U-19 Girls', 'U19', 'Indoor'],
    ]);
  });

  it('lists SF Hawks in both, under San Francisco Hawks', () => {
    for (const slug of ['u16-sf-hawks', 'u19-sf-hawks'])
      expect(
        FILE.teams.some((t) => t.slug === slug),
        slug,
      ).toBe(true);
    expect(stripTags(clubs)).toContain('San Francisco Hawks');
    expect(stripTags(club)).toContain('SF Hawks U16');
  });
});
