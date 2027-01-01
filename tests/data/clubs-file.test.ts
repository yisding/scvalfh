/**
 * data/field-hockey/clubs.json (DATA-SOURCES §1.1j2, DESIGN §17): the committed file validates and joins the rosters;
 * src/store/clubs/clubs.ts serves it in display order (DESIGN §17.5); and a bad file, built in memory from the real
 * one and never written to disk, is refused at load with a message that names what is wrong (the path, or the
 * team, player and club).
 *
 * The file is research that people add to every week, so nothing here names a club, a player or a count of it:
 * a rule is checked over whatever the file holds, on its first tie or on a roster row made up for the case.
 */

import { existsSync, readFileSync } from 'node:fs';
import path from 'node:path';

import { describe, expect, it } from 'vitest';

import {
  AffiliationSourceSchema,
  CLUB_REGIONS,
  ClubSourceSchema,
  ClubsFileSchema,
  isAsOf,
  isBannedHost,
  clubSiteKey,
  type ClubsFile,
  type Membership,
  clubDisplayName,
} from '../../src/domain/clubs/clubs-schema';
import { goneFrom } from '../../src/store/players/player-index';
import {
  getAffiliatedPlayer,
  getClub,
  getClubAffiliations,
  getClubSlugs,
  getClubs,
  getClubsFile,
  getJvClubAffiliations,
  getPlayerClubs,
  getTeamClubAffiliations,
  getVarsityClubAffiliations,
  loadClubTiesForCopy,
  loadClubs,
  type ClubJoinRows,
} from '../../src/store/clubs/clubs';
import { SPORT_IDS } from '../../src/catalog/sports/current';
import { getAllEnrichedRosters, getAllJvSquads, getRosters } from '../../src/store/players/rosters';
import { classOf, classYearAgrees } from '../../src/domain/players/class-years';
import { type MergedPlayer } from '../../src/domain/players/roster-row';
import { isHttpsUrl, isResearched } from '../../src/core/schema-primitives';
import { loadProblems, REPO } from '../support/helpers';

/** The file as committed: clubs, and each tie under its person (`memberships`). */
const disk = JSON.parse(readFileSync(path.join(REPO, 'data', 'field-hockey', 'clubs.json'), 'utf8')) as ClubsFile;
/** The file as the pages read it: each membership found on its person's row this season, as a varsity or JV tie. */
const raw = getClubsFile();
const teams = getAllEnrichedRosters();
const jvTeams = getAllJvSquads();
const season = getRosters().season;

/** The roster row a tie names (its person's varsity row, else her JV row), looked up here rather than through src/store/clubs/clubs.ts. */
function rowOf(a: { teamSlug: string; playerId: string }): MergedPlayer | undefined {
  const on = (rows: ReadonlyArray<{ slug: string; players: readonly MergedPlayer[] }>) =>
    rows.find((t) => t.slug === a.teamSlug)?.players.find((p) => p.playerId === a.playerId);
  return on(teams) ?? on(jvTeams);
}

/** A tie on a row only her school's list carries: MaxPreps does not list her, so the row has no MaxPreps athlete. */
const onSchoolListOnly = (a: { teamSlug: string; playerId: string }) => rowOf(a)!.athleteIds.length === 0;

/** What the schema says about `f`, as `path: message` lines; [] when it passes. */
function refusals(f: unknown): string[] {
  const parsed = ClubsFileSchema.safeParse(f);
  return parsed.success ? [] : parsed.error.issues.map((i) => `${i.path.join('.')}: ${i.message}`);
}

/**
 * What loading `f` found wrong: the error loadClubs threw, else the roster drift it reported for a tie the rosters no
 * longer support (left out, not thrown: tests/support/helpers.ts loadProblems), else ''.
 */
function loadError(f: unknown, ...rest: [ClubJoinRows?, string?]): string {
  return loadProblems(() => loadClubs(f, ...rest));
}

/** What the committed file itself reports: a roster refresh can drop a tied player, which is no fault of the file's. */
const committedDrift = loadError(disk);

/** A tie of the file as served, and the membership on disk it was read from: what the cases below change. */
const tie = raw.affiliations[0];
const tieIndex = disk.memberships.findIndex((m) => m.playerId === tie.playerId && m.club === tie.club);
/** `tie`'s membership in a copy `f` of the file. */
const member = (f: ClubsFile): Membership => f.memberships[tieIndex];

/**
 * The rows with `tie`'s player's own row changed: a grade given, where it came from, or the squad she is on. Her
 * memberships' class years are not the case's business, so the cases that set a grade clear them (`onlyTie`).
 */
