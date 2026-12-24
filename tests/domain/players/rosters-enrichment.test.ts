/**
 * data/field-hockey/rosters-enrichment.json: the overlay validates and covers every registry team, a disagreement
 * is recorded and not applied, and the merged view (src/store/players/rosters.ts) says where each value came from. What
 * the build makes of a record (a fill, a disagreement, a stand-in's name, a record whose row is gone) is tested on
 * made-up rows in tests/ingest/player-registry/team-rosters/line.test.ts and
 * tests/ingest/player-registry/overlay-join.test.ts, and which of a person's pages her row shows in
 * tests/domain/players/row-profiles.test.ts.
 */

import { readFileSync } from 'node:fs';
import path from 'node:path';

import { describe, expect, it } from 'vitest';

import {
  CONFLICT_KINDS,
  EnrichedGradeSchema,
  EnrichedNameSchema,
  EnrichedPlayerSchema,
  RosterConflictSchema,
  RosterEnrichmentSchema,
  OtherRostersSchema,
} from '../../../src/domain/players/roster-overlay-schema';
import type { RosterEnrichment, OtherRosters } from '../../../src/domain/players/roster-overlay-schema';
import type { Rosters } from '../../../src/domain/players/roster-capture-schema';
import {
  getAllEnrichedRosters,
  getEnrichedTeamRoster,
  getJvSquad,
  getRosterEnrichment,
} from '../../../src/store/players/rosters';
import {
  classOf,
  classYearAgrees,
  effectiveClassOf,
  effectiveGrade,
  listBehindGrade,
} from '../../../src/domain/players/class-years';
import { VarsitySchoolListInput } from '../../../src/ingest/player-registry/school-lists';
import { TEAMS } from '../../../src/catalog/teams/teams';
import { REPO } from '../../support/helpers';

const base = JSON.parse(readFileSync(path.join(REPO, 'data', 'field-hockey', 'rosters.json'), 'utf8')) as Rosters;
const overlayFile = JSON.parse(
  readFileSync(path.join(REPO, 'data', 'field-hockey', 'rosters-enrichment.json'), 'utf8'),
) as RosterEnrichment;
/**
 * What the file says other sources showed for a team: beside the schema's team record, validated at load
 * (src/store/players/rosters.ts).
 */
const otherRostersOf = (t: RosterEnrichment['teams'][number]) => (t as { otherRosters?: OtherRosters }).otherRosters;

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

  it('accepts any registry team, in any league, and covers every one for the season of the MaxPreps file', () => {
    expect(overlayFile.teams.map((t) => t.slug).sort()).toEqual(TEAMS.map((t) => t.slug).sort());
    // A team of any league takes a record exactly as another does.
    for (const slug of new Map(TEAMS.map((t) => [t.league, t.slug])).values()) {
      const withRecord = structuredClone(overlayFile);
      withRecord.teams.find((t) => t.slug === slug)!.notes.push('checked the school site');
      expect(RosterEnrichmentSchema.safeParse(withRecord).success, slug).toBe(true);
    }
    expect(overlayFile.season).toBe(base.season);
  });

  it('records a disagreement as a second value, never as the one kept', () => {
    for (const t of overlayFile.teams) {
      for (const p of t.players) for (const c of p.conflicts) expect(c.kept, `${t.slug} ${p.fullName} ${c.field}`).not.toBe(c.other);
    }
  });

  it('leaves a grade blank where its sources disagree, and records every one of them as a conflict', () => {
    // DATA-SOURCES: "grades whose sources disagree are left blank rather than guessed". The one
    // place a disagreement is recorded is the player's conflicts; a blank grade's conflicts carry
    // kept: null and at least two different values.
    for (const t of overlayFile.teams) {
      for (const p of t.players) {
        const open = p.conflicts.filter((c) => c.field === 'grade' && c.kept === null);
        if (open.length === 0) continue;
        expect(p.grade, `${t.slug} ${p.fullName}`).toBeNull();
        expect(new Set(open.map((c) => c.other)).size, `${t.slug} ${p.fullName}`).toBeGreaterThan(1);
      }
    }
  });

  it('says what other sources showed for a team as the file records it, and not-checked for a team it says nothing of', () => {
    for (const t of overlayFile.teams) {
      expect(getEnrichedTeamRoster(t.slug)!.otherRosters, t.slug).toEqual(otherRostersOf(t) ?? { status: 'not-checked' });
    }
  });

  it('names no coach from a rejected or unverifiable source', () => {
    for (const t of overlayFile.teams) {
      for (const c of t.coaches) expect(c.source).not.toMatch(/si\.com/);
    }
  });
});

