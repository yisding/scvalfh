/** src/ingest/team-files/team-scope.ts and src/ingest/pipeline/cli-flags.ts — which teams a rosters / player-stats run covers, how it reports them, and the flags it reads. */

import { describe, expect, it } from 'vitest';

import { parseFetchedAtFlag, parseLeaguesFlag } from '../../../src/ingest/pipeline/cli-flags';
import { LEAGUES } from '../../../src/catalog/leagues/leagues';
import {
  describePrevious,
  formatLeagueSummary,
  inScope,
  readPreviousFile,
  runExitCode,
  summarizeByLeague,
  teamsInScope,
} from '../../../src/ingest/team-files/team-scope';
import {
  RostersPartialSchema,
  TeamRosterSchema,
  countRosters,
  type RosterPlayer,
  type Rosters,
  type TeamRoster,
} from '../../../src/domain/players/roster-capture-schema';
import { SEASON_YEAR } from '../../../src/catalog/sports/current-season';
import { stableStringify } from '../../../src/core/stable-json';
import { TEAMS, teamsInLeague } from '../../../src/catalog/teams/teams';

describe('parseLeaguesFlag', () => {
  it('reads a comma list, drops blanks and repeats', () => {
    expect(parseLeaguesFlag('scval,bval')).toEqual(['scval', 'bval']);
    expect(parseLeaguesFlag(' mcal , ,mcal')).toEqual(['mcal']);
    // The Southern California ids, hyphenated ones included (update-data.yml validates ^[a-z0-9,-]+$).
    expect(parseLeaguesFlag('sunset,city,north-county,metro')).toEqual(['sunset', 'city', 'north-county', 'metro']);
  });

  it('refuses an unknown league and an empty list, naming the flag', () => {
    expect(() => parseLeaguesFlag('scval,nope')).toThrow(/--leagues: unknown league nope/);
    expect(() => parseLeaguesFlag(' , ', '--x')).toThrow(/--x needs at least one league id/);
  });
});

describe('parseFetchedAtFlag', () => {
  it('returns an ISO timestamp as given', () => {
    expect(parseFetchedAtFlag('2026-10-04T00:00:00.000Z')).toBe('2026-10-04T00:00:00.000Z');
    expect(parseFetchedAtFlag('2026-10-04T07:02:00-07:00')).toBe('2026-10-04T07:02:00-07:00');
  });

  it('refuses a date alone, a word and an impossible stamp, naming the flag', () => {
    expect(() => parseFetchedAtFlag('2026-10-04')).toThrow(/--fetched-at: not an ISO timestamp: 2026-10-04/);
    expect(() => parseFetchedAtFlag('yesterday')).toThrow(/--fetched-at: not an ISO timestamp: yesterday/);
    expect(() => parseFetchedAtFlag('2026-13-45T00:00:00Z', '--x')).toThrow(/--x: not an ISO timestamp/);
  });
});

describe('scope', () => {
  it('covers every team, in registry order, by default', () => {
    expect(teamsInScope(null)).toEqual(TEAMS);
    expect(TEAMS.every((t) => inScope(t, null))).toBe(true);
  });

  it('narrows to the leagues named, keeping registry order', () => {
    const only = teamsInScope(['pcal', 'scval']);
    expect(only.map((t) => t.slug)).toEqual(TEAMS.filter((t) => t.league === 'scval' || t.league === 'pcal').map((t) => t.slug));
    expect(only).toHaveLength(teamsInLeague('scval').length + teamsInLeague('pcal').length);
  });
});

