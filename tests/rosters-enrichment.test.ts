/**
 * data/field-hockey/rosters-enrichment.json: the overlay validates, joins cleanly onto the MaxPreps file, fills
 * only blanks, records disagreements instead of applying them, and the merged view says where each
 * value came from.
 */

import { mkdtempSync, readFileSync, writeFileSync } from 'node:fs';
import { tmpdir } from 'node:os';
import path from 'node:path';

import { describe, expect, it } from 'vitest';

import {
  EnrichedGradeSchema,
  EnrichedNameSchema,
  EnrichedPlayerSchema,
  RosterConflictSchema,
  RosterEnrichmentSchema,
  countRosters,
  type RosterEnrichment,
  type Rosters,
} from '../lib/players/rosters-schema';
import {
  classOf,
  classYearAgrees,
  effectiveClassOf,
  effectiveGrade,
  getAllEnrichedRosters,
  getEnrichedTeamRoster,
  getRosterEnrichment,
  getJvSquad,
  listBehindGrade,
} from '../lib/players/rosters';
import { TEAMS, getTeamBySlug, teamsInLeague } from '../lib/teams';
import { describeDrift, type RosterDrift } from '../lib/players/roster-drift';
import { REPO, runScript } from './helpers';
import { publishTeamRosters, readAccountsFile } from '../lib/players/registry-file';
import { formatTeamRosters, type TeamRostersFile } from '../lib/players/team-rosters-schema';
import type { IndexAccountTuple, PlayerIndexFile } from '../lib/players/player-index-schema';

/**
 * The numbers pinned below are what the 2026-10-02 research found for SCVAL, the one league
 * researched then. They are asserted over SCVAL's teams only, so enrichment added for another
 * league later moves none of them.
 */
const SCVAL_SLUGS: ReadonlySet<string> = new Set(teamsInLeague('scval').map((t) => t.slug));
/** BVAL, PCAL and MCAL: researched 2026-10-03. The EAL entries hold recruiting profiles only (2026-10-04), no school-site sweep. */
const SWEPT_OTHER_SLUGS: ReadonlySet<string> = new Set(
  (['bval', 'pcal', 'mcal'] as const).flatMap((l) => teamsInLeague(l)).map((t) => t.slug),
);
const EAL_SLUGS: ReadonlySet<string> = new Set(teamsInLeague('eal').map((t) => t.slug));

/** Teams whose derived grades also come from a source other than MaxPreps' career page. */
const DERIVED_FROM_OTHER: Record<string, readonly string[]> = {
  berkeley: ['maxpreps-jv'],
  'archie-williams': ['news'],
  // 2026-10-12: an earlier season's school paper or school roster, carried forward.
  'los-altos': ['news'],
  homestead: ['news'],
  redwood: ['news'],
  'point-loma': ['news'],
  'rancho-bernardo': ['news'],
  clairemont: ['school-site'],
  'thousand-oaks': ['school-site'],
};

const base = JSON.parse(readFileSync(path.join(REPO, 'data', 'field-hockey', 'rosters.json'), 'utf8')) as Rosters;
/** The rosters as the site reads them (lib/players/rosters.ts): every MaxPreps row a line answers to names its person. */
const published = JSON.parse(readFileSync(path.join(REPO, 'data', 'field-hockey', 'team-rosters.json'), 'utf8')) as TeamRostersFile;
/** `<team> <athleteId>` → the person that MaxPreps row is. */
const PERSON_OF_ROW = new Map(
  published.teams.flatMap((t) =>
    [...t.varsity.players, ...t.jv.players].flatMap((l) => (l.playerId === null ? [] : (l.maxpreps?.athleteIds ?? []).map((id) => [`${t.slug} ${id}`, l.playerId as string] as const))),
  ),
);
const overlayFile = JSON.parse(
  readFileSync(path.join(REPO, 'data', 'field-hockey', 'rosters-enrichment.json'), 'utf8'),
) as RosterEnrichment;

/** A row's recruiting pages as the overlay once held them: what the research rounds below are counted over. */
type RowProfile = { platform: string; url: string; classOf: number | null; note: string | null; sport?: string };
type OverlayRecord = RosterEnrichment['teams'][number]['players'][number] & { profiles: RowProfile[] };

/**
 * The overlay as it was until 2026-11-26, when the recruiting pages moved to data/player-accounts.json, filed by
 * person: each MaxPreps row's record with the pages field hockey's rounds linked for its person
 * (data/field-hockey/player-index.json says which person a row is), and a record for a row that has pages and
 * nothing else. A page that shows the player in field hockey names no sport, as the overlay's never did. The research
 * rounds' counts below read this.
 */
const raw: Omit<RosterEnrichment, 'teams'> & { teams: Array<Omit<RosterEnrichment['teams'][number], 'players'> & { players: OverlayRecord[] }> } = (() => {
  const accounts = readAccountsFile(REPO);
  const pagesOf = new Map((accounts?.players ?? []).map((p) => [p.playerId, p.accounts]));
  const personOf = PERSON_OF_ROW;
  const rows = new Map(base.teams.map((t) => [t.slug, t.players]));
  return {
    ...overlayFile,
    teams: overlayFile.teams.map((t) => {
      const records = new Map<string, OverlayRecord>(t.players.map((p) => [p.athleteId, { ...p, profiles: [] }]));
      // A person the roster lists twice (Hollister's, Harvard-Westlake's Téa Hunnius) had each page on one row.
      const seen = new Set<string>();
      for (const row of rows.get(t.slug) ?? []) {
        if (row.athleteId === null) continue;
        const person = personOf.get(`${t.slug} ${row.athleteId}`);
        if (person === undefined) continue;
        // The pages field hockey's own varsity rounds linked (`linkedBy`): a JV round's, or another build's round's, page
        // of the same person shows on the row too, but was not what these rounds found.
        const pages = (pagesOf.get(person) ?? []).filter(
          (a) => a.linkedBy.some((r) => r.build === 'field-hockey' && r.list === 'varsity') && (a.platform !== 'maxpreps' || a.url.includes(`careerid=${row.careerId}`)) && !seen.has(a.url),
        );
        for (const a of pages) seen.add(a.url);
        if (pages.length === 0) continue;
        const record = records.get(row.athleteId) ?? {
          athleteId: row.athleteId, fullName: row.fullName, sourceName: null, level: null, levelSource: null, grade: null,
          positions: null, jersey: null, height: null, conflicts: [], note: null, profiles: [],
        };
        record.profiles = pages.map((a) => ({
          platform: a.platform, url: a.url, classOf: a.classOf, note: a.note,
          ...(a.sports && !a.sports.includes('field-hockey') ? { sport: a.sports[0] } : {}),
        }));
        records.set(row.athleteId, record);
      }
      return { ...t, players: [...records.values()] };
    }),
  };
})();

/**
 * A page the 2026-11-26 sweep linked for a player of a school's own list (otherRosters `listed`), whose note does not
 * name the sweep: on a MaxPreps row since MaxPreps listed her team (Marina, the 2026-12-05 roster read).
 */
const LISTED_1126: ReadonlySet<string> = new Set(['https://nfhca.sportsrecruits.com/athlete/anna_schwab']);
/** A profile the 2026-11-26 sweep of the rows no sweep had reached linked: its note says so (or it is one of LISTED_1126). */
const fromSweep1126 = (x: { note: string | null; url?: string }) =>
  (x.note?.includes('Found by the 2026-11-26 sweep') ?? false) || (x.url !== undefined && LISTED_1126.has(x.url));
/** A claimed MaxPreps career page, linked by the 2026-10-13 sweep: the MaxPreps pages the 2026-11-26 sweep did not add. */
const claimed1013 = (x: { platform: string; note: string | null }) => x.platform === 'maxpreps' && !fromSweep1126(x);
/** A profile the 2026-10-12 SportsRecruits address probe added: its note says so. */
const fromProbe1012 = (x: { note: string | null }) => x.note?.includes('Found by the 2026-10-12 address probe') ?? false;
/** A profile the 2026-11-03 SportsRecruits address probe added: its note says so. */
const fromProbe1103 = (x: { note: string | null }) => x.note?.includes('Found by the 2026-11-03 address probe') ?? false;
/** A profile the 2026-11-06 NCSA school-page sweep linked: its note says so. */
const fromSweep1106 = (x: { note: string | null }) => x.note?.includes('Found by the 2026-11-06 NCSA school-page sweep') ?? false;
/** A profile the 2026-11-13 Hudl team-roster or NCSA school-page sweep linked: its note says so. */
const fromSweep1113 = (x: { note: string | null }) => /Found by the 2026-11-13 (Hudl team-roster|NCSA school-page) sweep/.test(x.note ?? '');
/** A profile the 2026-11-13 search of four schools (Sobrato, Cupertino, Lynbrook, Homestead) linked: its note says so. */
const fromFour1113 = (x: { note: string | null }) => x.note?.includes('Found by the 2026-11-13 search of four schools') ?? false;
/** A profile the 2026-11-25 commitment round's passes met and linked: its note says so. */
const fromRound1125 = (x: { note: string | null }) => x.note?.includes('found by the 2026-11-25 commitment round') ?? false;
/** A MAX Field Hockey athlete page the 2026-11-16 sweep linked: every page on that platform before the 2026-11-25 round. */
const fromMaxfh1116 = (x: { platform: string; note: string | null }) => x.platform === 'maxfh' && !fromRound1125(x);
/**
 * A JV-list player's profile moved to her varsity row on 2026-11-13, when the re-read rosters put her on varsity
 * (data/field-hockey/jv-profiles.json had linked it): its note says so.
 */
const movedFromJv1113 = (x: { note: string | null }) =>
  x.note?.includes('Moved from the JV list when she joined the varsity roster (read 2026-11-13).') ?? false;
/** A grade, a conflict or a record note added on 2026-10-12 from MaxPreps' career and 2025-26 pages: its note says so. */
const from1012 = (note: string | null | undefined) => (note ?? '').includes('Added 2026-10-12') || (note ?? '').endsWith('(2026-10-12).');

/**
 * The file as the captures before 2026-10-12 left it: without that day's profiles, grades,
 * conflicts and notes, without the claimed MaxPreps pages linked on 2026-10-13 or the profiles the
 * 2026-11-03 probe linked, and without the
 * records that hold nothing else. The tests that pin what each
 * earlier capture found read this.
 */
const pre: typeof raw = {
  ...raw,
  teams: raw.teams.map((t) => ({
    ...t,
    sources: t.sources.filter((x) => x.capturedAt !== '2026-10-12'),
    players: t.players
      .map((p) => ({
        ...p,
        grade: p.grade && (from1012(p.grade.note) || (p.grade.note ?? '').endsWith('Added 2026-11-13.')) ? null : p.grade,
        conflicts: p.conflicts.filter((c) => !from1012(c.note)),
        note: from1012(p.note) ? null : p.note,
        profiles: p.profiles.filter(
          (x) => !fromProbe1012(x) && !claimed1013(x) && !fromProbe1103(x) && !fromSweep1106(x) && !movedFromJv1113(x) && !fromSweep1113(x) && !fromFour1113(x) && !fromMaxfh1116(x) && !fromSweep1126(x) && !fromRound1125(x),
        ),
      }))
      .filter(
        (p) =>
          p.sourceName !== null || p.level !== null || p.grade !== null || p.positions !== null || p.jersey !== null ||
          p.height !== null || p.conflicts.length > 0 || p.profiles.length > 0 || p.note !== null,
      ),
  })),
};

/** The rosters `pnpm build-players` would publish from the committed files with `enrichment` (and `rosters`) in their place. */
function publish(enrichment: RosterEnrichment, rosters?: Rosters): TeamRostersFile {
  return publishTeamRosters(REPO, 'field-hockey', 'tests/rosters-enrichment.test.ts', {
    'data/field-hockey/rosters-enrichment.json': enrichment,
    ...(rosters ? { 'data/field-hockey/rosters.json': rosters } : {}),
  });
}

/**
 * Load lib/players/rosters.ts in a child process with `enrichment` swapped in (through scripts/roster-drift.ts), over
 * the rosters the registry build would publish from it, and return what it found wrong: what it printed to stderr
 * when the load failed, else the overlay's roster drift (lib/players/roster-drift.ts: a record or field the roster no
 * longer supports is left out, not thrown), one line each; '' when it loaded clean.
 */
