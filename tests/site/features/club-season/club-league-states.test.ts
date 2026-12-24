/**
 * The NCVA league's pages over states of the committed file that a new season will pass through (DESIGN §41; the
 * pull request's automated review of item 5a), the file reshaped as the fetch would leave it and the loader stubbed,
 * each case its own describe. The committed file's own pages are tests/site/features/club-season/club-league.test.ts; these sit apart so one
 * test worker does not hold every reshaped league at once.
 *
 *   - every match of a team in a hidden round, the event's flag on: the not-shown note and no count, and the
 *     prerender gate (scripts/checks/lib/prerender/club-season-pages.ts) holds the page to exactly that;
 *   - two events of a season, the first held back with age groups of its own: one page and one title a team (twins
 *     by their codes), the gate's paths and data check, and the smoke samples, all pages the build makes;
 *   - two age groups whose names slug alike: two addresses, the earlier keeping its own;
 *   - a club slug with no record in the clubs file: no page, param, gate entry, redirect or link;
 *   - (mocked) a description with a standing from one event and matches held back in another; a player with ties at
 *     two clubs citing the team: one row, every tie's sources, the strongest tie's status.
 */
import { readFileSync } from 'node:fs';
import path from 'node:path';
import { createElement } from 'react';
import { renderToStaticMarkup } from 'react-dom/server';
import { afterAll, describe, expect, it, vi } from 'vitest';

import { restoreBuild, stubBuild } from '../../../support/home-build';
import { REPO } from '../../../support/helpers';
import { renderAsync } from '../../../support/render-async';
import { NCVA_EVENTS } from '../../../../src/domain/club-season/ncva-events';
import { loadNcvaEvent } from '../../../../src/domain/club-season/ncva-event-schema';

type View = typeof import('../../../../src/site/features/club-season/league-view');
type Ncva = typeof import('../../../../src/store/club-season/ncva');
type Entry = import('../../../../src/domain/club-season/ncva-event-files').NcvaEventEntry;
// eslint-disable-next-line @typescript-eslint/no-explicit-any
type Raw = any;