describe('summarizeByLeague', () => {
  const teams = TEAMS.map((t) => ({ slug: t.slug, status: t.league === 'bval' ? 'error' : 'ok' }));

  it('counts a covered league\'s failures, and none for a league left out of the run', () => {
    /** Each league's size where `left` says it was left out of the run, 0 where the run covered it. */
    const sizesWhere = (left: (league: string) => boolean) => LEAGUES.map((l) => (left(l.id) ? teamsInLeague(l.id).length : 0));
    const all = summarizeByLeague(teams, null);
    expect(all.map((s) => s.league)).toEqual(LEAGUES.map((l) => l.id));
    expect(all.map((s) => s.teams)).toEqual(sizesWhere(() => true));
    expect(all.map((s) => s.failed)).toEqual(sizesWhere((l) => l === 'bval'));
    // BVAL's rows are failures in the file, but a run that did not cover BVAL did not fail them.
    const scoped = summarizeByLeague(teams, ['scval']);
    expect(scoped.map((s) => s.failed)).toEqual(sizesWhere(() => false));
    expect(scoped.map((s) => s.outOfScope)).toEqual(sizesWhere((l) => l !== 'scval'));
    // A run of several leagues (the Southern California run of 2026-10-06).
    const run = ['sunset', 'city', 'north-county', 'metro'];
    const socal = summarizeByLeague(teams, run);
    expect(socal.map((s) => s.outOfScope)).toEqual(sizesWhere((l) => !run.includes(l)));
    expect(runExitCode(socal)).toBe(0);
  });

  it('formats one line per league', () => {
    const [scval, bval] = summarizeByLeague(teams, ['scval']);
    expect(formatLeagueSummary(scval)).toBe('SCVAL 15 teams · 15 ok');
    expect(formatLeagueSummary(bval)).toBe('BVAL  12 teams · not in this run (kept as they were)');
    expect(runExitCode(summarizeByLeague(teams, ['scval']))).toBe(0);
    expect(runExitCode(summarizeByLeague(teams, null))).toBe(1);
  });

  it('never calls a team kept as it was when its previous row was dropped, and exits 1 for it', () => {
    const [leigh, delMar] = teamsInLeague('bval');
    const dropped = new Set([leigh.slug, delMar.slug, 'st-ignatius']);
    const byLeague = summarizeByLeague(teams, ['scval'], dropped);
    // A covered team's dropped row is the fetch's business (re-read, or an error): not listed here.
    expect(byLeague.map((s) => s.dropped)).toEqual([[], [leigh.slug, delMar.slug], [], [], [], [], [], [], [], []]);
    expect(formatLeagueSummary(byLeague[1])).toBe(
      `BVAL  12 teams · not in this run · 10 kept as they were · 2 pending, previous row dropped (${leigh.slug}, ${delMar.slug})`,
    );
    expect(formatLeagueSummary(byLeague[2])).toBe('PCAL   7 teams · not in this run (kept as they were)');
    expect(formatLeagueSummary(byLeague[4])).toBe('EAL    6 teams · not in this run (kept as they were)');
    expect(runExitCode(byLeague)).toBe(1);
    // Every row dropped: nothing is said to be kept.
    const all = summarizeByLeague(teams, ['scval'], new Set(teamsInLeague('pcal').map((t) => t.slug)));
    expect(formatLeagueSummary(all[2])).not.toContain('kept as they were');
  });
});