describe('what other sources showed for a team (otherRosters)', () => {
  const ok = (o: unknown) => OtherRostersSchema.safeParse(o).success;
  const one = { firstName: 'Ana', lastName: 'Lima', position: null };
  const listed = (players: unknown) => ({ status: 'listed', checkedOn: '2026-11-26', source: 'http://school.test/roster', summary: 'the 2026 varsity', players });

  it('a partial list says what it lists and links it', () => {
    expect(ok({ status: 'partial', checkedOn: '2026-10-03', source: 'https://school.test/roster', summary: 'eight seniors' })).toBe(true);
    expect(ok({ status: 'partial', checkedOn: '2026-10-03' })).toBe(false);
    expect(ok({ status: 'none', checkedOn: '2026-10-03', note: 'the athletics site lists no roster' })).toBe(true);
    expect(ok({ status: 'none', checkedOn: '2026-10-03' })).toBe(false);
  });

  it('a listed roster names somebody, nobody twice, with what its page gives and nothing else', () => {
    expect(ok(listed([one]))).toBe(true);
    // A two-word surname stays one surname, as the site's own first/last fields split it.
    expect(ok(listed([one, { firstName: 'Bea', lastName: 'Ortiz Le', position: 'GK' }]))).toBe(true);
    expect(ok(listed([]))).toBe(false);
    expect(ok(listed([one, one]))).toBe(false);
    // A list may give a player's number, grade, height and captaincy too, where its page does.
    expect(ok(listed([{ ...one, grade: 12, jersey: '7', height: '5\'6"', captain: true }]))).toBe(true);
    expect(ok(listed([{ ...one, grade: 13 }]))).toBe(false);
    // A listed player's recruiting pages are her person's (data/player-accounts.json), never the list's.
    expect(ok(listed([{ ...one, profiles: [] }]))).toBe(false);
    // A page per player is for a list put together here.
    expect(ok(listed([{ ...one, source: 'https://news.test/story' }]))).toBe(false);
  });

  it('a list put together here names the page that places each player, and states nothing else of its own', () => {
    const assembled = (players: unknown) => ({ ...listed(players), assembledHere: true });
    const placed = { ...one, source: 'https://news.test/story' };
    expect(ok(assembled([placed]))).toBe(true);
    // Nothing says where she came from.
    expect(ok(assembled([one]))).toBe(false);
    // A grade, a position, a number or a height is a listedFills entry, with its own page, kind and confidence.
    expect(ok(assembled([{ ...placed, grade: 12 }]))).toBe(false);
    expect(ok(assembled([{ ...placed, position: 'GK' }]))).toBe(false);
    expect(ok(assembled([{ ...placed, jersey: '7' }]))).toBe(false);
    expect(ok(assembled([{ ...placed, height: '5\'6"' }]))).toBe(false);
  });

  it('a list put together here cites no social media but a named reporter\'s own post', () => {
    const at = (source: string) => ({ ...listed([{ ...one, source }]), assembledHere: true });
    const both = (source: string) => [OtherRostersSchema.safeParse(at(source)).success, VarsitySchoolListInput.safeParse(at(source)).success];
    expect(both('https://x.com/JohnJDevine/status/2107679848768688542')).toEqual([true, true]);
    for (const refused of [
      'https://x.com/JohnJDevine',
      'https://x.com/someone_else/status/2107679848768688542',
      'https://m.facebook.com/JohnJDevine/status/2107679848768688542',
      'https://www.instagram.com/p/abc123/',
    ]) {
      expect(both(refused), refused).toEqual([false, false]);
    }
  });
});

