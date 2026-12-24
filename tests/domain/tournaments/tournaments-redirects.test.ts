/**
 * The tournament pages' redirects (src/domain/tournaments/redirects.ts, DESIGN §57.3, §58.5), run as Next runs them: next.config.ts'
 * whole `redirects()` list, each source compiled by Next's own matcher, the first match wins. Each old address reaches
 * the right new one in a single hop, short names are temporary and old deep links permanent, rule order holds, the
 * club-rename hook works in one hop, the archive's old /club-results addresses reach their editions' pages, nothing
 * shadows a page that exists, and the total stays well under the 1,024 redirects Vercel allows in a config.
 */

import { getPathMatch } from 'next/dist/shared/lib/router/utils/path-match';
import { describe, expect, it } from 'vitest';

import nextConfig from '../../../next.config';
import { divisionHref, editionHref } from '../../../src/site/features/tournaments/archive/past-results-view';
import { NITQ_SEASON } from '../../../src/domain/tournaments/nitq-season';
import { getPastEditions, readPastEditionKeys } from '../../../src/store/tournaments/past-results';
import { CLUB_RESULTS_PATH, clubRenameRedirects, clubResultsRedirects, nitqLegacyRedirects, tournamentRedirects, type TournamentRedirect } from '../../../src/domain/tournaments/redirects';
import { REPO } from '../../support/helpers';
import { tournamentClubRenames } from '../../../src/store/tournaments/tournaments';
import { TOURNAMENTS_PATH, TOURNAMENT_EDITIONS } from '../../../src/domain/tournaments/editions';

type Rule = { source: string; destination: string; permanent?: boolean; statusCode?: number };

const ALL: Rule[] = (await nextConfig.redirects!()) as Rule[];

/** The destination with the matched params put in, as Next fills it. */
function fill(destination: string, params: Record<string, string | string[]>): string {
  return destination.replace(/:([A-Za-z_]\w*)[+*?]?/g, (_, name: string) => {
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
  expect(hop(first!.to), `${from} -> ${first!.to} redirects again`).toBeNull();
}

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
      ['/festival/clubs/wc-eagles', '/tournaments/festival/2026/clubs/wc-eagles'],
      // A club the registry renamed (DESIGN §56): its old page reaches the new slug's, still in one hop.
      ['/festival/clubs/san-francisco-hawks', '/tournaments/festival/2026/clubs/sf-hawks'],
      ['/festival/clubs/htc', '/tournaments/festival/2026/clubs/htc-fhc'],
      ['/nitq/brighton/clubs/san-francisco-hawks', '/tournaments/nitq-brighton/2027/clubs/sf-hawks'],
      ['/nitq/clubs/san-francisco-hawks', '/tournaments/nitq-brighton/2027/clubs/sf-hawks'],
      ['/festival/teams/some-team', '/tournaments/festival/2026/teams/some-team'],
      ['/festival/u19', '/tournaments/festival/2026/u19'],
      ['/shootingstar/schedule', '/tournaments/shootingstar/2026/schedule'],
      ['/shootingstar/clubs/x', '/tournaments/shootingstar/2026/clubs/x'],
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
      expectOneHop(`/nitq/${s.slug}/clubs/x`, `${to}/clubs/x`, 308);
      expectOneHop(`/nitq/${s.slug}/teams/y`, `${to}/teams/y`, 308);
      expectOneHop(`/nitq/${s.slug}/u16`, `${to}/u16`, 308);
    }
  });

  it('the single-site /nitq pages of Dec 18-20, 2026 go straight to Brighton’s new pages', () => {
    const to = '/tournaments/nitq-brighton/2027';
    expectOneHop('/nitq/schedule', `${to}/schedule`, 308);
    expectOneHop('/nitq/clubs', `${to}/clubs`, 308);
    expectOneHop('/nitq/clubs/x', `${to}/clubs/x`, 308);
    expectOneHop('/nitq/teams/y', `${to}/teams/y`, 308);
    expectOneHop('/nitq/u16', `${to}/u16`, 308);
    expectOneHop('/nitq/u19', `${to}/u19`, 308);
  });

  it('nitqLegacyRedirects alone: Brighton’s new addresses, and nothing outside field hockey', () => {
    expect(nitqLegacyRedirects(true).every((r) => r.destination.startsWith('/tournaments/nitq-brighton/2027/') && r.permanent)).toBe(true);
    expect(nitqLegacyRedirects(false)).toEqual([]);
  });
});

