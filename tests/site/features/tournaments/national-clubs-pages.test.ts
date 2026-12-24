/**
 * The national club pages (app/national-clubs, DESIGN §59): which team is whose (a rated archived division's team is
 * tied, an unrated one's is not, and a live event's automatic club belongs to no national club), a program's teams on
 * its parent's page, a joint squad on its own page and on each member's, the links both ways with /clubs and from the
 * event pages, the index's grouping, no player's name on any page, and no page in another sport's build.
 */

import { readFileSync } from 'node:fs';
import path from 'node:path';

import { createElement } from 'react';
import { renderToStaticMarkup } from 'react-dom/server';
import { afterEach, describe, expect, it, vi } from 'vitest';

import NationalClubRoute, { generateStaticParams as nationalParams } from '../../../../app/national-clubs/[club]/page';
import NationalIndexRoute from '../../../../app/national-clubs/page';
import ClubPage from '../../../../app/clubs/[slug]/page';
import ClubsIndexRoute from '../../../../app/clubs/page';
import sitemap from '../../../../app/sitemap';
import { MORE_LINKS } from '../../../../src/site/shell/BottomTabBar';
import { buildNationalClubView, buildNationalIndex } from '../../../../src/site/features/tournaments/clubs/national-club-view';
import { TournamentsIndexPage } from '../../../../src/site/features/tournaments/index/TournamentsPages';
import { nationalArchive } from '../../../../src/store/tournaments/national-club-archive';
import {
  getNationalClubPage,
  getNationalClubPages,
  hasNationalClubPage,
  nationalPagesOfSiteClub,
  nationalSquadsOfSiteClub,
  siteClubsOfSquad,
} from '../../../../src/store/tournaments/national-club-directory';
import {
  archivedTies,
  liveTies,
  nationalClubPages,
  type NationalTeam,
} from '../../../../src/domain/club-rating/national-club-teams';
import { getNationalClubs } from '../../../../src/store/tournaments/national-clubs';
import { rootClub, tieTeam } from '../../../../src/domain/tournaments/national-club-registry';
import { isRatedArchiveDivision } from '../../../../src/domain/club-rating/rated-events';
import type { PastEdition } from '../../../../src/domain/tournaments/past-results-schema';
import type { LiveEdition } from '../../../../src/domain/tournaments/event-keys';
import { REPO } from '../../../support/helpers';
import { stripTags } from '../../../support/html-text';
import { festivalRoutes, params } from '../../../support/tournament-routes';

const render = (node: React.ReactElement) => renderToStaticMarkup(node);
/** A page's visible text, its runs of white space one space. */
const words = (html: string) => stripTags(html).replace(/\s+/g, ' ');
const registry = getNationalClubs();
const nameOf = (slug: string) => registry.clubs.find((c) => c.slug === slug)?.name ?? slug;
const deps = { club: (s: string) => registry.clubs.find((c) => c.slug === s), hasPage: hasNationalClubPage, squadSiteClubs: siteClubsOfSquad };
const page = async (club: string) => render(await NationalClubRoute(params({ club })));

/** An archived edition built in memory: one team per division, by name. */
function edition(id: string, divisions: Record<string, string>): PastEdition {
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
      teams: [{ key: 't', name: team, club: null }],
      pools: [],
      games: [],
      placements: [],
    })),
  } as unknown as PastEdition;
}

