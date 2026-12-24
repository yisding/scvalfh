/**
 * The club page's teams against what their own pages show, over copies of the committed 2025-26 file the fetcher
 * could write (each parsed by `loadNcvaEvent`, so the schema holds): DESIGN §17.7, §41.3; docs/MULTI-SPORT.md item 6,
 * "Corrected after review".
 *
 *   - A round whose results are not public, and the event's flag off: its whole schedule is withheld on the team's page,
 *     so the club page gives no day of it as the next day of play, and no place (the file then has no standings).
 *   - Two events in one season (the file registered twice, the same codes): one section for the season, each team once,
 *     linking its one page, its players its page's (the union over the events), counts not doubled.
 *   - Twin names (Danville's two "Danville 13 Mikey"): the club page names each team as its page's title does.
 */
import { readFileSync } from 'node:fs';
import { createElement } from 'react';
import { renderToStaticMarkup } from 'react-dom/server';
import { afterEach, describe, expect, it, vi } from 'vitest';

import { restoreBuild, stubBuild } from '../../support/home-build';
import { loadNcvaEvent } from '../../../src/domain/club-season/ncva-event-schema';
import { leagueViews } from '../../support/club-league-views';

type Raw = any; // eslint-disable-line @typescript-eslint/no-explicit-any -- a JSON copy, parsed by the schema below
const REAL: Raw = JSON.parse(readFileSync('data/volleyball/ncva-power-league-2025-26.json', 'utf8'));
const CLUB = 'red-rock-volleyball';

/** A copy with `hide(file)` applied: every result of a hidden round cleared and its age group's standings dropped. */
function hiddenCopy(hide: (f: Raw) => void): Raw {
  const f = structuredClone(REAL);
  hide(f);
  const round = new Map<number, Raw>(f.rounds.map((r: Raw) => [r.id, r]));
  const group = new Map<number, Raw>(f.groups.map((g: Raw) => [g.id, g]));
  const pool = new Map<number, Raw>(f.pools.map((p: Raw) => [p.id, p]));
  const hidden = (rid: number) => !f.event.resultsPublic || !round.get(rid).resultsPublic;
  const hiddenAgs = new Set<number>();
  for (const r of f.rounds) if (hidden(r.id)) hiddenAgs.add(r.ageGroupId);
  for (const m of f.matches) {
    if (hidden(group.get(pool.get(m.poolId).groupId).roundId)) {
      m.one.sets = null;
      m.two.sets = null;
      m.winner = null;
      m.loser = null;
      m.points = [];
      m.split = false;
    }
  }
  f.standings = f.standings.filter((s: Raw) => !hiddenAgs.has(s.ageGroupId));
  return f;
}

/** The volleyball build at `buildAt`, its event files replaced by `make(real entry)`. */
async function load(make: (real: import('../../../src/domain/club-season/ncva-event-files').NcvaEventEntry, parse: (raw: Raw) => import('../../../src/domain/club-season/ncva-event-schema').NcvaEventFile) => import('../../../src/domain/club-season/ncva-event-files').NcvaEventEntry[], buildAt?: string) {
  stubBuild('volleyball');
  if (buildAt) vi.stubEnv('SCVAL_BUILD_AT', buildAt);
  const real = await vi.importActual<typeof import('../../../src/store/club-season/ncva')>('../../../src/store/club-season/ncva');
  const [entry] = real.readNcvaEvents(process.cwd());
  const list = make(entry, (raw) => loadNcvaEvent('copy', raw));
  vi.doMock('../../../src/store/club-season/ncva', async () => ({
    ...(await vi.importActual('../../../src/store/club-season/ncva')),
    ncvaEvents: () => list,
    ncvaEventFile: (key: string, season: string) => list.find((e) => e.info.key === key && e.season === season),
  }));
  return {
    lv: await import('../../../src/site/features/club-season/club-league-view'),
    sv: await leagueViews(),
    page: await import('../../../app/clubs/[slug]/page'),
    index: await import('../../../app/clubs/page'),
  };
}

const render = async (page: typeof import('../../../app/clubs/[slug]/page'), slug: string) =>
  renderToStaticMarkup(await page.default({ params: Promise.resolve({ slug }) } as never));