function rowsWith(over: Partial<MergedPlayer>, level: 'varsity' | 'jv' = 'varsity'): ClubJoinRows {
  const row: MergedPlayer = { ...rowOf(tie)!, conflicts: [], level, ...over };
  const without = teams.map((t) => (t.slug === tie.teamSlug ? { ...t, players: t.players.filter((p) => p.playerId !== tie.playerId) } : t));
  const put = <T extends { slug: string; players: readonly MergedPlayer[] }>(rows: readonly T[]) =>
    rows.map((t) => (t.slug === tie.teamSlug ? { ...t, players: [...t.players, row] } : t));
  return level === 'varsity' ? { varsity: put(without), jv: jvTeams } : { varsity: without, jv: put(jvTeams.some((t) => t.slug === tie.teamSlug) ? jvTeams : [...jvTeams, { slug: tie.teamSlug, players: [] }]) };
}

/** A copy of the file with `tie`'s membership alone, its first source stating `classYear`. */
function onlyTie(classYear: number | null, over: Record<string, unknown> = {}): ClubsFile {
  const f = structuredClone(disk);
  const m = member(f);
  const source: Membership['sources'][number] = { ...m.sources[0], statedClassYear: classYear };
  delete source.classYearDiffers;
  m.sources = [Object.assign(source, over)];
  f.memberships = [m];
  return f;
}