describe('readPreviousFile: the previous file, salvaged row by row', () => {
  /** A valid rosters file of this season, built here: every registry team with one player, read in one run. */
  const AT = '2026-10-04T15:00:00.000Z';
  const player = (n: number): RosterPlayer => ({
    athleteId: `athlete-${n}`, rosterId: `roster-${n}`, careerProfileId: `career-${n}`, careerId: `c${n}`,
    firstName: 'Player', lastName: `No${n}`, fullName: `Player No${n}`, jersey: String(n), grade: 11, gradeClass: 'Jr.',
    positions: ['F'], position: 'F', height: null, heightInches: null, isCaptain: false, careerUrl: null, createdOn: null,
  });
  const rows: TeamRoster[] = TEAMS.map((t, i) => ({
    slug: t.slug, teamId: t.id, maxprepsTeamId: t.id, name: t.name, division: t.division, rosterUrl: null, status: 'ok',
    athleteCount: 1, staffCount: 0, players: [player(i)], deletedRows: 0, warnings: [], fetchedAt: AT, error: null,
  }));
  const raw: Rosters = {
    season: SEASON_YEAR,
    fetchedAt: AT,
    source: { id: 'maxpreps-html', builtBy: 'tests/ingest/team-files/team-scope.test.ts', notes: [] },
    teams: rows,
    counts: countRosters(rows),
  };
  const whole = JSON.stringify(raw);
  const read = (file: unknown) =>
    readPreviousFile(typeof file === 'string' ? file : JSON.stringify(file), {
      season: SEASON_YEAR,
      row: TeamRosterSchema,
      file: RostersPartialSchema,
    });
  const rowsOf = (p: ReturnType<typeof read>) => {
    if (!p.readable) throw new Error(p.reason);
    return p;
  };

  it('keeps every row of a valid file, and the whole file for the no-change check', () => {
    const p = rowsOf(read(whole));
    expect(p.dropped).toEqual([]);
    expect(p.problems).toEqual([]);
    expect(p.otherSeason).toBeNull();
    expect([...p.rows.keys()]).toEqual(TEAMS.map((t) => t.slug));
    expect(p.rows.get('leigh')).toEqual(raw.teams.find((t) => t.slug === 'leigh'));
    expect(p.whole).toEqual(raw);
    expect(describePrevious(p, 'data/field-hockey/rosters.json')).toEqual([]);
  });

  it('drops only the rows that fail on their own, naming each, and keeps the rest', () => {
    const file = structuredClone(raw);
    const at = (slug: string) => file.teams.findIndex((t) => t.slug === slug);
    // A BVAL team whose division no longer matches the registry, a slug no longer in it, a team
    // under another team's id, and a status that breaks its own invariant.
    file.teams[at('leigh')].division = 'de-anza';
    file.teams[at('del-mar')].slug = 'not-a-school';
    file.teams[at('greenfield')].teamId = TEAMS[0].id;
    Object.assign(file.teams[at('stevenson')], { status: 'carried-forward', error: null });
    const p = rowsOf(read(file));
    expect(p.dropped.map((d) => d.slug)).toEqual(['leigh', 'not-a-school', 'greenfield', 'stevenson']);
    expect(p.dropped.find((d) => d.slug === 'leigh')!.reason).toMatch(/registry/);
    expect(p.dropped.find((d) => d.slug === 'not-a-school')!.reason).toMatch(/not a registry team slug/);
    expect(p.dropped.find((d) => d.slug === 'stevenson')!.reason).toMatch(/error is set exactly when/);
    expect(p.rows.size).toBe(TEAMS.length - 4);
    for (const slug of ['leigh', 'del-mar', 'greenfield', 'stevenson']) expect(p.rows.has(slug), slug).toBe(false);
    expect(p.rows.get('st-ignatius')).toEqual(raw.teams.find((t) => t.slug === 'st-ignatius'));
    // A file that lost a row is never "unchanged".
    expect(p.whole).toBeNull();
    const log = describePrevious(p, 'data/field-hockey/rosters.json');
    expect(log[0]).toMatch(/^WARN previous data\/field-hockey\/rosters\.json: 4 row\(s\) do not validate and are dropped/);
    for (const slug of ['leigh', 'not-a-school', 'greenfield', 'stevenson']) {
      expect(log.some((l) => l.startsWith(`WARN   ${slug}`)), slug).toBe(true);
    }
  });

  it('ties a dropped row to its registry team by MaxPreps id when its slug is broken', () => {
    const file = structuredClone(raw);
    file.teams[file.teams.findIndex((t) => t.slug === 'del-mar')].slug = 'not-a-school';
    const p = rowsOf(read(file));
    expect(p.dropped).toEqual([expect.objectContaining({ slug: 'not-a-school', team: 'del-mar' })]);
    expect(describePrevious(p, 'data/field-hockey/rosters.json')).toContain(
      `WARN   not-a-school (del-mar): ${p.dropped[0].reason}`,
    );
    // An SCVAL-only run must not report Del Mar (BVAL) as kept: it lost its row.
    const teams = TEAMS.map((t) => ({ slug: t.slug, status: t.slug === 'del-mar' ? 'pending' : 'ok' }));
    const byLeague = summarizeByLeague(teams, ['scval'], new Set(p.dropped.flatMap((d) => (d.team ? [d.team] : []))));
    expect(byLeague.find((l) => l.league === 'bval')!.dropped).toEqual(['del-mar']);
    expect(runExitCode(byLeague, p.dropped)).toBe(1);
  });

  it('fails the run when a dropped row names no registry team at all', () => {
    const file = structuredClone(raw) as unknown as { teams: Array<Record<string, unknown>> };
    const i = file.teams.findIndex((t) => t.slug === 'del-mar');
    delete file.teams[i].slug;
    file.teams[i].teamId = 'not-a-maxpreps-id';
    const p = rowsOf(read(file));
    expect(p.dropped).toEqual([expect.objectContaining({ slug: `teams[${i}]`, team: null })]);
    expect(describePrevious(p, 'data/field-hockey/rosters.json').some((l) => /names no registry team; the run fails/.test(l))).toBe(true);
    // No league can claim the lost team, so only the unattributed drop fails the run.
    const teams = TEAMS.map((t) => ({ slug: t.slug, status: t.slug === 'del-mar' ? 'pending' : 'ok' }));
    const byLeague = summarizeByLeague(teams, ['scval'], new Set());
    expect(runExitCode(byLeague)).toBe(0);
    expect(runExitCode(byLeague, p.dropped)).toBe(1);
  });

  it('keeps every row when only the counts lie, and says the file is not valid whole', () => {
    const file = structuredClone(raw);
    file.counts.players += 1;
    const p = rowsOf(read(file));
    expect(p.dropped).toEqual([]);
    expect(p.rows.size).toBe(TEAMS.length);
    expect(p.whole).toBeNull();
    expect(p.problems).toEqual([expect.stringMatching(/counts do not match the rows/)]);
    expect(describePrevious(p, 'x.json')).toEqual([expect.stringMatching(/^WARN previous x\.json does not validate as a whole/)]);
  });

  it('drops both rows of a team that appears twice', () => {
    const file = structuredClone(raw);
    file.teams.push(structuredClone(file.teams[0]));
    file.counts = countRosters(file.teams);
    const p = rowsOf(read(file));
    expect(p.dropped).toEqual([{ slug: raw.teams[0].slug, team: raw.teams[0].slug, reason: '2 rows claim this team; none is kept' }]);
    expect(p.rows.has(raw.teams[0].slug)).toBe(false);
    expect(p.rows.size).toBe(TEAMS.length - 1);
  });

  it('names a row with no slug by its index', () => {
    const file = structuredClone(raw) as unknown as { teams: unknown[] };
    file.teams[2] = 42;
    const p = rowsOf(read(file));
    expect(p.dropped.map((d) => d.slug)).toEqual(['teams[2]']);
  });

  it('ignores every row of a file from another season, as if absent', () => {
    for (const season of ['25-26', undefined]) {
      const file = { ...structuredClone(raw), season };
      const p = rowsOf(read(file));
      expect(p.rows.size).toBe(0);
      expect(p.whole).toBeNull();
      expect(p.otherSeason).toBe(season ?? '(none)');
      expect(p.dropped).toHaveLength(TEAMS.length);
      expect(p.dropped[0]).toEqual({ slug: raw.teams[0].slug, team: raw.teams[0].slug, reason: `season ${season ?? '(none)'}, not ${SEASON_YEAR}` });
      const log = describePrevious(p, 'data/field-hockey/rosters.json');
      expect(log).toHaveLength(1);
      expect(log[0].startsWith(`WARN previous data/field-hockey/rosters.json is season ${season ?? '(none)'}: its ${TEAMS.length} row(s) are ignored, as if absent`)).toBe(true);
    }
  });

  it('is unreadable only when the text is not JSON or holds no teams[]', () => {
    for (const text of ['', '{"teams": [', 'not json at all']) {
      const p = read(text);
      expect(p.readable, text).toBe(false);
      if (!p.readable) expect(p.reason, text).toMatch(/^not JSON/);
    }
    for (const value of [null, [], {}, { teams: 'x' }]) {
      const p = read(JSON.stringify(value));
      expect(p.readable, JSON.stringify(value)).toBe(false);
      if (!p.readable) expect(p.reason).toBe('no teams[] array');
    }
    // An empty teams[] is a readable file with nothing in it.
    const empty = rowsOf(read({ ...raw, teams: [], counts: countRosters([]) }));
    expect(empty.rows.size).toBe(0);
    expect(empty.dropped).toEqual([]);
  });
});

describe('stableStringify', () => {
  it('sorts keys at every level and ends with a newline', () => {
    expect(stableStringify({ b: [{ z: 1, a: 2 }], a: undefined, c: null })).toBe(
      '{\n  "b": [\n    {\n      "a": 2,\n      "z": 1\n    }\n  ],\n  "c": null\n}\n',
    );
  });
});
