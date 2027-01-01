/**
 * The tournament pages' redirects (src/domain/tournaments/redirects.ts, DESIGN §57.3, §58.5, §74.1, §74.2), run as Next
 * runs them: next.config.ts' whole `redirects()` list, each source compiled by Next's own matcher, the first match wins.
 * Each old address reaches the right page in a single hop: a club's page at an event the club's one page at that event,
 * an edition's only division the edition, the old /club-results addresses their editions. Short names are temporary and
 * the rest permanent, rule order holds, nothing shadows a page that exists, and the total stays well under the 1,024
 * redirects Vercel allows in a config.
 */

import { getPathMatch } from 'next/dist/shared/lib/router/utils/path-match';
import { describe, expect, it } from 'vitest';

import nextConfig from '../../../next.config';
import { NATIONAL_CLUBS_PATH, nationalClubPath } from '../../../src/domain/club-rating/national-club-teams';
import { TOURNAMENTS_PATH, TOURNAMENT_EDITIONS, editionAnchor } from '../../../src/domain/tournaments/editions';
import type { FestivalKey } from '../../../src/domain/tournaments/event-keys';
import { NITQ_SEASON } from '../../../src/domain/tournaments/nitq-season';
import { RANKING_RESULTS_DIR } from '../../../src/domain/tournaments/past-results-schema';
import { CLUB_RESULTS_PATH, clubPageRedirects, clubResultsRedirects, nitqLegacyRedirects, onlyDivisionRedirects, renamedTeamRedirects, tournamentRedirects, type ClubPageMove, type TournamentRedirect } from '../../../src/domain/tournaments/redirects';
import { divisionHref, editionHref } from '../../../src/site/features/tournaments/archive/archive-links';
import { archiveEditions } from '../../../src/store/tournaments/archive';
import { hasFestival } from '../../../src/store/tournaments/live-event-files';
import { festivalClubs, festivalTeamSlugs } from '../../../src/store/tournaments/live-event-files';
import { getNationalOnlyPages } from '../../../src/store/tournaments/national-club-directory';
import { PAST_RESULTS_DIR, getPastEditions, readArchiveEditionKeys } from '../../../src/store/tournaments/past-results';
import { clubPageMoves, siteClubPageMoves } from '../../../src/store/tournaments/club-page-moves';
import { clubOfPath, isClubPath } from '../../support/club-paths';
import { REPO } from '../../support/helpers';

type Rule = { source: string; destination: string; permanent?: boolean; statusCode?: number };

const ALL: Rule[] = (await nextConfig.redirects!()) as Rule[];

/** The destination with the matched params put in, as Next fills it. */
function fill(destination: string, params: Record<string, string | string[]>): string {
  return destination.replace(/:([a-z]+)[+*?]?/g, (_, name: string) => {
    const v = params[name];
    return Array.isArray(v) ? v.join('/') : (v ?? '');
  });
}

/** The first rule of `rules` that takes `pathname`, and where it sends it; null when none does. */
function hop(pathname: string, rules: readonly Rule[] = ALL): { to: string; status: number; rule: Rule } | null {
  for (const rule of rules) {
    const params = getPathMatch(rule.source, { removeUnnamedParams: true, strict: true })(pathname);
    if (params) return { to: fill(rule.destination, params), status: rule.statusCode ?? (rule.permanent ? 308 : 307), rule };
  }
  return null;
}

/** Where `from` ends up, and how: one redirect, then no further rule. */
function expectOneHop(from: string, to: string, status: 307 | 308): void {
  const first = hop(from);
  expect(first, from).not.toBeNull();
  expect(first!.to, from).toBe(to);
  expect(first!.status, from).toBe(status);
  expect(hop(first!.to.split('#')[0]!), `${from} -> ${first!.to} redirects again`).toBeNull();
}