const teamsOf = (v: { seasons: { ageGroups: { teams: { key: string; next: string | null; places: string[]; name: string; href: string }[] }[] }[] }) =>
  v.seasons.flatMap((s) => s.ageGroups.flatMap((a) => a.teams));

describe('the club page against its teams’ pages, over copies of the 2025-26 file', () => {
  afterEach(() => {
    vi.doUnmock('../../../src/store/club-season/ncva');
    restoreBuild();
  });

  it('gives no day of a round whose results are not public as a next day of play', async () => {
    // Round 21495 holds Red Rock 13 Nick's last day, May 10, 2026 (PT).
    const { lv, sv, page } = await load((e, parse) => [{ ...e, file: parse(hiddenCopy((f) => (f.rounds.find((r: Raw) => r.id === 21495).resultsPublic = false))) }], '2026-05-10T12:00:00Z');
    const team = sv.buildTeamView(CLUB, '2025-26', 'g13rrock10nc', 'x')!;
    expect(team.events[0].days.map((d) => d.day)).not.toContain('2026-05-10');
    expect(team.anyHidden).toBe(true);
    // Its entry on the club page (other Red Rock teams play that day in public rounds).
    const html = await render(page, CLUB);
    const at = html.indexOf('href="/clubs/red-rock-volleyball/2025-26/g13rrock10nc"');
    expect(at).toBeGreaterThan(0);
    expect(html.slice(at, html.indexOf('</li>', at))).not.toContain('Next day of play');
    expect(teamsOf(lv.clubLeagueView(CLUB, [])!).find((t) => t.key === 'g13rrock10nc')!.next).toBeNull();
    // Every team's next day is a day its own page lists.
    for (const slug of [CLUB, 'mountain-view-volleyball-club', 'vision-volleyball-club']) {
      for (const t of teamsOf(lv.clubLeagueView(slug, [])!)) {
        const days = sv.buildTeamView(slug, '2025-26', t.key, 'x')!.events.flatMap((e) => e.days.map((d) => d.day)).filter((d) => d >= '2026-05-10');
        expect(t.next === null, `${slug} ${t.key}`).toBe(days.length === 0);
      }
    }
  }, 120_000);

  it('gives no next day of play and no place with the event’s flag off', async () => {
    const { lv, sv, page } = await load((e, parse) => [{ ...e, file: parse(hiddenCopy((f) => (f.event.resultsPublic = false))) }], '2026-05-02T12:00:00Z');
    expect(sv.buildTeamView(CLUB, '2025-26', 'g13rrock10nc', 'x')!.events[0].days).toEqual([]);
    for (const t of teamsOf(lv.clubLeagueView(CLUB, [])!)) {
      expect(t.next, t.key).toBeNull();
      expect(t.places, t.key).toEqual([]);
    }
    const html = await render(page, CLUB);
    expect(html).not.toContain('Next day of play');
    expect(html).not.toMatch(/[Pp]lace \d+ of \d+/);
  }, 120_000);

  it('lists a team in two events of one season once, linking its one page, with its page’s players', async () => {
    // The second event's file: the same teams, a team by row (no code) renamed to the event's key, as item 5a's test does.
    const { lv, sv, page, index } = await load((a, parse) => {
      const g = structuredClone(REAL);
      g.key = 'premier-league';
      for (const t of g.teams) if (t.byRow) t.slug = t.slug.replace('power-league-', 'premier-league-');
      g.teams.sort((x: Raw, y: Raw) => (x.slug < y.slug ? -1 : x.slug > y.slug ? 1 : 0));
      return [a, { ...a, info: { ...a.info, key: 'premier-league', title: 'Girls Premier League' }, fileName: 'b.json', file: parse(g) } as unknown as typeof a];
    });
    for (const slug of ['danville-volleyball-club', 'mountain-view-volleyball-club']) {
      const html = await render(page, slug);
      const pages = sv.teamParams().filter((p) => p.slug === slug);
      const h2 = [...html.matchAll(/<h2[^>]*>([^<]*)<\/h2>/g)].map((m) => m[1]);
      expect(h2.filter((h) => h === '2025-26 teams'), slug).toHaveLength(1);
      const links = [...html.matchAll(new RegExp(`class="inline-flex[^"]*" href="(/clubs/${slug}/2025-26/[^"#]+)"`, 'g'))].map((m) => m[1]);
      expect(links.sort(), slug).toEqual(pages.map((p) => `/clubs/${slug}/2025-26/${p.team}`).sort());
      const view = lv.clubLeagueView(slug, [])!;
      expect(view.seasons).toHaveLength(1);
      expect(view.seasons[0].teamCount).toBe(pages.length);
      expect(view.seasons[0].event).toBe('NCVA Girls Power League 2025-26 and NCVA Girls Premier League 2025-26');
      for (const t of teamsOf(view)) {
        const both = 'NCVA Girls Power League 2025-26 and NCVA Girls Premier League 2025-26';
        const one = t.key.startsWith('premier-league-') ? 'NCVA Girls Premier League 2025-26' : t.key.startsWith('power-league-') ? 'NCVA Girls Power League 2025-26' : both;
        expect((t as { events?: string | null }).events, t.key).toBe(one);
        expect(t.href).toBe(`/clubs/${slug}/2025-26/${t.key}`);
      }
      const meta = await page.generateMetadata({ params: Promise.resolve({ slug }) } as never);
      expect(String(meta.description)).toContain(`Its ${pages.length} teams in the NCVA Girls Power League 2025-26 and NCVA Girls Premier League 2025-26 are listed`);
      expect(lv.clubIndexLeagueLines(slug)).toEqual([`${pages.length} teams in the NCVA Girls Power League 2025-26 and NCVA Girls Premier League 2025-26`]);
    }
    // The players under a grouped club's team are its page's, the union over both events.
    const rows = [{ key: 'none', status: 'current' as const }];
    const mv = lv.clubLeagueView('mountain-view-volleyball-club', rows)!;
    for (const t of teamsOf(mv)) expect((t as unknown as { playerCount: number }).playerCount).toBe(sv.teamSeasonPlayers('mountain-view-volleyball-club', '2025-26', t.key).length);
    // /clubs counts the season's teams once: a coded team once, a team by row once an event.
    const distinct = REAL.teams.length + REAL.teams.filter((t: Raw) => t.byRow).length;
    const note = lv.leagueClubsNote();
    expect(note).toHaveLength(1);
    expect(note[0]).toContain(`had ${distinct} teams`);
    expect(renderToStaticMarkup(createElement(index.default))).toContain(`had ${distinct} teams`);
  }, 120_000);

  it('orders age groups of one oldest age by the file’s order of its age groups', async () => {
    // 17 Championship given ages 18 and 17: two age groups whose oldest age is 18. Mountain View's teams are in both;
    // its 17s teams come first in the file's (slug) order, so only the age groups' own order puts 18 Championship first.
    for (const swap of [false, true]) {
      const { lv } = await load((e, parse) => [
        {
          ...e,
          file: parse(
            (() => {
              const f = structuredClone(REAL);
              const c17 = f.ageGroups.find((a: Raw) => a.name === '17 Championship');
              const c18 = f.ageGroups.find((a: Raw) => a.name === '18 Championship');
              c17.ages = [18, 17];
              if (swap) [c17.order, c18.order] = [c18.order, c17.order];
              return f;
            })(),
          ),
        },
      ]);
      const titles = lv.clubLeagueView('mountain-view-volleyball-club', [])!.seasons[0].ageGroups.map((a) => a.title);
      const want = swap ? ['17 Championship', '18 Championship'] : ['18 Championship', '17 Championship'];
      expect(titles.filter((t) => want.includes(t)), String(swap)).toEqual(want);
      restoreBuild();
      vi.doUnmock('../../../src/store/club-season/ncva');
    }
  }, 120_000);

  it('names twin teams as their pages do', async () => {
    const { sv, page } = await load((e) => [e]);
    const slug = 'danville-volleyball-club';
    const html = await render(page, slug);
    const twins = ['g13danvb1nc', 'g13danvc1nc'];
    const titles = twins.map((t) => sv.buildTeamView(slug, '2025-26', t, 'x')!.name);
    const texts = twins.map((t) => new RegExp(`href="/clubs/${slug}/2025-26/${t}"[^>]*>([^<]*)<`).exec(html)![1]);
    expect(new Set(texts).size).toBe(2);
    expect(texts).toEqual(titles);
  }, 120_000);
});
