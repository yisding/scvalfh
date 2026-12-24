/**
 * The national clubs (app/national-clubs, DESIGN §59, §74.1, §74.3): which team is whose (the registry's rule in a
 * division the rating reads, a file's own hand tie in any, a live event's curated clubs), one page a club with its
 * programs' and joint squads' teams on it, the list of clubs, the ways in (the other half of a club at /clubs, an
 * event's Clubs tab and team pages, the navigation) and out of the list, no event with a page for a club, no player's
 * name on any page, and no page in another sport's build.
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
import type { LiveEdition } from '../../../../src/domain/tournaments/event-keys';
import { rootClub, tieTeam } from '../../../../src/domain/tournaments/national-club-registry';
import type { PastEdition } from '../../../../src/domain/tournaments/past-results-schema';
import { buildNationalIndex } from '../../../../src/site/features/tournaments/clubs/national-index-view';
import { FOOTER_LINKS, MORE_LINKS } from '../../../../src/site/shell/nav-links';
import { festivalClubOfTeam, festivalClubs, getFestival } from '../../../../src/store/tournaments/live-event-files';
import { nationalArchive } from '../../../../src/store/tournaments/national-club-archive';
import { getNationalClubPage, getNationalClubPages, nationalPageOfSiteClub, siteClubsOfNational } from '../../../../src/store/tournaments/national-club-directory';
import { getNationalClubs } from '../../../../src/store/tournaments/national-clubs';
import { liveEditions } from '../../../../src/store/tournaments/tournaments';
import { REPO } from '../../../support/helpers';
import { decodeEntities, textOf } from '../../../support/html-text';
import { festivalRoutes, params } from '../../../support/tournament-routes';

const render = (node: React.ReactElement) => renderToStaticMarkup(node);
const registry = getNationalClubs();
const pages = getNationalClubPages();
const nameOf = (slug: string) => registry.clubs.find((c) => c.slug === slug)?.name ?? slug;
const index = render(createElement(NationalIndexRoute));
const page = async (club: string) => render(await NationalClubRoute(params({ club })));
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
  it('has one page per root club with a tied team, and none for a program', () => {
    const slugs = (nationalParams() as Array<{ club: string }>).map((p) => p.club);
    expect(slugs.length).toBeGreaterThan(150);
    expect(slugs).toEqual(pages.map((p) => p.club.slug));
    expect(new Set(slugs).size).toBe(slugs.length);
    for (const c of registry.clubs.filter((x) => x.programOf)) expect(slugs).not.toContain(c.slug);
    for (const s of ['rush', 'vcrd', 'rush-devils', 'htc-ca', 'htc-fhc', 'agh', 'omega']) expect(slugs).toContain(s);
    // Every page has a team, so none is an empty page about a name.
    for (const p of pages) expect(p.own.length, p.club.slug).toBeGreaterThan(0);
  });

  it('is headed with the club’s name, under a way back to the list, and counts its tournaments in its description', async () => {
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

  it('lists a program’s teams on its parent’s page, and says so', async () => {
    const omega = getNationalClubPage('omega')!;
    expect(omega.own.some((t) => t.club === 'omega-blue')).toBe(true);
    const text = textOf(await page('omega'));
    expect(text).toContain('Teams that play as Omega Blue, a program of Omega, are listed with its own.');
    expect(textOf(await page('norcal-impact'))).toContain('Teams that play as NorCal Wolves, a program of NorCal Impact, are listed with its own.');
    // The same rule, on a made-up list: a program's team is the parent's.
    const team: NationalTeam = { club: 'norcal-wolves', team: { kind: 'live', edition: { path: '/x' } as LiveEdition, teamId: 't' } };
    expect(nationalClubPages(registry, [team]).map((p) => p.club.slug)).toEqual(['norcal-impact']);
  });

  it('gives a joint squad its own page, and lists its teams on both members’ pages', async () => {
    expect(tieTeam(registry, 'Rush Devils').club).toBe('rush-devils');
    const squad = await page('rush-devils');
    expect(textOf(squad)).toContain('A joint squad of RUSH and VCRD . Its teams are listed on their pages too.');
    expect(linksTo(squad, '/national-clubs/').sort()).toEqual(['/national-clubs/rush', '/national-clubs/vcrd']);
    const squadTeams = getNationalClubPage('rush-devils')!.own.length;
    for (const [member, other] of [
      ['rush', 'VCRD'],
      ['vcrd', 'RUSH'],
    ] as const) {
      expect(getNationalClubPage(member)!.squads.map((q) => [q.squad.slug, q.teams.length])).toEqual([['rush-devils', squadTeams]]);
      const html = await page(member);
      expect(textOf(html)).toContain(`Its teams with ${other} play as RUSH Devils and are listed here too.`);
      expect(html).toContain('href="/national-clubs/rush-devils"');
    }
  });

  it('keeps HTC of Connecticut and HTC CA two clubs, each with its own teams and towns', async () => {
    const [conn, cal] = [getNationalClubPage('htc-fhc')!, getNationalClubPage('htc-ca')!];
    expect([conn.club.state, conn.club.siteClub, cal.club.siteClub]).toEqual(['CT', undefined, 'htc']);
    const html = await page('htc-fhc');
    expect(html).not.toContain('href="/clubs');
    expect(html).not.toContain('aria-label="Club"');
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
    for (const p of pages) check(p.club.slug, await page(p.club.slug));
    expect(leaks).toEqual([]);
  }, 300_000);
});

describe('the list of clubs', () => {
  const view = buildNationalIndex(pages, getNationalClubs().clubs, { clubs: [], of: new Map() });

  it('has California first, then each state A to Z, then the clubs with no state', () => {
    const ids = view.groups.map((g) => g.id);
    expect(ids[0]).toBe('california');
    expect(ids.indexOf('no-state')).toBe(pages.some((p) => !p.club.state && !p.club.california && !p.club.siteClub) ? ids.length - 1 : -1);
    const middle = view.groups.filter((g) => g.id.startsWith('state-')).map((g) => g.heading);
    expect(middle).toEqual([...middle].sort());
    expect(middle).toContain('Pennsylvania');
    for (const g of view.groups) {
      const names = g.rows.map((r) => r.name.toLowerCase());
      expect(names[0]! <= names.at(-1)!, g.id).toBe(true);
    }
  });

  it('has every club once, in its state: HTC under Connecticut and HTC CA under California', () => {
    expect(view.clubs).toBe(pages.length);
    expect(view.groups.flatMap((g) => g.rows.map((r) => r.slug)).sort()).toEqual(pages.map((p) => p.club.slug).sort());
    const groupOf = (slug: string) => view.groups.find((g) => g.rows.some((r) => r.slug === slug))!;
    expect([groupOf('htc-fhc').heading, groupOf('htc-ca').heading]).toEqual(['Connecticut', 'California']);
    // Every club with a page at /clubs is a California one.
    for (const slug of siteClubsOfNational().keys()) if (pages.some((p) => p.club.slug === slug)) expect(groupOf(slug).id, slug).toBe('california');
    const row = (slug: string) => groupOf(slug).rows.find((r) => r.slug === slug)!;
    // D-City is the Davis club: with its hometown, not among the clubs with no state.
    expect([groupOf('d-city').id, row('d-city').region]).toEqual(['california', 'Davis, Calif.']);
    expect([groupOf('rush-devils').id, row('rush-devils').note]).toEqual(['california', 'Joint squad of RUSH and VCRD']);
  });

  it('has a club of /clubs with no team at a tournament for the box to find, at its page there, and none that has a row', () => {
    const place = (slug: string, town: string) => ({ slug, name: `Club ${slug}`, town, region: 'East Bay' });
    const site = { clubs: [place('zeta', 'Davis'), place('sf-hawks', 'San Francisco'), place('alpha', 'Fremont')], of: new Map([['sf-hawks', 'sf-hawks']]) };
    const { elsewhere, groups } = buildNationalIndex(pages, getNationalClubs().clubs, site);
    expect(elsewhere).toEqual([
      { name: 'Club alpha', href: '/clubs/alpha', town: 'Fremont' },
      { name: 'Club zeta', href: '/clubs/zeta', town: 'Davis' },
    ]);
    // A club with a row is found by its town too.
    expect(groups.flatMap((g) => g.rows).find((r) => r.slug === 'sf-hawks')!.region).toMatch(/San Francisco/);
    // Over this site's own clubs: each is a row or among the others, never both.
    const rowed = new Set(siteClubsOfNational().values());
    for (const slug of (clubParams() as Array<{ slug: string }>).map((p) => p.slug)) {
      const national = nationalPageOfSiteClub(slug);
      expect(national !== undefined && pages.some((p) => p.club.slug === national.slug), slug).toBe(rowed.has(slug) && national !== undefined);
    }
  });

  it('starts with the box, then a way to each state, and links every club’s page and nothing else', async () => {
    expect(index.indexOf('<search')).toBeLessThan(index.indexOf('href="#california"'));
    for (const g of view.groups) {
      expect(index, g.id).toContain(`href="#${g.id}"`);
      expect(index, g.id).toContain(`id="${g.id}"`);
    }
    expect(linksTo(index, '/').sort()).toEqual(['/club-calendar', '/national-clubs', '/tournaments', ...pages.map((p) => nationalClubPath(p.club.slug))].sort());
    expect((await indexMetadata()).description).toContain(`The ${pages.length} clubs`);
  });
});

describe('the ways in', () => {
  it('a club of this site is one club of two pages, each leading to the other in one row of tabs', async () => {
    const slugs = (clubParams() as Array<{ slug: string }>).map((p) => p.slug);
    let both = 0;
    for (const slug of slugs) {
      const html = await clubPage(slug);
      const national = nationalPageOfSiteClub(slug);
      // Its own page alone: a joint squad's is reached from there, and no other club's is.
      expect(linksTo(html, '/national-clubs'), slug).toEqual(national ? [nationalClubPath(national.slug)] : []);
      expect(html.includes('<nav aria-label="Club"'), slug).toBe(national !== undefined);
      if (!national) continue;
      both += 1;
      const back = await page(national.slug);
      expect(linksTo(back, '/clubs'), slug).toEqual([`/clubs/${slug}`]);
      const tabs = (h: string) => textOf(/<nav aria-label="Club"[^]*?<\/nav>/.exec(h)![0]).trim();
      expect(tabs(back), slug).toBe('Tournaments Players');
      expect(tabs(html), slug).toBe(tabs(back));
    }
    expect(both).toBeGreaterThan(10);
    expect(linksTo(await clubPage('htc'), '/national-clubs')).toEqual(['/national-clubs/htc-ca']);
  }, 120_000);

  it('a club of the country alone has no Players tab and no link to /clubs', async () => {
    for (const p of pages.filter((x) => !siteClubsOfNational().has(x.club.slug)).slice(0, 25)) {
      const html = await page(p.club.slug);
      expect(linksTo(html, '/clubs'), p.club.slug).toEqual([]);
      expect(html, p.club.slug).not.toContain('<nav aria-label="Club"');
    }
  });

  it('an event’s Clubs tab links each curated club’s page, opened at the event, and prints any other name plain', async () => {
    for (const e of liveEditions()) {
      const html = render(await festivalRoutes(e.festivalKey).Clubs());
      const anchor = e.path.split('/').slice(2).join('-');
      const clubs = festivalClubs(e.festivalKey);
      const roots = clubs.filter((c) => c.curated).map((c) => `${nationalClubPath(rootClub(registry, c.slug))}#${anchor}`);
      const entered = new Set(getFestival(e.festivalKey).teams.map((t) => festivalClubOfTeam(e.festivalKey).get(t.id)!));
      const linked = linksTo(html, '/national-clubs/');
      expect(linked.filter((h) => !roots.includes(h)), e.path).toEqual([]);
      for (const c of clubs.filter((x) => x.curated && entered.has(x.slug))) expect(linked, `${e.path} ${c.slug}`).toContain(`${nationalClubPath(rootClub(registry, c.slug))}#${anchor}`);
      const text = textOf(html);
      for (const c of clubs.filter((x) => !x.curated && entered.has(x.slug))) expect(text, `${e.path} ${c.slug}`).toContain(c.name);
    }
  });

  it('a live team’s page names its club, linked to the club’s page at the event', async () => {
    const e = liveEditions().find((x) => x.festivalKey === 'nitq/brighton')!;
    const routes = festivalRoutes(e.festivalKey);
    const html = render(await routes.Team(params({ team: 'u19-sf-hawks' })));
    expect(linksTo(html, '/national-clubs/')).toEqual(['/national-clubs/sf-hawks#nitq-brighton-2027']);
  });

  it('no event has a page for a club, and no page links to one', async () => {
    const urls = (await sitemap()).map((e) => new URL(e.url).pathname);
    const ofEvent = /^\/tournaments\/[^/]+\/[^/]+\/clubs\/./;
    expect(urls.filter((u) => ofEvent.test(u))).toEqual([]);
    const routes = festivalRoutes('winterescape');
    const htmls = [index, await page('rush-devils'), await clubPage('sf-hawks'), render(await routes.Hub()), render(await routes.Clubs()), render(createElement(TournamentsRoute))];
    for (const html of htmls) expect(linksTo(html, '/').filter((h) => ofEvent.test(h))).toEqual([]);
  });

  it('is in the footer and the More sheet after Tournaments, on the tournaments’ tab row, linked from /clubs, and in the sitemap', async () => {
    for (const links of [MORE_LINKS, FOOTER_LINKS]) {
      const i = links.findIndex((l) => l.href === '/tournaments');
      expect(i).toBeGreaterThanOrEqual(0);
      expect(links[i + 1]).toEqual({ href: '/national-clubs', label: 'National clubs' });
    }
    expect(render(createElement(TournamentsRoute))).toContain('href="/national-clubs"');
    expect(render(createElement(ClubsIndexRoute))).toContain('href="/national-clubs"');
    const urls = (await sitemap()).map((e) => new URL(e.url).pathname);
    expect(urls).toContain('/national-clubs');
    expect(urls.filter((u) => u.startsWith('/national-clubs/')).sort()).toEqual(pages.map((p) => nationalClubPath(p.club.slug)).sort());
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