const PAST_KEYS = readArchiveEditionKeys(REPO, PAST_RESULTS_DIR);
const RANKING_KEYS = readArchiveEditionKeys(REPO, RANKING_RESULTS_DIR);
const INPUT = { clubMoves: clubPageMoves(), siteClubs: siteClubPageMoves(), past: PAST_KEYS, ranking: RANKING_KEYS };
const LIVE = TOURNAMENT_EDITIONS.filter((e) => e.kind === 'event' && e.state === 'live');

describe('every old address reaches its new one in one hop', () => {
  it('short names: a temporary redirect to the series’ current edition', () => {
    expectOneHop('/festival', '/tournaments/festival/2026', 307);
    expectOneHop('/shootingstar', '/tournaments/shootingstar/2026', 307);
    expectOneHop('/winterescape', '/tournaments/winter-escape/2027', 307);
    expectOneHop('/sunshine', '/tournaments/sunshine-showcase/2027', 307);
    expectOneHop('/nitq', '/tournaments/nitq/2026-27', 307);
  });

  it('old deep links: a permanent redirect to the same page of the edition', () => {
    for (const [from, to] of [
      ['/festival/schedule', '/tournaments/festival/2026/schedule'],
      ['/festival/clubs', '/tournaments/festival/2026/clubs'],
      ['/festival/teams/some-team', '/tournaments/festival/2026/teams/some-team'],
      ['/festival/u19', '/tournaments/festival/2026/u19'],
      ['/shootingstar/schedule', '/tournaments/shootingstar/2026/schedule'],
      ['/winterescape/clubs', '/tournaments/winter-escape/2027/clubs'],
      ['/winterescape/open', '/tournaments/winter-escape/2027/open'],
    ] as const) {
      expectOneHop(from, to, 308);
    }
  });

  it('each NITQ site’s old pages, its hub included: permanent, to its own edition', () => {
    for (const s of NITQ_SEASON.sites) {
      const to = `/tournaments/nitq-${s.slug}/2027`;
      expectOneHop(`/nitq/${s.slug}`, to, 308);
      expectOneHop(`/nitq/${s.slug}/schedule`, `${to}/schedule`, 308);
      expectOneHop(`/nitq/${s.slug}/teams/y`, `${to}/teams/y`, 308);
      expectOneHop(`/nitq/${s.slug}/u16`, `${to}/u16`, 308);
    }
  });

  it('the single-site /nitq pages of Dec 18-20, 2026 go straight to Brighton’s new pages', () => {
    const to = '/tournaments/nitq-brighton/2027';
    expectOneHop('/nitq/schedule', `${to}/schedule`, 308);
    expectOneHop('/nitq/clubs', `${to}/clubs`, 308);
    expectOneHop('/nitq/teams/y', `${to}/teams/y`, 308);
    expectOneHop('/nitq/u16', `${to}/u16`, 308);
    expectOneHop('/nitq/u19', `${to}/u19`, 308);
  });

  it('a team’s page under a name TourneyMachine has changed: permanent, to the page of that team in the committed file', () => {
    for (const { source, destination } of renamedTeamRedirects()) {
      expectOneHop(source, destination, 308);
      const [, site, team] = /\/nitq-([a-z-]+)\/2027\/teams\/(.+)$/.exec(destination)!;
      expect(festivalTeamSlugs(`nitq/${site}`), destination).toContain(team);
    }
    expectOneHop('/nitq/downingtown/teams/u19-ppa-heat', '/tournaments/nitq-downingtown/2027/teams/u19-ppa-1', 308);
  });

  it('nitqLegacyRedirects alone: Brighton’s new addresses', () => {
    expect(nitqLegacyRedirects().every((r) => r.destination.startsWith('/tournaments/nitq-brighton/2027/') && r.permanent)).toBe(true);
  });
});