function loadError(enrichment: RosterEnrichment, rosters?: Rosters, index?: PlayerIndexFile): string {
  const dir = mkdtempSync(path.join(tmpdir(), 'scvalfh-enrich-'));
  const file = path.join(dir, 'bad.json');
  writeFileSync(file, JSON.stringify(enrichment));
  const env: NodeJS.ProcessEnv = { ...process.env, SCVAL_ROSTERS_ENRICHMENT: file, SCVAL_TEAM_ROSTERS: path.join(dir, 'team-rosters.json') };
  let built: TeamRostersFile;
  try {
    built = publish(enrichment, rosters);
  } catch (e) {
    return String(e);
  }
  writeFileSync(env.SCVAL_TEAM_ROSTERS!, formatTeamRosters(built));
  if (index) {
    env.SCVAL_PLAYER_INDEX = path.join(dir, 'player-index.json');
    writeFileSync(env.SCVAL_PLAYER_INDEX, JSON.stringify(index));
  }
  const run = runScript('scripts/roster-drift.ts', ['--json'], { env });
  if (run.status !== 0) return run.stderr;
  const drift = JSON.parse(run.stdout.trim().split('\n').at(-1)!) as RosterDrift[];
  return drift.filter((d) => d.file === 'rosters-enrichment' || d.file === 'player-accounts').map(describeDrift).join('\n');
}

const committedIndex = JSON.parse(readFileSync(path.join(REPO, 'data', 'field-hockey', 'player-index.json'), 'utf8')) as PlayerIndexFile;

/** The committed player index with one more recruiting page for the person on a team's MaxPreps row. */
function indexWithPage(slug: string, athleteId: string, page: IndexAccountTuple): PlayerIndexFile {
  const index = structuredClone(committedIndex);
  const person = PERSON_OF_ROW.get(`${slug} ${athleteId}`)!;
  index.accounts[person] = [...(index.accounts[person] ?? []), page];
  return index;
}

/** A team's enrichment record for a MaxPreps row, created empty if the file has none yet. */
function recordFor(file: RosterEnrichment, slug: string, athleteId: string, fullName: string) {
  const team = file.teams.find((t) => t.slug === slug)!;
  let record = team.players.find((p) => p.athleteId === athleteId);
  if (!record) {
    record = {
      athleteId, fullName, sourceName: null, level: null, levelSource: null, grade: null,
      positions: null, jersey: null, height: null, conflicts: [], note: null,
    };
    team.players.push(record);
  }
  return record;
}