describe('a name for a row MaxPreps names nobody on', () => {
  it('is the source\'s first and last name joined with one space', () => {
    const name = {
      value: 'Ann Other', firstName: 'Ann', lastName: 'Other', kind: 'hudl' as const,
      source: 'https://www.hudl.com/profile/1', confidence: 'high' as const, note: null,
    };
    expect(EnrichedNameSchema.safeParse(name).success).toBe(true);
    expect(EnrichedNameSchema.safeParse({ ...name, value: 'Ann  Other' }).success).toBe(false);
  });
});

describe('src/domain/players/roster-row.ts merged view', () => {
  const KINDS: ReadonlySet<string> = new Set([...CONFLICT_KINDS, 'maxpreps-roster']);

  it('has a view of every registry team, with the coaches, sources and notes the overlay holds for it', () => {
    expect(getRosterEnrichment().teams.length).toBe(TEAMS.length);
    expect(getAllEnrichedRosters().map((t) => t.slug).sort()).toEqual(TEAMS.map((t) => t.slug).sort());
    for (const t of overlayFile.teams) {
      const view = getEnrichedTeamRoster(t.slug)!;
      expect([view.coaches, view.sources, view.enrichmentNotes], t.slug).toEqual([t.coaches, t.sources, t.notes]);
    }
  });

  it('says where each value of a row came from: its list, or a page of a known kind', () => {
    for (const t of getAllEnrichedRosters()) {
      for (const p of [...t.players, ...(getJvSquad(t.slug)?.players ?? [])]) {
        const where = `${t.slug} / ${p.fullName}`;
        expect(p.gradeClass, where).toBe(p.grade === null ? null : (['Fr.', 'So.', 'Jr.', 'Sr.'] as const)[p.grade - 9]);
        const shown = { grade: p.grade, positions: p.position, jersey: p.jersey, height: p.height };
        for (const field of ['grade', 'positions', 'jersey', 'height'] as const) {
          const from = p.provenance[field];
          // A blank comes from nowhere, and a value from somewhere.
          expect(from === null, `${where} ${field}`).toBe(shown[field] === null);
          if (from !== null && from !== 'list') expect(KINDS.has(from.kind), `${where} ${field}: ${from.kind}`).toBe(true);
        }
      }
    }
  });

  it('keeps what the row shows where a source disagrees, and exposes the disagreement', () => {
    for (const t of getAllEnrichedRosters()) {
      for (const p of [...t.players, ...(getJvSquad(t.slug)?.players ?? [])]) {
        const shown = { grade: p.grade === null ? null : String(p.grade), position: p.position, jersey: p.jersey, height: p.height };
        for (const c of p.conflicts) {
          expect(c.kept, `${t.slug} / ${p.fullName} ${c.field}`).toBe(shown[c.field]);
          expect(c.other, `${t.slug} / ${p.fullName} ${c.field}`).not.toBe(c.kept);
        }
      }
    }
  });

  it('puts a varsity row on the varsity squad and a JV row on the JV squad', () => {
    for (const t of getAllEnrichedRosters()) {
      expect(t.players.every((p) => p.level === 'varsity'), t.slug).toBe(true);
      expect((getJvSquad(t.slug)?.players ?? []).every((p) => p.level === 'jv'), t.slug).toBe(true);
    }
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
    // A row shows the corrected grade, and its conflict holds the list's own, a season behind
    // (src/store/players/rosters.ts).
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

  it('works out a class year from the season and grade', () => {
    expect(classOf('26-27', 12)).toBe(2027);
    expect(classOf('26-27', 9)).toBe(2030);
    expect(classOf('27-28', 11)).toBe(2029);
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
});