describe('a club’s old page at one event (DESIGN §74.1): permanent, one hop, to the club’s page at that event', () => {
  it('by its slug, at every address the event has had', () => {
    for (const [from, to] of [
      ['/tournaments/festival/2026/clubs/wc-eagles', '/national-clubs/wc-eagles#festival-2026'],
      ['/festival/clubs/wc-eagles', '/national-clubs/wc-eagles#festival-2026'],
      ['/shootingstar/clubs/wc-eagles', '/national-clubs/wc-eagles#shootingstar-2026'],
      ['/nitq/clubs/sf-hawks', '/clubs/sf-hawks#nitq-brighton-2027'],
    ] as const) {
      expectOneHop(from, to, 308);
    }
  });

  it('by a slug the club had before (DESIGN §56), a program’s to its parent’s, and a name the site made up to the club it was', () => {
    for (const [from, to] of [
      ['/festival/clubs/san-francisco-hawks', '/clubs/sf-hawks#festival-2026'],
      ['/festival/clubs/htc', '/national-clubs/htc-fhc#festival-2026'],
      ['/nitq/brighton/clubs/san-francisco-hawks', '/clubs/sf-hawks#nitq-brighton-2027'],
      ['/nitq/clubs/san-francisco-hawks', '/clubs/sf-hawks#nitq-brighton-2027'],
      ['/tournaments/festival/2026/clubs/norcal-wolves', '/clubs/norcal-impact#festival-2026'],
      ['/tournaments/nitq-fitchburg/2027/clubs/agh-black', '/national-clubs/agh#nitq-fitchburg-2027'],
      // A page a club had by its teams' name, before the registry said whose they are.
      ['/tournaments/nitq-fitchburg/2027/clubs/aim-fh', '/national-clubs/aim-athletes#nitq-fitchburg-2027'],
      ['/tournaments/nitq-fitchburg/2027/clubs/omega-blue', '/national-clubs/omega#nitq-fitchburg-2027'],
      ['/tournaments/nitq-fitchburg/2027/clubs/kearsarge', '/national-clubs/summit#nitq-fitchburg-2027'],
      ['/tournaments/nitq-fitchburg/2027/clubs/monadnock', '/national-clubs/summit#nitq-fitchburg-2027'],
    ] as const) {
      expectOneHop(from, to, 308);
    }
  });

  it('every club of every live event: a page that has that event on it, or the event’s Clubs tab when it has no page', () => {
    // A site with no schedule posted has no clubs.
    for (const e of LIVE.filter((x) => hasFestival(x.festivalKey!))) {
      for (const c of festivalClubs(e.festivalKey as FestivalKey)) {
        const from = `${e.path}/clubs/${c.slug}`;
        const at = hop(from);
        expect(at?.status, from).toBe(308);
        const [page, anchor] = at!.to.split('#');
        if (page === `${e.path}/clubs`) continue;
        expect(clubOfPath(page!), `${from} -> ${page}`).not.toBeNull();
        expect(anchor, from).toBe(editionAnchor(e.path));
        expect(hop(page!), page).toBeNull();
      }
    }
  });

  it('every move leads to a club with a page, and no move’s old slug is a club of that event with another page', () => {
    for (const m of clubPageMoves()) {
      if (m.to !== null) expect(clubOfPath(m.to), `${m.festivalKey} ${m.from}`).not.toBeNull();
    }
    for (const r of clubPageRedirects([])) {
      if (!r.destination.includes(':')) expect(clubOfPath(r.destination), r.source).not.toBeNull();
    }
  });

  it('one of this site’s clubs: its old page at /national-clubs, to its page at /clubs (DESIGN §75.1)', () => {
    expectOneHop('/national-clubs/sf-hawks', '/clubs/sf-hawks', 308);
    expectOneHop('/national-clubs/htc-ca', '/clubs/htc', 308);
    const moved = siteClubPageMoves();
    expect(moved.size).toBeGreaterThan(15);
    for (const [slug, to] of moved) expect(clubOfPath(to), slug).toBe(slug);
    // A club with no page of its own here has nothing to move, and every other club stays.
    for (const { club } of getNationalOnlyPages()) expect(hop(nationalClubPath(club.slug)), club.slug).toBeNull();
  });

  it('a move wins over the rule for every other club, and is made at the older addresses alone when asked', () => {
    const move: ClubPageMove = { festivalKey: 'festival', from: 'old-club', to: nationalClubPath('new-club') };
    const rules: Rule[] = clubPageRedirects([move]);
    expect(hop('/festival/clubs/old-club', rules)?.to).toBe(`${nationalClubPath('new-club')}#festival-2026`);
    expect(hop('/tournaments/festival/2026/clubs/old-club', rules)?.to).toBe(`${nationalClubPath('new-club')}#festival-2026`);
    expect(hop('/shootingstar/clubs/old-club', rules)?.to).toBe(`${nationalClubPath('old-club')}#shootingstar-2026`);
    const older: Rule[] = clubPageRedirects([{ ...move, olderOnly: true }]);
    expect(hop('/tournaments/festival/2026/clubs/old-club', older)?.to).toBe(`${nationalClubPath('old-club')}#festival-2026`);
    expect(hop('/festival/clubs/old-club', older)?.to).toBe(`${nationalClubPath('new-club')}#festival-2026`);
    expect(hop('/festival/clubs/old-club', clubPageRedirects([{ ...move, to: null }]))?.to).toBe('/tournaments/festival/2026/clubs');
  });
});