describe('data/field-hockey/rosters-enrichment.json', () => {
  it('validates against the contract', () => {
    const parsed = RosterEnrichmentSchema.safeParse(overlayFile);
    expect(parsed.success, parsed.success ? '' : JSON.stringify(parsed.error.issues.slice(0, 5))).toBe(true);
  });

  it('refuses a slug that is not a registry team, a duplicate, and a missing team', () => {
    const stranger = structuredClone(overlayFile);
    stranger.teams[0].slug = 'not-a-school';
    expect(RosterEnrichmentSchema.safeParse(stranger).success).toBe(false);
    const duplicate = structuredClone(overlayFile);
    duplicate.teams[0].slug = duplicate.teams[1].slug;
    expect(RosterEnrichmentSchema.safeParse(duplicate).success).toBe(false);
    const short = structuredClone(overlayFile);
    short.teams.pop();
    expect(RosterEnrichmentSchema.safeParse(short).success).toBe(false);
  });

  it('accepts any registry team, in any league, and covers all 102 plus the same season as the MaxPreps file', () => {
    expect(TEAMS).toHaveLength(102);
    expect(raw.teams.map((t) => t.slug).sort()).toEqual(TEAMS.map((t) => t.slug).sort());
    // A BVAL, PCAL or MCAL team takes a record exactly as an SCVAL one does.
    for (const slug of ['leigh', 'del-mar', 'redwood']) {
      const withRecord = structuredClone(overlayFile);
      const team = withRecord.teams.find((t) => t.slug === slug)!;
      team.notes.push('checked the school site');
      expect(RosterEnrichmentSchema.safeParse(withRecord).success, slug).toBe(true);
    }
    expect(raw.season).toBe(base.season);
    // The overlay is stamped 2026-10-13 (SCVAL was researched 2026-10-02, BVAL, PCAL and MCAL
    // 2026-10-03, the EAL's recruiting pages 2026-10-04, Southern California's 2026-10-06, the
    // SportsRecruits probe in every sport 2026-10-12, and the claimed MaxPreps pages 2026-10-13,
    // against the roster file read 2026-10-07). The athleteId join below is what keeps the two
    // files in step.
    // 2026-11-13: reconciled with a fresh read of every MaxPreps roster (the file's note of that day says what changed),
    // and again on 2026-12-05 (its last note).
    expect(raw.capturedAt).toBe('2026-12-05');
    expect(base.fetchedAt.slice(0, 10) <= raw.capturedAt).toBe(true);
  });

  it('joins every record onto a MaxPreps row of the same team, by athleteId', () => {
    for (const t of raw.teams) {
      const ids = new Map(base.teams.find((b) => b.slug === t.slug)!.players.map((p) => [p.athleteId, p]));
      for (const e of t.players) {
        const p = ids.get(e.athleteId);
        expect(p, `${t.slug}: ${e.fullName}`).toBeDefined();
        expect(p!.fullName).toBe(e.fullName);
      }
    }
  });

  it('only fills blanks — never a value MaxPreps already has', () => {
    for (const t of raw.teams) {
      const ids = new Map(base.teams.find((b) => b.slug === t.slug)!.players.map((p) => [p.athleteId, p]));
      for (const e of t.players) {
        const p = ids.get(e.athleteId)!;
        if (e.grade) expect(p.grade, `${e.fullName} grade`).toBeNull();
        if (e.positions) expect(p.position, `${e.fullName} position`).toBeNull();
        if (e.jersey) expect(p.jersey, `${e.fullName} jersey`).toBeNull();
        if (e.height) expect(p.height, `${e.fullName} height`).toBeNull();
      }
    }
  });

  it('records a disagreement with MaxPreps instead of applying it', () => {
    const conflicts = raw.teams.flatMap((t) => t.players.flatMap((p) => p.conflicts.map((c) => ({ t: t.slug, p, c }))));
    expect(conflicts.length).toBeGreaterThanOrEqual(10);
    for (const { t, p, c } of conflicts) {
      expect(c.kept, `${t} ${p.fullName} ${c.field}`).not.toBe(c.other);
      // https, with one pinned exception: Lick-Wilmerding's roster host (m.lwhs.org) serves a
      // certificate that does not cover it, so its page can only be cited over http.
      if (t === 'lick-wilmerding' && c.source.startsWith('http://m.lwhs.org/')) continue;
      expect(c.source).toMatch(/^https:\/\//);
    }
    // Monta Vista's school profiles disagree with MaxPreps on six numbers; MaxPreps' stay.
    const mv = raw.teams.find((t) => t.slug === 'monta-vista')!;
    const jerseyConflicts = mv.players.filter((p) => p.conflicts.some((c) => c.field === 'jersey'));
    expect(jerseyConflicts.length).toBe(6);
    expect(jerseyConflicts.every((p) => p.jersey === null)).toBe(true);
    const merged = getEnrichedTeamRoster('monta-vista')!;
    expect(new Set(merged.players.map((p) => p.jersey)).size).toBe(merged.players.length);
  });

  it('leaves a grade blank where its sources disagree, and records every one of them as a conflict', () => {
    // DATA-SOURCES: "grades whose sources disagree are left blank rather than guessed". The one
    // place a disagreement is recorded is the player's conflicts; a blank grade's conflicts carry
    // kept: null and at least two different values.
    const blanked: string[] = [];
    for (const t of raw.teams) {
      for (const p of t.players) {
        const open = p.conflicts.filter((c) => c.field === 'grade' && c.kept === null);
        if (open.length === 0) continue;
        blanked.push(`${t.slug}/${p.fullName}`);
        expect(p.grade, `${t.slug} ${p.fullName}`).toBeNull();
        expect(new Set(open.map((c) => c.other)).size, `${t.slug} ${p.fullName}`).toBeGreaterThan(1);
      }
    }
    // Berkeley's Anisa Alejandrino left this list on 2026-11-13: MaxPreps now gives her grade (So.), so her
    // remaining conflict keeps it.
    expect(blanked.sort()).toEqual([
      // 2026-10-12: a profile page that contradicts itself (Glendora), a school site against MaxPreps'
      // 2025-26 roster (Granite Hills), and two school-site profiles of one player (Salinas).
      'glendora/Paula Mata',
      'granite-hills/Brooke Flesuras',
      'granite-hills/Emma Steingraber',
      'leland/Anna Lychagina',
      'leland/Michaela Reichmuth',
      // MaxPreps' 2025-26 roster and career page disagree (2026-10-12).
      'mission-vista/Izabel Gaytan',
      'point-loma/Ellie Kay',
      'redwood/Audrey Dickerman',
      'redwood/Eloise Tonderys',
      'salinas/Ana Garcia',
      'salinas/Kaylah Arriola',
      'salinas/Mireille Gonzalez-Morales',
      'salinas/Teagan Dickison Elias',
    ]);
  });

  it('says what other sources showed for every team MaxPreps lists nobody for, and validates it at load', () => {
    const recorded = Object.fromEntries(
      (raw.teams as Array<{ slug: string; otherRosters?: { status: string } }>)
        .filter((t) => t.otherRosters)
        .map((t) => [t.slug, t.otherRosters!.status]),
    );
    expect(recorded).toEqual({
      'del-mar': 'none',
      'silver-creek': 'none',
      sobrato: 'none',
      monterey: 'none',
      'santa-catalina': 'none',
      'marin-academy': 'partial',
      // 2026-11-26: the school's (Marina) and the team's (Newport Harbor) own sites list the whole 2026 varsity.
      marina: 'listed',
      'newport-harbor': 'listed',
    });
    // The EAL has had no school-athletics sweep: Corning (empty) records no otherRosters, and its view says not-checked.
    // Neither have the four Southern California leagues nor the independents (recruiting pages only, 2026-10-06): an
    // empty SoCal roster (Chaparral, Fountain Valley, …) is not-checked too, never "none", except the two whose own
    // sites list their varsity (`listed`, above).
    const SOCAL = new Set(['sunset', 'city', 'north-county', 'metro', 'independents']);
    const unswept = (slug: string) => EAL_SLUGS.has(slug) || SOCAL.has(getTeamBySlug(slug)!.league);
    for (const t of base.teams.filter((x) => x.status === 'empty' && !unswept(x.slug))) {
      expect(recorded[t.slug], t.slug).toBeDefined();
    }
    expect(getEnrichedTeamRoster('corning')!.otherRosters).toEqual({ status: 'not-checked' });
    for (const t of base.teams.filter((x) => x.status === 'empty' && SOCAL.has(getTeamBySlug(x.slug)!.league))) {
      if (recorded[t.slug] === 'listed') continue;
      expect(getEnrichedTeamRoster(t.slug)!.otherRosters, t.slug).toEqual({ status: 'not-checked' });
    }
    // A team the file says nothing about has not been checked, and its view says so.
    expect(getEnrichedTeamRoster('cupertino')!.otherRosters).toEqual({ status: 'not-checked' });
    // A partial list must say what it lists and link it.
    const bad = structuredClone(overlayFile) as unknown as { teams: Array<{ slug: string; otherRosters?: unknown }> };
    bad.teams.find((t) => t.slug === 'marin-academy')!.otherRosters = { status: 'partial', checkedOn: '2026-10-03' };
    expect(loadError(bad as unknown as RosterEnrichment)).toMatch(/rosters-enrichment team facts[\s\S]*otherRosters/);
  });

  it('holds a listed roster as its source writes it: 20 names each, no name twice, validated at load', () => {
    const marina = getEnrichedTeamRoster('marina')!.otherRosters;
    const nh = getEnrichedTeamRoster('newport-harbor')!.otherRosters;
    if (marina.status !== 'listed' || nh.status !== 'listed') throw new Error('expected listed');
    expect(marina.source).toBe('https://www.marinavikingsathletics.org/varsity/field-hockey/roster');
    expect(marina.players).toHaveLength(20);
    expect(marina.players.every((p) => p.position === null)).toBe(true);
    // A two-word surname stays one surname, as the site's own first/last fields split it.
    expect(marina.players).toContainEqual({ firstName: 'Leyna', lastName: 'Bui Le', position: null });
    expect(nh.source).toBe('http://newportharborfieldhockey.com/?page_id=193');
    expect(nh.players).toHaveLength(20);
    expect(nh.players.filter((p) => p.position === 'GK').map((p) => p.lastName)).toEqual(['Clark', 'Rodriguez']);

    const withList = (players: unknown) => {
      const bad = structuredClone(overlayFile) as unknown as { teams: Array<{ slug: string; otherRosters?: unknown }> };
      const t = bad.teams.find((x) => x.slug === 'marina')!;
      t.otherRosters = { ...(t.otherRosters as object), players };
      return loadError(bad as unknown as RosterEnrichment);
    };
    // Refused by the reader's contract (lib/players/rosters.ts), or before it by the registry build's own reading.
    const refused = /otherRosters/;
    expect(withList([])).toMatch(refused);
    const one = { firstName: 'Ravyn', lastName: 'Arazi', position: null };
    expect(withList([one, one])).toMatch(refused);
    // A list may give a player's number, grade, height and captaincy too, where its page does (2026-12-05).
    expect(withList([{ ...one, grade: 12, jersey: '7', height: '5\'6"', captain: true }])).toBe('');
    expect(withList([{ ...one, grade: 13 }])).toMatch(refused);
    // A listed player's recruiting pages are her person's (data/player-accounts.json), never the list's.
    expect(withList([{ ...one, profiles: [] }])).toMatch(refused);
  });

  it('tags every filled value with a source, a kind and a confidence', () => {
    for (const t of raw.teams) {
      for (const e of t.players) {
        for (const v of [e.grade, e.positions, e.jersey, e.height]) {
          if (!v) continue;
          expect(v.source).toMatch(/^https:\/\//);
          expect(['high', 'medium', 'low']).toContain(v.confidence);
        }
        // A derived grade is computed from a dated class year on MaxPreps' career page. Two teams
        // (2026-10-03) have one from another dated source, pinned here rather than allowed anywhere.
        if (e.grade?.derived) {
          expect(['maxpreps-career', ...(DERIVED_FROM_OTHER[t.slug] ?? [])], `${t.slug} ${e.fullName}`).toContain(e.grade.kind);
        }
      }
    }
  });

  it('what it adds for SCVAL, as captured on 2026-10-02', () => {
    const scval = pre.teams.filter((t) => SCVAL_SLUGS.has(t.slug));
    const all = scval.flatMap((t) => t.players);
    const n = (k: 'grade' | 'positions' | 'jersey' | 'height') => all.filter((p) => p[k] !== null).length;
    // 133 grades on 2026-10-02; 112 since 2026-11-13, when Saratoga's roster on MaxPreps gave the 21 its school
    // site had supplied (each the same value), so those notes went.
    expect(n('grade')).toBe(112);
    expect(n('positions')).toBe(9);
    expect(n('height')).toBe(23);
    expect(n('jersey')).toBe(0);
    expect(all.filter((p) => p.level !== null).length).toBe(56);
    // The level split only exists for Los Gatos, whose MaxPreps list is the whole program.
    expect(scval.filter((t) => t.players.some((p) => p.level !== null)).map((t) => t.slug)).toEqual(['los-gatos']);
    const lg = pre.teams.find((t) => t.slug === 'los-gatos')!;
    // 27 and 29 as captured; Beatrix Monk moved to varsity on 2026-11-16, on her MAX Field Hockey page (below).
    expect(lg.players.filter((p) => p.level === 'varsity').length).toBe(28);
    expect(lg.players.filter((p) => p.level === 'jv').length).toBe(28);
  });

  it('names no coach from a rejected or unverifiable source', () => {
    for (const t of raw.teams) {
      for (const c of t.coaches) expect(c.source).not.toMatch(/si\.com/);
    }
  });

  /** The published line a MaxPreps row of a team answers to. */
  const lineOf = (file: TeamRostersFile, slug: string, athleteId: string) =>
    file.teams.find((t) => t.slug === slug)!.varsity.players.find((l) => l.maxpreps?.athleteIds.includes(athleteId))!;

  it('never lets a record replace a value MaxPreps has: the row keeps MaxPreps\' and the other value is a disagreement', () => {
    const bad = structuredClone(overlayFile);
    const si = bad.teams.find((t) => t.slug === 'st-ignatius')!;
    // Storey Lewis has a MaxPreps grade (12); her existing record (a height) says 11.
    const storey = base.teams.find((t) => t.slug === 'st-ignatius')!.players[0];
    expect(storey.grade).toBe(12);
    const record = si.players.find((p) => p.athleteId === storey.athleteId)!;
    record.grade = { value: 11, derived: false, kind: 'school-site', source: 'https://example.com/', confidence: 'high', note: null };
    // The schema alone accepts it (it cannot see the MaxPreps file)...
    expect(RosterEnrichmentSchema.safeParse(bad).success).toBe(true);
    // ...and the rosters built from it keep MaxPreps' grade, with the record's as a source that disagrees: a fill
    // MaxPreps later contradicts needs no hand edit, and nothing is dropped unseen.
    const line = lineOf(publish(bad), 'st-ignatius', storey.athleteId!);
    expect(line.grade).toBe(12);
    expect(line.from.grade).toEqual({ src: 'maxpreps-roster' });
    expect(line.conflicts).toContainEqual({ field: 'grade', kept: '12', other: '11', src: 'enrichment', kind: 'school-site', url: 'https://example.com/' });
    expect(loadError(bad)).toBe('');
  });

  it('names only a "Player #N" stand-in, never a row MaxPreps names (left out, and reported)', () => {
    const name = {
      value: 'Ann Other', firstName: 'Ann', lastName: 'Other', kind: 'hudl' as const,
      source: 'https://www.hudl.com/profile/1', confidence: 'high' as const, note: null,
    };
    expect(EnrichedNameSchema.safeParse(name).success).toBe(true);
    expect(EnrichedNameSchema.safeParse({ ...name, value: 'Ann  Other' }).success).toBe(false);
    const bad = structuredClone(overlayFile);
    const storey = base.teams.find((t) => t.slug === 'st-ignatius')!.players[0];
    bad.teams.find((t) => t.slug === 'st-ignatius')!.players.find((p) => p.athleteId === storey.athleteId)!.name = name;
    expect(RosterEnrichmentSchema.safeParse(bad).success).toBe(true);
    const built = publish(bad);
    expect(lineOf(built, 'st-ignatius', storey.athleteId!)).toMatchObject({ name: storey.fullName, from: { name: { src: 'maxpreps-roster' } } });
    expect(built.unplaced).toContainEqual({ teamSlug: 'st-ignatius', name: storey.fullName, key: storey.athleteId, what: 'name would overwrite a MaxPreps name', field: true });
    expect(loadError(bad)).toMatch(/name would overwrite a MaxPreps name/);
  });
});

describe('recruiting profiles', () => {
  it('links each profile once, over https, on the platform it names', () => {
    const profiles = raw.teams.flatMap((t) => t.players.flatMap((p) => p.profiles));
    const urls = profiles.map((p) => p.url);
    expect(new Set(urls).size).toBe(urls.length);
    for (const p of profiles) {
      expect(p.url).toMatch(/^https:\/\//);
      if (p.platform === 'ncsa') {
        expect(p.url).toMatch(
          p.sport === undefined
            ? /^https:\/\/www\.ncsasports\.org\/field-hockey-recruiting\/california\//
            : /^https:\/\/www\.ncsasports\.org\/[a-z-]+-recruiting\/california\//,
        );
      }
    }
  });

  it('agrees with the grade the roster shows wherever a profile states a class year', () => {
    for (const t of getAllEnrichedRosters()) {
      for (const p of t.players) {
        for (const x of p.profiles) {
          if (x.classOf === null || p.grade === null) continue;
          // The grade's class, or a rosterBehind conflict's corrected one (classYearAgrees).
          expect(classYearAgrees(base.season, p, x.classOf), `${t.slug} / ${p.fullName}: class of ${x.classOf}`).toBe(true);
        }
      }
    }
  });

  it('works out a class year from the season and grade', () => {
    expect(classOf('26-27', 12)).toBe(2027);
    expect(classOf('26-27', 9)).toBe(2030);
    expect(classOf('27-28', 11)).toBe(2029);
  });

  it('what was found for SCVAL, as captured on 2026-10-02', () => {
    const players = pre.teams
      .filter((t) => SCVAL_SLUGS.has(t.slug))
      .flatMap((t) => t.players.filter((p) => p.profiles.length > 0));
    const profiles = players.flatMap((p) => p.profiles);
    expect(profiles.length).toBe(70);
    expect(players.length).toBe(56);
    const count = (platform: string) => profiles.filter((p) => p.platform === platform).length;
    expect([count('ncsa'), count('sportsrecruits'), count('hudl')]).toEqual([6, 37, 27]);
    // St. Ignatius' SportsRecruits team page links a profile for every rostered player.
    const si = pre.teams.find((t) => t.slug === 'st-ignatius')!;
    expect(si.players.filter((p) => p.profiles.length > 0).length).toBe(base.teams.find((t) => t.slug === 'st-ignatius')!.players.length);
    // Lizzie Moorehouse's NCSA profile is under the legal name, the SportsRecruits one under the nickname.
    const lizzie = pre.teams.find((t) => t.slug === 'los-gatos')!.players.find((p) => p.fullName === 'Lizzie Moorehouse')!;
    expect(lizzie.profiles.map((p) => p.platform)).toEqual(['ncsa', 'sportsrecruits']);
  });

  it('what was found for BVAL, PCAL and MCAL, as captured on 2026-10-03', () => {
    const others = pre.teams.filter((t) => SWEPT_OTHER_SLUGS.has(t.slug));
    expect(others.length).toBe(28);
    // Every team of the three leagues was looked at: each lists a source or a note.
    for (const t of others) expect(t.sources.length + t.notes.length, t.slug).toBeGreaterThan(0);
    const fills = (kind: 'grade' | 'positions' | 'jersey' | 'height') =>
      others.flatMap((t) => t.players).filter((p) => p[kind] !== null).length;
    // 82 grades: 85 were filled on 2026-10-03; three were then blanked because their sources
    // disagree (Leland's Michaela Reichmuth, Redwood's Audrey Dickerman and Eloise Tonderys). 69 since
    // 2026-11-13, when MaxPreps' rosters gave 13 of them (Berkeley's 12 and Marin Catholic's Alexandra
    // Schmidt's, now on Lexie Schmidt's row), each the same value; and 4 positions, MaxPreps now listing
    // Berkeley's Natalie Jones (F, kept as a conflict with the school paper's F, M).
    expect([fills('grade'), fills('positions')]).toEqual([69, 4]);
    // Jersey numbers and heights are never filled for these leagues (the README says so).
    expect([fills('jersey'), fills('height')]).toEqual([0, 0]);
    // A position MaxPreps lists only for the previous season is never filled.
    for (const t of others) {
      for (const p of t.players) {
        if (p.positions) expect(p.positions.kind, `${t.slug} ${p.fullName}`).not.toBe('maxpreps-career');
      }
    }
    const profiles = others.flatMap((t) => t.players.flatMap((p) => p.profiles));
    // 29 for 27 on 2026-10-03, and Kaylee and Lexi True's NCSA pages from the 2026-10-07 sweep (below).
    expect(profiles.length).toBe(31);
    expect(others.flatMap((t) => t.players).filter((p) => p.profiles.length > 0).length).toBe(29);
    // Westmont's Teya Halali: SportsRecruits says class of 2029, which a 2026-27 sophomore is.
    const teya = pre.teams.find((t) => t.slug === 'westmont')!.players.find((p) => p.fullName === 'Teya Halali')!;
    expect(teya.profiles).toEqual([
      expect.objectContaining({ platform: 'sportsrecruits', url: 'https://nfhca.sportsrecruits.com/athlete/teya_halali', classOf: 2029 }),
    ]);
    expect(base.teams.find((t) => t.slug === 'westmont')!.players.find((p) => p.fullName === 'Teya Halali')!.grade).toBe(10);
  });

  it('what was found on 2026-10-07 for the 21 rows MaxPreps added to Marin Academy and Westmont', () => {
    const rowsOf = (slug: string) => base.teams.find((t) => t.slug === slug)!.players;
    const overlay = (slug: string) => pre.teams.find((t) => t.slug === slug)!.players;
    expect(rowsOf('marin-academy')).toHaveLength(18);
    // Marin Academy: no profile for any of the 18; Julia Foulke's grade is a conflict, MaxPreps' Sr. kept.
    expect(overlay('marin-academy').map((p) => p.fullName)).toEqual(['Julia Foulke']);
    const julia = overlay('marin-academy')[0];
    expect(julia.profiles).toEqual([]);
    expect(julia.grade).toBeNull();
    expect(julia.conflicts.map((c) => [c.field, c.kept, c.other, c.kind])).toEqual([
      ['grade', '12', '11', 'school-site'],
      ['grade', '12', '11', 'maxpreps-career'],
    ]);
    // Westmont: Kaylee and Lexi True on NCSA (class of 2028, grade 11); Savannah Murdoch none.
    const westmont = Object.fromEntries(overlay('westmont').map((p) => [p.fullName, p.profiles.map((x) => [x.platform, x.classOf])]));
    expect(westmont).toEqual({
      'Kaylee True': [['ncsa', 2028]],
      'Lexi True': [['ncsa', 2028]],
      'Teya Halali': [['sportsrecruits', 2029]],
    });
    for (const name of ['Kaylee True', 'Lexi True']) {
      expect(rowsOf('westmont').find((p) => p.fullName === name)!.grade, name).toBe(11);
    }
  });

  it('what was found for the EAL, as captured on 2026-10-04: recruiting pages only, no school-site sweep', () => {
    const eal = pre.teams.filter((t) => EAL_SLUGS.has(t.slug));
    expect(eal.map((t) => t.slug)).toEqual(teamsInLeague('eal').map((t) => t.slug));
    // No coaches or sources, and no MaxPreps field filled: the school-athletics sweep has not been done.
    for (const t of eal) {
      expect([t.coaches, t.sources], t.slug).toEqual([[], []]);
      for (const p of t.players) {
        expect([p.grade, p.positions, p.jersey, p.height, p.level, p.conflicts], `${t.slug} / ${p.fullName}`).toEqual([null, null, null, null, null, []]);
        expect(p.profiles.length, `${t.slug} / ${p.fullName}`).toBeGreaterThan(0);
      }
      // Each team's notes say the recruiting pages were swept 2026-10-04 and the school-athletics sweep was not.
      expect(t.notes[0], t.slug).toMatch(/^Recruiting pages swept 2026-10-04 by the rule in docs\/DATA-SOURCES\.md: /);
      expect(t.notes.at(-1), t.slug).toBe(
        'The school-athletics roster sweep (grade, height, number, position, coaches) has still not been done, so nothing else is filled.',
      );
    }
    const byTeam = Object.fromEntries(
      eal.map((t) => {
        const profiles = t.players.flatMap((p) => p.profiles);
        const n = (k: string) => profiles.filter((x) => x.platform === k).length;
        return [t.slug, { players: t.players.length, profiles: profiles.length, ncsa: n('ncsa'), sportsrecruits: n('sportsrecruits'), hudl: n('hudl') }];
      }),
    );
    expect(byTeam).toEqual({
      'bella-vista': { players: 0, profiles: 0, ncsa: 0, sportsrecruits: 0, hudl: 0 },
      chico: { players: 13, profiles: 16, ncsa: 2, sportsrecruits: 2, hudl: 12 },
      corning: { players: 0, profiles: 0, ncsa: 0, sportsrecruits: 0, hudl: 0 },
      davis: { players: 4, profiles: 5, ncsa: 2, sportsrecruits: 3, hudl: 0 },
      lassen: { players: 1, profiles: 1, ncsa: 1, sportsrecruits: 0, hudl: 0 },
      'pleasant-valley': { players: 11, profiles: 11, ncsa: 1, sportsrecruits: 0, hudl: 10 },
    });
    const profiles = eal.flatMap((t) => t.players.flatMap((p) => p.profiles));
    expect(profiles.length).toBe(33);
    expect(eal.flatMap((t) => t.players).length).toBe(29);
    // The other four NorCal leagues' counts are untouched: 99 profiles for 83 players (101 for 85 with
    // the two Westmont pages of the 2026-10-07 sweep).
    const earlier = pre.teams
      .filter((t) => SCVAL_SLUGS.has(t.slug) || SWEPT_OTHER_SLUGS.has(t.slug))
      .flatMap((t) => t.players.filter((p) => p.profiles.length > 0));
    expect(earlier.flatMap((p) => p.profiles).length).toBe(101);
    expect(earlier.length).toBe(85);
    // NCSA first on a row that has more than one platform.
    const kate = eal.find((t) => t.slug === 'davis')!.players.find((p) => p.fullName === 'Kate Loscutoff')!;
    expect(kate.profiles.map((p) => p.platform)).toEqual(['ncsa', 'sportsrecruits']);
    const olivia = eal.find((t) => t.slug === 'chico')!.players.find((p) => p.fullName === 'Olivia Council')!;
    expect(olivia.profiles.map((p) => p.platform)).toEqual(['ncsa', 'sportsrecruits', 'hudl']);
    // Evie Nielsen's SportsRecruits page is under the misspelled slug the school's team page links.
    const evie = eal.find((t) => t.slug === 'chico')!.players.find((p) => p.fullName === 'Evie Nielsen')!;
    expect(evie.profiles.find((p) => p.platform === 'sportsrecruits')!.url).toBe('https://nfhca.sportsrecruits.com/athlete/evelyn_nielson');
    // The page that says class of 2027 for a grade-11 player (Zolie Judge) is not linked.
    expect(profiles.map((p) => p.url)).not.toContain('https://www.hudl.com/profile/28010179');
  });

  it('what was found for Southern California, as captured on 2026-10-06: recruiting pages only, no school-site sweep', () => {
    const SOCAL = new Set(['sunset', 'city', 'north-county', 'metro', 'independents']);
    const socal = pre.teams.filter((t) => SOCAL.has(getTeamBySlug(t.slug)!.league));
    expect(socal).toHaveLength(53);
    for (const t of socal) {
      expect([t.coaches, t.sources], t.slug).toEqual([[], []]);
      for (const p of t.players) {
        expect([p.grade, p.positions, p.jersey, p.height, p.level, p.conflicts], `${t.slug} / ${p.fullName}`).toEqual([null, null, null, null, null, []]);
        expect(p.profiles.length, `${t.slug} / ${p.fullName}`).toBeGreaterThan(0);
      }
      expect(t.notes[0], t.slug).toMatch(/^Recruiting pages swept 2026-10-06 by the rule in docs\/DATA-SOURCES\.md: /);
      expect(t.notes.at(-1), t.slug).toBe(
        'The school-athletics roster sweep (grade, height, number, position, coaches) has not been done, so nothing else is filled.',
      );
    }
    const byTeam = Object.fromEntries(
      socal.map((t) => {
        const profiles = t.players.flatMap((p) => p.profiles);
        const n = (k: string) => profiles.filter((x) => x.platform === k).length;
        return [
          t.slug,
          { players: t.players.length, profiles: profiles.length, ncsa: n('ncsa'), sportsrecruits: n('sportsrecruits'), hudl: n('hudl'), fieldlevel: n('fieldlevel') },
        ];
      }),
    );
    expect(byTeam).toEqual({
      'chaparral': { players: 0, profiles: 0, ncsa: 0, sportsrecruits: 0, hudl: 0, fieldlevel: 0 },
      'edison': { players: 3, profiles: 4, ncsa: 3, sportsrecruits: 1, hudl: 0, fieldlevel: 0 },
      'fountain-valley': { players: 0, profiles: 0, ncsa: 0, sportsrecruits: 0, hudl: 0, fieldlevel: 0 },
      'great-oak': { players: 4, profiles: 5, ncsa: 2, sportsrecruits: 3, hudl: 0, fieldlevel: 0 },
      'huntington-beach': { players: 3, profiles: 5, ncsa: 1, sportsrecruits: 3, hudl: 0, fieldlevel: 1 },
      'marina': { players: 0, profiles: 0, ncsa: 0, sportsrecruits: 0, hudl: 0, fieldlevel: 0 },
      'newport-harbor': { players: 0, profiles: 0, ncsa: 0, sportsrecruits: 0, hudl: 0, fieldlevel: 0 },
      'temecula-valley': { players: 3, profiles: 6, ncsa: 3, sportsrecruits: 1, hudl: 0, fieldlevel: 2 },
      'bishops': { players: 24, profiles: 37, ncsa: 3, sportsrecruits: 9, hudl: 24, fieldlevel: 1 },
      'canyon-hills': { players: 3, profiles: 4, ncsa: 1, sportsrecruits: 3, hudl: 0, fieldlevel: 0 },
      'cathedral-catholic': { players: 3, profiles: 6, ncsa: 3, sportsrecruits: 2, hudl: 1, fieldlevel: 0 },
      'la-jolla': { players: 2, profiles: 3, ncsa: 2, sportsrecruits: 1, hudl: 0, fieldlevel: 0 },
      'mission-bay': { players: 2, profiles: 4, ncsa: 2, sportsrecruits: 2, hudl: 0, fieldlevel: 0 },
      'scripps-ranch': { players: 3, profiles: 5, ncsa: 2, sportsrecruits: 2, hudl: 0, fieldlevel: 1 },
      'clairemont': { players: 3, profiles: 4, ncsa: 1, sportsrecruits: 1, hudl: 2, fieldlevel: 0 },
      'la-jolla-country-day': { players: 9, profiles: 12, ncsa: 3, sportsrecruits: 1, hudl: 8, fieldlevel: 0 },
      'mira-mesa': { players: 0, profiles: 0, ncsa: 0, sportsrecruits: 0, hudl: 0, fieldlevel: 0 },
      'patrick-henry': { players: 3, profiles: 3, ncsa: 1, sportsrecruits: 0, hudl: 2, fieldlevel: 0 },
      'point-loma': { players: 0, profiles: 0, ncsa: 0, sportsrecruits: 0, hudl: 0, fieldlevel: 0 },
      'university-city': { players: 13, profiles: 16, ncsa: 1, sportsrecruits: 3, hudl: 12, fieldlevel: 0 },
      'canyon-crest-academy': { players: 0, profiles: 0, ncsa: 0, sportsrecruits: 0, hudl: 0, fieldlevel: 0 },
      'la-costa-canyon': { players: 5, profiles: 6, ncsa: 1, sportsrecruits: 1, hudl: 4, fieldlevel: 0 },
      'mt-carmel': { players: 2, profiles: 2, ncsa: 2, sportsrecruits: 0, hudl: 0, fieldlevel: 0 },
      'rancho-bernardo': { players: 1, profiles: 1, ncsa: 1, sportsrecruits: 0, hudl: 0, fieldlevel: 0 },
      'san-marcos': { players: 4, profiles: 6, ncsa: 2, sportsrecruits: 2, hudl: 0, fieldlevel: 2 },
      'torrey-pines': { players: 13, profiles: 24, ncsa: 3, sportsrecruits: 6, hudl: 12, fieldlevel: 3 },
      'del-norte': { players: 2, profiles: 2, ncsa: 2, sportsrecruits: 0, hudl: 0, fieldlevel: 0 },
      'fallbrook': { players: 0, profiles: 0, ncsa: 0, sportsrecruits: 0, hudl: 0, fieldlevel: 0 },
      'mission-vista': { players: 4, profiles: 4, ncsa: 3, sportsrecruits: 1, hudl: 0, fieldlevel: 0 },
      'poway': { players: 2, profiles: 4, ncsa: 2, sportsrecruits: 2, hudl: 0, fieldlevel: 0 },
      'rancho-buena-vista': { players: 1, profiles: 1, ncsa: 1, sportsrecruits: 0, hudl: 0, fieldlevel: 0 },
      'san-dieguito-academy': { players: 16, profiles: 18, ncsa: 1, sportsrecruits: 1, hudl: 16, fieldlevel: 0 },
      'valley-center': { players: 5, profiles: 5, ncsa: 0, sportsrecruits: 0, hudl: 5, fieldlevel: 0 },
      'escondido': { players: 5, profiles: 5, ncsa: 3, sportsrecruits: 0, hudl: 2, fieldlevel: 0 },
      'mission-hills': { players: 6, profiles: 6, ncsa: 6, sportsrecruits: 0, hudl: 0, fieldlevel: 0 },
      'sage-creek': { players: 0, profiles: 0, ncsa: 0, sportsrecruits: 0, hudl: 0, fieldlevel: 0 },
      'san-pasqual': { players: 0, profiles: 0, ncsa: 0, sportsrecruits: 0, hudl: 0, fieldlevel: 0 },
      'vista': { players: 7, profiles: 11, ncsa: 1, sportsrecruits: 0, hudl: 7, fieldlevel: 3 },
      'westview': { players: 1, profiles: 2, ncsa: 1, sportsrecruits: 1, hudl: 0, fieldlevel: 0 },
      'bonita-vista': { players: 0, profiles: 0, ncsa: 0, sportsrecruits: 0, hudl: 0, fieldlevel: 0 },
      'eastlake': { players: 1, profiles: 1, ncsa: 1, sportsrecruits: 0, hudl: 0, fieldlevel: 0 },
      'helix': { players: 3, profiles: 5, ncsa: 1, sportsrecruits: 3, hudl: 0, fieldlevel: 1 },
      'olympian': { players: 0, profiles: 0, ncsa: 0, sportsrecruits: 0, hudl: 0, fieldlevel: 0 },
      'otay-ranch': { players: 0, profiles: 0, ncsa: 0, sportsrecruits: 0, hudl: 0, fieldlevel: 0 },
      'el-capitan': { players: 0, profiles: 0, ncsa: 0, sportsrecruits: 0, hudl: 0, fieldlevel: 0 },
      'granite-hills': { players: 2, profiles: 2, ncsa: 1, sportsrecruits: 1, hudl: 0, fieldlevel: 0 },
      'hilltop': { players: 0, profiles: 0, ncsa: 0, sportsrecruits: 0, hudl: 0, fieldlevel: 0 },
      'southwest': { players: 0, profiles: 0, ncsa: 0, sportsrecruits: 0, hudl: 0, fieldlevel: 0 },
      'bonita': { players: 9, profiles: 9, ncsa: 1, sportsrecruits: 0, hudl: 8, fieldlevel: 0 },
      'chaminade': { players: 12, profiles: 13, ncsa: 1, sportsrecruits: 0, hudl: 12, fieldlevel: 0 },
      'glendora': { players: 0, profiles: 0, ncsa: 0, sportsrecruits: 0, hudl: 0, fieldlevel: 0 },
      'harvard-westlake': { players: 22, profiles: 25, ncsa: 1, sportsrecruits: 5, hudl: 19, fieldlevel: 0 },
      'thousand-oaks': { players: 1, profiles: 1, ncsa: 1, sportsrecruits: 0, hudl: 0, fieldlevel: 0 },
    });
    const profiles = socal.flatMap((t) => t.players.flatMap((p) => p.profiles));
    expect(profiles).toHaveLength(267);
    expect(socal.flatMap((t) => t.players)).toHaveLength(202);
    // MaxPreps lists Téa Hunnius twice (Téa and Tea): her Hudl page is linked once, on the row it spells.
    const hw = socal.find((t) => t.slug === 'harvard-westlake')!;
    expect(hw.players.map((p) => p.fullName)).toContain('Téa Hunnius');
    expect(hw.players.map((p) => p.fullName)).not.toContain('Tea Hunnius');
    // A hometown with no state is not California: Alexis Andersen's page ("Thousand Oaks", no school) is not linked.
    expect(profiles.map((p) => p.url)).not.toContain('https://nfhca.sportsrecruits.com/athlete/alexis_andersen');
  });

  it('what MaxPreps\' career and earlier-season pages added on 2026-10-12: grades MaxPreps\' own roster leaves blank', () => {
    const records = raw.teams.flatMap((t) => t.players.map((p) => ({ slug: t.slug, p })));
    const added = records.filter(({ p }) => p.grade !== null && p.grade.kind === 'maxpreps-career' && from1012(p.grade.note));
    // 136 on 2026-10-12; 122 since 2026-11-13, when MaxPreps' rosters gave 14 of them the same grade (Mission
    // Bay 8, University City 6) and those notes went.
    expect(added).toHaveLength(122);
    for (const { slug, p } of added) {
      expect([p.grade!.kind, p.grade!.derived, p.grade!.confidence], `${slug} / ${p.fullName}`).toEqual(['maxpreps-career', true, 'medium']);
      expect(p.grade!.source, `${slug} / ${p.fullName}`).toMatch(/^https:\/\/www\.maxpreps\.com\//);
    }
    const SOCAL = new Set(['sunset', 'city', 'north-county', 'metro', 'independents']);
    // 127 Southern California grades on 2026-10-12; the 14 MaxPreps has since given are all Southern California's.
    expect(added.filter(({ slug }) => SOCAL.has(getTeamBySlug(slug)!.league))).toHaveLength(113);
    // Where those pages disagree the grade stays blank and both are conflicts.
    const blanked = records
      .filter(({ p }) => p.conflicts.some((c) => from1012(c.note) && c.kind === 'maxpreps-career'))
      .map(({ slug, p }) => `${slug}/${p.fullName}`);
    // Gaytan's and Kay's MaxPreps pages disagree; Steingraber's and Flesuras' disagree with their school's site.
    expect(blanked.sort()).toEqual([
      'granite-hills/Brooke Flesuras',
      'granite-hills/Emma Steingraber',
      'mission-vista/Izabel Gaytan',
      'point-loma/Ellie Kay',
    ]);
  });

  it('what school sites and papers added on 2026-10-12 for the rows still ungraded', () => {
    const added = raw.teams.flatMap((t) =>
      t.players.filter((p) => p.grade !== null && p.grade.kind !== 'maxpreps-career' && from1012(p.grade.note)).map((p) => ({ t, p })),
    );
    // 113 (95 school sites, 18 papers) on 2026-10-12; since 2026-11-13 Saratoga's Kaylee Stone is off the roster
    // and MaxPreps gives Mission Bay's Madeline Stiles the grade the Union-Tribune did.
    expect(added).toHaveLength(111);
    const n = (k: string) => added.filter(({ p }) => p.grade!.kind === k).length;
    expect([n('school-site'), n('news')]).toEqual([94, 17]);
    // Every page a grade rests on is among its team's sources: the page itself, or, for a school site's
    // player pages (Glendora, Granite Hills, Southwest), that site's roster page, which the team page
    // links in their place. Only school sites fold that way; a story must be listed itself, since a
    // paper's other stories on the same host say nothing about it.
    const host = (url: string) => new URL(url).hostname;
    for (const { t, p } of added) {
      const g = p.grade!;
      const listed = t.sources.some(
        (s) => s.url === g.source || (g.kind === 'school-site' && s.kind === 'school-site' && host(s.url) === host(g.source)),
      );
      expect(listed, `${t.slug} / ${p.fullName}`).toBe(true);
    }
  });

  it('what the 2026-10-12 SportsRecruits probe found, in every sport', () => {
    const records = raw.teams.flatMap((t) => t.players.map((p) => ({ t, p })));
    const probe = records.flatMap(({ t, p }) => p.profiles.filter(fromProbe1012).map((x) => ({ slug: t.slug, name: p.fullName, x })));
    // 118 pages for 116 players on 2026-10-12; on 2026-11-13 Mission Bay's Olivia Lynch, now listed Sr., lost
    // the class-of-2030 softball page accepted only while her row had no grade.
    expect(probe).toHaveLength(117);
    expect(new Set(probe.map((r) => `${r.slug} ${r.name}`)).size).toBe(115);
    const bySport = (s: string | undefined) => probe.filter((r) => r.x.sport === s).length;
    expect([bySport('lacrosse'), bySport('softball'), bySport(undefined), bySport('soccer'), bySport('track-and-field')]).toEqual([91, 14, 6, 5, 1]);
    for (const r of probe) {
      expect(r.x.platform, r.name).toBe('sportsrecruits');
      expect(r.x.classOf, r.name).not.toBeNull();
    }
    // The other class-of-2027 Phoebe Miller, in San Francisco, is a namesake: her soccer page is not linked.
    expect(probe.map((r) => r.x.url)).not.toContain('https://sportsrecruits.com/athlete/phoebe_miller4');
    // A lacrosse page beside a field hockey one on the same platform, as Sofie Stiefel's is.
    const sofie = raw.teams.find((t) => t.slug === 'st-ignatius')!.players.find((p) => p.fullName === 'Sofie Stiefel')!;
    expect(sofie.profiles.filter((x) => x.platform === 'sportsrecruits').map((x) => x.sport)).toEqual([undefined, 'lacrosse']);
  });

  it('what the 2026-11-03 SportsRecruits probe found, in every sport', () => {
    const probe = raw.teams.flatMap((t) => t.players.flatMap((p) => p.profiles.filter(fromProbe1103).map((x) => ({ slug: t.slug, name: p.fullName, x }))));
    // 30 pages for 30 players (14 NorCal, 16 SoCal), each re-read by an independent refuter.
    expect(probe).toHaveLength(30);
    expect(new Set(probe.map((r) => `${r.slug} ${r.name}`)).size).toBe(30);
    const bySport = (s: string | undefined) => probe.filter((r) => r.x.sport === s).length;
    expect([bySport('lacrosse'), bySport(undefined), bySport('soccer')]).toEqual([26, 3, 1]);
    for (const r of probe) {
      expect(r.x.platform, r.name).toBe('sportsrecruits');
      expect(r.x.classOf, r.name).not.toBeNull();
    }
    // Two pages the 2026-10-12 probe linked moved: the old addresses answer Page Not Found.
    const moved = raw.teams.flatMap((t) => t.players.flatMap((p) => p.profiles.filter((x) => x.note?.includes('Its address moved'))));
    expect(moved.map((x) => x.url).sort()).toEqual([
      'https://iwlca.sportsrecruits.com/athlete/abigail_wisbach2',
      'https://iwlca.sportsrecruits.com/athlete/reagan_roach2',
    ]);
    // 809 profiles for 583 players once it was linked (779 for 569 before it); the 2026-11-06 NCSA sweep, below, added 7.
    // On 2026-11-13: one page unlinked (Olivia Lynch), one record folded into another (Alexandra Schmidt into Lexie
    // Schmidt), and six JV-list players' pages moved to their varsity rows: 814 for 587.
    const all = raw.teams.flatMap((t) => t.players);
    const before = (x: { platform: string; note: string | null }) => !fromSweep1106(x) && !fromSweep1113(x) && !fromFour1113(x) && !fromMaxfh1116(x) && !fromSweep1126(x) && !fromRound1125(x);
    expect(all.flatMap((p) => p.profiles.filter(before))).toHaveLength(814);
    expect(all.filter((p) => p.profiles.some(before))).toHaveLength(587);
    expect(all.flatMap((p) => p.profiles.filter(movedFromJv1113))).toHaveLength(6);
  });

  it('what the 2026-11-06 NCSA school-page sweep found: seven field hockey pages, each naming the school', () => {
    const found = raw.teams.flatMap((t) => t.players.flatMap((p) => p.profiles.filter(fromSweep1106).map((x) => ({ slug: t.slug, p, x }))));
    expect(found.map((r) => `${r.slug} ${r.p.fullName}`).sort()).toEqual([
      'glendora Evalina MacLennan',
      'greenfield Evelyn Jaimes',
      'los-gatos Colette von Klemperer',
      'monta-vista Ruhee Bhatnagar',
      'saint-francis Abby Scharrenberg',
      'saint-francis Carolyn Cordoni',
      'santa-clara Bintu Deen',
    ]);
    for (const { p, x } of found) {
      expect(x.platform, p.fullName).toBe('ncsa');
      expect(x.sport, p.fullName).toBeUndefined();
      expect(x.classOf, p.fullName).not.toBeNull();
      expect(x.note, p.fullName).toMatch(/it names [A-Z].* High School/);
    }
    // Colette von Klemperer is a Los Gatos row the school marks JV: her pages show on the JV roster.
    expect(found.find((r) => r.slug === 'los-gatos')!.p.level).toBe('jv');
    // Evalina MacLennan's page says "Evie Maclennan" and fits both Maclennan seniors: it is linked on the owner's word.
    expect(found.find((r) => r.slug === 'glendora')!.x.note).toMatch(/the owner identified her as Evalina/);
    // 816 profiles for 588 players in all; 821 for 592 after the 2026-11-13 roster refresh (see the 2026-11-03 test),
    // before the 2026-11-13 Hudl and NCSA sweep (below).
    const all = raw.teams.flatMap((t) => t.players);
    const by1106 = (x: { platform: string; note: string | null }) => !fromSweep1113(x) && !fromFour1113(x) && !fromMaxfh1116(x) && !fromSweep1126(x) && !fromRound1125(x);
    expect(all.flatMap((p) => p.profiles.filter(by1106))).toHaveLength(821);
    expect(all.filter((p) => p.profiles.some(by1106))).toHaveLength(592);
  });

  it('what the 2026-11-13 Hudl team-roster and NCSA school-page sweeps found: 78 Hudl and 4 NCSA pages, each naming the school', () => {
    const found = raw.teams.flatMap((t) => t.players.flatMap((p) => p.profiles.filter(fromSweep1113).map((x) => ({ slug: t.slug, p, x }))));
    expect(found).toHaveLength(82);
    expect(new Set(found.map((r) => `${r.slug} ${r.p.fullName}`)).size).toBe(82);
    const count = (k: string) => found.filter((r) => r.x.platform === k).length;
    expect([count('hudl'), count('ncsa')]).toEqual([78, 4]);
    const bySchool = Object.fromEntries([...new Set(found.map((r) => r.slug))].sort().map((s) => [s, found.filter((r) => r.slug === s).length]));
    expect(bySchool).toEqual({
      berkeley: 5,
      bishops: 1,
      christopher: 15,
      'convent-sacred-heart': 5,
      gilroy: 9,
      lynbrook: 1,
      'marin-catholic': 1,
      mitty: 5,
      'pleasant-valley': 1,
      'saint-francis': 13,
      'st-ignatius': 4,
      'university-sf': 15,
      'valley-christian': 7,
    });
    expect(found.filter((r) => r.x.platform === 'ncsa').map((r) => r.p.fullName).sort()).toEqual([
      'Eleanor Navarrette',
      'Junali Dutta',
      'Myla McCandless',
      'Samantha Brunsell',
    ]);
    for (const { p, x } of found) {
      expect(x.sport, p.fullName).toBeUndefined();
      // A page another round linked too keeps both rounds' notes, this one's first (Lilly Jones' Hudl page, soccer's).
      expect(x.note, p.fullName).toMatch(/re-read by an independent refuter\.( |$)/);
    }
    // One page gives no class year (Christopher's Johanna Canseco): it names the school, which carries the link.
    expect(found.filter((r) => r.x.classOf === null).map((r) => r.p.fullName)).toEqual(['Johanna Canseco']);
    // Berkeley's Sage Murphy was on the JV list when the sweep ran and joined the varsity roster the same day.
    expect(found.some((r) => r.slug === 'berkeley' && r.p.fullName === 'Sage Murphy')).toBe(true);
    const all = raw.teams.flatMap((t) => t.players);
    const by1113 = (x: { platform: string; note: string | null }) => !fromFour1113(x) && !fromMaxfh1116(x) && !fromSweep1126(x) && !fromRound1125(x);
    expect(all.flatMap((p) => p.profiles.filter(by1113))).toHaveLength(903);
    expect(all.filter((p) => p.profiles.some(by1113))).toHaveLength(634);
  });

  it('what the 2026-11-13 search of Sobrato, Cupertino, Lynbrook and Homestead found: six pages for five players', () => {
    const found = raw.teams.flatMap((t) => t.players.flatMap((p) => p.profiles.filter(fromFour1113).map((x) => ({ slug: t.slug, p, x }))));
    const rows = found.map((r) => [r.slug, r.p.fullName, r.x.platform, r.x.sport ?? 'field-hockey', r.x.classOf]);
    expect(rows.sort((a, b) => a.join(' ').localeCompare(b.join(' ')))).toEqual([
      ['cupertino', 'Allenah Watkins', 'ncsa', 'field-hockey', 2028],
      ['homestead', 'Aalya Jain', 'ncsa', 'softball', 2029],
      ['homestead', 'Olivia Leyton Bravo', 'ncsa', 'field-hockey', 2029],
      ['lynbrook', 'Grace Cho', 'hudl', 'soccer', 2027],
      ['sobrato', 'Cameron Isle', 'hudl', 'basketball', 2027],
      ['sobrato', 'Cameron Isle', 'ncsa', 'basketball', 2027],
    ]);
    for (const { p, x } of found) expect(x.note, p.fullName).toMatch(/re-read by an independent refuter\.$/);
    // 909 profiles for 639 players in all, before the 2026-11-16 MAX Field Hockey sweep (below).
    const all = raw.teams.flatMap((t) => t.players);
    expect(all.flatMap((p) => p.profiles.filter((x) => !fromMaxfh1116(x) && !fromSweep1126(x) && !fromRound1125(x)))).toHaveLength(909);
    expect(all.filter((p) => p.profiles.some((x) => !fromMaxfh1116(x) && !fromSweep1126(x) && !fromRound1125(x)))).toHaveLength(639);
  });

  it('what the 2026-11-16 MAX Field Hockey sweep found: 51 athlete pages, each re-read', () => {
    const found = raw.teams.flatMap((t) => t.players.flatMap((p) => p.profiles.filter(fromMaxfh1116).map((x) => ({ slug: t.slug, p, x }))));
    expect(found).toHaveLength(51);
    expect(new Set(found.map((r) => `${r.slug} ${r.p.athleteId}`)).size).toBe(51);
    const bySchool = Object.fromEntries([...new Set(found.map((r) => r.slug))].sort().map((s) => [s, found.filter((r) => r.slug === s).length]));
    expect(bySchool).toEqual({
      bishops: 4,
      'canyon-hills': 4,
      christopher: 1,
      'convent-sacred-heart': 2,
      davis: 2,
      'harvard-westlake': 3,
      'huntington-beach': 1,
      'lick-wilmerding': 2,
      'los-gatos': 3,
      mitty: 1,
      'saint-francis': 3,
      'san-marcos': 2,
      'scripps-ranch': 1,
      'st-ignatius': 6,
      tamalpais: 3,
      'temecula-valley': 1,
      'torrey-pines': 5,
      'university-city': 1,
      'university-sf': 5,
      westview: 1,
    });
    for (const { p, x } of found) {
      // Both of the site's athlete-page addresses: the older Athlete_ID one and the newer /players/<slug>/.
      expect(x.url, p.fullName).toMatch(/^https:\/\/maxfh\.longstreth\.com\/(athlete\/\?Athlete_ID=ID-\d{8}|players\/[a-z0-9-]+\/)$/);
      expect(x.sport, p.fullName).toBeUndefined();
      expect(x.classOf, p.fullName).not.toBeNull();
      expect(x.note, p.fullName).toMatch(/Found by the 2026-11-16 MAX Field Hockey sweep .* and re-read the same day\.$/);
    }
    // Every page names the school but one: Samantha Brunsell's is tagged with the Chicago St. Ignatius, and is
    // linked on her class year and San Francisco hometown.
    expect(found.filter((r) => !/It names the school/.test(r.x.note!)).map((r) => r.p.fullName)).toEqual(['Samantha Brunsell']);
    expect(found.filter((r) => r.x.url.includes('/players/'))).toHaveLength(6);
    // Six pages use another form of the name, each naming the school.
    expect(found.filter((r) => /The page spells her/.test(r.x.note!)).map((r) => r.p.fullName).sort()).toEqual([
      'Abby Scharrenberg',
      'Eva Allen',
      'Frankie Lemieux',
      'Laura Pellegrino',
      'Samantha Ippolito',
      'Sami Lee',
    ]);
    // 960 profiles for 640 players in all before the 2026-11-25 round and the 2026-11-26 sweep (below): Tamalpais' Chloe Arwin had none before.
    const all = raw.teams.flatMap((t) => t.players);
    expect(all.flatMap((p) => p.profiles.filter((x) => !fromSweep1126(x) && !fromRound1125(x)))).toHaveLength(960);
    expect(all.filter((p) => p.profiles.some((x) => !fromSweep1126(x) && !fromRound1125(x)))).toHaveLength(640);
    // The 2026-11-25 commitment round met two more MAX pages, on rows that already had a profile.
    expect(all.flatMap((p) => p.profiles.filter(fromRound1125)).map((x) => x.url).sort()).toEqual([
      'https://maxfh.longstreth.com/players/2028-arshpreet-ruprah/',
      'https://maxfh.longstreth.com/players/2029-grace-moniak/',
    ]);
  });

  it('what the 2026-11-26 sweep of the rows no sweep had reached found: 19 pages for 14 rows, each re-read by a refuter', () => {
    // And a 20th page on a 15th row since 2026-12-05: a listed player's (LISTED_1126), now that MaxPreps lists Marina.
    const found = raw.teams.flatMap((t) => t.players.flatMap((p) => p.profiles.filter(fromSweep1126).map((x) => ({ slug: t.slug, p, x }))));
    expect(found.map((r) => [r.slug, r.p.fullName, r.x.platform, r.x.sport ?? null, r.x.classOf])).toEqual([
      ['gilroy', 'Claudia Lei', 'sportsrecruits', null, 2029],
      ['leland', 'Alayna Wang', 'hudl', 'basketball', 2030],
      ['hollister', 'Gabriella Sanchez', 'maxpreps', null, 2027],
      ['stevenson', 'Mia Jose', 'hudl', 'softball', 2028],
      ['stevenson', 'Sylvia Yao', 'hudl', 'volleyball', 2028],
      ['university-sf', 'Stella Klein', 'hudl', null, 2029],
      ['corning', 'Harley Slye', 'maxpreps', null, 2027],
      ['corning', 'Shelby Peterson', 'maxpreps', null, 2028],
      ['corning', 'Belinda Loera', 'hudl', 'soccer', 2028],
      ['corning', 'Makayla Lodin', 'maxpreps', null, 2028],
      ['corning', 'Makayla Lodin', 'sportsrecruits', 'softball', 2028],
      ['corning', 'Makayla Lodin', 'ncsa', 'basketball', 2028],
      ['corning', 'Aliza Thuemler', 'maxpreps', null, 2027],
      ['corning', 'Anaya Sherrod', 'maxpreps', null, 2027],
      ['lassen', 'Austan Mueller', 'maxpreps', null, 2030],
      ['marina', 'Anna Schwab', 'sportsrecruits', null, 2028],
      ['mt-carmel', 'Aashi Gauba', 'sportsrecruits', null, 2027],
      ['mt-carmel', 'Aashi Gauba', 'ncsa', null, 2027],
      ['mt-carmel', 'Aashi Gauba', 'fieldlevel', null, 2027],
      ['mt-carmel', 'Aashi Gauba', 'maxpreps', null, 2027],
    ]);
    expect(new Set(found.map((r) => `${r.slug} ${r.p.athleteId}`)).size).toBe(15);
    // Every claimed page is the row's own career page.
    const rows = new Map(base.teams.flatMap((t) => t.players.map((p) => [`${t.slug} ${p.athleteId}`, p])));
    for (const { slug, p, x } of found.filter((r) => r.x.platform === 'maxpreps')) {
      expect(x.url, p.fullName).toBe(rows.get(`${slug} ${p.athleteId}`)!.careerUrl);
    }
  });

  it('what the 2026-10-13 read of every MaxPreps career page found: the claimed ones', () => {
    const rows = new Map(base.teams.flatMap((t) => t.players.map((p) => [`${t.slug} ${p.athleteId}`, p])));
    const claimed = raw.teams.flatMap((t) =>
      t.players.flatMap((p) => p.profiles.filter(claimed1013).map((x) => ({ slug: t.slug, p, x }))),
    );
    // 260 of the 1,702 rows (one, Marin Catholic's Alexandra Schmidt, answered 403 and is not linked).
    expect(claimed).toHaveLength(260);
    expect(new Set(claimed.map((r) => `${r.slug} ${r.p.athleteId}`)).size).toBe(260);
    expect(new Set(claimed.map((r) => r.slug)).size).toBe(73);
    // 159 players had no other profile on 2026-10-13 (the 2026-11-03 probe has since linked more); 158 since
    // Marin Catholic's Lexie Schmidt took her deleted duplicate row's lacrosse page (2026-11-13).
    const by1013 = (x: { platform: string; note: string | null }) =>
      !fromProbe1103(x) && !fromSweep1106(x) && !fromSweep1113(x) && !fromFour1113(x) && !fromMaxfh1116(x) && !fromSweep1126(x) && !fromRound1125(x);
    expect(claimed.filter((r) => r.p.profiles.filter(by1013).length === 1)).toHaveLength(158);
    for (const { slug, p, x } of claimed) {
      // The row's own career page, never a namesake's: it needs no name match.
      expect(x.url, `${slug} / ${p.fullName}`).toBe(rows.get(`${slug} ${p.athleteId}`)!.careerUrl);
      expect(x.sport, p.fullName).toBeUndefined();
      expect(x.note, p.fullName).toMatch(/MaxPreps marks claimed \(isClaimed\) by the player or a parent; read 2026-10-13\.$/);
    }
    // The page's graduatingClass, where it gives one: 221 of the 260.
    expect(claimed.filter((r) => r.x.classOf !== null)).toHaveLength(221);
    const names = (slug: string) => claimed.filter((r) => r.slug === slug).map((r) => r.p.fullName).sort();
    expect(names('st-ignatius')).toEqual(['Samantha Brunsell', 'Stella Kwok', 'Stella Strain']);
    expect(names('marin-catholic')).not.toContain('Alexandra Schmidt');
  });

  it('reaches the squads: each row shows its person\'s pages, less one whose class year the roster contradicts', () => {
    for (const t of raw.teams) {
      // A record's row is on the varsity squad, or (a row a school source marks JV) on the JV squad; a player
      // MaxPreps lists twice is one row.
      const merged = new Map(
        [...getEnrichedTeamRoster(t.slug)!.players, ...(getJvSquad(t.slug)?.players ?? [])].flatMap((p) => p.athleteIds.map((id) => [id, p] as const)),
      );
      for (const e of t.players) {
        const row = merged.get(e.athleteId);
        // A row the JV squad's list of record does not name is on neither squad (a JV-marked row of a varsity page).
        if (row === undefined) {
          expect(e.level, `${t.slug} / ${e.fullName}`).toBe('jv');
          continue;
        }
        const kept = e.profiles.filter(
          // A MaxPreps career page is never linked from a JV row.
          (x) => (x.classOf === null || row.grade === null || classYearAgrees(base.season, row, x.classOf)) && (row.level === 'varsity' || x.platform !== 'maxpreps'),
        );
        // Field hockey's rounds' pages, and any page another build's round linked for the same person.
        expect(row.profiles.map((x) => [x.platform, x.url, x.classOf, x.sport]), `${t.slug} / ${e.fullName}`).toEqual(
          expect.arrayContaining(kept.map((x) => [x.platform, x.url, x.classOf, x.sport])),
        );
        for (const x of row.profiles) {
          expect(x.classOf === null || row.grade === null || classYearAgrees(base.season, row, x.classOf), `${t.slug} / ${e.fullName}: ${x.url}`).toBe(true);
        }
      }
    }
  });
});

describe('the load-time rules hold for every league, not just SCVAL', () => {
  // A rosters file in which a BVAL, a PCAL and an MCAL team carry rows (copied from SCVAL's), so
  // the overlay's join, blank-only and conflict rules can be exercised on them.
  // Their real overlay records are cleared first: the copied rows carry other athlete ids.
  const cleanRaw = structuredClone(overlayFile);
  for (const slug of ['leigh', 'del-mar', 'redwood']) cleanRaw.teams.find((t) => t.slug === slug)!.players = [];
  const donor = base.teams.find((t) => t.slug === 'cupertino')!;
  const blank = donor.players.find((p) => p.grade === null && p.athleteId !== null)!;
  const rosters = structuredClone(base);
  for (const slug of ['leigh', 'del-mar', 'redwood']) {
    const t = rosters.teams.find((x) => x.slug === slug)!;
    Object.assign(t, {
      status: 'ok',
      maxprepsTeamId: t.teamId,
      athleteCount: donor.athleteCount,
      staffCount: donor.staffCount,
      // A copy: the row pushed onto Redwood below must not reach the committed capture's Cupertino.
      players: [...donor.players],
      fetchedAt: base.fetchedAt,
    });
  }
  // One row that already has a grade, so an overlay record for it would overwrite MaxPreps.
  const withGrade = base.teams.find((t) => t.slug === 'st-ignatius')!.players.find((p) => p.grade !== null)!;
  rosters.teams.find((t) => t.slug === 'redwood')!.players.push(withGrade);
  rosters.teams.find((t) => t.slug === 'redwood')!.athleteCount! += 1;
  rosters.counts = countRosters(rosters.teams);
  const sourced = { kind: 'school-site', source: 'https://example.com/roster', confidence: 'high', note: null } as const;
  const record = (grade: unknown) => ({
    athleteId: blank.athleteId!, fullName: blank.fullName, sourceName: null, level: null, levelSource: null,
    grade, positions: null, jersey: null, height: null, conflicts: [], note: null,
  });

  it('loads a record that fills a blank on a team of any league', () => {
    for (const slug of ['leigh', 'del-mar', 'redwood']) {
      const file = structuredClone(cleanRaw);
      file.teams.find((t) => t.slug === slug)!.players.push(record({ value: 11, derived: false, ...sourced }) as never);
      expect(loadError(file, rosters), slug).toBe('');
    }
  });

  it('leaves out a record for a player the team does not list, and never lets one overwrite MaxPreps', () => {
    const stranger = structuredClone(cleanRaw);
    stranger.teams.find((t) => t.slug === 'leigh')!.players.push(
      { ...record({ value: 11, derived: false, ...sourced }), athleteId: 'not-an-athlete' } as never,
    );
    expect(loadError(stranger, rosters)).toMatch(/not a MaxPreps row of this team/);
    // A record for a team whose roster is still pending has no row to join to.
    const pending = structuredClone(cleanRaw);
    pending.teams.find((t) => t.slug === 'carmel')!.players.push(record({ value: 11, derived: false, ...sourced }) as never);
    expect(loadError(pending, rosters)).toMatch(/not a MaxPreps row of this team/);
    // A record whose grade MaxPreps contradicts loads: the row keeps MaxPreps', and the record's is a disagreement.
    const overwrite = structuredClone(cleanRaw);
    overwrite.teams.find((t) => t.slug === 'redwood')!.players.push(
      { ...record({ value: withGrade.grade === 10 ? 11 : 10, derived: false, ...sourced }), athleteId: withGrade.athleteId!, fullName: withGrade.fullName } as never,
    );
    expect(loadError(overwrite, rosters)).toBe('');
    const line = publish(overwrite, rosters).teams.find((t) => t.slug === 'redwood')!.varsity.players.find((l) => l.maxpreps?.athleteIds.includes(withGrade.athleteId!))!;
    expect(line.grade).toBe(withGrade.grade);
    expect(line.conflicts.filter((c) => c.field === 'grade' && c.src === 'enrichment')).toHaveLength(1);
  });
});

describe('lib/players/rosters.ts merged view', () => {
  it('fills blanks from the overlay and says where each value came from', () => {
    const cup = getEnrichedTeamRoster('cupertino')!;
    expect(base.teams.find((t) => t.slug === 'cupertino')!.players.every((p) => p.grade === null)).toBe(true);
    expect(cup.record).toBe('maxpreps');
    expect(cup.players.every((p) => p.grade !== null)).toBe(true);
    for (const p of cup.players) {
      expect(p.provenance.grade).not.toBe('list');
      expect(p.provenance.grade).not.toBeNull();
      expect((p.provenance.grade as { kind: string }).kind).toBe('school-site');
      expect(p.gradeClass).toBe((['Fr.', 'So.', 'Jr.', 'Sr.'] as const)[p.grade! - 9]);
    }
    const si = getEnrichedTeamRoster('st-ignatius')!;
    const storey = si.players.find((p) => p.fullName === 'Storey Lewis')!;
    expect(storey.provenance.grade).toBe('list');
    expect(storey.height).toMatch(/^\d'\d{1,2}"$/);
    expect((storey.provenance.height as { kind: string }).kind).toBe('school-site');
    const gigi = si.players.find((p) => p.fullName === 'Gigi Colant')!;
    expect(gigi.sourceName).toBe('Gabriella Colant');
  });

  it('keeps MaxPreps where a source disagrees, and exposes the disagreement', () => {
    const mv = getEnrichedTeamRoster('monta-vista')!;
    const weafer = mv.players.find((p) => p.fullName === 'Elizabeth Weafer')!;
    expect(weafer.jersey).toBe('6');
    expect(weafer.conflicts).toEqual([
      expect.objectContaining({ field: 'jersey', kept: '6', other: '9', kind: 'school-site' }),
    ]);
    const paly = getEnrichedTeamRoster('palo-alto')!;
    const ella = paly.players.find((p) => p.fullName === 'Ella Renazco-Sperling')!;
    expect(ella.position).toBe('F');
    expect(ella.conflicts[0]).toEqual(expect.objectContaining({ field: 'position', other: 'M', kind: 'news' }));
  });

  it('carries the Los Gatos squad split and the coaches', () => {
    // MaxPreps' Los Gatos varsity page carries the whole program, 58 rows: the 28 a school source says are JV are on
    // the JV squad (whose list of record is the school's own JV list), and the other 30 (28 the school lists as
    // varsity, 2 it lists nowhere) are the varsity squad.
    const lg = getEnrichedTeamRoster('los-gatos')!;
    const lgBase = base.teams.find((t) => t.slug === 'los-gatos')!;
    const lgOverlay = overlayFile.teams.find((t) => t.slug === 'los-gatos')!;
    expect(lgBase.players.length).toBe(58);
    expect(lgOverlay.players.filter((p) => p.level === 'varsity').length).toBe(28);
    expect(lgOverlay.players.filter((p) => p.level === 'jv').length).toBe(28);
    expect(lg.record).toBe('maxpreps');
    expect(lg.players.length).toBe(30);
    expect(lg.jvLeftOut).toBe(28);
    expect(lg.players.every((p) => p.level === 'varsity')).toBe(true);
    const lgJv = getJvSquad('los-gatos')!;
    expect(lgJv.record).toBe('school');
    const marked = new Set(lgOverlay.players.filter((p) => p.level === 'jv').map((p) => p.athleteId));
    expect(lgJv.players.filter((p) => p.athleteIds.some((id) => marked.has(id))).length).toBe(28);
    expect(lg.players.some((p) => p.athleteIds.some((id) => marked.has(id)))).toBe(false);
    // The one row whose level does not come from the school's lists: Beatrix Monk, varsity on her MAX Field Hockey
    // page's 2026 season ('Freshman Season, Varsity #1'), which the school's JV list has not caught up with.
    const lgRaw = raw.teams.find((t) => t.slug === 'los-gatos')!;
    const offSchool = lgRaw.players.filter(
      (p) => p.levelSource !== null && new URL(p.levelSource).hostname !== 'www.losgatosathletics.org',
    );
    expect(offSchool.map((p) => [p.fullName, p.level])).toEqual([['Beatrix Monk', 'varsity']]);
    expect(lg.coaches.map((c) => c.role)).toContain('Head Coach');
  });

  it('coverage after the overlay, for SCVAL', () => {
    const scvalBase = base.teams.filter((t) => SCVAL_SLUGS.has(t.slug)).flatMap((t) => t.players);
    // Every MaxPreps row of an SCVAL varsity page, as the squads show it: on the varsity squad, or (Los Gatos' 28
    // JV-marked rows) on the JV squad.
    const onPage = new Set(scvalBase.map((p) => p.athleteId));
    const all = [...SCVAL_SLUGS]
      .flatMap((slug) => [...getEnrichedTeamRoster(slug)!.players, ...(getJvSquad(slug)?.players ?? [])])
      .filter((p) => p.athleteIds.some((id) => onPage.has(id)));
    expect(all.length).toBe(scvalBase.length);
    const n = (ps: ReadonlyArray<{ grade: number | null; position: string | null; height: string | null }>, k: 'grade' | 'position' | 'height') =>
      ps.filter((p) => p[k] !== null).length;
    // 133 from the 2026-10-02 research; on 2026-10-12, 8 more from MaxPreps' career and earlier-season pages
    // and 7 from school papers and Saratoga's athletics site: 148. 126 since 2026-11-13, when Saratoga's
    // roster on MaxPreps gave 21 of them and Kaylee Stone's row left it; 132 once the 2026-11-13 search of four
    // schools filled six Homestead grades from Stick Together's 2025 all-league list and The Epitaph.
    expect(n(all, 'grade')).toBe(n(scvalBase, 'grade') + 132);
    expect(n(all, 'position')).toBe(n(scvalBase, 'position') + 9);
    expect(n(all, 'height')).toBe(n(scvalBase, 'height') + 23);
    expect(getRosterEnrichment().teams.length).toBe(TEAMS.length);
    // Every team of every league has a merged view, whatever was found for it.
    expect(getAllEnrichedRosters()).toHaveLength(TEAMS.length);
  });
});

describe('a rosterBehind grade conflict (MaxPreps\' roster still shows last season\'s grade)', () => {
  const behind = (over: Record<string, unknown> = {}) => ({
    field: 'grade',
    kept: '11',
    other: '12',
    kind: 'recruiting-profile',
    source: 'https://www.ncsasports.org/field-hockey-recruiting/california/x/y/jane-doe',
    note: 'The profile says class of 2027; MaxPreps\' 2026-27 roster still shows her 2025-26 grade.',
    rosterBehind: true,
    ...over,
  });
  const ok = (c: unknown) => RosterConflictSchema.safeParse(c).success;

  it('is allowed only on a grade conflict whose other grade is exactly kept + 1', () => {
    expect(ok(behind())).toBe(true);
    expect(ok(behind({ kept: '9', other: '10' }))).toBe(true);
    expect(ok(behind({ other: '13', kept: '12' }))).toBe(false);
    expect(ok(behind({ other: '10' }))).toBe(false);
    expect(ok(behind({ other: '11' }))).toBe(false);
    expect(ok(behind({ other: '12th' }))).toBe(false);
    expect(ok(behind({ kept: null }))).toBe(false);
    expect(ok(behind({ field: 'jersey', kept: '11', other: '12', kind: 'hudl' }))).toBe(false);
    expect(ok(behind({ rosterBehind: false }))).toBe(false);
    // Without the marker, a grade conflict is what it always was: any two grades.
    expect(ok(behind({ other: '9', kind: 'news', rosterBehind: undefined }))).toBe(true);
  });

  it('cites a Hudl profile, a recruiting profile, a scouting page or a news story', () => {
    expect(ok(behind({ kind: 'hudl', source: 'https://www.hudl.com/profile/123456/Jane-Doe' }))).toBe(true);
    expect(ok(behind({ kind: 'recruiting-profile', source: 'https://my.sportsrecruits.com/athlete/jane_doe' }))).toBe(true);
    expect(ok(behind({ kind: 'scouting-site', source: 'https://prephoops.com/player/jane-doe/' }))).toBe(true);
    expect(ok(behind({ kind: 'news', source: 'https://example-student-paper.org/2026/11/story' }))).toBe(true);
    // The two new kinds only ever say a grade disagrees: never another field, never a filled value.
    expect(ok({ field: 'height', kept: null, other: '5\'9"', kind: 'scouting-site', source: 'https://prephoops.com/p', note: null })).toBe(false);
    const fill = { value: 12, derived: false, kind: 'recruiting-profile', source: 'https://www.ncsasports.org/a', confidence: 'low', note: null };
    expect(EnrichedGradeSchema.safeParse(fill).success).toBe(false);
  });

  it('is recorded at most once per player', () => {
    const record = {
      athleteId: 'x', fullName: 'Jane Doe', sourceName: null, level: null, levelSource: null, grade: null,
      positions: null, jersey: null, height: null, note: null,
    };
    expect(EnrichedPlayerSchema.safeParse({ ...record, conflicts: [behind()] }).success).toBe(true);
    expect(EnrichedPlayerSchema.safeParse({ ...record, conflicts: [behind(), behind({ kind: 'news' })] }).success).toBe(false);
  });

  it('gives the corrected grade and class to the helpers, and lets a stated class year be either grade\'s', () => {
    // A row shows the corrected grade, and its conflict holds the list's own, a season behind (lib/players/rosters.ts).
    const plain = { grade: 11, conflicts: [] };
    const marked = { grade: 12, conflicts: [{ field: 'grade' as const, other: '11', listBehind: true }] };
    const unmarked = { grade: 11, conflicts: [{ field: 'grade' as const, other: '12', listBehind: false }] };
    expect([listBehindGrade(plain), listBehindGrade(marked), listBehindGrade(unmarked)]).toEqual([null, 11, null]);
    expect([effectiveGrade(plain), effectiveGrade(marked), effectiveGrade(unmarked)]).toEqual([11, 12, 11]);
    expect(effectiveClassOf('26-27', marked)).toBe(2027);
    expect(effectiveClassOf('26-27', plain)).toBe(2028);
    expect(effectiveClassOf('26-27', { grade: null })).toBeNull();
    expect([2026, 2027, 2028, 2029].map((y) => classYearAgrees('26-27', marked, y))).toEqual([false, true, true, false]);
    expect([2027, 2028].map((y) => classYearAgrees('26-27', plain, y))).toEqual([false, true]);
    expect([2027, 2028].map((y) => classYearAgrees('26-27', unmarked, y))).toEqual([false, true]);
  });

  it('keeps every existing grade conflict unmarked: the field hockey file\'s 38 change nothing', () => {
    const grade = raw.teams.flatMap((t) => t.players.flatMap((p) => p.conflicts.filter((c) => c.field === 'grade')));
    expect(grade.length).toBe(38);
    expect(grade.some((c) => c.rosterBehind)).toBe(false);
    for (const t of getAllEnrichedRosters()) for (const p of t.players) expect(listBehindGrade(p), p.fullName).toBeNull();
  });

  it('lets a profile one class year ahead load only with the marker, and only for MaxPreps\' own grade', () => {
    const rec = new Set(raw.teams.flatMap((t) => t.players.map((p) => `${t.slug} ${p.athleteId}`)));
    // A row that is a person the registry knows, so a page can be added for her.
    const indexed = new Set(PERSON_OF_ROW.keys());
    let junior: { slug: string; athleteId: string; fullName: string } | undefined;
    for (const t of base.teams) {
      const p = t.players.find((x) => x.grade === 11 && x.athleteId !== null && !rec.has(`${t.slug} ${x.athleteId}`) && indexed.has(`${t.slug} ${x.athleteId}`));
      if (p) {
        junior = { slug: t.slug, athleteId: p.athleteId!, fullName: p.fullName };
        break;
      }
    }
    expect(junior).toBeDefined();
    const url = 'https://www.ncsasports.org/field-hockey-recruiting/california/x/y/behind-test';
    // The page is the person's (data/player-accounts.json, through the player index); the marker is the overlay's.
    const withProfile = (classYear: number, marked: boolean) => {
      const f = structuredClone(overlayFile);
      if (marked) recordFor(f, junior!.slug, junior!.athleteId, junior!.fullName).conflicts.push(RosterConflictSchema.parse(behind({ source: url })));
      return loadError(f, undefined, indexWithPage(junior!.slug, junior!.athleteId, ['ncsa', url, ['field-hockey'], classYear]));
    };
    // One class year ahead (a senior on a roster still showing grade 11): refused without the marker,
    // accepted with it; two ahead is refused either way.
    expect(withProfile(classOf(base.season, 12), false)).toMatch(/ncsa profile says class of 2027, the roster shows grade 11/);
    expect(withProfile(classOf(base.season, 12), true)).toBe('');
    // (With the marker the row shows the corrected grade, 12.)
    expect(withProfile(classOf(base.season, 13), true)).toMatch(/ncsa profile says class of 2026, the roster shows grade 12/);

    // MaxPreps catching up: on a row that now shows the conflict's corrected grade, the conflict is settled and the
    // file still loads (the refresh that brings the grade needs no hand edit).
    let senior: { slug: string; athleteId: string; fullName: string } | undefined;
    for (const t of base.teams) {
      const p = t.players.find((x) => x.grade === 12 && x.athleteId !== null && !rec.has(`${t.slug} ${x.athleteId}`) && indexed.has(`${t.slug} ${x.athleteId}`));
      if (p) {
        senior = { slug: t.slug, athleteId: p.athleteId!, fullName: p.fullName };
        break;
      }
    }
    expect(senior).toBeDefined();
    const caughtUp = structuredClone(overlayFile);
    recordFor(caughtUp, senior!.slug, senior!.athleteId, senior!.fullName).conflicts.push(RosterConflictSchema.parse(behind({ source: url })));
    expect(loadError(caughtUp, undefined, indexWithPage(senior!.slug, senior!.athleteId, ['ncsa', url, ['field-hockey'], classOf(base.season, 12)]))).toBe('');

    // A grade the overlay filled is not MaxPreps' stale grade.
    const filled = structuredClone(overlayFile);
    const team = filled.teams.find((t) => t.players.some((p) => p.grade !== null && p.grade.value < 12))!;
    const p = team.players.find((x) => x.grade !== null && x.grade.value < 12)!;
    p.conflicts.push(RosterConflictSchema.parse(behind({ kept: String(p.grade!.value), other: String(p.grade!.value + 1) })));
    expect(loadError(filled)).toMatch(/rosterBehind says MaxPreps shows last season's grade, but MaxPreps shows no grade/);
  });
});

describe('a preferred conflict (a person says the cited page is right and the roster\'s list is not)', () => {
  const prefer = (over: Record<string, unknown> = {}) => ({
    field: 'jersey',
    kept: '4',
    other: '14',
    kind: 'school-site',
    source: 'https://example-school.org/athletics/field-hockey/roster',
    note: 'The school\'s roster, updated after the coach reissued numbers; MaxPreps still shows the old one.',
    preferred: true,
    ...over,
  });
  const ok = (c: unknown) => RosterConflictSchema.safeParse(c).success;

  it('is allowed on any field, with the value it replaces and a note saying why', () => {
    expect(ok(prefer())).toBe(true);
    expect(ok(prefer({ field: 'position', kept: 'F', other: 'M' }))).toBe(true);
    expect(ok(prefer({ field: 'height', kept: '5\'4"', other: '5\'6"' }))).toBe(true);
    expect(ok(prefer({ field: 'grade', kept: '10', other: '12', kind: 'news' }))).toBe(true);
    expect(ok(prefer({ note: null }))).toBe(false);
    expect(ok(prefer({ kept: null }))).toBe(false);
    expect(ok(prefer({ preferred: false }))).toBe(false);
    // A grade a season behind is rosterBehind, with its own wording and class-year rule: never both.
    expect(ok(prefer({ field: 'grade', kept: '11', other: '12', kind: 'news', rosterBehind: true }))).toBe(false);
    // A recruiting profile is still cited only for a grade.
    expect(ok(prefer({ kind: 'recruiting-profile' }))).toBe(false);
  });

  it('is used nowhere in the committed file yet: every roster shows its list\'s own values unless a person says otherwise', () => {
    expect(raw.teams.flatMap((t) => t.players.flatMap((p) => p.conflicts.filter((c) => c.preferred)))).toEqual([]);
  });

  it('shows the page\'s value on the row while MaxPreps shows the value it was marked against, and says so once MaxPreps moves', () => {
    // A row with a number and no record of its own, on a team whose roster is MaxPreps'.
    const rec = new Set(raw.teams.flatMap((t) => t.players.map((p) => `${t.slug} ${p.athleteId}`)));
    let found: { slug: string; athleteId: string; fullName: string; jersey: string } | undefined;
    for (const t of base.teams) {
      const p = t.players.find((x) => x.jersey !== null && x.athleteId !== null && !rec.has(`${t.slug} ${x.athleteId}`) && PERSON_OF_ROW.has(`${t.slug} ${x.athleteId}`));
      if (p) {
        found = { slug: t.slug, athleteId: p.athleteId!, fullName: p.fullName, jersey: p.jersey! };
        break;
      }
    }
    expect(found).toBeDefined();
    const { slug, athleteId, fullName, jersey } = found!;
    const other = jersey === '98' ? '99' : '98';
    const withConflict = (kept: string) => {
      const f = structuredClone(overlayFile);
      recordFor(f, slug, athleteId, fullName).conflicts.push(RosterConflictSchema.parse(prefer({ kept, other })));
      return f;
    };
    const line = publish(withConflict(jersey)).teams.find((t) => t.slug === slug)!.varsity.players.find((l) => l.maxpreps?.athleteIds.includes(athleteId))!;
    expect(line.jersey).toBe(other);
    expect(line.from.jersey).toMatchObject({ src: 'enrichment', kind: 'school-site', preferred: true });
    expect(line.conflicts).toContainEqual(expect.objectContaining({ field: 'jersey', kept: other, other: jersey, src: 'maxpreps-roster', listOverruled: true }));
    expect(loadError(withConflict(jersey))).toBe('');
    // Marked against a number MaxPreps does not show (it changed since): MaxPreps' number stands, and drift says so.
    const stale = withConflict(jersey === '97' ? '96' : '97');
    const staleLine = publish(stale).teams.find((t) => t.slug === slug)!.varsity.players.find((l) => l.maxpreps?.athleteIds.includes(athleteId))!;
    expect(staleLine.jersey).toBe(jersey);
    expect(staleLine.conflicts).toContainEqual(expect.objectContaining({ field: 'jersey', kept: jersey, other, src: 'enrichment' }));
    expect(loadError(stale)).toContain(`preferred was recorded against MaxPreps' jersey ${jersey === '97' ? '96' : '97'}, and MaxPreps shows ${jersey}`);
  });
});