describe('the archive’s old addresses (DESIGN §58.5): permanent, one hop, field hockey’s build alone', () => {
  const past = getPastEditions();

  it('/club-results goes to the tournaments index', () => {
    expectOneHop(CLUB_RESULTS_PATH, TOURNAMENTS_PATH, 308);
  });

  it('each past edition’s page and each of its divisions go to the same page under /tournaments', () => {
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

  it('come from the files’ ids and series, one pair per edition, and none outside field hockey', () => {
    const keys = readPastEditionKeys(REPO);
    expect(keys.map((k) => k.id).sort()).toEqual(past.map((e) => e.id).sort());
    expect(clubResultsRedirects(true, keys)).toHaveLength(1 + 2 * past.length);
    expect(clubResultsRedirects(false, keys)).toEqual([]);
    expect(tournamentRedirects(false, [], keys)).toEqual([]);
  });
});

describe('rule order', () => {
  const rules = tournamentRedirects(true);
  const at = (pred: (r: TournamentRedirect) => boolean) => rules.findIndex(pred);

  it('Brighton’s single-site rules come before every NITQ site rule, which would otherwise read "schedule" as a site', () => {
    const lastLegacy = Math.max(...nitqLegacyRedirects(true).map((l) => rules.findIndex((r) => r.source === l.source)));
    const firstSite = at((r) => /^\/nitq\/[^/:]+(\/:path\+)?$/.test(r.source) && !nitqLegacyRedirects(true).some((l) => l.source === r.source));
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

  it('renamed clubs come first, before the deep rules would carry the old slug over', () => {
    const withRename = tournamentRedirects(true, [{ from: 'old-club', to: 'new-club', festivalKeys: ['festival'] }]);
    expect(withRename[0].source).toBe('/festival/clubs/old-club');
    const firstDeep = withRename.findIndex((r) => r.source.endsWith('/:path+'));
    const lastRename = withRename.findLastIndex((r) => r.destination.endsWith('/clubs/new-club'));
    expect(lastRename).toBeLessThan(firstDeep);
  });
});

describe('the club-rename hook', () => {
  const renames = [
    { from: 'old-club', to: 'new-club', festivalKeys: ['festival', 'nitq/brighton'] },
    { from: 'same', to: 'same' },
  ];
  const rules: Rule[] = [...ALL.filter((r) => !tournamentRedirects(true).some((t) => t.source === r.source)), ...tournamentRedirects(true, renames)];
  const hopIn = (from: string) => hop(from, rules);

  it('takes an old club page, at its old address, to the new club page in one hop', () => {
    for (const [from, to] of [
      ['/festival/clubs/old-club', '/tournaments/festival/2026/clubs/new-club'],
      ['/nitq/brighton/clubs/old-club', '/tournaments/nitq-brighton/2027/clubs/new-club'],
      ['/nitq/clubs/old-club', '/tournaments/nitq-brighton/2027/clubs/new-club'],
    ] as const) {
      const first = hopIn(from);
      expect(first?.to, from).toBe(to);
      expect(first?.status, from).toBe(308);
      expect(hopIn(first!.to), from).toBeNull();
    }
  });

  it('leaves other clubs and other events alone, and makes no rule for a slug that did not change', () => {
    expect(hopIn('/festival/clubs/other')?.to).toBe('/tournaments/festival/2026/clubs/other');
    expect(hopIn('/shootingstar/clubs/old-club')?.to).toBe('/tournaments/shootingstar/2026/clubs/old-club');
    expect(clubRenameRedirects([{ from: 'same', to: 'same' }])).toEqual([]);
  });

  it('without festivalKeys covers every live event: one or two rules an edition', () => {
    const all = clubRenameRedirects([{ from: 'a', to: 'b' }]);
    const live = TOURNAMENT_EDITIONS.filter((e) => e.kind === 'event' && e.state === 'live');
    expect(all.length).toBe(live.length + 1);
  });
});

describe('no redirect shadows a page', () => {
  it('no tournament rule’s source is under /tournaments, club renames included', () => {
    for (const r of tournamentRedirects(true, tournamentClubRenames())) expect(r.source.startsWith(TOURNAMENTS_PATH), r.source).toBe(false);
  });

  it('every page under /tournaments is left alone', () => {
    for (const e of TOURNAMENT_EDITIONS) {
      for (const p of [TOURNAMENTS_PATH, e.path, `${e.path}/schedule`, `${e.path}/clubs`, `${e.path}/clubs/x`, `${e.path}/teams/y`, `${e.path}/u16`]) {
        expect(hop(p), p).toBeNull();
      }
    }
  });

  it('every destination is /tournaments or under it', () => {
    for (const r of tournamentRedirects(true, [], getPastEditions())) {
      expect(r.destination === TOURNAMENTS_PATH || r.destination.startsWith(`${TOURNAMENTS_PATH}/`), r.source).toBe(true);
    }
  });

  it('no archive rule’s source is under /tournaments', () => {
    for (const r of clubResultsRedirects(true, getPastEditions())) expect(r.source.startsWith(TOURNAMENTS_PATH), r.source).toBe(false);
  });
});

describe('the count', () => {
  it('stays well under Vercel’s 1,024 redirects a config', () => {
    const tournament = tournamentRedirects(true).length;
    // 5 short, 3 deep, 6 Brighton single-site, 2 a NITQ site, and /club-results: 43 with 14 sites.
    expect(tournament).toBe(5 + 3 + 6 + 2 * NITQ_SEASON.sites.length + 1);
    // And a pair per past edition (16 on 2026-12-20: 32 more).
    const archive = tournamentRedirects(true, [], getPastEditions()).length - tournament;
    expect(archive).toBe(2 * getPastEditions().length);
    expect(tournament + archive).toBeLessThan(200);
    expect(ALL.length).toBeLessThan(900);
  });

  it('adds none outside field hockey’s build', () => {
    expect(tournamentRedirects(false)).toEqual([]);
    expect(tournamentRedirects(false, [{ from: 'a', to: 'b' }])).toEqual([]);
  });
});