describe('an archived edition’s only division (DESIGN §74.2)', () => {
  const alone = archiveEditions().filter((e) => e.file.divisions.length === 1);

  it('goes to the edition’s page, which has it', () => {
    expect(alone.length).toBeGreaterThan(30);
    for (const e of alone) {
      const at = hop(`${e.path}/${e.file.divisions[0]!.slug}`);
      expect(at?.to, e.path).toBe(e.path);
      expect(hop(e.path), e.path).toBeNull();
    }
    expectOneHop('/tournaments/rcc-region-5/u14-2026/u14-girls', '/tournaments/rcc-region-5/u14-2026', 308);
  });

  it('is temporary while the edition is still being played, since it may gain a division; none for several', () => {
    const key = { id: 'cal-cup-2030', series: 'cal-cup', onlyDivision: 'u14', ended: false };
    expect(onlyDivisionRedirects([key])).toEqual([{ source: '/tournaments/cal-cup/2030/u14', destination: '/tournaments/cal-cup/2030', permanent: false }]);
    expect(onlyDivisionRedirects([{ ...key, ended: true }])[0]!.permanent).toBe(true);
    expect(onlyDivisionRedirects([{ ...key, onlyDivision: null }])).toEqual([]);
  });
});

describe('the archive’s old addresses (DESIGN §58.5): permanent, one hop, field hockey’s build alone', () => {
  const past = getPastEditions();

  it('/club-results goes to the tournaments index', () => {
    expectOneHop(CLUB_RESULTS_PATH, TOURNAMENTS_PATH, 308);
  });

  it('each past edition’s page and each of its divisions go to the page under /tournaments that has them', () => {
    expect(past.length).toBeGreaterThan(0);
    for (const e of past) {
      expectOneHop(`${CLUB_RESULTS_PATH}/${e.id}`, editionHref(e), 308);
      for (const d of e.divisions) expectOneHop(`${CLUB_RESULTS_PATH}/${e.id}/${d.slug}`, divisionHref(e, d), 308);
    }
    expectOneHop('/club-results/national-hockey-festival-2025', '/tournaments/festival/2025', 308);
    expectOneHop('/club-results/national-hockey-festival-2025/u19-girls-11v11', '/tournaments/festival/2025/u19-girls-11v11', 308);
    expectOneHop('/club-results/cal-cup-2026/u14-girls', '/tournaments/cal-cup/2026/u14-girls', 308);
  });

  it('an address no edition had is left to the 404', () => {
    expect(hop('/club-results/no-such-edition')).toBeNull();
    expect(hop('/club-results/cal-cup-2026/u14-girls/more')).toBeNull();
  });

  it('come from the files’ ids and series, one pair per edition', () => {
    expect(PAST_KEYS.map((k) => k.id).sort()).toEqual(past.map((e) => e.id).sort());
    expect(clubResultsRedirects(PAST_KEYS)).toHaveLength(1 + 2 * past.length);
  });
});

