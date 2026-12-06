/**
 * data/field-hockey/clubs.json (SPEC §1.1j2, DESIGN §17): the committed file validates and holds every
 * load-time invariant; lib/players/clubs.ts serves it in display order (DESIGN §17.5); and a bad file —
 * built in memory from the real one, never written to disk — is refused at load with a message
 * that names what is wrong (the path, or the team, player and club).
 *
 * The file is research, not a script's output, so the counts pinned below change only with a new
 * sweep: when one lands, re-count from the file and update them together with README §Clubs and
 * DATA-SOURCES §1.1j2.
 */

import { readFileSync } from 'node:fs';
import path from 'node:path';

import { describe, expect, it } from 'vitest';

import {
  AffiliationSourceSchema,
  BANNED_HOSTS,
  CLUB_REGIONS,
  ClubSourceSchema,
  ClubsFileSchema,
  isAsOf,
  isBannedHost,
  isTieSourceVideo,
  clubSiteKey,
  type ClubsFile,
  type ClubsView,
  type Membership,
} from '../lib/players/clubs-schema';
import { goneFrom } from '../lib/players/player-index';
import {
  SEARCHED_REGIONS,
  clubDisplayName,
  getAffiliatedPlayer,
  getClub,
  getClubAffiliations,
  getClubSlugs,
  getClubs,
  getClubsFile,
  getClubsLastChecked,
  getJvClubAffiliations,
  getPlayerClubs,
  getTeamClubAffiliations,
  getVarsityClubAffiliations,
  loadClubs,
  type ClubJoinRows,
} from '../lib/players/clubs';
import { LEAGUES } from '../lib/leagues';
import { classOf, classYearAgrees, getAllEnrichedRosters, getAllJvSquads, getEnrichedTeamRoster, getRosters, type MergedPlayer } from '../lib/players/rosters';
import { isHttpsUrl, isResearched } from '../lib/schema-primitives';
import { getTeamBySlug } from '../lib/teams';
import { loadProblems, REPO } from './helpers';

/** The file as committed: clubs, and each tie under its person (`memberships`). */
const disk = JSON.parse(readFileSync(path.join(REPO, 'data', 'field-hockey', 'clubs.json'), 'utf8')) as ClubsFile;
/** The file as the pages read it: each membership found on its person's row this season, as a varsity or JV tie. */
const raw = getClubsFile();
/** The twelve club records the 2026-10-06 Southern California sweep added. */
const SOCAL_CLUBS: ReadonlySet<string> = new Set([
  'rush', 'coastal-clash', 'myto', 'knights-fhc', 'vcrd', 'bulldogs',
  'wc-riptide', 'la-tigers', 'sc-royals', 'hb-surfers', 'socal-strikers', 'oc-field-hockey-club',
]);
const teams = getAllEnrichedRosters();
const jvTeams = getAllJvSquads();
const season = getRosters().season;

/** The roster row a tie names (its person's varsity row, else her JV row), looked up here rather than through lib/players/clubs.ts. */
function rowOf(a: { teamSlug: string; playerId: string }): MergedPlayer | undefined {
  const on = (rows: ReadonlyArray<{ slug: string; players: readonly MergedPlayer[] }>) =>
    rows.find((t) => t.slug === a.teamSlug)?.players.find((p) => p.playerId === a.playerId);
  return on(teams) ?? on(jvTeams);
}

/** A tie on a row only her school's list carries: MaxPreps does not list her, so the row has no MaxPreps athlete. */
const onSchoolListOnly = (a: { teamSlug: string; playerId: string }) => rowOf(a)!.athleteIds.length === 0;

/** The index of the affiliation for `name` (at `club`, when a player has several). */
function at(name: string, club?: string): number {
  const i = raw.affiliations.findIndex((a) => a.fullName === name && (club === undefined || a.club === club));
  if (i < 0) throw new Error(`no affiliation for ${name}${club ? ` at ${club}` : ''}`);
  return i;
}

/** The membership of the person `name` (her registry name), at `club` when she has several. */
function member(f: ClubsFile, name: string, club?: string): Membership {
  const m = f.memberships.find((x) => x.name === name && (club === undefined || x.club === club));
  if (!m) throw new Error(`no membership for ${name}${club ? ` at ${club}` : ''}`);
  return m;
}

/** What the schema says about `f`, as `path: message` lines; [] when it passes. */
function refusals(f: unknown): string[] {
  const parsed = ClubsFileSchema.safeParse(f);
  return parsed.success ? [] : parsed.error.issues.map((i) => `${i.path.join('.')}: ${i.message}`);
}

/**
 * What loading `f` found wrong: the error loadClubs threw, else the roster drift it reported for a tie the rosters no
 * longer support (left out, not thrown: tests/helpers.ts loadProblems), else ''.
 */
function loadError(f: unknown, ...rest: [ClubJoinRows?, string?]): string {
  return loadProblems(() => loadClubs(f, ...rest));
}

/** Every URL the file holds: websites, program and roster pages, and every source. */
function allUrls(f: ClubsView): string[] {
  return [
    ...f.clubs.flatMap((c) => [
      ...(c.website ? [c.website] : []),
      ...c.programs.map((p) => p.source),
      ...c.rosterPages,
      ...c.sources.map((s) => s.url),
    ]),
    ...f.affiliations.flatMap((a) => a.sources.map((s) => s.url)),
    ...f.jvAffiliations.flatMap((a) => a.sources.map((s) => s.url)),
  ];
}

/** A tie the 2026-11-16 read of MAX Field Hockey's California pages added: its basis says so. */
const fromMaxfh1116 = (a: { basis: string }) => a.basis.endsWith('Read 2026-11-16.');

/** A tie the 2026-11-26 sweep of the rows no sweep had reached added: its basis says so. */
const fromSweep1126 = (a: { basis: string }) => a.basis.endsWith('Read 2026-11-26.');

/** A tie the 2026-11-27 comparison with the kept club rosters (data/field-hockey/club-rosters.json) added: its basis says so. */
const fromClubRosters1127 = (a: { basis: string }) => a.basis.includes('Found 2026-11-27 by pnpm compare-club-rosters:field-hockey');

/** Beatrix Monk's tie, moved from jvAffiliations on 2026-11-16 when her Los Gatos row was moved to varsity. */
const movedToVarsity1116 = (a: { basis: string }) => a.basis.includes('when her Los Gatos row was moved to varsity');

const countBy = <T>(xs: readonly T[], key: (x: T) => string) =>
  xs.reduce<Record<string, number>>((acc, x) => ({ ...acc, [key(x)]: (acc[key(x)] ?? 0) + 1 }), {});