describe('which team is whose', () => {
  it('ties an archived team only in a division the rating reads', () => {
    expect(isRatedArchiveDivision('cal-cup-2026', 'U16 Girls')).toBe(true);
    // Its 7v7 U-14 too (DESIGN §70), and no boys' or younger division.
    expect(isRatedArchiveDivision('cal-cup-2026', 'U14 Girls')).toBe(true);
    expect(isRatedArchiveDivision('cal-cup-2026', 'U14 Boys')).toBe(false);
    expect(isRatedArchiveDivision('cal-cup-2026', 'U12 Mixed')).toBe(false);
    const ties = archivedTies(registry, [edition('cal-cup-2026', { 'U16 Girls': 'RUSH', 'U14 Girls': 'RUSH', 'U14 Boys': 'RUSH', 'U12 Mixed': 'RUSH' })]);
    expect(ties.map((t) => [t.club, t.team.kind === 'archive' ? t.team.division.name : null])).toEqual([
      ['rush', 'U16 Girls'],
      ['rush', 'U14 Girls'],
    ]);
    // The same name in a file the rating never reads is no one's.
    expect(archivedTies(registry, [edition('stanford-6s-2026', { 'U14 Co-Ed': 'RUSH' })])).toEqual([]);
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

  it('agrees with every explicit tie of the archive where both exist', () => {
    // A rated division's team tied by hand to a club of /clubs (`club`, `joint`) is tied by the registry to the same
    // club (its `siteClub`) or the same joint squad (its clubs): a disagreement is reported here, never chosen.
    const pages = getNationalClubPages();
    const teams = pages.flatMap((p) => p.own);
    const disagree: string[] = [];
    for (const t of teams) {
      if (t.team.kind !== 'archive') continue;
      const row = t.team.division.teams.find((x) => x.key === (t.team as { teamKey: string }).teamKey)!;
      const club = registry.clubs.find((c) => c.slug === rootClub(registry, t.club))!;
      if (row.club !== null && club.siteClub !== undefined && club.siteClub !== row.club) disagree.push(`${t.team.edition.id} ${row.name}`);
      if (row.joint && JSON.stringify([...siteClubsOfSquad(club.slug)].sort()) !== JSON.stringify([...row.joint].sort())) {
        disagree.push(`${t.team.edition.id} ${row.name}`);
      }
    }
    expect(disagree).toEqual([]);
  });
});

describe('the pages', () => {
  it('has one page per root club with a tied team, and none for a program', () => {
    const slugs = (nationalParams() as Array<{ club: string }>).map((p) => p.club);
    expect(slugs.length).toBeGreaterThan(150);
    expect(slugs).toEqual(getNationalClubPages().map((p) => p.club.slug));
    for (const c of registry.clubs.filter((x) => x.programOf)) expect(slugs).not.toContain(c.slug);
    for (const s of ['rush', 'vcrd', 'rush-devils', 'htc-ca', 'htc-fhc', 'agh', 'omega']) expect(slugs).toContain(s);
  });

  it('folds a program’s teams into its parent’s page, under the program’s name', async () => {
    const omega = getNationalClubPage('omega')!;
    expect(omega.own.some((t) => t.club === 'omega-blue')).toBe(true);
    const view = buildNationalClubView(omega, deps);
    expect(view.programs).toEqual(['Omega Blue']);
    expect(view.seasons.flatMap((s) => s.editions.flatMap((e) => e.teams)).some((r) => r.program === 'Omega Blue')).toBe(true);
    expect(words(await page('omega'))).toContain('Program: Omega Blue');
    // The same rule, on a made-up list: a program's team is the parent's.
    const team: NationalTeam = { club: 'norcal-wolves', team: { kind: 'live', edition: { path: '/x' } as LiveEdition, teamId: 't' } };
    const pages = nationalClubPages(registry, [team]);
    expect(pages.map((p) => p.club.slug)).toEqual(['norcal-impact']);
  });

  it('gives a joint squad its own page, and lists its teams on both members’ pages as theirs jointly', async () => {
    expect(tieTeam(registry, 'Rush Devils').club).toBe('rush-devils');
    const squad = await page('rush-devils');
    const text = words(squad);
    expect(text).toContain('A joint squad of');
    expect(squad).toContain('href="/national-clubs/rush"');
    expect(squad).toContain('href="/national-clubs/vcrd"');
    // Its clubs on this site, through the archive's own joint ties.
    expect(squad).toContain('href="/clubs/rush"');
    expect(squad).toContain('href="/clubs/vcrd"');
    const squadTeams = getNationalClubPage('rush-devils')!.own.length;
    for (const [member, other] of [
      ['rush', 'vcrd'],
      ['vcrd', 'rush'],
    ] as const) {
      const p = getNationalClubPage(member)!;
      expect(p.squads.map((q) => [q.squad.slug, q.teams.length])).toEqual([['rush-devils', squadTeams]]);
      const html = await page(member);
      expect(words(html)).toContain('Joint squad with');
      expect(html).toContain(`href="/national-clubs/${other}"`);
      expect(html).toContain('href="/national-clubs/rush-devils"');
    }
  });

  it('prints a team’s record and finish as its own page does, and links it there', () => {
    const view = buildNationalClubView(getNationalClubPage('rush-devils')!, deps);
    const rows = view.seasons.flatMap((s) => s.editions.flatMap((e) => e.teams));
    const ncc = rows.find((r) => r.key.startsWith('ncc-2026/'))!;
    expect(ncc.href).toMatch(/^\/tournaments\/ncc\/2026\/[^#]+#t-/);
    expect(ncc.record).toMatch(/^\d+-\d+-\d+$/);
    // Newest season first.
    expect(view.seasons.map((s) => s.season)).toEqual([...view.seasons.map((s) => s.season)].sort().reverse());
    const live = rows.find((r) => r.href.startsWith('/tournaments/winter-escape/2027/teams/'));
    expect(live).toBeDefined();
  });

  it('groups the index California first, then by state A to Z, then the clubs with no state', async () => {
    const view = buildNationalIndex(getNationalClubPages(), nameOf);
    const ids = view.groups.map((g) => g.id);
    expect(ids[0]).toBe('california');
    expect(ids.at(-1)).toBe('no-state');
    const middle = view.groups.slice(1, -1).map((g) => g.heading);
    expect(middle).toEqual([...middle].sort((a, b) => a.localeCompare(b)));
    expect(middle).toContain('Pennsylvania');
    const ca = view.groups[0]!.rows.map((r) => r.slug);
    for (const s of ['rush-devils', 'htc-ca', 'norcal-impact', 'hayward-hawks']) expect(ca).toContain(s);
    // D-City is the Davis club (owner, 2026-12-21): California's, with its hometown, not among the clubs with no state.
    expect(view.groups[0]!.rows.find((r) => r.slug === 'd-city')?.region).toBe('Davis, Calif.');
    expect(view.groups[0]!.rows.find((r) => r.slug === 'rush-devils')!.note).toBe('Joint squad of RUSH and Ventura County Red Devils (VCRD)');
    const html = render(createElement(NationalIndexRoute));
    expect(html).toContain('href="#california"');
    expect(html).toContain('href="/national-clubs/agh"');
    expect(html).toContain('href="/clubs"');
  });

  it('names no player on any page', async () => {
    // Every name a roster here prints: the archive's (DESIGN §45), the high school rosters' and the clubs' own.
    const names = new Set<string>();
    for (const e of nationalArchive()) for (const d of e.divisions) for (const r of d.rosters ?? []) for (const p of r.players) names.add(p.name);
    for (const file of ['rosters.json', 'club-rosters.json']) {
      const rosters = JSON.parse(readFileSync(path.join(REPO, 'data/field-hockey', file), 'utf8')) as {
        teams: Array<{ players?: Array<{ firstName?: string; lastName?: string }> }>;
      };
      for (const t of rosters.teams) for (const p of t.players ?? []) names.add(`${p.firstName ?? ''} ${p.lastName ?? ''}`.trim());
    }
    const full = [...names].filter((n) => /\S+\s+\S+/.test(n));
    expect(full.length).toBeGreaterThan(1000);
    const pages = ['', ...getNationalClubPages().map((p) => p.club.slug)];
    const leaks: string[] = [];
    for (const slug of pages) {
      const text = words(slug === '' ? render(createElement(NationalIndexRoute)) : await page(slug));
      for (const n of full) if (text.includes(n)) leaks.push(`${slug || 'index'}: ${n}`);
    }
    expect(leaks).toEqual([]);
  }, 300_000);
});

describe('the links in', () => {
  it('links /clubs/<slug> to its national pages, HTC to both of its own, and RUSH and VCRD to their joint squad', async () => {
    expect(nationalPagesOfSiteClub('htc').map((c) => c.slug)).toEqual(['htc-ca', 'htc-fhc']);
    const htc = render(await ClubPage(params({ slug: 'htc' })));
    expect(htc).toContain('href="/national-clubs/htc-ca"');
    expect(htc).toContain('href="/national-clubs/htc-fhc"');
    for (const [slug, other] of [
      ['rush', 'VCRD'],
      ['vcrd', 'RUSH'],
    ] as const) {
      expect(nationalSquadsOfSiteClub(slug).map((c) => c.slug)).toEqual(['rush-devils']);
      const html = render(await ClubPage(params({ slug })));
      expect(html).toContain('href="/national-clubs/rush-devils"');
      expect(words(html)).toContain(`RUSH Devils, joint squad with ${other}`);
    }
    // The /clubs index links the national index.
    expect(render(createElement(ClubsIndexRoute))).toContain('href="/national-clubs"');
    // So does the tournaments index.
    expect(render(createElement(TournamentsIndexPage))).toContain('href="/national-clubs"');
    // And back: a national page links its club's /clubs page.
    expect(await page('htc-ca')).toContain('href="/clubs/htc"');
    expect(await page('norcal-impact')).toContain('href="/clubs/norcal-impact"');
    expect(await page('d-city')).toContain('href="/clubs/d-city"');
    expect(render(await ClubPage(params({ slug: 'd-city' })))).toContain('href="/national-clubs/d-city"');
  });

  it('links a curated club’s event page to its national page, and reads a joint squad as one on the hub and the Clubs page', async () => {
    const we = festivalRoutes('winterescape');
    const club = render(await we.Club(params({ club: 'rush-devils' })));
    expect(club).toContain('href="/national-clubs/rush-devils"');
    expect(words(club)).toContain('Every tournament for RUSH Devils');
    for (const html of [render(await we.Hub()), render(await we.Clubs())]) {
      expect(words(html)).toContain('Joint squad of RUSH and VCRD');
      expect(html).toContain('href="/clubs/rush"');
      expect(html).toContain('href="/clubs/vcrd"');
    }
    expect(render(await we.Clubs())).toContain('href="/national-clubs"');
  });

  it('is in the More sheet, after Tournaments, and in the sitemap', async () => {
    const i = MORE_LINKS.findIndex((l) => l.href === '/tournaments');
    expect(MORE_LINKS[i + 1]).toEqual({ href: '/national-clubs', label: 'National clubs' });
    const urls = (await sitemap()).map((e) => new URL(e.url).pathname);
    expect(urls).toContain('/national-clubs');
    expect(urls.filter((u) => u.startsWith('/national-clubs/'))).toHaveLength(getNationalClubPages().length);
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
      const pages = await import('../../../../src/site/features/tournaments/clubs/NationalClubsPages');
      const bar = await import('../../../../src/site/shell/BottomTabBar');
      expect(directory.getNationalClubPages()).toEqual([]);
      expect(archive.nationalArchive()).toEqual([]);
      expect(pages.nationalClubStaticParams()).toEqual([]);
      expect(bar.MORE_LINKS.some((l) => l.href === '/national-clubs')).toBe(false);
      expect(directory.nationalSquadsOfSiteClub('rush')).toEqual([]);
    }
  }, 120_000);
});