describe('rule order', () => {
  const rules = tournamentRedirects(true, INPUT);
  const at = (pred: (r: TournamentRedirect) => boolean) => rules.findIndex(pred);

  it('Brighton’s single-site rules come before every NITQ site rule, which would otherwise read "schedule" as a site', () => {
    const lastLegacy = Math.max(...nitqLegacyRedirects().map((l) => rules.findIndex((r) => r.source === l.source)));
    const firstSite = at((r) => /^\/nitq\/[^/:]+(\/:path\+)?$/.test(r.source) && !nitqLegacyRedirects().some((l) => l.source === r.source));
    expect(lastLegacy).toBeGreaterThanOrEqual(0);
    expect(firstSite).toBeGreaterThan(lastLegacy);
  });

  it('a short name’s exact rule comes before its deep rule, and the deep rule never takes the bare name', () => {
    for (const e of TOURNAMENT_EDITIONS.filter((x) => x.shortPath)) {
      const exact = at((r) => r.source === e.shortPath);
      const deep = at((r) => r.source === `${e.shortPath}/:path+`);
      expect(exact, e.shortPath!).toBeGreaterThanOrEqual(0);
      if (deep >= 0) expect(deep, e.shortPath!).toBeGreaterThan(exact);
    }
    expect(hop('/festival', [{ source: '/festival/:path+', destination: '/x/:path+', permanent: true }])).toBeNull();
  });

  it('a club’s rules come before the deep rules, which would carry its old page over', () => {
    const lastClub = rules.findLastIndex((r) => isClubPath(r.destination) || r.destination.startsWith(`${NATIONAL_CLUBS_PATH}/`));
    expect(at((r) => r.source.endsWith('/:path+'))).toBeGreaterThan(lastClub);
  });
});

describe('no redirect shadows a page', () => {
  it('every page under /tournaments and /national-clubs is left alone', () => {
    for (const e of TOURNAMENT_EDITIONS) {
      for (const p of [TOURNAMENTS_PATH, e.path, `${e.path}/schedule`, `${e.path}/clubs`, `${e.path}/teams/y`, `${e.path}/u16`]) {
        expect(hop(p), p).toBeNull();
      }
    }
    for (const e of archiveEditions()) {
      expect(hop(e.path), e.path).toBeNull();
      if (e.file.divisions.length > 1) for (const d of e.file.divisions) expect(hop(divisionHref(e.file, d)), e.path).toBeNull();
    }
    for (const p of [NATIONAL_CLUBS_PATH, nationalClubPath('wc-eagles')]) expect(hop(p), p).toBeNull();
  });

  it('every destination is a tournament page or a club’s', () => {
    for (const r of tournamentRedirects(true, INPUT)) {
      expect([TOURNAMENTS_PATH, NATIONAL_CLUBS_PATH, '/clubs'].some((p) => r.destination === p || r.destination.startsWith(`${p}/`)), r.source).toBe(true);
    }
  });

  it('no two rules have one source', () => {
    const sources = tournamentRedirects(true, INPUT).map((r) => r.source);
    expect(new Set(sources).size).toBe(sources.length);
  });
});

describe('the count', () => {
  it('stays well under Vercel’s 1,024 redirects a config', () => {
    // 341 on 2026-12-24: 213 for the clubs whose slug changed or was made up, 19 for every other, 35 only divisions.
    expect(tournamentRedirects(true, INPUT).length).toBeLessThan(450);
    expect(ALL.length).toBeLessThan(900);
  });

  it('adds none outside field hockey’s build', () => {
    expect(tournamentRedirects(false)).toEqual([]);
    expect(tournamentRedirects(false, INPUT)).toEqual([]);
  });
});
