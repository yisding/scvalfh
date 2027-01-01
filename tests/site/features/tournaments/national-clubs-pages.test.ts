/**
 * The national clubs (app/national-clubs, DESIGN §59, §74.1, §74.3): which team is whose (the registry's rule in a
 * division the rating reads, a file's own hand tie in any, a live event's curated clubs), one page a club with its
 * programs' and joint squads' teams on it, at /clubs for this site's own and here for the rest (§75.1), the two lists of
 * clubs and the switch between them (§75.3), the ways in (an event's Clubs tab and team pages, the navigation), no event
 * with a page for a club, no player's name on any page here, and no page in another sport's build.
 *
 * What one club's page says is club-page.test.ts; the search box is club-find.test.ts.
 */

import { readFileSync } from 'node:fs';
import path from 'node:path';

import { createElement } from 'react';
import { renderToStaticMarkup } from 'react-dom/server';
import { afterEach, describe, expect, it, vi } from 'vitest';

import ClubRoute, { generateStaticParams as clubParams } from '../../../../app/clubs/[slug]/page';
import ClubsIndexRoute from '../../../../app/clubs/page';
import NationalClubRoute, { generateMetadata as nationalMetadata, generateStaticParams as nationalParams } from '../../../../app/national-clubs/[club]/page';
import NationalIndexRoute, { generateMetadata as indexMetadata } from '../../../../app/national-clubs/page';
import sitemap from '../../../../app/sitemap';
import TournamentsRoute from '../../../../app/tournaments/page';
import { archivedTies, liveTies, nationalClubPages, nationalClubPath, type NationalTeam } from '../../../../src/domain/club-rating/national-club-teams';
import { isRatedArchiveDivision } from '../../../../src/domain/club-rating/rated-events';
import { clubDisplayName } from '../../../../src/domain/clubs/clubs-schema';
import type { LiveEdition } from '../../../../src/domain/tournaments/event-keys';
import { rootClub, tieTeam } from '../../../../src/domain/tournaments/national-club-registry';
import type { PastEdition } from '../../../../src/domain/tournaments/past-results-schema';
import { buildNationalIndex } from '../../../../src/site/features/tournaments/clubs/national-index-view';
import { FOOTER_LINKS, MORE_LINKS } from '../../../../src/site/shell/nav-links';
import { getClubs } from '../../../../src/store/clubs/clubs';
import { festivalClubOfTeam, festivalClubs, getFestival } from '../../../../src/store/tournaments/live-event-files';
import { nationalArchive } from '../../../../src/store/tournaments/national-club-archive';
import { clubPagePath, getNationalClubPage, getNationalClubPages, getNationalOnlyPages, nationalPageOfSiteClub, siteClubsOfNational, tournamentsPlayed } from '../../../../src/store/tournaments/national-club-directory';
import { getNationalClubs } from '../../../../src/store/tournaments/national-clubs';
import { liveEditions } from '../../../../src/store/tournaments/tournaments';
import { REPO } from '../../../support/helpers';
import { decodeEntities, textOf } from '../../../support/html-text';
import { festivalRoutes, params } from '../../../support/tournament-routes';