// The four helpers below are tests/site/features/club-season/club-league.test.ts's, copied (a test file cannot import another's).
const RAW_FILE = path.join(REPO, 'data/volleyball/ncva-power-league-2025-26.json');
const rawFile = (): Raw => JSON.parse(readFileSync(RAW_FILE, 'utf8'));
const textOf = (html: string) => html.replace(/<[^>]+>/g, ' ').replace(/&#x27;|&#39;/g, "'").replace(/&amp;/g, '&').replace(/\s+/g, ' ');

/** Hides rounds as the fetch does: their matches lose sets, points, winner and loser; their age groups' standings go. */
function hideAsFetched(f: Raw, rounds: Set<number>, eventOff: boolean): Raw {
  if (eventOff) f.event.resultsPublic = false;
  for (const r of f.rounds) if (rounds.has(r.id)) r.resultsPublic = false;
  const pool = new Map(f.pools.map((p: Raw) => [p.id, p]));
  const group = new Map(f.groups.map((g: Raw) => [g.id, g]));
  const hiddenAgeGroups = new Set(f.rounds.filter((r: Raw) => eventOff || rounds.has(r.id)).map((r: Raw) => r.ageGroupId));
  for (const m of f.matches) {
    const roundId = (group.get((pool.get(m.poolId) as Raw).groupId) as Raw).roundId;
    if (eventOff || rounds.has(roundId)) Object.assign(m, { points: [], winner: null, loser: null, one: { ...m.one, sets: null }, two: { ...m.two, sets: null } });
  }
  f.standings = f.standings.filter((x: Raw) => !hiddenAgeGroups.has(x.ageGroupId));
  return f;
}

/** The volleyball build with the loader giving `make`'s entries; the league modules imported after it. */
async function withEntries(make: (ncva: Ncva) => Entry[]) {
  stubBuild('volleyball');
  const actual = await vi.importActual<Ncva>('../../../../src/store/club-season/ncva');
  const list = make(actual);
  vi.doMock('../../../../src/store/club-season/ncva', async (original) => ({
    ...(await original<Ncva>()),
    ncvaEvents: () => list,
    ncvaEventFile: (key: string, season: string) => list.find((e) => e.info.key === key && e.season === season),
  }));
  return {
    list,
    view: await import('../../../../src/site/features/club-season/league-view'),
    round: await import('../../../../src/site/features/club-season/pages/RoundPage'),
    team: await import('../../../../src/site/features/club-season/pages/TeamSeasonPage'),
    age: await import('../../../../src/site/features/club-season/pages/AgeGroupPage'),
  };
}

function restoreLoader() {
  vi.doUnmock('../../../../src/store/club-season/ncva');
  restoreBuild();
}

/** A team page's HTML by its gate path ('clubs/<club>/<season>/<team>'), rendered (the page is async); null for any other page. */
async function teamReader(team: { TeamSeasonPage: (p: { slug: string; season: string; team: string }) => unknown }, pagesToRead: ReadonlySet<string>) {
  const html = new Map<string, string>();
  for (const page of pagesToRead) {
    const [, slug, season, t] = page.split('/');
    html.set(page, await renderAsync(createElement(team.TeamSeasonPage as never, { slug, season, team: t })));
  }
  return (page: string): string | null => html.get(page) ?? null;
}

describe('every match of a team in a hidden round, the event’s flag on (the 13s’ rounds all hidden)', () => {
  afterAll(restoreLoader);

  it('says its matches are not shown, prints no count, and the prerender gate holds it to that', async () => {
    const f = rawFile();
    const ag = f.ageGroups.find((a: Raw) => a.name === '13');
    const rounds = new Set<number>(f.rounds.filter((r: Raw) => r.ageGroupId === ag.id).map((r: Raw) => r.id));
    const { view, team, list } = await withEntries(() => [
      { info: NCVA_EVENTS[0], season: '2025-26', fileName: 'x.json', file: loadNcvaEvent('hidden13', hideAsFetched(f, rounds, false)) },
    ]);
    const { checkLeaguePages, leagueFamilies } = await import('../../../../scripts/checks/lib/prerender/club-season-pages');
    // The 13s teams with a match (a team with none says so and prints its count, 0, as a public team would).
    const played = new Set(f.matches.flatMap((m: Raw) => [m.one.team, m.two.team]));
    const rows13 = new Set(
      f.teams.filter((t: Raw) => t.rows.every((r: Raw) => r.ageGroupId === ag.id) && t.rows.some((r: Raw) => played.has(r.id))).map((t: Raw) => t.slug),
    );
    const params = view.teamParams().filter((p) => rows13.has(p.team)).slice(0, 30);
    expect(params.length).toBeGreaterThan(0);
    const read = new Set(params.map((p) => `clubs/${p.slug}/${p.season}/${p.team}`));
    for (const p of params) {
      const t = textOf(await renderAsync(createElement(team.TeamSeasonPage, { slug: p.slug, season: p.season, team: p.team })));
      expect(t).toContain('Not shown: the team’s matches, in ');
      expect(t).not.toMatch(/\b0 matches\b/);
    }
    const failures: string[] = [];
    expect(checkLeaguePages(list, await teamReader(team, read), (m) => failures.push(m))).toBe(params.length);
    expect(failures).toEqual([]);
    const fam = leagueFamilies(list);
    expect(new Set(fam.leagueTeams)).toEqual(new Set(view.teamParams().map((p) => `clubs/${p.slug}/${p.season}/${p.team}`)));
    expect(new Set(fam.leagueRounds)).toEqual(new Set(view.roundParams().map((p) => `club-season/${p.season}/${p.key}/${p.ageGroup}/${p.round}`)));
  }, 180_000);
});

describe('one season with two events, the first with its results held back and age groups of its own', () => {
  afterAll(restoreLoader);

  it('gives every team one page and its own title, and the gate, the sitemap’s params and the samples agree', async () => {
    const b = rawFile();
    const a = hideAsFetched(structuredClone(b), new Set(), true);
    a.key = 'premier-league';
    for (const x of a.ageGroups) x.name = `Open ${x.name}`;
    for (const t of a.teams) if (t.byRow) t.slug = t.slug.replace('power-league-', 'premier-league-');
    // A twin: in the first event the team plays under another code (one club, one name, two codes, two pages).
    const twin = a.teams.find((t: Raw) => !t.byRow && t.clubSlug !== null && t.rows.length === 1)!;
    const twinOf = b.teams.find((t: Raw) => t.slug === twin.slug)!;
    twin.code = `${twin.code}X`;
    twin.slug = twin.code.toLowerCase();
    a.teams.sort((x: Raw, y: Raw) => (x.slug < y.slug ? -1 : x.slug > y.slug ? 1 : 0));
    const { view, team, list } = await withEntries(() => [
      { info: { ...NCVA_EVENTS[0], key: 'premier-league', title: 'Girls Premier League' }, season: '2025-26', fileName: 'a.json', file: loadNcvaEvent('a', a) },
      { info: NCVA_EVENTS[0], season: '2025-26', fileName: 'b.json', file: loadNcvaEvent('b', b) },
    ] as Entry[]);
    const { checkLeaguePages, leagueFamilies } = await import('../../../../scripts/checks/lib/prerender/club-season-pages');
    const { leagueSamples } = await import('../../../../scripts/checks/lib/club-season-samples');

    // One page a team, and the gate expects each once.
    const paths = view.teamParams().map((p) => `clubs/${p.slug}/${p.season}/${p.team}`);
    expect(new Set(paths).size).toBe(paths.length);
    const fam = leagueFamilies(list);
    expect(fam.leagueTeams).toHaveLength(new Set(fam.leagueTeams).size);
    expect(new Set(fam.leagueTeams)).toEqual(new Set(paths));
    expect(new Set(fam.leagueAgeGroups)).toEqual(new Set(view.ageGroupParams().map((p) => `club-season/${p.season}/${p.key}/${p.ageGroup}`)));

    // Every page's title its own: the twins carry their codes.
    const titles = view.teamParams().map((p) => String(team.teamSeasonMetadata(p.slug, p.season, p.team).title));
    expect(new Set(titles).size).toBe(titles.length);
    const pair = [twin.slug, twinOf.slug].map((slug) => String(team.teamSeasonMetadata(twin.clubSlug, '2025-26', slug).title));
    expect(pair[0]).toContain(`(${twin.code})`);
    expect(pair[1]).toContain(`(${twinOf.code})`);

    // The gate's data check over pages in one event, the other, and both.
    const both = b.teams.filter((t: Raw) => !t.byRow && t.clubSlug !== null && t.slug !== twinOf.slug).slice(0, 8);
    const read = new Set([twin, twinOf, ...both].map((t: Raw) => `clubs/${t.clubSlug}/2025-26/${t.slug}`));
    const failures: string[] = [];
    expect(checkLeaguePages(list, await teamReader(team, read), (m) => failures.push(m))).toBe(read.size);
    expect(failures).toEqual([]);

    // The smoke check's samples are pages the build makes (the largest standings are the second event's).
    const { dayParams } = await import('../../../../src/site/features/club-season/day-view');
    const made = new Set([
      '/club-season/your-teams',
      ...dayParams().map((p) => `/club-season/${p.season}/day/${p.date}`),
      ...view.ageGroupParams().map((p) => `/club-season/${p.season}/${p.key}/${p.ageGroup}`),
      ...view.roundParams().map((p) => `/club-season/${p.season}/${p.key}/${p.ageGroup}/${p.round}`),
      ...paths.map((p) => `/${p}`),
      // A club's own page (item 6: the samples take two of them), made for every record of the clubs file.
      ...(await import('../../../../src/store/clubs/clubs')).getClubSlugs().map((slug) => `/clubs/${slug}`),
    ]);
    const { samples } = leagueSamples();
    expect(samples.length).toBeGreaterThan(2);
    for (const x of samples) expect(made.has(x.path), `${x.kind} ${x.path}`).toBe(true);
  }, 240_000);
});

describe('two age groups of one event whose names give one address word', () => {
  afterAll(restoreLoader);

  it('gives each its own page, the earlier keeping its address', async () => {
    const f = rawFile();
    const later = f.ageGroups.reduce((m: Raw, x: Raw) => (x.order > m.order ? x : m));
    const earlier = f.ageGroups.find((x: Raw) => x.name === '17 Championship');
    later.name = '17-Championship';
    const { view, age } = await withEntries(() => [
      { info: NCVA_EVENTS[0], season: '2025-26', fileName: 'x.json', file: loadNcvaEvent('twins', f) },
    ]);
    const words = view.ageGroupParams().map((p) => p.ageGroup);
    expect(new Set(words).size).toBe(words.length);
    expect(words).toContain('17-championship');
    expect(words).toContain(`17-championship-${later.order}`);
    const h1 = (slug: string) =>
      textOf(/<h1[^>]*>([\s\S]*?)<\/h1>/.exec(renderToStaticMarkup(createElement(age.AgeGroupPage, { season: '2025-26', keyParam: 'power-league', ageGroup: slug })))![1]).trim();
    expect(h1('17-championship')).toBe(earlier.name);
    expect(h1(`17-championship-${later.order}`)).toBe(later.name);
    // Each round page is under its own age group's word.
    const rounds = view.roundParams().map((p) => `${p.ageGroup}/${p.round}`);
    expect(new Set(rounds).size).toBe(rounds.length);
  }, 120_000);
});

describe('a team whose club slug has no record in the clubs file', () => {
  afterAll(restoreLoader);

  it('has no page, no param, no gate entry and no link: it is plain text', async () => {
    const f = rawFile();
    const stale = f.teams.find((t: Raw) => !t.byRow && t.clubSlug !== null && t.rows.length === 1);
    stale.clubSlug = 'no-such-club';
    const { view, round, list } = await withEntries(() => [
      { info: NCVA_EVENTS[0], season: '2025-26', fileName: 'x.json', file: loadNcvaEvent('stale', f) },
    ]);
    const { leagueFamilies } = await import('../../../../scripts/checks/lib/prerender/club-season-pages');
    const { formerSlugRedirects } = await import('../../../../src/domain/club-season/club-season');
    expect(view.teamParams().some((p) => p.slug === 'no-such-club')).toBe(false);
    expect(leagueFamilies(list).leagueTeams.some((p) => p.includes('no-such-club'))).toBe(false);
    expect(formerSlugRedirects(list, view.clubHasRecord).some((r) => r.source.includes('no-such-club'))).toBe(false);
    // The round pages it plays on name it without a link.
    const row = stale.rows[0].id;
    const ag = f.ageGroups.find((x: Raw) => x.id === stale.rows[0].ageGroupId);
    let named = 0;
    for (const p of view.roundParams().filter((x) => x.ageGroup === ag.name.toLowerCase())) {
      const html = renderToStaticMarkup(createElement(round.RoundPage, { season: p.season, keyParam: p.key, ageGroup: p.ageGroup, round: p.round }));
      expect(html).not.toContain('/clubs/no-such-club/');
      if (textOf(html).includes(stale.rows[0].name)) named += 1;
    }
    expect(row).toBeGreaterThan(0);
    expect(named).toBeGreaterThan(0);
  }, 120_000);
});

describe('a team page’s description, one event publishing its standing and another holding its matches back', () => {
  afterAll(() => {
    vi.doUnmock('../../../../src/site/features/club-season/league-view');
    restoreBuild();
  });

  it('says it has the standing, and that the matches are not shown', async () => {
    stubBuild('volleyball');
    vi.doMock('../../../../src/site/features/club-season/league-view', async (original) => ({
      ...(await original<View>()),
      buildTeamView: () => ({
        name: 'Alpha 16 Red',
        club: { name: 'Alpha', href: '/clubs/alpha' },
        event: 'NCVA Girls Power League 2026-27 and NCVA Girls Premier League 2026-27',
        season: '2026-27',
        stamp: 'Scores as of Jan 10, 2027, 9:00 AM PT, from the NCVA’s results on TM2Sign',
        ageGroups: [{ name: '16s', href: '/club-season/2026-27/power-league/16' }],
        events: [],
        matchCount: 0,
        anyHidden: true,
        hasStanding: true,
        players: [],
        rosters: 'varsity rosters',
        canonical: '/clubs/alpha/2026-27/g16alpha1nc',
      }),
    }));
    const team = await import('../../../../src/site/features/club-season/pages/TeamSeasonPage');
    const d = String(team.teamSeasonMetadata('alpha', '2026-27', 'g16alpha1nc').description);
    expect(d).toContain('its standing; its matches are not shown until the NCVA makes the results public');
    expect(d).not.toContain('matches and standing are not shown');
  });
});

describe('a player whose ties at two clubs both cite the team', () => {
  afterAll(() => {
    vi.doUnmock('../../../../src/store/clubs/clubs');
    restoreBuild();
  });

  it('is one row, with every tie’s sources and the strongest tie’s status', async () => {
    stubBuild('volleyball');
    type Clubs = typeof import('../../../../src/store/clubs/clubs');
    const actual = await vi.importActual<Clubs>('../../../../src/store/clubs/clubs');
    const { rosterTeamId } = await import('../../../../src/domain/clubs/tm2-roster-address');
    // A tie that cites a team of the archive, at a club with a record, and a second tie of hers at another club with a
    // record, citing the same row, a weaker status, and one source of its own.
    const ties = actual.getVarsityClubAffiliations();
    const first = ties.find((t) => t.status !== 'past' && t.sources.some((s) => s.kind === 'league-roster' && rosterTeamId(s.url) !== null))!;
    const other = actual.getClubSlugs().find((c) => c !== first.club)!;
    const extraUrl = 'https://example.invalid/second-tie';
    const second = { ...first, club: other, status: 'past' as const, sources: [...first.sources, { ...first.sources[0], kind: 'club-site', url: extraUrl }] };
    vi.doMock('../../../../src/store/clubs/clubs', async () => ({ ...actual, getVarsityClubAffiliations: () => [...ties, second] }));
    const view = await import('../../../../src/site/features/club-season/league-view');
    const { statusWords } = await import('../../../../src/site/features/clubs/club-view');
    const row = rosterTeamId(first.sources.find((s) => s.kind === 'league-roster' && rosterTeamId(s.url) !== null)!.url)!;
    const entry = view.leagueEntries().find((e) => e.file.teams.some((t) => t.rows.some((r) => r.id === row)))!;
    const t = entry.file.teams.find((x) => x.rows.some((r) => r.id === row))!;
    const rows = view.teamPlayers(entry, t).filter((p) => p.key.endsWith(`${first.teamSlug}-${first.playerId}`));
    expect(rows).toHaveLength(1);
    expect(rows[0].sources.map((s) => s.url)).toEqual(expect.arrayContaining([...first.sources.map((s) => s.url), extraUrl]));
    expect(rows[0].status).toBe(statusWords(first, actual.getClub(first.club)!));
  }, 120_000);

  it('takes nothing from a tie that cites the same row for a season with no file', async () => {
    stubBuild('volleyball');
    vi.resetModules();
    type Clubs = typeof import('../../../../src/store/clubs/clubs');
    const actual = await vi.importActual<Clubs>('../../../../src/store/clubs/clubs');
    const { rosterTeamId } = await import('../../../../src/domain/clubs/tm2-roster-address');
    // Her tie cites a team of the archive. A second tie of hers, at another club and current, cites the same row id on a
    // roster of a season no event file holds, with a source of its own: the join reads it as no team, so the page must too.
    const ties = actual.getVarsityClubAffiliations();
    const isRoster = (s: (typeof ties)[number]['sources'][number]) => s.kind === 'league-roster' && rosterTeamId(s.url) !== null;
    const first = ties.find((t) => t.sources.some(isRoster))!;
    const cited = first.sources.find(isRoster)!;
    const other = actual.getClubSlugs().find((c) => c !== first.club)!;
    const extraUrl = 'https://example.invalid/other-season-tie';
    const second = {
      ...first,
      club: other,
      status: 'current' as const,
      sources: [{ ...cited, sourceDate: '1999-00' }, { ...cited, kind: 'club-site', url: extraUrl }],
    };
    vi.doMock('../../../../src/store/clubs/clubs', async () => ({ ...actual, getVarsityClubAffiliations: () => [second, ...ties] }));
    const view = await import('../../../../src/site/features/club-season/league-view');
    const { statusWords } = await import('../../../../src/site/features/clubs/club-view');
    const row = rosterTeamId(cited.url)!;
    const entry = view.leagueEntries().find((e) => e.file.teams.some((t) => t.rows.some((r) => r.id === row)))!;
    const t = entry.file.teams.find((x) => x.rows.some((r) => r.id === row))!;
    const rows = view.teamPlayers(entry, t).filter((p) => p.key.endsWith(`${first.teamSlug}-${first.playerId}`));
    expect(rows).toHaveLength(1);
    expect(rows[0].sources.map((s) => s.url)).not.toContain(extraUrl);
    expect(rows[0].status).toBe(statusWords(first, actual.getClub(first.club)!));
    expect(rows[0].facts.join(' ')).not.toContain('Listed with');
  }, 120_000);
});