describe('data/field-hockey/clubs.json', () => {
  it('validates against the contract, drops nothing in the parse, and is what src/store/clubs/clubs.ts serves', () => {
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

  it('serves a tie on a row only her school\'s list carries as it does any varsity tie: by her person, joined to her row', () => {
    for (const a of raw.affiliations.filter(onSchoolListOnly)) {
      expect(getVarsityClubAffiliations()).toContain(a);
      expect(getAffiliatedPlayer(a)).toMatchObject({ fullName: a.fullName, playerId: a.playerId, athleteIds: [], careerUrl: null, level: 'varsity' });
      expect(getPlayerClubs(a.teamSlug, a.playerId)).toContain(a);
      expect(getTeamClubAffiliations(a.teamSlug)).toContain(a);
      expect(getClubAffiliations(a.club)).toContain(a);
    }
  });
});

describe('every sport’s clubs.json', () => {
  it.each(SPORT_IDS.filter((s) => existsSync(path.join(REPO, 'data', s, 'clubs.json'))))('%s: a club cites each page once', (sport) => {
    const file = JSON.parse(readFileSync(path.join(REPO, 'data', sport, 'clubs.json'), 'utf8')) as ClubsFile;
    // Its page links each source, by address (src/site/features/clubs/ClubSources.tsx).
    for (const c of file.clubs) expect(new Set(c.sources.map((s) => s.url)).size, c.slug).toBe(c.sources.length);
  });
});

describe('data/field-hockey/clubs.json: jvAffiliations', () => {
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

describe('src/store/clubs/clubs.ts', () => {
  it('orders clubs by region, then most tied players, then display name (DESIGN §17.5)', () => {
    expect(getClubs().map((c) => c.slug)).toEqual(getClubSlugs());
    expect([...getClubSlugs()].sort()).toEqual(disk.clubs.map((c) => c.slug).sort());
    // Regions in CLUB_REGIONS order, counts never rising within one.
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
    for (const c of getClubs()) {
      expect(getClub(c.slug)).toBe(c);
      expect(clubDisplayName(c), c.slug).toBe(c.shortName ?? c.name);
    }
  });

  it('serves each club\'s affiliations in file order, and [] for a club no tracked player is tied to', () => {
    for (const slug of getClubSlugs()) expect(getClubAffiliations(slug), slug).toEqual(raw.affiliations.filter((a) => a.club === slug));
    expect(getClubAffiliations('nope')).toEqual([]);
  });

  it('serves a team\'s affiliations', () => {
    for (const t of teams) expect(getTeamClubAffiliations(t.slug), t.slug).toEqual(raw.affiliations.filter((a) => a.teamSlug === t.slug));
  });

  it('serves a player\'s clubs current first, then unknown, then past', () => {
    expect(getPlayerClubs(tie.teamSlug, 'nope')).toEqual([]);
    const rank = { current: 0, unknown: 1, past: 2 } as const;
    for (const a of raw.affiliations) {
      const clubs = getPlayerClubs(a.teamSlug, a.playerId);
      expect(new Set(clubs), a.fullName).toEqual(new Set(raw.affiliations.filter((x) => x.playerId === a.playerId)));
      const ranks = clubs.map((x) => rank[x.status]);
      expect(ranks, a.fullName).toEqual([...ranks].sort((x, y) => x - y));
    }
  });

  it('serves the roster row each affiliation joined to, and refuses a pair no affiliation names', () => {
    expect(() => getAffiliatedPlayer({ teamSlug: tie.teamSlug, playerId: 'nope' })).toThrow(/no roster row/);
  });
});

describe('src/domain/clubs/clubs-schema.ts helpers', () => {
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
    expect(() => loadClubs(structuredClone(disk))).not.toThrow();
  });

  it('loads a placeholder with no club, which isResearched reads as no research (a recruiting build before its first round)', () => {
    const placeholder = { ...structuredClone(disk), notes: [], clubs: [], memberships: [] };
    expect(loadError(placeholder)).toBe('');
    expect(isResearched(placeholder.notes, placeholder.clubs.length)).toBe(false);
    expect(isResearched(raw.notes, raw.clubs.length)).toBe(true);
    expect(isResearched([], 1)).toBe(true);
  });

  it('refuses a class year that disagrees with the grade her list gives, naming the player', () => {
    const rows = rowsWith({ grade: 11, provenance: { ...rowOf(tie)!.provenance, grade: 'list' } });
    expect(loadError(onlyTie(classOf(season, 11)), rows)).toBe('');
    const kind = member(disk).sources[0].kind;
    expect(loadError(onlyTie(classOf(season, 11) + 1), rows)).toContain(
      `clubs: ${tie.teamSlug} / ${tie.fullName} (${tie.club}): ${kind} source says class of ${classOf(season, 11) + 1}, the roster shows grade 11`,
    );
  });

  it('leaves a tie its row no longer supports out of the pages, and keeps it in the ties the kept club-roster copy answers for', () => {
    const rows = rowsWith({ grade: 11, provenance: { ...rowOf(tie)!.provenance, grade: 'list' } });
    const off = onlyTie(classOf(season, 11) + 1);
    expect(loadClubs(off, rows).affiliations).toEqual([]);
    // What --write and the file test both read (tests/support/helpers.ts clubsViewOf keeps it too): never fewer than the test asks.
    expect(loadClubTiesForCopy(off, rows).map((a) => [a.playerId, a.club])).toEqual([[tie.playerId, tie.club]]);
  });

  it('checks a class year against a grade from another source when her list gives none', () => {
    const elsewhere = { kind: 'news', source: 'https://news.test/story', derived: false, preferred: false } as const;
    const rows = rowsWith({ grade: 11, provenance: { ...rowOf(tie)!.provenance, grade: elsewhere } });
    expect(loadError(onlyTie(classOf(season, 11)), rows)).toBe('');
    const msg = loadError(onlyTie(classOf(season, 11) - 1), rows);
    expect(msg).toMatch(/class of/);
    expect(msg).toContain(tie.fullName);
  });

  it('lets a league-roster source or her own page marked classYearDiffers be one year off the grade, and no more (owner decisions, 2026-11-25 and 2026-12-14)', () => {
    const rows = rowsWith({ grade: 11 });
    const withSource = (offset: number, kind: 'league-roster' | 'hudl' | 'event' = 'league-roster') =>
      loadError(onlyTie(classOf(season, 11) + offset, { kind, classYearDiffers: true, sourceDate: null }), rows);
    expect(withSource(1)).toBe('');
    expect(withSource(-1)).toBe('');
    expect(withSource(2)).toContain('league-roster source says class of');
    expect(withSource(1, 'hudl')).toBe('');
    expect(withSource(2, 'hudl')).toContain('hudl source says class of');
    expect(withSource(1, 'event')).toMatch(/only a league-roster source or the player's own recruiting page may differ from the roster grade/);
  });

  it('lets a league roster that gives its team\'s birth years be any class those years admit, and no other (owner decision, 2026-12-14)', () => {
    const rows = rowsWith({ grade: 9 });
    const born = classOf(season, 9) - 18;
    const withYears = (teamBirthYears: number[], kind = 'league-roster', over: object = {}) =>
      loadError(onlyTie(classOf(season, 9) - 2, { kind, teamBirthYears, sourceDate: null, ...over }), rows);
    expect(withYears([born, born + 1])).toBe('');
    expect(withYears([born - 1, born])).toBe('');
    expect(withYears([born - 3, born - 2])).toContain('source says class of');
    expect(withYears([born], 'event')).toMatch(/only a league-roster source that states a class year may give its team's birth years/);
    expect(withYears([born], 'league-roster', { classYearDiffers: true })).toMatch(/only a league-roster source that states a class year may give its team's birth years/);
  });

  it('holds a league-roster source\'s sourceDate to the club season (YYYY-YY) or null, as it picks the event file a row id is looked up in', () => {
    const rows = rowsWith({ grade: 11 });
    const withDate = (sourceDate: string | null, kind = 'league-roster') => loadError(onlyTie(classOf(season, 11), { kind, sourceDate }), rows);
    expect(withDate('2025-26')).toBe('');
    expect(withDate(null)).toBe('');
    for (const bad of ['2025-2026', '2025-27', '2025 Fall Season', '2025']) expect(withDate(bad), bad).toMatch(/sourceDate: a league-roster source's sourceDate is the club season/);
    expect(withDate('2025 Fall Season', 'event')).toBe('');
  });

  it('lets any class year stand for a player with no grade anywhere', () => {
    expect(loadError(onlyTie(2035), rowsWith({ grade: null, gradeClass: null }))).toBe('');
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
    member(away).playerId = elsewhere;
    expect([...teams, ...jvTeams].some((t) => t.players.some((p) => p.playerId === elsewhere))).toBe(false);
    expect(goneFrom(elsewhere)).toBeNull();
    expect(loadError(away)).toBe(committedDrift);
    expect(loadClubs(away).affiliations).toEqual(raw.affiliations.slice(1));
  });

  it('shows the row\'s own name, whatever the membership calls her (pnpm build-players keeps it the registry\'s)', () => {
    const renamed = structuredClone(disk);
    member(renamed).name = 'Somebody Else';
    expect(loadClubs(renamed).affiliations[0].fullName).toBe(tie.fullName);
  });

  it('serves a JV player\'s tie as a JV tie, on her JV row, and checks its class year there', () => {
    const rows = rowsWith({ grade: 9 }, 'jv');
    const view = loadClubs(onlyTie(classOf(season, 9)), rows);
    expect([view.affiliations, view.jvAffiliations.map((a) => [a.playerId, a.club, a.teamSlug])]).toEqual([[], [[tie.playerId, tie.club, tie.teamSlug]]]);
    const kind = member(disk).sources[0].kind;
    expect(loadError(onlyTie(classOf(season, 9) - 2), rows)).toContain(`${tie.fullName} (${tie.club}): ${kind} source says class of ${classOf(season, 9) - 2}, the roster shows grade 9`);
  });

  it('reads each tie\'s team off the rows: a team the rosters do not hold has no ties, and nothing is refused', () => {
    const without: ClubJoinRows = { varsity: teams.filter((t) => t.slug !== tie.teamSlug), jv: jvTeams };
    expect(loadError(disk, without)).toBe(committedDrift);
    const view = loadClubs(disk, without);
    expect(view.affiliations).toEqual(raw.affiliations.filter((x) => x.teamSlug !== tie.teamSlug));
    expect(view.jvAffiliations).toEqual(raw.jvAffiliations);
  });

  it('names no season and no team: the player index says which season\'s rows it is of, and the rows which team', () => {
    expect(refusals({ ...structuredClone(disk), season: '26-27' })).toEqual([': Unrecognized key: "season"']);
    const withTeam = structuredClone(disk);
    Object.assign(member(withTeam), { teamSlug: tie.teamSlug });
    expect(refusals(withTeam)).toEqual([`memberships.${tieIndex}: Unrecognized key: "teamSlug"`]);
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
    const other = disk.clubs.find((c) => !disk.memberships.some((m) => m.playerId === first.playerId && m.club === c.slug))!;
    const second = structuredClone(disk);
    second.memberships.push({ ...structuredClone(second.memberships[0]), club: other.slug });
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
    // A tie that cites a page beneath the roster's page (her own page in a club directory) cites the roster too.
    const beneath = structuredClone(disk);
    beneath.memberships[0].sources[0].url = 'https://example.org/teams/1/roster/ann-lee/';
    beneath.notSame = [{ ...entry, url: 'https://example.org/teams/1/roster/' }];
    expect(refusals(beneath).map((r) => r.split(':')[0])).toEqual(['notSame.0.url']);
    const noBasis = structuredClone(disk);
    noBasis.notSame = [{ ...entry, basis: '' }];
    expect(refusals(noBasis).map((r) => r.split(':')[0])).toEqual(['notSame.0.basis']);
  });
});