describe('data/field-hockey/clubs.json', () => {
  it('validates against the contract, drops nothing in the parse, and is what lib/players/clubs.ts serves', () => {
    expect(refusals(disk)).toEqual([]);
    // The contract is strict: a key it does not know is refused, so the parse is the file.
    expect(ClubsFileSchema.parse(disk)).toEqual(disk);
    expect(loadClubs(disk)).toEqual(raw);
  });

  it('serves every membership on its person\'s row this season, and keeps one whose person is on none', () => {
    const served = new Set([...raw.affiliations, ...raw.jvAffiliations].map((a) => `${a.playerId} ${a.club}`));
    const shown = new Set([...teams, ...jvTeams].flatMap((t) => t.players.map((p) => p.playerId)));
    for (const m of disk.memberships) {
      if (served.has(`${m.playerId} ${m.club}`)) continue;
      // Shown nowhere: she is on no row the site shows this season (gone from her roster, graduated, or on a list
      // that is not her team's list of record).
      expect(shown.has(m.playerId), `${m.name} (${m.club})`).toBe(false);
    }
    expect(served.size).toBe(raw.affiliations.length + raw.jvAffiliations.length);
  });

  it('is for the rosters\' season', () => {
    expect(raw.season).toBe(season);
  });

  it('has unique club slugs, a real club behind every membership, and each (person, club) once', () => {
    const slugs = disk.clubs.map((c) => c.slug);
    expect(new Set(slugs).size).toBe(slugs.length);
    for (const m of disk.memberships) expect(slugs, `${m.name} -> ${m.club}`).toContain(m.club);
    const pairs = disk.memberships.map((m) => `${m.playerId} ${m.club}`);
    expect(new Set(pairs).size).toBe(pairs.length);
  });

  it('joins every affiliation to a varsity roster row of that team, under the row\'s own name', () => {
    for (const a of raw.affiliations) {
      const row = rowOf(a);
      expect(row, `${a.teamSlug} / ${a.fullName}`).toBeDefined();
      expect(row!.fullName).toBe(a.fullName);
      expect(row!.level, `${a.teamSlug} / ${a.fullName}`).toBe('varsity');
      expect(teams.find((t) => t.slug === a.teamSlug)!.players, `${a.teamSlug} / ${a.fullName}`).toContain(row);
      expect(getAffiliatedPlayer(a)).toEqual(row);
    }
  });

  it('agrees with the roster grade wherever a source states a class year', () => {
    let checked = 0;
    for (const a of raw.affiliations) {
      const row = rowOf(a)!;
      for (const s of a.sources) {
        if (s.statedClassYear === null || row.grade === null) continue;
        // The grade's class, or a rosterBehind conflict's corrected one (classYearAgrees).
        expect(classYearAgrees(season, row, s.statedClassYear), `${a.fullName} (${a.club}) ${s.url}`).toBe(true);
        checked += 1;
      }
    }
    expect(checked).toBeGreaterThan(0);
  });

  it('links only https pages, never social media, save a YouTube video a tie cites (owner decision, 2026-11-28)', () => {
    const urls = allUrls(raw);
    expect(urls.length).toBeGreaterThan(raw.affiliations.length);
    const tieUrls = new Set([...raw.affiliations, ...raw.jvAffiliations].flatMap((a) => a.sources.map((s) => s.url)));
    const clubUrls = new Set(allUrls({ ...raw, affiliations: [], jvAffiliations: [] }));
    for (const u of urls) {
      expect(new URL(u).protocol, u).toBe('https:');
      if (tieUrls.has(u) && !clubUrls.has(u) && isTieSourceVideo(u)) continue;
      const host = new URL(u).hostname;
      for (const banned of BANNED_HOSTS) {
        expect(host === banned || host.endsWith(`.${banned}`), u).toBe(false);
      }
    }
  });

  it('lets a tie cite a YouTube video, and nothing else of social media; a club record never', () => {
    const src = { kind: 'school-site', quote: 'x', statedSchool: null, statedClassYear: null, sourceDate: null } as const;
    expect(AffiliationSourceSchema.safeParse({ ...src, url: 'https://www.youtube.com/watch?v=abcdef12' }).success).toBe(true);
    expect(AffiliationSourceSchema.safeParse({ ...src, url: 'https://youtu.be/abcdef12' }).success).toBe(true);
    expect(AffiliationSourceSchema.safeParse({ ...src, url: 'https://www.instagram.com/p/abc' }).success).toBe(false);
    expect(AffiliationSourceSchema.safeParse({ ...src, url: 'https://notyoutube.com/watch' }).success).toBe(true);
    // A video's own address only: never the home page, a channel or a search.
    expect(AffiliationSourceSchema.safeParse({ ...src, url: 'https://www.youtube.com/shorts/abcdef12' }).success).toBe(true);
    for (const page of ['https://www.youtube.com/', 'https://www.youtube.com/@PalmaGirlsSoccer', 'https://www.youtube.com/channel/UC123456', 'https://www.youtube.com/watch', 'https://www.youtube.com/results?search_query=x', 'https://youtu.be/']) {
      expect(AffiliationSourceSchema.safeParse({ ...src, url: page }).success, page).toBe(false);
    }
    expect(ClubSourceSchema.safeParse({ url: 'https://www.youtube.com/@club', what: 'x' }).success).toBe(false);
  });

  it('gives every club and every affiliation a source, and keeps quotes to 300 characters', () => {
    for (const c of raw.clubs) expect(c.sources.length, c.slug).toBeGreaterThan(0);
    for (const a of raw.affiliations) {
      expect(a.sources.length, a.fullName).toBeGreaterThan(0);
      for (const s of a.sources) {
        expect(s.quote.length, s.url).toBeGreaterThan(0);
        expect(s.quote.length, s.url).toBeLessThanOrEqual(300);
      }
    }
  });

  it('dates every affiliation in one of the five asOf shapes, or not at all', () => {
    for (const a of raw.affiliations) if (a.asOf !== null) expect(isAsOf(a.asOf), `${a.fullName}: ${a.asOf}`).toBe(true);
  });

  it('ends every basis on a whole sentence, never clipped mid-word', () => {
    // A basis clipped to a length stops mid-word ("… use 'Lange") or mid-argument, and a maintainer
    // re-checking the tie loses what it rests on.
    for (const a of raw.affiliations) expect(a.basis, `${a.fullName} (${a.club})`).toMatch(/[.!?]['"’”)]?$/);
  });

  // The 21 rows MaxPreps added to Marin Academy (18) and Westmont (3) after the sweeps, swept 2026-10-07.
  const OCT_7_ROWS = new Set(
    ['marin-academy', 'westmont'].flatMap((slug) =>
      teams
        .find((t) => t.slug === slug)!
        .players.filter((p) => slug === 'marin-academy' || ['Kaylee True', 'Lexi True', 'Savannah Murdoch'].includes(p.fullName))
        .map((p) => p.playerId),
    ),
  );

  it('ties one of the 21 rows swept on 2026-10-07: Kaylee True to Fly FHC, from her own NCSA profile', () => {
    expect(OCT_7_ROWS.size).toBe(21);
    const found = raw.affiliations.filter((a) => OCT_7_ROWS.has(a.playerId));
    expect(found.map((a) => [a.teamSlug, a.fullName, a.club, a.clubTeam, a.status, a.asOf, a.confidence])).toEqual([
      ['westmont', 'Kaylee True', 'fly-fhc', 'U16', 'unknown', '2025', 'high'],
    ]);
    expect(found[0].sources.map((s) => [s.kind, s.statedSchool, s.statedClassYear])).toEqual([['ncsa', 'Westmont High School', 2028]]);
    expect(raw.jvAffiliations.filter((a) => OCT_7_ROWS.has(a.playerId))).toEqual([]);
  });

  it('ties one more player from the 2026-11-16 read of MAX Field Hockey: Margaux Schlumberger to RUSH, medium', () => {
    const found = raw.affiliations.filter(fromMaxfh1116);
    expect(found.map((a) => [a.teamSlug, a.fullName, a.club, a.clubTeam, a.status, a.asOf, a.confidence])).toEqual([
      ['harvard-westlake', 'Margaux Schlumberger', 'rush', null, 'unknown', null, 'medium'],
    ]);
    expect(found[0].sources.map((s) => [s.kind, s.statedSchool, s.statedClassYear, new URL(s.url).hostname])).toEqual([
      ['other', 'Harvard-Westlake', 2027, 'maxfh.longstreth.com'],
      ['other', 'Harvard-Westlake', 2027, 'maxfh.longstreth.com'],
    ]);
    // Her VCRD tie (the joint 'RUSH DEVILS' squad) stands: MAX's 'Rush' may mean that squad, so the RUSH tie is medium.
    expect(raw.affiliations.some((a) => a.fullName === 'Margaux Schlumberger' && a.club === 'vcrd' && a.status === 'current')).toBe(true);
    expect(raw.jvAffiliations.filter(fromMaxfh1116)).toEqual([]);
  });

  it('ties four players from the 2026-11-26 sweep of the rows no sweep had reached, each re-read by a refuter', () => {
    // The sweep's fifth, Newport Harbor's Kate Shepherd, is on a row only her school's list carries: pinned below.
    const found = raw.affiliations.filter((a) => fromSweep1126(a) && !onSchoolListOnly(a));
    expect(found.map((a) => [a.teamSlug, a.fullName, a.club, a.clubTeam, a.status, a.asOf, a.confidence])).toEqual([
      ['corning', 'Aliza Thuemler', 'chico-hotshots', null, 'current', '2026-08-05', 'high'],
      ['convent-sacred-heart', 'Alexandra Dorf', 'sf-hawks', null, 'current', null, 'medium'],
      ['mt-carmel', 'Aashi Gauba', 'htc', 'HTC - California', 'current', '2026-08-27', 'high'],
      // A listed player's tie until MaxPreps listed Marina (the 2026-12-05 roster read): hers by her name, on her MaxPreps row since.
      ['marina', 'Anna Schwab', 'vcrd', null, 'current', null, 'high'],
    ]);
    // An NCSA page gives no date: its club season ("2024") is not one.
    for (const a of found) for (const s of a.sources.filter((x) => x.kind === 'ncsa')) expect(s.sourceDate, a.fullName).toBeNull();
    expect(raw.jvAffiliations.filter(fromSweep1126)).toEqual([]);
  });

  it('ties the players found by the 2026-11-27 comparison with the kept club rosters: two to SF Hawks, and Lucy Miller to RUSH on the owner\'s word', () => {
    const pin = (a: (typeof raw.affiliations)[number]) => [a.teamSlug, a.fullName, a.club, a.status, a.confidence, a.sources.map((x) => [x.kind, x.url, x.statedClassYear])];
    const source = (year: number) => [['club-site', 'https://sfyouthfieldhockey.com/current-players/', year]];
    expect(raw.affiliations.filter(fromClubRosters1127).map(pin)).toEqual([
      ['convent-sacred-heart', 'Julia Ahlstrand', 'sf-hawks', 'current', 'medium', source(2028)],
      // Left out as a common name until the owner confirmed her club and school (2026-11-27); RUSH's page is the source.
      ['scripps-ranch', 'Lucy Miller', 'rush', 'current', 'medium', [['club-site', 'https://www.rushfieldhockey.org/player-directory/elite-performance-group/lucy-miller/', 2029]]],
    ]);
    expect(raw.jvAffiliations.filter(fromClubRosters1127).map(pin)).toEqual([['marin-academy', 'Quinn Wintroub', 'sf-hawks', 'current', 'medium', source(2030)]]);
  });

  describe('NorCal, as researched 2026-10-03, 2026-10-04 and 2026-10-05 (changes only with a new sweep)', () => {
    // These sweeps covered the 49 NorCal schools (SCVAL, BVAL, PCAL, MCAL, EAL), and the counts here are
    // over them: their ties, and the 16 clubs they found (HTC among them, whose record the 2026-10-06
    // Southern California sweep re-read and moved to San Diego). The SoCal sweep's are pinned below.
    const SWEPT = new Set(['scval', 'bval', 'pcal', 'mcal', 'eal']);
    const swept = teams.filter((t) => SWEPT.has(getTeamBySlug(t.slug)!.league));
    // Ties from the 2026-10-07 sweep of the rows MaxPreps added later are pinned in their own test below.
    // Beatrix Monk's tie moved here from jvAffiliations on 2026-11-16 with her row: it is pinned with the JV ties below.
    const norcal = raw.affiliations.filter(
      (a) => SWEPT.has(getTeamBySlug(a.teamSlug)!.league) && !OCT_7_ROWS.has(a.playerId) && !movedToVarsity1116(a) && !fromSweep1126(a) && !fromClubRosters1127(a),
    );
    const norcalClubs = raw.clubs.filter((c) => !SOCAL_CLUBS.has(c.slug));
    const players = new Set(norcal.map((a) => `${a.teamSlug} ${a.playerId}`));
    const schools = new Set(norcal.map((a) => a.teamSlug));

    it('holds 16 clubs and 94 affiliations: 80 of the 811 varsity rows, at 25 of the 49 swept schools', () => {
      expect(norcalClubs).toHaveLength(16);
      expect(norcal).toHaveLength(94);
      expect(players.size).toBe(80);
      expect(schools.size).toBe(25);
      const rows = swept.flatMap((t) => t.players.map((p) => ({ team: t.slug, level: p.level })));
      // 840 rows when swept; the 2026-10-07 BVAL and MCAL roster refresh added 20 no sweep has covered
      // (Marin Academy's 18 and Westmont's 3, less one Tamalpais row MaxPreps dropped), and the 2026-11-13
      // re-read of every roster 76 more (not swept for clubs either).
      // 936 until the rosters were built from the player registry (2026-12-05): the 28 JV players on Los Gatos'
      // MaxPreps varsity page are its JV squad's since, and the 16 Hollister players MaxPreps lists twice are one row each.
      expect(rows).toHaveLength(892);
      expect(rows.filter((r) => r.level !== 'varsity')).toEqual([]);
      expect(swept).toHaveLength(49);
      expect(teams).toHaveLength(102);
      // 842 Southern California rows until the 2026-11-13 re-read, 867 until the 2026-12-05 one (Marina's 20, one at Westview).
      // 888 until the rosters were built from the player registry (2026-12-05): Newport Harbor's 20, from its school's
      // list (MaxPreps lists nobody), less five rows MaxPreps lists twice (Huntington Beach 2, Granite Hills 2, Harvard-Westlake 1).
      expect(teams.filter((t) => !SWEPT.has(getTeamBySlug(t.slug)!.league)).flatMap((t) => t.players)).toHaveLength(903);
    });

    it('counts 71 current, 13 past and 10 unknown; 79 high and 15 medium', () => {
      expect(countBy(norcal, (a) => a.status)).toEqual({ current: 71, past: 13, unknown: 10 });
      expect(countBy(norcal, (a) => a.confidence)).toEqual({ high: 79, medium: 15 });
      expect(norcal.filter((a) => a.status === 'unknown').map((a) => a.fullName).sort()).toEqual([
        'Amelia Zedonis',
        'Brooklyn Barnard',
        'Colette Boyd',
        'Emma Traverso',
        'Gabrielle Moll',
        'Kira Kelly',
        'Maisy Martin',
        'Olivia Council',
        'Riya Mehrotra',
        'Ruhee Bhatnagar',
      ]);
    });

    it('rests on 254 source entries on 120 distinct URLs, by kind', () => {
      // An entry is one page backing one tie: a club roster or a news story naming several players
      // is one page and several entries, so README §Clubs and DATA-SOURCES §1.1j2 give both counts.
      const sources = norcal.flatMap((a) => a.sources);
      // 2026-11-13 added two: Junali Dutta's own SportsRecruits profiles, read rendered, for her NorCal Impact tie.
      // 2026-11-28 added one: SF Hawks' current-players page (already cited) for Beatrix Hom, listed there as Beatrice.
      expect(sources).toHaveLength(254);
      expect(new Set(sources.map((s) => s.url)).size).toBe(120);
      // URLs, not pages: two pages are cited under two URLs each (Stick Together's 2025 all-league
      // page with and without its trailing slash, Gabrielle Moll's MaxPreps career page under two
      // name slugs), so the ties rest on 118 pages (103 from the 2026-10-03 sweep, 106 with 2026-10-04's, 116 before 2026-11-13).
      const page = (url: string) => url.replace(/\/$/, '').replace(/\/athletes\/[^/]+\/bio\/?\?careerid=/, '/careerid=');
      expect(new Set(sources.map((s) => page(s.url))).size).toBe(118);
      expect(countBy(sources, (s) => s.kind)).toEqual({
        sportsrecruits: 69,
        'club-site': 50,
        news: 34,
        event: 31,
        ncsa: 29,
        other: 19,
        'maxpreps-career': 19,
        'school-site': 2,
        hudl: 1,
      });
      const kinds = Object.keys(countBy(sources, (s) => s.kind));
      const urlsOf = (kind: string) => new Set(sources.filter((s) => s.kind === kind).map((s) => s.url)).size;
      expect(Object.fromEntries(kinds.map((k) => [k, urlsOf(k)]))).toEqual({
        sportsrecruits: 45,
        'club-site': 11,
        news: 6,
        event: 3,
        ncsa: 25,
        other: 9,
        'maxpreps-career': 19,
        'school-site': 2,
        hudl: 1,
      });
      // The one URL filed under two kinds (news for five players, other for two), hence 121 by kind.
      const urls = [...new Set(sources.map((s) => s.url))];
      const kindsAt = (url: string) => new Set(sources.filter((s) => s.url === url).map((s) => s.kind));
      expect(urls.filter((url) => kindsAt(url).size > 1)).toEqual(['https://www.sticktogetherfh.com/all-league-2025/']);
      // HTC's sources as the first sweep recorded them; the 2026-10-06 re-read changed its region and wording, not its sources.
      expect(new Set(norcalClubs.flatMap((c) => c.sources.map((s) => s.url))).size).toBe(86);
      expect(norcalClubs.flatMap((c) => c.sources)).toHaveLength(91);
    });

    it('ties players to nine clubs, and none to the other seven', () => {
      const byClub = Object.fromEntries(
        norcalClubs
          .map((c) => [c.slug, norcal.filter((a) => a.club === c.slug)] as const)
          .filter(([, list]) => list.length > 0)
          .map(([slug, list]) => [slug, { ...{ current: 0, past: 0, unknown: 0 }, ...countBy(list, (a) => a.status) }]),
      );
      expect(byClub).toEqual({
        'sf-hawks': { current: 32, past: 0, unknown: 0 },
        'norcal-impact': { current: 25, past: 0, unknown: 0 },
        'fly-fhc': { current: 5, past: 4, unknown: 4 },
        infinity: { current: 2, past: 6, unknown: 1 },
        lightning: { current: 1, past: 1, unknown: 1 },
        'golden-gate-rippers': { current: 0, past: 1, unknown: 0 },
        'd-city': { current: 0, past: 1, unknown: 3 },
        'chico-hotshots': { current: 4, past: 0, unknown: 1 },
        htc: { current: 2, past: 0, unknown: 0 },
      });
      expect(norcalClubs.filter((c) => !byClub[c.slug]).map((c) => c.slug).sort()).toEqual([
        'hayward-hawks',
        'lions',
        'pac-heights',
        'performance-fh',
        'roseville-fhc',
        'sj-khalsa',
        'stryker',
      ]);
    });

    it('ties three Davis players to NorCal Impact from the 2026-08-27 NFHCA watchlist (Kate Loscutoff, not Margaret)', () => {
      const davis = raw.affiliations.filter((a) => a.teamSlug === 'davis');
      expect(davis.map((a) => [a.fullName, rowOf(a)!.grade, a.club, a.status, a.asOf])).toEqual([
        ['Kira Kelly', 11, 'norcal-impact', 'current', '2026-08-27'],
        ['Kate Loscutoff', 12, 'norcal-impact', 'current', '2026-08-27'],
        ['Amelia Zedonis', 11, 'norcal-impact', 'current', '2026-08-27'],
        ['Kira Kelly', 11, 'd-city', 'unknown', '2025-08-28'],
        ['Kate Loscutoff', 12, 'd-city', 'past', '2024'],
        ['Amelia Zedonis', 11, 'd-city', 'unknown', '2025-08-28'],
        ['Maisy Martin', 11, 'd-city', 'unknown', null],
      ]);
      for (const a of davis.filter((x) => x.club === 'd-city' && x.status === 'unknown' && x.asOf !== null)) {
        expect(a.sources.map((s) => s.url)).toEqual(['https://nfhca.org/2025-high-school-watchlist/']);
        expect(a.sources[0].quote).toMatch(/ \| Davis Senior High School \| D-City \| Sophomore \| /);
      }
      const losc = davis.find((x) => x.club === 'd-city' && x.fullName === 'Kate Loscutoff')!;
      expect(losc.sources.map((s) => [s.kind, s.statedClassYear])).toEqual([['ncsa', 2027]]);
      for (const a of davis.filter((x) => x.club === 'norcal-impact')) {
        expect(a.sources.map((s) => s.url)).toEqual(['https://nfhca.org/nfhca-2026-high-school-watchlist/']);
        expect(a.sources[0].quote.startsWith('Davis Senior High School | NorCal Impact FHC | ')).toBe(true);
      }
      expect(teams.find((t) => t.slug === 'davis')!.players.some((p) => p.fullName === 'Margaret Loscutoff')).toBe(true);
    });

    it('places the clubs by region, with none on the Peninsula or the Central Coast', () => {
      expect(countBy(norcalClubs, (c) => c.region)).toEqual({
        'san-francisco': 2,
        'south-bay': 7,
        'east-bay': 2,
        marin: 1,
        sacramento: 2,
        'north-state': 1,
        'san-diego': 1,
      });
    });

    it('ties 13 players to more than one club', () => {
      const n = Object.values(countBy(norcal, (a) => `${a.teamSlug} ${a.playerId}`)).filter((k) => k > 1).length;
      expect(n).toBe(13);
    });

    it('dates each club record: the first sweep’s on capturedAt, the three EAL-area clubs a day later, the SoCal ones and HTC on 2026-10-06', () => {
      expect(raw.capturedAt).toBe('2026-10-03');
      const day = (slug: string) =>
        SOCAL_CLUBS.has(slug) || slug === 'htc' ? '2026-10-06' : ['d-city', 'roseville-fhc', 'chico-hotshots'].includes(slug) ? '2026-10-04' : '2026-10-03';
      for (const c of raw.clubs) expect(c.checkedOn, c.slug).toBe(day(c.slug));
      expect(getClubsLastChecked()).toBe('2026-10-06');
    });

    it('ties two Pleasant Valley players to Chico Hotshots from their own MaxPreps career pages', () => {
      const pv = raw.affiliations.filter((a) => a.teamSlug === 'pleasant-valley');
      expect(pv.map((a) => [a.fullName, rowOf(a)!.grade, a.club, a.status, a.asOf, a.confidence, a.clubTeam])).toEqual([
        ['Lilah Letcher', 11, 'chico-hotshots', 'current', '2026-09-29', 'high', 'U19'],
        ['Kate Panighetti', 12, 'chico-hotshots', 'current', '2026-05-20', 'high', 'U19'],
      ]);
      for (const a of pv) {
        expect(a.sources.map((s) => [s.kind, s.statedSchool, s.sourceDate])).toEqual([['maxpreps-career', 'Pleasant Valley', a.asOf]]);
        expect(a.sources[0].quote).toContain('"clubOrganizationName":"Chico Hotshots","clubOrganizationCity":"Chico","clubOrganizationStateCode":"CA","sport":"Field Hockey"');
      }
    });

    it('finds players in four of the five NorCal leagues and in every Southern California group', () => {
      const byLeague = Object.fromEntries(
        LEAGUES.map((l) => {
          // The 2026-11-26 sweep's three ties and the 2026-11-27 comparison's are pinned in their own tests.
          const inLeague = raw.affiliations.filter((a) => getTeamBySlug(a.teamSlug)!.league === l.id && !fromSweep1126(a) && !fromClubRosters1127(a));
          return [
            l.id,
            [new Set(inLeague.map((a) => `${a.teamSlug} ${a.playerId}`)).size, new Set(inLeague.map((a) => a.teamSlug)).size],
          ];
        }),
      );
      expect(byLeague).toEqual({
        // 36 as swept; Los Gatos' Beatrix Monk (moved to varsity 2026-11-16) is the 37th.
        scval: [37, 12],
        // 18 at 6 schools as swept; Westmont's Kaylee True (2026-10-07) is the 19th.
        bval: [19, 6],
        pcal: [0, 0],
        mcal: [17, 4],
        eal: [9, 3],
        sunset: [7, 3],
        city: [33, 9],
        'north-county': [20, 8],
        metro: [4, 2],
        independents: [4, 1],
      });
    });
  });

  describe('Southern California, as researched 2026-10-06 (changes only with a new sweep)', () => {
    const SOCAL_LEAGUES = new Set(['sunset', 'city', 'north-county', 'metro', 'independents']);
    // The 2026-11-16 MAX Field Hockey read added one SoCal tie, pinned in its own test below.
    const socal = raw.affiliations.filter(
      (a) => SOCAL_LEAGUES.has(getTeamBySlug(a.teamSlug)!.league) && !fromMaxfh1116(a) && !fromSweep1126(a) && !fromClubRosters1127(a),
    );
    const LEVY_MAXPREPS =
      'https://www.maxpreps.com/ca/studio-city/harvard-westlake-wolverines/athletes/eleanor-levy/bio/?careerid=nrdsamg37e6p9';

    it("adds, on 2026-10-13, Eleanor Levy's MaxPreps club entry as a second source on her VCRD tie, which it dates", () => {
      const levy = socal.find((a) => a.fullName === 'Eleanor Levy')!;
      expect([levy.club, levy.status, levy.confidence, levy.asOf]).toEqual(['vcrd', 'current', 'high', '2026-10-09']);
      expect(levy.sources.map((s) => [s.kind, s.statedSchool, s.statedClassYear, s.sourceDate])).toEqual([
        ['sportsrecruits', 'Harvard-Westlake', 2030, null],
        ['maxpreps-career', 'Harvard-Westlake', 2030, '2026-10-09'],
      ]);
      expect(levy.sources[1].url).toBe(LEVY_MAXPREPS);
      // The only source on any tie from that read: every other club it found was already linked, or not field hockey.
      expect(raw.affiliations.flatMap((a) => a.sources).filter((s) => s.url.includes('/bio/?careerid=') && s.sourceDate === '2026-10-09')).toHaveLength(1);
    });

    it('adds 12 clubs and 76 ties: 68 of the 842 varsity rows, at 23 of the 53 schools', () => {
      expect(raw.clubs.filter((c) => SOCAL_CLUBS.has(c.slug))).toHaveLength(12);
      expect(raw.clubs).toHaveLength(28);
      expect(socal).toHaveLength(76);
      // 170, the one 2026-10-07 tie and the one 2026-11-16 tie (both above), Beatrix Monk's tie moved from
      // jvAffiliations (2026-11-16), the 2026-11-26 sweep's three, and the 2026-11-27 comparison's two varsity ties
      // (Julia Ahlstrand; Lucy Miller, on the owner's decision), and Marina's Anna Schwab, a listed player's tie until
      // MaxPreps listed her team (2026-12-05).
      // …and Newport Harbor's Kate Shepherd, on a row of her school's list: a tie like any other since 2026-12-05.
      expect(raw.affiliations).toHaveLength(180);
      expect(new Set(socal.map((a) => `${a.teamSlug} ${a.playerId}`)).size).toBe(68);
      expect(new Set(socal.map((a) => a.teamSlug)).size).toBe(23);
      // Nothing from the SoCal sweep is on a NorCal row, and nothing from the NorCal sweeps on a SoCal one.
      expect(raw.affiliations.filter((a) => !fromMaxfh1116(a) && !movedToVarsity1116(a) && !fromSweep1126(a) && !fromClubRosters1127(a)).length - socal.length).toBe(95);
    });

    it('counts 61 current, 6 past and 9 unknown; 63 high and 13 medium', () => {
      expect(countBy(socal, (a) => a.status)).toEqual({ current: 61, past: 6, unknown: 9 });
      expect(countBy(socal, (a) => a.confidence)).toEqual({ high: 63, medium: 13 });
      // The one tie on the revised nickname rule (2026-10-06): pages say "Abby", the roster Abigail.
      const abby = socal.find((a) => a.fullName === 'Abigail Karlander')!;
      expect([abby.club, abby.confidence, abby.sources.map((s) => s.statedSchool)]).toEqual(['rush', 'medium', [null, null]]);
    });

    it('rests on 173 source entries on 117 distinct URLs, by kind', () => {
      // Not counted: the one source added since, from the 2026-10-13 read of claimed MaxPreps pages.
      const sources = socal.flatMap((a) => a.sources).filter((s) => s.url !== LEVY_MAXPREPS);
      expect(sources).toHaveLength(173);
      expect(new Set(sources.map((s) => s.url)).size).toBe(117);
      expect(countBy(sources, (s) => s.kind)).toEqual({
        sportsrecruits: 80,
        other: 34,
        event: 20,
        'maxpreps-career': 15,
        'club-site': 13,
        ncsa: 8,
        fieldlevel: 3,
      });
    });

    it('ties players to seven clubs: HTC (now in San Diego) and six of the twelve new ones', () => {
      const byClub: Record<string, Record<string, number>> = {};
      for (const a of socal) {
        byClub[a.club] ??= { current: 0, past: 0, unknown: 0 };
        byClub[a.club][a.status]++;
      }
      expect(byClub).toEqual({
        htc: { current: 24, past: 0, unknown: 4 },
        rush: { current: 14, past: 1, unknown: 1 },
        myto: { current: 13, past: 1, unknown: 1 },
        vcrd: { current: 6, past: 0, unknown: 0 },
        'wc-riptide': { current: 0, past: 0, unknown: 1 },
        'coastal-clash': { current: 2, past: 4, unknown: 1 },
        'knights-fhc': { current: 2, past: 0, unknown: 1 },
      });
      expect([...SOCAL_CLUBS].filter((slug) => !byClub[slug]).sort()).toEqual([
        'bulldogs',
        'hb-surfers',
        'la-tigers',
        'oc-field-hockey-club',
        'sc-royals',
        'socal-strikers',
      ]);
    });

    it('places the twelve new clubs in four Southern California areas, none in the Inland Empire, and HTC in San Diego', () => {
      expect(countBy(raw.clubs.filter((c) => SOCAL_CLUBS.has(c.slug) || c.slug === 'htc'), (c) => c.region)).toEqual({
        'san-diego': 5,
        ventura: 2,
        'los-angeles': 2,
        'orange-county': 4,
      });
      expect(raw.clubs.some((c) => c.region === 'inland-empire' || c.region === 'elsewhere')).toBe(false);
    });

    it('ties 7 players to more than one club, and never credits a bare "Rush Devils" to one', () => {
      const n = Object.values(countBy(socal, (a) => `${a.teamSlug} ${a.playerId}`)).filter((k) => k > 1).length;
      expect(n).toBe(7);
      // "Rush Devils" is a joint RUSH and VCRD squad: a RUSH or VCRD tie needs a page that names the club.
      for (const a of socal.filter((x) => x.club === 'rush' || x.club === 'vcrd')) {
        const names = a.club === 'rush' ? /\bRUSH\b(?! ?Devils)|Rush Field Hockey|Rush FH|rushfieldhockey|"RUSH"|Rush:/i : /VCRD|Ventura County Red Devils/;
        expect(a.sources.some((s) => names.test(s.quote) || names.test(s.url)), `${a.fullName} (${a.club})`).toBe(true);
      }
    });
  });

});

describe('data/field-hockey/clubs.json: ties on a row only the school\'s list carries', () => {
  const listed = raw.affiliations.filter(onSchoolListOnly);

  it('ties a listed player to VCRD, from her own page (2026-11-26)', () => {
    // Two until MaxPreps listed Marina (2026-12-05): Anna Schwab's tie is on her MaxPreps row since.
    expect(listed.map((a) => [a.teamSlug, a.fullName, a.club, a.clubTeam, a.status, a.asOf, a.confidence])).toEqual([
      ['newport-harbor', 'Kate Shepherd', 'vcrd', 'VCRD/Rush Devils', 'current', null, 'high'],
    ]);
    for (const a of listed) {
      // MaxPreps lists nobody for her team, so its list of record is the school's, and she is a row of it.
      const roster = getEnrichedTeamRoster(a.teamSlug)!;
      expect(roster.record, a.fullName).toBe('school');
      expect(roster.players.map((p) => p.fullName), a.fullName).toContain(a.fullName);
      expect(a.sources.map((s) => [s.kind, s.statedSchool, s.statedClassYear]), a.fullName).toEqual([
        ['sportsrecruits', 'Newport Harbor High School', 2028],
      ]);
      expect(a.basis, a.fullName).toMatch(/Read 2026-11-26\.$/);
    }
  });

  it('serves them as it does any varsity tie: by her person, joined to her row', () => {
    for (const a of listed) {
      expect(getVarsityClubAffiliations()).toContain(a);
      expect(getAffiliatedPlayer(a)).toMatchObject({ fullName: a.fullName, playerId: a.playerId, athleteIds: [], careerUrl: null, level: 'varsity' });
      expect(getPlayerClubs(a.teamSlug, a.playerId)).toEqual([a]);
      expect(getTeamClubAffiliations(a.teamSlug)).toEqual([a]);
      expect(getClubAffiliations(a.club)).toContain(a);
    }
  });

  it('names a listed player by her person, like any other: an unknown club and a tie given twice are refused', () => {
    const anna = member(disk, 'Anna Schwab');
    const withAnna = (memberships: unknown[]) => ({ ...structuredClone(disk), memberships });
    expect(loadError(withAnna([anna]))).toBe('');
    expect(loadError(withAnna([{ ...anna, club: 'nope' }]))).toMatch(/memberships\.0\.club: nope is not a club/);
    expect(loadError(withAnna([anna, anna]))).toMatch(/duplicate membership: Anna Schwab \(p[0-9a-f]+\) \/ vcrd/);
    expect(loadError(withAnna([{ ...anna, teamSlug: 'marina' }]))).toMatch(/Unrecognized key/);
  });
});

describe('data/field-hockey/clubs.json: jvAffiliations', () => {
  it('holds 3 ties for 2 Los Gatos JV players, each on a JV row with a class year that agrees', () => {
    // Marin Academy's Quinn Wintroub (2026-11-27) is pinned with the comparison's other tie above.
    const jv = raw.jvAffiliations.filter((a) => !fromClubRosters1127(a));
    expect(jv.map((a) => [a.fullName, rowOf(a)!.grade, a.club, a.status, a.clubTeam])).toEqual([
      ['Casey Moorehouse', 9, 'norcal-impact', 'current', null],
      ['Casey Moorehouse', 9, 'sf-hawks', 'current', null],
      // Her name as Los Gatos' own JV list spells it, the list its JV squad is read from.
      ['Colette von Klemperer', 10, 'norcal-impact', 'current', null],
    ]);
    // Beatrix Monk's tie was the fourth until 2026-11-16, when her row moved to varsity and the tie with it.
    const monk = raw.affiliations.filter(movedToVarsity1116);
    expect(monk.map((a) => [a.fullName, rowOf(a)!.level, a.club, a.status, a.clubTeam])).toEqual([
      ['Beatrix Monk', 'varsity', 'norcal-impact', 'current', 'U16'],
    ]);
    expect(monk[0].sources.map((s) => s.kind)).toEqual(['sportsrecruits', 'other']);
    for (const a of jv) {
      expect(a.teamSlug).toBe('los-gatos');
      expect(rowOf(a)!.level, a.fullName).toBe('jv');
      expect(rowOf(a)!.fullName).toBe(a.fullName);
      for (const s of a.sources) expect(s.statedClassYear, a.fullName).toBe(classOf(season, rowOf(a)!.grade!));
      expect(a.basis, a.fullName).toMatch(/[.!?]['"’”)]?$/);
    }
  });

  it('resolves each JV tie to its JV roster row', () => {
    for (const a of getJvClubAffiliations()) {
      const row = getAffiliatedPlayer(a);
      expect(row.fullName, a.fullName).toBe(a.fullName);
      expect(row.level, a.fullName).toBe('jv');
    }
  });

  it('keeps them out of everything that lists varsity ties', () => {
    expect(getJvClubAffiliations()).toEqual(raw.jvAffiliations);
    const jvPlayers = new Set(raw.jvAffiliations.map((a) => `${a.teamSlug} ${a.playerId}`));
    const served = getClubSlugs().flatMap((slug) => getClubAffiliations(slug));
    expect(served).toHaveLength(raw.affiliations.length);
    expect(served.filter((a) => jvPlayers.has(`${a.teamSlug} ${a.playerId}`))).toEqual([]);
    for (const a of raw.jvAffiliations) {
      expect(getPlayerClubs(a.teamSlug, a.playerId)).toEqual([]);
      expect(getTeamClubAffiliations(a.teamSlug)).not.toContainEqual(a);
    }
  });
});

describe('lib/players/clubs.ts', () => {
  it('orders clubs by region, then most tied players, then display name (DESIGN §17.5)', () => {
    expect(getClubSlugs()).toEqual([
      'sf-hawks',
      'pac-heights',
      'norcal-impact',
      'fly-fhc',
      'infinity',
      'lightning',
      'performance-fh',
      'sj-khalsa',
      'stryker',
      'hayward-hawks',
      'lions',
      'golden-gate-rippers',
      'd-city',
      'roseville-fhc',
      'chico-hotshots',
      'vcrd',
      'bulldogs',
      'wc-riptide',
      'la-tigers',
      'oc-field-hockey-club',
      'sc-royals',
      'socal-strikers',
      'hb-surfers',
      'htc',
      'rush',
      'myto',
      'coastal-clash',
      'knights-fhc',
    ]);
    expect(getClubs().map((c) => c.slug)).toEqual(getClubSlugs());
    // The rule, not just today's result: regions in CLUB_REGIONS order, counts never rising within one.
    const clubs = getClubs();
    for (let i = 1; i < clubs.length; i++) {
      const [a, b] = [clubs[i - 1], clubs[i]];
      const ra = CLUB_REGIONS.indexOf(a.region);
      const rb = CLUB_REGIONS.indexOf(b.region);
      expect(ra, b.slug).toBeLessThanOrEqual(rb);
      if (ra !== rb) continue;
      const [na, nb] = [getClubAffiliations(a.slug).length, getClubAffiliations(b.slug).length];
      expect(na, b.slug).toBeGreaterThanOrEqual(nb);
      if (na === nb) expect(clubDisplayName(a).localeCompare(clubDisplayName(b)), b.slug).toBeLessThan(0);
    }
  });

  it('looks clubs up by slug, and goes by the short name when there is one', () => {
    expect(getClub('nope')).toBeUndefined();
    const hawks = getClub('sf-hawks')!;
    expect(hawks.name).toBe('San Francisco Youth Field Hockey Club');
    expect(clubDisplayName(hawks)).toBe('SF Hawks');
    const performance = getClub('performance-fh')!;
    expect(performance.shortName).toBeNull();
    expect(clubDisplayName(performance)).toBe(performance.name);
  });

  it('serves each club\'s affiliations in file order, and [] for a club no tracked player is tied to', () => {
    const hawks = getClubAffiliations('sf-hawks');
    // 32, Convent's Alexandra Dorf from the 2026-11-26 sweep and Julia Ahlstrand from the 2026-11-27 comparison.
    expect(hawks).toHaveLength(34);
    expect(hawks).toEqual(raw.affiliations.filter((a) => a.club === 'sf-hawks'));
    expect(getClubAffiliations('pac-heights')).toEqual([]);
    expect(getClubAffiliations('nope')).toEqual([]);
    const total = getClubSlugs().reduce((n, slug) => n + getClubAffiliations(slug).length, 0);
    expect(total).toBe(raw.affiliations.length);
  });

  it('serves a team\'s affiliations', () => {
    const si = getTeamClubAffiliations('st-ignatius');
    expect(si).toHaveLength(16);
    expect(si.every((a) => a.teamSlug === 'st-ignatius')).toBe(true);
    expect(getTeamClubAffiliations('valley-christian')).toEqual([]);
  });

  it('serves a player\'s clubs current first, then unknown, then past', () => {
    const mh = raw.affiliations[at('Melanie Henderson', 'norcal-impact')];
    const clubs = getPlayerClubs(mh.teamSlug, mh.playerId);
    expect(clubs.map((a) => a.status)).toEqual(['current', 'past', 'past']);
    expect(clubs[0].club).toBe('norcal-impact');
    expect(new Set(clubs.map((a) => a.club))).toEqual(new Set(['norcal-impact', 'fly-fhc', 'lightning']));
    const riya = raw.affiliations[at('Riya Mehrotra')];
    expect(getPlayerClubs(riya.teamSlug, riya.playerId).map((a) => [a.club, a.status])).toEqual([['fly-fhc', 'unknown']]);
    expect(getPlayerClubs(mh.teamSlug, 'nope')).toEqual([]);
    // The rule over every player: statuses never go back up the order.
    const rank = { current: 0, unknown: 1, past: 2 } as const;
    for (const a of raw.affiliations) {
      const ranks = getPlayerClubs(a.teamSlug, a.playerId).map((x) => rank[x.status]);
      expect(ranks, a.fullName).toEqual([...ranks].sort((x, y) => x - y));
    }
  });

  it('serves the roster row each affiliation joined to, and refuses a pair no affiliation names', () => {
    // Ella Rennie's San Dieguito Academy row has no grade from any source.
    const ella = raw.affiliations[at('Ella Rennie')];
    expect(getAffiliatedPlayer(ella).grade).toBeNull();
    expect(() => getAffiliatedPlayer({ teamSlug: 'st-ignatius', playerId: 'nope' })).toThrow(/no roster row/);
  });

  it('names the eleven areas notes[] says were searched: six in NorCal, five in SoCal', () => {
    expect(SEARCHED_REGIONS).toEqual([
      'san-francisco', 'peninsula', 'south-bay', 'east-bay', 'marin', 'central-coast',
      'ventura', 'los-angeles', 'orange-county', 'inland-empire', 'san-diego',
    ]);
    for (const r of SEARCHED_REGIONS) expect(CLUB_REGIONS).toContain(r);
    expect(SEARCHED_REGIONS).not.toContain('sacramento');
    expect(SEARCHED_REGIONS).not.toContain('north-state');
    for (const c of getClubs()) if (!SEARCHED_REGIONS.includes(c.region)) expect(['sacramento', 'north-state', 'elsewhere'], c.slug).toContain(c.region);
  });
});

describe('lib/players/clubs-schema.ts helpers', () => {
  it('isBannedHost matches a social host or its subdomain, never a substring', () => {
    expect(isBannedHost('https://www.instagram.com/p/abc')).toBe(true);
    expect(isBannedHost('https://x.com/club')).toBe(true);
    expect(isBannedHost('https://m.facebook.com/club')).toBe(true);
    expect(isBannedHost('https://www.tiktok.com/@club')).toBe(true);
    expect(isBannedHost('https://twitter.com/club')).toBe(true);
    expect(isBannedHost('https://www.threads.net/@club/post/1')).toBe(true);
    expect(isBannedHost('https://youtu.be/abc')).toBe(true);
    expect(isBannedHost('https://www.youtube.com/watch?v=abc')).toBe(true);
    expect(isBannedHost('https://t.co/abc')).toBe(true);
    expect(isBannedHost('https://fb.me/abc')).toBe(true);
    expect(isBannedHost('https://pt.co/')).toBe(false);
    expect(isBannedHost('https://www.maxpreps.com/ca/')).toBe(false);
    expect(isBannedHost('https://notx.com/')).toBe(false);
    expect(isBannedHost('https://x.com.example.org/')).toBe(false);
    expect(isBannedHost('not a url')).toBe(false);
  });

  it('clubSiteKey reads a Google Site by two path segments and a TeamLinkt site by one', () => {
    expect(clubSiteKey('https://sites.google.com/view/dcityhockeyclub/about-us/current-roster')).toBe('sites.google.com/view/dcityhockeyclub');
    expect(clubSiteKey('https://sites.google.com/djusd.net/dhsfieldhockey/home')).toBe('sites.google.com/djusd.net/dhsfieldhockey');
    expect(clubSiteKey('https://leagues.teamlinkt.com/chicohotshotsfieldhockey/Divisions')).toBe('leagues.teamlinkt.com/chicohotshotsfieldhockey');
    expect(clubSiteKey('https://leagues.teamlinkt.com/leagues/NewsItem/34623/39251')).toBe('leagues.teamlinkt.com/leagues');
    expect(clubSiteKey('https://www.flyfhc.com/programs/')).toBe('flyfhc.com');
    expect(clubSiteKey('https://leagues.teamlinkt.com/ChicoHotshotsFieldHockey')).toBe('leagues.teamlinkt.com/chicohotshotsfieldhockey');
    expect(clubSiteKey('https://sites.google.com/a/example.org/one/home')).toBe('sites.google.com/a/example.org/one');
    expect(clubSiteKey('https://sites.google.com/a/example.org/two/home')).toBe('sites.google.com/a/example.org/two');
  });

  it('isHttpsUrl wants a parseable https URL', () => {
    expect(isHttpsUrl('https://flyfhc.com/')).toBe(true);
    expect(isHttpsUrl('http://flyfhc.com/')).toBe(false);
    expect(isHttpsUrl('javascript:alert(1)')).toBe(false);
    expect(isHttpsUrl('flyfhc.com')).toBe(false);
  });

  it('isAsOf takes the five shapes and nothing else', () => {
    for (const ok of ['2026-07-08', '2025-10', '2025', '2025-26', '1999-00', '2015-2018', '2026-2026']) {
      expect(isAsOf(ok), ok).toBe(true);
    }
    for (const bad of ['2025-13', '2025-00', '2025/26', '2025-27', '2018-2015', '2026-02-30', '26-27', '2025-1', '', 'Fall 2025']) {
      expect(isAsOf(bad), bad).toBe(false);
    }
  });
});

describe('a bad file is refused at load', () => {
  it('loads the untouched file', () => {
    expect(loadError(structuredClone(disk))).toBe('');
  });

  it('loads a placeholder with no club, which isResearched reads as no research (a recruiting build before its first round)', () => {
    const placeholder = { ...structuredClone(disk), notes: [], clubs: [], memberships: [] };
    expect(loadError(placeholder)).toBe('');
    expect(isResearched(placeholder.notes, placeholder.clubs.length)).toBe(false);
    expect(isResearched(raw.notes, raw.clubs.length)).toBe(true);
    expect(isResearched([], 1)).toBe(true);
  });

  it('refuses a class year that disagrees with the grade her list gives, naming the player', () => {
    const bad = structuredClone(disk);
    const row = rowOf(raw.affiliations[at('Caitlyn Hughes')])!;
    expect(row.provenance.grade).toBe('list');
    member(bad, 'Caitlyn Hughes').sources[0].statedClassYear = classOf(season, row.grade!) + 1;
    const msg = loadError(bad);
    expect(msg).toMatch(/class of/);
    expect(msg).toContain('Caitlyn Hughes');
    // Her first source is the NFHCA 2026 high school watchlist, filed as an `event`.
    expect(msg).toContain(`clubs: st-ignatius / Caitlyn Hughes (sf-hawks): event source says class of ${classOf(season, row.grade!) + 1}, the roster shows grade ${row.grade}`);
  });

  it('checks a class year against a grade from another source when her list gives none', () => {
    const bad = structuredClone(disk);
    const row = rowOf(raw.affiliations[at('Junali Dutta')])!;
    expect(row.provenance.grade).not.toBe('list');
    expect(row.grade).not.toBeNull();
    member(bad, 'Junali Dutta').sources[0].statedClassYear = classOf(season, row.grade!) - 1;
    const msg = loadError(bad);
    expect(msg).toMatch(/class of/);
    expect(msg).toContain('Junali Dutta');
  });

  it('lets a league-roster source marked classYearDiffers be one year off the grade, and no more (owner decision, 2026-11-25)', () => {
    const row = rowOf(raw.affiliations[at('Caitlyn Hughes')])!;
    const withSource = (offset: number, kind: 'league-roster' | 'event' = 'league-roster') => {
      const f = structuredClone(disk);
      Object.assign(member(f, 'Caitlyn Hughes').sources[0], { kind, statedClassYear: classOf(season, row.grade!) + offset, classYearDiffers: true });
      return loadError(f);
    };
    expect(withSource(1)).toBe('');
    expect(withSource(-1)).toBe('');
    expect(withSource(2)).toContain('league-roster source says class of');
    expect(withSource(1, 'event')).toMatch(/only a league-roster source may differ from the roster grade/);
  });

  it('lets any class year stand for a player with no grade anywhere', () => {
    const ok = structuredClone(disk);
    expect(rowOf(raw.affiliations[at('Ella Rennie')])!.grade).toBeNull();
    for (const s of member(ok, 'Ella Rennie').sources) s.statedClassYear = 2035;
    expect(loadError(ok)).toBe('');
  });

  it('refuses a membership of a club that is not in clubs[], with its path', () => {
    const bad = structuredClone(disk);
    bad.memberships[3].club = 'nope';
    expect(refusals(bad)).toEqual(['memberships.3.club: nope is not a club in clubs[]']);
    expect(loadError(bad)).toContain('memberships.3.club: nope is not a club in clubs[]');
  });

  it('keeps the membership of a person on no row this season, and shows it nowhere', () => {
    const away = structuredClone(disk);
    // A person who is on no field hockey row this season (a player of another sport).
    const elsewhere = 'p0000000000';
    away.memberships[0].playerId = elsewhere;
    expect([...teams, ...jvTeams].some((t) => t.players.some((p) => p.playerId === elsewhere))).toBe(false);
    expect(goneFrom(elsewhere)).toBeNull();
    expect(loadError(away)).toBe('');
    expect(loadClubs(away).affiliations).toHaveLength(raw.affiliations.length - 1);
  });

  it('shows the row\'s own name, whatever the membership calls her (pnpm build-players keeps it the registry\'s)', () => {
    const renamed = structuredClone(disk);
    member(renamed, 'Caitlyn Hughes').name = 'Kaitlyn Hughes';
    expect(loadClubs(renamed).affiliations[at('Caitlyn Hughes')].fullName).toBe('Caitlyn Hughes');
  });

  it('serves a JV player\'s tie as a JV tie, on her JV row, and checks its class year there', () => {
    const casey = member(disk, 'Casey Moorehouse', 'norcal-impact');
    expect(raw.jvAffiliations.some((a) => a.playerId === casey.playerId && a.club === 'norcal-impact')).toBe(true);
    const year = structuredClone(disk);
    member(year, 'Casey Moorehouse', 'norcal-impact').sources[0].statedClassYear = 2027;
    expect(loadError(year)).toMatch(/Casey Moorehouse \(norcal-impact\): sportsrecruits source says class of 2027, the roster shows grade 9/);
  });

  it('reads each tie\'s team off the rows: a team the rosters do not hold has no ties, and nothing is refused', () => {
    const without: ClubJoinRows = { varsity: teams.filter((t) => t.slug !== 'st-ignatius'), jv: jvTeams };
    expect(loadError(disk, without)).toBe('');
    const view = loadClubs(disk, without);
    expect(view.affiliations).toEqual(raw.affiliations.filter((x) => x.teamSlug !== 'st-ignatius'));
    expect(view.jvAffiliations).toEqual(raw.jvAffiliations);
  });

  it('names no season: the player index says which season\'s rows it is of', () => {
    expect(refusals({ ...structuredClone(disk), season: '26-27' })).toEqual([': Unrecognized key: "season"']);
  });

  it('refuses a social-media page anywhere: a source, a website, a program or roster page', () => {
    const club = disk.clubs.findIndex((c) => c.programs.length > 0 && c.website !== null);
    const source = structuredClone(disk);
    source.memberships[2].sources[0].url = 'https://www.instagram.com/p/abc123/';
    expect(refusals(source)).toEqual(['memberships.2.sources.0.url: social media is not a source']);
    expect(loadError(source)).toContain('memberships.2.sources.0.url: social media is not a source');
    const website = structuredClone(disk);
    website.clubs[club].website = 'https://www.facebook.com/someclub';
    expect(refusals(website)).toEqual([`clubs.${club}.website: social media is not a source`]);
    const program = structuredClone(disk);
    program.clubs[club].programs[0].source = 'https://x.com/someclub/status/1';
    expect(refusals(program)).toEqual([`clubs.${club}.programs.0.source: social media is not a source`]);
    const roster = structuredClone(disk);
    roster.clubs[club].rosterPages.push('https://www.tiktok.com/@someclub');
    expect(refusals(roster)).toEqual([`clubs.${club}.rosterPages.${roster.clubs[club].rosterPages.length - 1}: social media is not a source`]);
    const clubSource = structuredClone(disk);
    clubSource.clubs[club].sources[0].url = 'https://twitter.com/someclub';
    expect(refusals(clubSource)).toEqual([`clubs.${club}.sources.0.url: social media is not a source`]);
  });

  it('refuses a URL that is not https', () => {
    const club = disk.clubs.findIndex((c) => c.website !== null);
    const http = structuredClone(disk);
    http.clubs[club].website = http.clubs[club].website!.replace(/^https:/, 'http:');
    expect(refusals(http)).toEqual([`clubs.${club}.website: expected an https URL`]);
    const junk = structuredClone(disk);
    junk.memberships[0].sources[0].url = 'javascript:alert(1)';
    expect(refusals(junk)).toEqual(['memberships.0.sources.0.url: expected an https URL']);
  });

  it('refuses a duplicate club slug and a duplicate membership', () => {
    const club = structuredClone(disk);
    club.clubs.push(structuredClone(club.clubs[1]));
    expect(refusals(club)).toEqual([`clubs.${disk.clubs.length}.slug: duplicate club slug ${disk.clubs[1].slug}`]);
    const twice = structuredClone(disk);
    twice.memberships.push(structuredClone(twice.memberships[0]));
    const first = disk.memberships[0];
    expect(refusals(twice)).toEqual([`memberships.${disk.memberships.length}: duplicate membership: ${first.name} (${first.playerId}) / ${first.club}`]);
    // The same player at a second club is not a duplicate.
    const second = structuredClone(disk);
    second.memberships.push({ ...structuredClone(second.memberships[0]), club: 'pac-heights' });
    expect(refusals(second)).toEqual([]);
  });

  it('refuses a membership or a club with no source', () => {
    const tie = structuredClone(disk);
    tie.memberships[0].sources = [];
    expect(refusals(tie)).toEqual(['memberships.0.sources: a membership needs at least one source']);
    const club = structuredClone(disk);
    club.clubs[0].sources = [];
    expect(refusals(club)).toEqual(['clubs.0.sources: a club needs at least one source']);
  });

  it('refuses an asOf in no known shape', () => {
    for (const asOf of ['2025/26', '2025-27', '2018-2015', 'last fall']) {
      const bad = structuredClone(disk);
      bad.memberships[0].asOf = asOf;
      expect(refusals(bad), asOf).toHaveLength(1);
      expect(refusals(bad)[0], asOf).toMatch(/^memberships\.0\.asOf: /);
    }
  });

  it('refuses a quote over 300 characters, and an empty one', () => {
    const at300 = structuredClone(disk);
    at300.memberships[0].sources[0].quote = 'x'.repeat(300);
    expect(refusals(at300)).toEqual([]);
    const over = structuredClone(disk);
    over.memberships[0].sources[0].quote = 'x'.repeat(301);
    expect(refusals(over)).toHaveLength(1);
    expect(refusals(over)[0]).toMatch(/^memberships\.0\.sources\.0\.quote: /);
    const empty = structuredClone(disk);
    empty.memberships[0].sources[0].quote = '';
    expect(refusals(empty)[0]).toMatch(/^memberships\.0\.sources\.0\.quote: /);
  });

  it('refuses a status, kind, confidence or region outside its list, and an id that is no player id', () => {
    const cases: Array<[string, (f: ClubsFile) => void]> = [
      ['memberships.0.status', (f) => ((f.memberships[0] as { status: string }).status = 'former')],
      ['memberships.0.sources.0.kind', (f) => ((f.memberships[0].sources[0] as { kind: string }).kind = 'instagram')],
      ['memberships.0.confidence', (f) => ((f.memberships[0] as { confidence: string }).confidence = 'low')],
      ['clubs.0.region', (f) => ((f.clubs[0] as { region: string }).region = 'las-vegas')],
      ['memberships.0.playerId', (f) => (f.memberships[0].playerId = 'not-an-id')],
    ];
    for (const [where, edit] of cases) {
      const bad = structuredClone(disk);
      edit(bad);
      expect(refusals(bad).map((r) => r.split(':')[0]), where).toEqual([where]);
    }
  });

  it('takes a roster row ruled out for a player (notSame), once, and never for a roster one of her ties cites', () => {
    const m = disk.memberships[0];
    const entry = { playerId: m.playerId, name: m.name, rosterName: 'Somebody Else', url: 'https://example.org/teams/1/roster', basis: 'Two people: a test.' };
    const ok = structuredClone(disk);
    ok.notSame = [entry];
    expect(refusals(ok)).toEqual([]);
    const twice = structuredClone(disk);
    twice.notSame = [entry, { ...entry }];
    expect(refusals(twice).map((r) => r.split(':')[0])).toEqual(['notSame.1']);
    const cited = structuredClone(disk);
    cited.notSame = [{ ...entry, url: m.sources[0].url }];
    expect(refusals(cited).map((r) => r.split(':')[0])).toEqual(['notSame.0.url']);
    const noBasis = structuredClone(disk);
    noBasis.notSame = [{ ...entry, basis: '' }];
    expect(refusals(noBasis).map((r) => r.split(':')[0])).toEqual(['notSame.0.basis']);
  });
});