const render = (node: React.ReactElement) => renderToStaticMarkup(node);
const registry = getNationalClubs();
const pages = getNationalClubPages();
/** The clubs whose page is at /national-clubs. */
const away = getNationalOnlyPages();
const nameOf = (slug: string) => registry.clubs.find((c) => c.slug === slug)?.name ?? slug;
const index = render(createElement(NationalIndexRoute));
const californiaIndex = render(createElement(ClubsIndexRoute));
const page = async (club: string) => {
  const own = siteClubsOfNational().get(club);
  return own === undefined ? render(await NationalClubRoute(params({ club }))) : clubPage(own);
};
const clubPage = async (slug: string) => render(await ClubRoute(params({ slug })));
const linksTo = (html: string, prefix: string) => [...new Set([...html.matchAll(/ href="([^"]+)"/g)].map((m) => m[1]!).filter((h) => h.startsWith(prefix)))];

/** An archived edition built in memory: one team per division, by name, with a hand tie when one is given. */
function edition(id: string, divisions: Record<string, string>, tie: { club?: string; joint?: string[] } = {}): PastEdition {
  return {
    id,
    series: id.replace(/-\d{4}$/, ''),
    name: id,
    start: '2026-05-22',
    end: '2026-05-25',
    place: null,
    divisions: Object.entries(divisions).map(([name, team], i) => ({
      slug: `d${i}`,
      name,
      teams: [{ key: 't', name: team, club: tie.club ?? null, ...(tie.joint ? { joint: tie.joint } : {}) }],
      pools: [],
      games: [],
      placements: [],
    })),
  } as unknown as PastEdition;
}
/** Its ties, read with the archive's own, which say what club of this site a registry club is. */
const tiesOf = (e: PastEdition) =>
  archivedTies(registry, [...nationalArchive(), e]).flatMap((t) => (t.team.kind === 'archive' && t.team.edition === e ? [[t.club, t.team.division.name]] : []));

describe('which team is whose', () => {
  it('ties an archived team by its name in a division the rating reads, and in a younger one of the same event', () => {
    expect(isRatedArchiveDivision('cal-cup-2026', 'U16 Girls')).toBe(true);
    // Its 7v7 U-14 too (DESIGN §70). The rating reads neither U14 Boys nor U12; a club's page has the
    // U12 and younger teams by the same rule (DESIGN §74.1).
    expect(isRatedArchiveDivision('cal-cup-2026', 'U14 Girls')).toBe(true);
    expect(isRatedArchiveDivision('cal-cup-2026', 'U14 Boys')).toBe(false);
    expect(isRatedArchiveDivision('cal-cup-2026', 'U12 Mixed')).toBe(false);
    expect(tiesOf(edition('cal-cup-2026', { 'U16 Girls': 'RUSH', 'U14 Girls': 'RUSH', 'U14 Boys': 'RUSH', 'U12 Mixed': 'RUSH' }))).toEqual([
      ['rush', 'U16 Girls'],
      ['rush', 'U14 Girls'],
      ['rush', 'U12 Mixed'],
    ]);
    // The same name in a file the rating never reads is no one's.
    expect(tiesOf(edition('stanford-6s-2026', { 'U14 Co-Ed': 'RUSH' }))).toEqual([]);
  });

  it('ties a team its file ties by hand to a club of this site, or to a joint squad’s clubs, in any division', () => {
    // A name no registry club has: the tie is the file's.
    expect(tiesOf(edition('cal-cup-2026', { 'U14 Boys': 'Team Purple', 'U12 Mixed': 'Team Purple' }, { club: 'hayward-hawks' }))).toEqual([
      ['hayward-hawks', 'U14 Boys'],
      ['hayward-hawks', 'U12 Mixed'],
    ]);
    expect(tiesOf(edition('stanford-6s-2026', { 'U14 Co-Ed': 'Team Purple' }, { club: 'htc' }))).toEqual([['htc-ca', 'U14 Co-Ed']]);
    expect(tiesOf(edition('stanford-6s-2026', { 'U14 Co-Ed': 'Team Purple' }, { joint: ['vcrd', 'rush'] }))).toEqual([['rush-devils', 'U14 Co-Ed']]);
  });

  it('ties a live team only to a curated club: an automatic club belongs to no national club', () => {
    const e = { path: '/tournaments/x/2026' } as LiveEdition;
    const ties = liveTies(
      e,
      ['a', 'b'],
      new Map([
        ['a', 'agh'],
        ['b', 'stars'],
      ]),
      [
        { slug: 'agh', curated: true },
        { slug: 'stars', curated: false },
      ],
    );
    expect(ties.map((t) => t.club)).toEqual(['agh']);
  });

  it('agrees with every hand tie of the archive where the registry’s rule has one too', () => {
    // A disagreement is reported here, never chosen.
    const disagree: string[] = [];
    for (const e of nationalArchive()) {
      for (const d of e.divisions) {
        if (!isRatedArchiveDivision(e.id, d.name)) continue;
        for (const t of d.teams) {
          const tied = tieTeam(registry, t.name).club;
          if (tied === null) continue;
          const root = registry.clubs.find((c) => c.slug === rootClub(registry, tied))!;
          const site = siteClubsOfNational().get(root.slug);
          if (t.club !== null && site !== t.club) disagree.push(`${e.id} ${t.name}: ${t.club}, ${root.slug}`);
          if (t.joint && (root.joint?.members ?? []).map((m) => siteClubsOfNational().get(m)).sort().join() !== [...t.joint].sort().join()) disagree.push(`${e.id} ${t.name}: ${t.joint.join('+')}, ${root.slug}`);
        }
      }
    }
    expect(disagree).toEqual([]);
  });

  it('puts every hand-tied team on a page: the U8 to U12, boys’ and adult ones a rating leaves out', () => {
    const listed = new Set(pages.flatMap((p) => p.own.flatMap(({ team: t }) => (t.kind === 'archive' ? [`${t.edition.id}/${t.division.slug}/${t.teamKey}`] : []))));
    const tied = nationalArchive().flatMap((e) => e.divisions.flatMap((d) => d.teams.flatMap((t) => (t.club !== null || t.joint ? [`${e.id}/${d.slug}/${t.key}`] : []))));
    expect(tied.length).toBeGreaterThan(100);
    expect(tied.filter((k) => !listed.has(k))).toEqual([]);
  });
});

describe('the pages', () => {
  it('has one page per root club with a tied team or listed without one (§82), and none for a program', () => {
    const slugs = (nationalParams() as Array<{ club: string }>).map((p) => p.club);
    expect(slugs.length).toBeGreaterThan(150);
    expect(slugs).toEqual(away.map((p) => p.club.slug));
    expect(new Set(slugs).size).toBe(slugs.length);
    for (const c of registry.clubs.filter((x) => x.programOf)) expect(pages.map((p) => p.club.slug)).not.toContain(c.slug);
    for (const s of ['rush-devils', 'htc-fhc', 'agh', 'omega']) expect(slugs).toContain(s);
    // No page is an empty one about a name: each has a team, or is a listed club's.
    for (const p of pages) expect(p.own.length > 0 || p.club.listed, p.club.slug).toBe(true);
    expect(slugs).toEqual(expect.arrayContaining(registry.clubs.filter((c) => c.listed).map((c) => c.slug)));
  });

  it('is at /clubs for a club of this site, with nothing left at /national-clubs, and the other way for the rest', async () => {
    const own = (clubParams() as Array<{ slug: string }>).map((p) => p.slug);
    const both = pages.filter((p) => siteClubsOfNational().has(p.club.slug));
    expect(both.map((p) => p.club.slug)).toEqual(expect.arrayContaining(['rush', 'vcrd', 'htc-ca', 'sf-hawks', 'hayward-hawks']));
    expect(pages.length).toBe(away.length + both.length);
    for (const { club } of both) {
      const site = siteClubsOfNational().get(club.slug)!;
      expect(own, club.slug).toContain(site);
      expect(clubPagePath(club.slug)).toBe(`/clubs/${site}`);
      expect((await nationalMetadata(params({ club: club.slug }))).title, club.slug).toBe('Page not found');
      const route = await NationalClubRoute(params({ club: club.slug }));
      expect(() => render(route), club.slug).toThrow('404');
    }
    for (const { club } of away) expect(clubPagePath(club.slug)).toBe(nationalClubPath(club.slug));
  });

  it('has everything about one of this site’s clubs, each part with something in it one jump from the top', async () => {
    const html = await clubPage('sf-hawks');
    const row = /<nav aria-label="On this page"[^]*?<\/nav>/.exec(html)![0];
    expect(textOf(row).trim()).toBe('Next Results Players Programs Sources');
    for (const { slug } of clubParams() as Array<{ slug: string }>) {
      const h = await clubPage(slug);
      const jumps = [...(/<nav aria-label="On this page"[^]*?<\/nav>/.exec(h)?.[0] ?? '').matchAll(/href="#([^"]+)"/g)].map((m) => m[1]!);
      expect(jumps.length > 0, slug).toBe(nationalPageOfSiteClub(slug) !== undefined);
      for (const id of jumps) expect(h, `${slug} #${id}`).toContain(` id="${id}"`);
      // In the order of the page.
      const order = jumps.map((id) => h.indexOf(` id="${id}"`));
      expect(order, slug).toEqual([...order].sort((a, b) => a - b));
    }
  });

  it('calls one of this site’s clubs what /clubs does, and has its website and description from there alone (DESIGN §75.2)', () => {
    for (const [slug, site] of siteClubsOfNational()) {
      const club = registry.clubs.find((c) => c.slug === slug)!;
      expect(club.name, slug).toBe(clubDisplayName(getClubs().find((c) => c.slug === site)!));
      expect([club.website, club.description], slug).toEqual([undefined, undefined]);
    }
  });

  it('is headed with the club’s name, under a way back to its list, and counts its tournaments in its description', async () => {
    for (const slug of ['wc-eagles', 'htc-fhc', 'rush-devils']) {
      const html = await page(slug);
      expect(html).toMatch(new RegExp(`<h1[^>]*>${nameOf(slug)}</h1>`));
      expect(html.indexOf('href="/national-clubs"')).toBeLessThan(html.indexOf('<h1'));
      const editions = new Set([...getNationalClubPage(slug)!.own, ...getNationalClubPage(slug)!.squads.flatMap((s) => s.teams)].map(({ team: t }) => (t.kind === 'live' ? t.edition.path : t.edition.id)));
      const meta = await nationalMetadata(params({ club: slug }));
      expect(meta.description).toContain(`${editions.size} tournaments`);
      expect(meta.alternates?.canonical).toBe(nationalClubPath(slug));
    }
  });

  it('is there for a club the registry lists without a team, and says that none of its tournaments are (§82)', async () => {
    const none = away.filter((p) => p.own.length === 0);
    expect(none.length).toBeGreaterThan(0);
    for (const { club, squads } of none) {
      expect([club.listed, squads], club.slug).toEqual([true, []]);
      const html = await page(club.slug);
      const text = textOf(html);
      expect(text, club.slug).toContain(club.description);
      expect(html, club.slug).toContain(`href="${club.website}"`);
      expect(text, club.slug).toContain('None of this club’s tournaments are on this page yet.');
      expect(html, club.slug).not.toContain('<h2');
      const meta = await nationalMetadata(params({ club: club.slug }));
      expect([meta.title, meta.description], club.slug).toEqual([club.name, expect.not.stringContaining('0 tournaments')]);
      expect(linksTo(index, nationalClubPath(club.slug)), club.slug).toEqual([nationalClubPath(club.slug)]);
    }
  });

  it('has the tournaments of a listed club whose teams have played one', async () => {
    const team: NationalTeam = { club: 'door5', team: { kind: 'live', edition: { path: '/x' } as LiveEdition, teamId: 't' } };
    const listed = (teams: NationalTeam[]) => nationalClubPages(registry, teams).find((p) => p.club.slug === 'door5')!.own;
    expect([listed([]), listed([team])]).toEqual([[], [team]]);
    const text = textOf(await page('phoenix-hc'));
    expect(text).toContain('Cal Cup');
    expect(text).not.toContain('None of this club’s tournaments');
  });

  it('lists a program’s teams on its parent’s page, and says so', async () => {
    const omega = getNationalClubPage('omega')!;
    expect(omega.own.some((t) => t.club === 'omega-blue')).toBe(true);
    const text = textOf(await page('omega'));
    expect(text).toContain('Teams that play as Omega Blue, a program of Omega Field Hockey Club, are listed with its own.');
    expect(textOf(await page('norcal-impact'))).toContain('Teams that play as NorCal Wolves, a program of NorCal Impact, are listed with its own.');
    // The same rule, on a made-up list: a program's team is the parent's.
    const team: NationalTeam = { club: 'norcal-wolves', team: { kind: 'live', edition: { path: '/x' } as LiveEdition, teamId: 't' } };
    expect(nationalClubPages(registry, [team]).filter((p) => p.own.length > 0).map((p) => p.club.slug)).toEqual(['norcal-impact']);
  });

  it('keeps a joint squad apart from its clubs: each page has its own teams alone, and a way to the others’ (§52.2)', async () => {
    for (const [slug, name, ...clubs] of [
      ['rush-devils', 'RUSH Devils', ['rush', 'RUSH'], ['vcrd', 'VCRD']],
      ['alpha-empower', 'Alpha/Empower', ['alpha-hockey', 'Alpha Hockey'], ['empower-fha', 'Empower Field Hockey']],
    ] as const) {
      expect(tieTeam(registry, name).club).toBe(slug);
      const squad = await page(slug);
      expect(textOf(squad), slug).toContain(`A joint squad of ${clubs[0][1]} and ${clubs[1][1]} . Their own teams are on their own pages.`);
      for (const [i, [member]] of clubs.entries()) {
        expect(linksTo(squad, clubPagePath(member)), member).toEqual([clubPagePath(member)]);
        expect(getNationalClubPage(member)!.squads.map((q) => [q.squad.slug, q.teams.length])).toEqual([[slug, 0]]);
        const html = await page(member);
        expect(textOf(html), member).toContain(`Its teams with ${clubs[1 - i]![1]} play as ${name} , which has a page of its own.`);
        expect(html.split(`href="${nationalClubPath(slug)}"`), member).toHaveLength(2);
        expect(html, member).not.toContain(`#t-${slug}`);
      }
    }
  });

  it('lists a joint squad’s teams on its clubs’ pages too where the registry has the three as one', () => {
    const joined = { ...registry, clubs: registry.clubs.map((c) => (c.slug === 'alpha-empower' ? { ...c, joint: { ...c.joint!, together: true } } : c)) };
    const teams = ['alpha-empower', 'alpha-hockey', 'empower-fha'].map((club): NationalTeam => ({ club, team: { kind: 'live', edition: { path: '/x' } as LiveEdition, teamId: club } }));
    const squadsOf = (file: typeof registry) => nationalClubPages(file, teams).filter((p) => p.own.length > 0).map((p) => [p.club.slug, p.own.length, p.squads.map((q) => q.teams.map((t) => t.club))]);
    expect(squadsOf(joined)).toEqual([
      ['alpha-empower', 1, []],
      ['alpha-hockey', 1, [['alpha-empower']]],
      ['empower-fha', 1, [['alpha-empower']]],
    ]);
    expect(squadsOf(registry)).toEqual([
      ['alpha-empower', 1, []],
      ['alpha-hockey', 1, [[]]],
      ['empower-fha', 1, [[]]],
    ]);
  });

  it('keeps HTC of Connecticut and HTC CA two clubs, each with its own teams and towns', async () => {
    const [conn, cal] = [getNationalClubPage('htc-fhc')!, getNationalClubPage('htc-ca')!];
    expect([conn.club.state, conn.club.siteClub, cal.club.siteClub]).toEqual(['CT', undefined, 'htc']);
    const html = await page('htc-fhc');
    expect(html).not.toContain('href="/clubs/');
    const keys = (p: typeof conn) => p.own.map(({ team: t }) => (t.kind === 'live' ? `${t.edition.path}/${t.teamId}` : `${t.edition.id}/${t.division.slug}/${t.teamKey}`));
    expect(keys(conn).filter((k) => keys(cal).includes(k))).toEqual([]);
  });

  it('names no player on any page', async () => {
    // Every name a roster here prints: the archive's (DESIGN §45), the high school rosters' and the clubs' own.
    const names = new Set<string>();
    for (const e of nationalArchive()) for (const d of e.divisions) for (const r of d.rosters ?? []) for (const p of r.players) names.add(p.name);
    for (const file of ['rosters.json', 'jv-rosters.json', 'club-rosters.json']) {
      const rosters = JSON.parse(readFileSync(path.join(REPO, 'data/field-hockey', file), 'utf8')) as {
        teams: Array<{ players?: Array<{ firstName?: string; lastName?: string }> }>;
      };
      for (const t of rosters.teams) for (const p of t.players ?? []) names.add(`${p.firstName ?? ''} ${p.lastName ?? ''}`.trim());
    }
    const full = [...names].filter((n) => /\S+\s+\S+/.test(n)).map((n) => n.toLowerCase());
    expect(full.length).toBeGreaterThan(1000);
    const leaks: string[] = [];
    // The whole markup, so a name in an attribute counts too.
    const check = (at: string, html: string) => {
      const all = decodeEntities(html).toLowerCase();
      for (const n of full) if (all.includes(n)) leaks.push(`${at}: ${n}`);
    };
    check('index', index);
    for (const p of away) check(p.club.slug, await page(p.club.slug));
    expect(leaks).toEqual([]);
  }, 300_000);
});

describe('the two lists of clubs (DESIGN §75.3)', () => {
  const view = buildNationalIndex(away, registry.clubs, { clubs: [], of: siteClubsOfNational() });

  it('/national-clubs has each other state A to Z, then the clubs with no state, and none of California’s', () => {
    const ids = view.groups.map((g) => g.id);
    expect(ids).not.toContain('state-ca');
    expect(ids.indexOf('no-state')).toBe(view.groups.some((g) => g.id === 'no-state') ? ids.length - 1 : -1);
    const states = view.groups.filter((g) => g.id.startsWith('state-')).map((g) => g.heading);
    expect(states).toEqual([...states].sort());
    expect(states).toContain('Pennsylvania');
    expect(states).not.toContain('California');
    for (const g of view.groups) {
      const names = g.rows.map((r) => r.name.toLowerCase());
      expect(names[0]! <= names.at(-1)!, g.id).toBe(true);
    }
    expect(view.groups.find((g) => g.rows.some((r) => r.slug === 'htc-fhc'))!.heading).toBe('Connecticut');
  });

  it('together have every club once, each at its one page', () => {
    const own = (clubParams() as Array<{ slug: string }>).map((p) => `/clubs/${p.slug}`);
    const national = linksTo(index, '/national-clubs/');
    const california = [...linksTo(californiaIndex, '/clubs/'), ...linksTo(californiaIndex, '/national-clubs/')];
    expect(national.filter((h) => california.includes(h))).toEqual([]);
    expect([...national, ...california].sort()).toEqual([...own, ...away.map((p) => nationalClubPath(p.club.slug))].sort());
    expect(national).toHaveLength(view.clubs);
    // California's with no page at /clubs, on its list all the same.
    expect(linksTo(californiaIndex, '/national-clubs/').sort()).toEqual(['/national-clubs/hb-field-hockey', '/national-clubs/rush-devils', '/national-clubs/socal-whipits']);
    expect(textOf(californiaIndex)).toContain('Joint squad of RUSH and VCRD');
  });

  it('are one tab, with the same row and a switch between them in the same place', () => {
    const nav = (html: string, label: string) => new RegExp(`<nav aria-label="${label}"[^]*?</nav>`).exec(html)![0];
    for (const [html, here] of [
      [californiaIndex, '/clubs'],
      [index, '/national-clubs'],
    ] as const) {
      expect(linksTo(nav(html, 'Tournaments'), '/'), here).toEqual(['/tournaments', '/clubs', '/club-calendar']);
      const lists = nav(html, 'Clubs from');
      expect(textOf(lists).trim(), here).toBe('California National');
      expect(linksTo(lists, '/'), here).toEqual(['/clubs', '/national-clubs']);
      const current = (lists.match(/<a [^>]*>/g) ?? []).filter((a) => a.includes('aria-current="page"'));
      expect(current, here).toHaveLength(1);
      expect(current[0], here).toContain(`href="${here}"`);
      expect(html.indexOf('aria-label="Tournaments"'), here).toBeLessThan(html.indexOf('aria-label="Clubs from"'));
    }
    // The halves of California are the list's own.
    expect(index).not.toContain('data-region-scope');
    expect(californiaIndex).toContain('data-region-scope="norcal"');
  });

  it('count what they list: the tournaments a California club’s own page has', async () => {
    const text = textOf(californiaIndex);
    expect(text).toMatch(/SF Hawks San Francisco Youth Field Hockey Club San Francisco \d[^A-Z]* · \d+ tournaments/);
    for (const [slug, site] of siteClubsOfNational()) {
      if (!getNationalClubPage(slug)) continue;
      const { own, squads } = getNationalClubPage(slug)!;
      const editions = new Set([...own, ...squads.flatMap((s) => s.teams)].map(({ team: t }) => (t.kind === 'live' ? t.edition.path : t.edition.id)));
      expect(tournamentsPlayed(slug), site).toBe(editions.size);
    }
  });

  it('starts with the box, then a way to California’s list and each state', async () => {
    const box = index.indexOf('<search');
    const states = /<nav aria-label="States"[^]*?<\/nav>/.exec(index)!;
    expect(box).toBeGreaterThan(0);
    expect(box).toBeLessThan(states.index);
    expect(textOf(states[0]).trim()).toMatch(/^California /);
    expect(linksTo(states[0], '/clubs')).toEqual(['/clubs']);
    for (const g of view.groups) {
      expect(states[0], g.id).toContain(`href="#${g.id}"`);
      expect(index, g.id).toContain(`id="${g.id}"`);
    }
    expect((await indexMetadata()).description).toContain(`The ${view.clubs} clubs from outside California`);
  });
});

describe('the ways in', () => {
  it('a club’s page leads to its own list, and to no second page of its own', async () => {
    for (const { slug } of clubParams() as Array<{ slug: string }>) {
      const html = await clubPage(slug);
      const crumbs = html.slice(0, html.indexOf('<h1'));
      expect(linksTo(crumbs, '/'), slug).toEqual(['/tournaments', '/clubs']);
      const national = nationalPageOfSiteClub(slug);
      expect(linksTo(html, '/national-clubs/').filter((h) => national && h.startsWith(nationalClubPath(national.slug) + '#')), slug).toEqual([]);
      if (national) expect(linksTo(html, '/national-clubs/'), slug).not.toContain(nationalClubPath(national.slug));
    }
    const crumbsOf = async (club: string) => {
      const html = await page(club);
      return linksTo(html.slice(0, html.indexOf('<h1')), '/');
    };
    expect(await crumbsOf('wc-eagles')).toEqual(['/tournaments', '/national-clubs']);
    expect(await crumbsOf('rush-devils')).toEqual(['/tournaments', '/clubs']);
  }, 120_000);

  it('an event’s Clubs tab links each curated club’s page, opened at the event, and prints any other name plain', async () => {
    for (const e of liveEditions()) {
      const html = render(await festivalRoutes(e.festivalKey).Clubs());
      const anchor = e.path.split('/').slice(2).join('-');
      const clubs = festivalClubs(e.festivalKey);
      const roots = clubs.filter((c) => c.curated).map((c) => `${clubPagePath(rootClub(registry, c.slug))}#${anchor}`);
      const entered = new Set(getFestival(e.festivalKey).teams.map((t) => festivalClubOfTeam(e.festivalKey).get(t.id)!));
      const linked = [...linksTo(html, '/national-clubs/'), ...linksTo(html, '/clubs/')];
      expect(linked.filter((h) => !roots.includes(h)), e.path).toEqual([]);
      for (const c of clubs.filter((x) => x.curated && entered.has(x.slug))) expect(linked, `${e.path} ${c.slug}`).toContain(`${clubPagePath(rootClub(registry, c.slug))}#${anchor}`);
      const text = textOf(html);
      for (const c of clubs.filter((x) => !x.curated && entered.has(x.slug))) expect(text, `${e.path} ${c.slug}`).toContain(c.name);
    }
  });

  it('a live team’s page names its club, linked to the club’s page at the event', async () => {
    const e = liveEditions().find((x) => x.festivalKey === 'nitq/brighton')!;
    const routes = festivalRoutes(e.festivalKey);
    const html = render(await routes.Team(params({ team: 'u19-sf-hawks' })));
    expect(linksTo(html, '/clubs/')).toEqual(['/clubs/sf-hawks#nitq-brighton-2027']);
    expect(linksTo(html, '/national-clubs/')).toEqual([]);
  });

  it('no event has a page for a club, and no page links to one', async () => {
    const urls = (await sitemap()).map((e) => new URL(e.url).pathname);
    const ofEvent = /^\/tournaments\/[^/]+\/[^/]+\/clubs\/./;
    expect(urls.filter((u) => ofEvent.test(u))).toEqual([]);
    const routes = festivalRoutes('winterescape');
    const htmls = [index, await page('rush-devils'), await clubPage('sf-hawks'), render(await routes.Hub()), render(await routes.Clubs()), render(createElement(TournamentsRoute))];
    for (const html of htmls) expect(linksTo(html, '/').filter((h) => ofEvent.test(h))).toEqual([]);
  });

  it('the lists are one row of the footer and the More sheet, after Tournaments, and both in the sitemap', async () => {
    for (const links of [MORE_LINKS, FOOTER_LINKS]) {
      const i = links.findIndex((l) => l.href === '/tournaments');
      expect(i).toBeGreaterThanOrEqual(0);
      expect(links[i + 1]).toEqual({ href: '/clubs', label: 'Clubs' });
      expect(links.filter((l) => l.href === '/clubs' || l.href === '/national-clubs')).toHaveLength(1);
    }
    expect(render(createElement(TournamentsRoute))).toContain('href="/clubs"');
    const urls = (await sitemap()).map((e) => new URL(e.url).pathname);
    expect(urls).toContain('/national-clubs');
    expect(urls.filter((u) => u.startsWith('/national-clubs/')).sort()).toEqual(away.map((p) => nationalClubPath(p.club.slug)).sort());
    expect(urls).toContain('/clubs/htc');
  });
});

describe('another sport’s build', () => {
  afterEach(() => {
    vi.unstubAllEnvs();
    vi.resetModules();
  });

  it('has no national club page, reads no archive, and links to none', async () => {
    for (const sport of ['soccer', 'basketball', 'volleyball', 'val-soccer']) {
      vi.stubEnv('SCVAL_SPORT', sport);
      vi.resetModules();
      const directory = await import('../../../../src/store/tournaments/national-club-directory');
      const archive = await import('../../../../src/store/tournaments/national-club-archive');
      const club = await import('../../../../src/site/features/tournaments/clubs/NationalClubPage');
      const bar = await import('../../../../src/site/shell/nav-links');
      expect(directory.getNationalClubPages(), sport).toEqual([]);
      expect(directory.siteClubsOfNational().size, sport).toBe(0);
      expect(directory.nationalPageOfSiteClub('rush'), sport).toBeUndefined();
      expect(archive.nationalArchive(), sport).toEqual([]);
      expect(club.nationalClubStaticParams(), sport).toEqual([]);
      expect(club.nationalClubMetadata('wc-eagles'), sport).toEqual({ title: 'Page not found' });
      for (const links of [bar.MORE_LINKS, bar.FOOTER_LINKS, bar.TOP_LINKS]) expect(links.some((l) => l.href === '/national-clubs'), sport).toBe(false);
    }
  }, 120_000);
});
