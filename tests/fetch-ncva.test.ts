/**
 * scripts/fetch-ncva.ts and its pure halves (scripts/lib/ncva-read.ts, scripts/lib/ncva-event.ts) on the trimmed whole
 * read of event 2136 (tests/fixtures/tm2sign/whole-read-2136-2026-12-12T0615Z.json), edited in a test where a case
 * needs it. No test touches the network or reads the clock: `main` is driven through its fetch, sleep and clock
 * seams, as the field hockey build, with `--out` in a temporary folder and `clubSlugs` handed in.
 */
import { existsSync, mkdirSync, mkdtempSync, readFileSync, readdirSync, rmSync, symlinkSync, writeFileSync } from 'node:fs';
import { tmpdir } from 'node:os';
import path from 'node:path';

import { afterEach, beforeAll, beforeEach, describe, expect, it, vi } from 'vitest';

import { NCVA_EVENTS } from '../lib/ncva/events';
import { ncvaFilePath } from '../lib/ncva/ncva';
import { NcvaEventFileSchema, formatNcvaEventFile, isScored, type NcvaEventFile } from '../lib/ncva/schema';
import { POLITE_USER_AGENT } from '../lib/sources/http';
import { eventUrl } from '../lib/sources/tm2sign';
import { EXIT_FLAG_TURNED_OFF, main, writeEventFile, type NcvaCapture } from '../scripts/fetch-ncva';
import { decideWrite, lossAllowance, rejoinClubs } from '../scripts/lib/ncva-event';
import { REPO, runScript } from './helpers';
import { POWER_LEAGUE, answer, committedClubSlugs, fixtureCapture, loadAssembledFixture } from './ncva-fixture';

type Row = Record<string, unknown>;
type Envelope = { data: Row[]; total: number };

let base: NcvaEventFile;
beforeAll(async () => {
  base = (await loadAssembledFixture()).file;
});

const clone = (f: NcvaEventFile): NcvaEventFile => structuredClone(f);

describe('assembling the file from a whole read', () => {
  it('keeps the registry\'s age groups only: the archive\'s 13s to 18s, "18 Championship" and "18/17 League" among them', () => {
    expect(base.ageGroups.map((a) => [a.name, a.ages])).toEqual([
      ['18 Championship', [18]],
      ['14', [14]],
      ['13', [13]],
      ['18/17 League', [18, 17]],
    ]);
  });

  it('keeps no official, no club_team_id, no player, no is_published', () => {
    const text = formatNcvaEventFile(base);
    for (const word of ['official', 'club_team_id', 'clubTeamId', 'is_published', 'published', 'players', 'staff', 'firstName']) {
      expect(text).not.toContain(word);
    }
  });

  it('a team is its code: an 18s team entered twice in its own age group (one row with no club_team_id) and once in "18/17 League" is one team with all three rows', () => {
    const mango = base.teams.find((t) => t.code === 'G18MANGO1NC')!;
    expect(mango).toMatchObject({ slug: 'g18mango1nc', byRow: false, name: 'MANGO TIDE 18 WAVE' });
    expect(mango.rows.map((r) => [r.id, r.ageGroupId])).toEqual([
      [254662, 10251],
      [254790, 11649],
      [265229, 10251],
    ]);
  });

  it('one code with two club_team_ids in one age group is two teams, each by its row id', async () => {
    const { file, report } = await loadAssembledFixture();
    const tuoco = file.teams.filter((t) => t.code === 'G14TUCVBNC');
    expect(tuoco.map((t) => [t.slug, t.byRow, t.name])).toEqual([
      ['power-league-257024', true, 'TuoCo Elite 13/14'],
      ['power-league-257026', true, 'TuoCo Elite 14s'],
    ]);
    expect(report.splitCodes.map((s) => [s.code, s.rows.map((r) => [r.id, r.clubTeamId])])).toEqual([
      ['G14TUCVBNC', [[257024, 32211], [257026, 32212]]],
    ]);
    expect(report.reentered.map((s) => [s.code, s.rows.map((r) => [r.id, r.clubTeamId, r.matches])])).toEqual([
      ['G18MANGO1NC', [[254662, null, 2], [265229, 31103, 0]]],
    ]);
  });

  it('a row with no code is a team of the event by its row id', () => {
    const stingray = base.teams.find((t) => t.rows.some((r) => r.id === 256808))!;
    expect(stingray).toMatchObject({ slug: 'power-league-256808', byRow: true, code: null });
  });

  it('one club_team_id under two codes (Danville 13 Mikey, a 13s team) is two teams until a person joins them, and is reported', async () => {
    const { file, report } = await loadAssembledFixture();
    expect(file.teams.filter((t) => t.code?.startsWith('G13DANV')).map((t) => [t.slug, t.byRow, t.rows.map((r) => r.id)])).toEqual([
      ['g13danvb1nc', false, [258001]],
      ['g13danvc1nc', false, [258110]],
    ]);
    expect(report.oneSlotTwoCodes.map((s) => [s.clubTeamId, s.rows.map((r) => [r.id, r.code])])).toEqual([[31502, [[258001, 'G13DANVB1NC'], [258110, 'G13DANVC1NC']]]]);
    // The 13s row that works a 14s match is a team of the file, so no work team is outside it.
    expect(report.outsideRows).toEqual([]);
    expect(file.teams.find((t) => t.rows.some((r) => r.id === 249271))!.slug).toBe('g13vvibe3nc');
  });

  it('with the 12s kept too: one club_team_id on one code twice (Vibe) is one team, and is reported', async () => {
    const { file, report } = await loadAssembledFixture({ info: { ...POWER_LEAGUE, ages: { min: 12, max: 18 } } });
    const vibe = file.teams.find((t) => t.code === 'G12VVIBE3NC')!;
    expect(vibe.rows.map((r) => [r.id, r.name])).toEqual([
      [256845, 'Vibe 12\'s-HERicanes'],
      [256846, 'Vibe 12\'s-Orinda/JJ'],
    ]);
    expect(report.reentered.some((s) => s.code === 'G12VVIBE3NC' && s.rows.every((r) => r.clubTeamId === 10078))).toBe(true);
  });

  it('with the 14s to 18s only (a current entry\'s ages): the 13s row working a 14s match is kept as an id and reported', async () => {
    const { file, report } = await loadAssembledFixture({ info: { ...POWER_LEAGUE, ages: { min: 14, max: 18 } } });
    expect(report.outsideRows).toEqual([249271]);
    expect(file.matches.find((m) => m.id === 908167)!.workTeam).toBe(249271);
    expect(file.teams.some((t) => t.rows.some((r) => r.id === 249271))).toBe(false);
    expect(report.oneSlotTwoCodes).toEqual([]);
  });

  it('joins each team\'s club to its record through clubSlugs, from any of its rows', async () => {
    const { report } = await loadAssembledFixture();
    expect(base.teams.filter((t) => t.clubSlug !== null).length).toBe(report.counts.teamsWithClubSlug);
    const slugs = committedClubSlugs();
    for (const t of base.teams) {
      const mapped = t.rows.flatMap((r) => (r.club && slugs[`tm2-${r.club}`] ? [slugs[`tm2-${r.club}`]] : []));
      expect(t.clubSlug).toBe(mapped[0] ?? null);
    }
  });

  it('keeps a match that was never played with no result (2136\'s 907100, the 14s\' last day)', () => {
    const m = base.matches.find((x) => x.id === 907100)!;
    expect(isScored(m)).toBe(false);
    expect([m.one.team, m.two.team].every((t) => t !== null)).toBe(true);
  });

  it('keeps a forfeit as the source scores it, 25-0 in each set', () => {
    expect(base.matches.find((x) => x.id === 826383)!.points).toEqual([[25, 0], [25, 0]]);
  });
});

describe('a team\'s club record', () => {
  /** The fixture with MANGO TIDE's third row (265229) naming its club another way, which clubSlugs maps. */
  async function renamedClub() {
    const capture = fixtureCapture();
    const page = answer<Envelope>(capture, 'scheduler-teams?filter[event_id]=2136&page=1');
    page.data.find((t) => t.id === 265229)!.club_name = 'MANGO TIDE Juniors';
    const record = Object.values(committedClubSlugs())[0];
    const clubSlugs = { ...committedClubSlugs(), 'tm2-MANGO TIDE Juniors': record };
    return { ...(await loadAssembledFixture({ capture, clubSlugs })), clubSlugs, record };
  }

  it('comes from any row\'s club, and the fetch and --rejoin agree on it', async () => {
    const { file, clubSlugs, record } = await renamedClub();
    const mango = file.teams.find((t) => t.code === 'G18MANGO1NC')!;
    expect(mango.club).toBe('MANGO TIDE');
    expect(mango.rows.map((r) => r.club)).toEqual(['MANGO TIDE', 'MANGO TIDE', 'MANGO TIDE Juniors']);
    expect(mango.clubSlug).toBe(record);
    expect(rejoinClubs(file, clubSlugs)).toEqual(file);
    const cleared = { ...clone(file), teams: file.teams.map((t) => ({ ...t, clubSlug: null })) };
    expect(rejoinClubs(cleared, clubSlugs)).toEqual(file);
  });

  it('rows that map to two records fail, in the fetch and in --rejoin', async () => {
    const { file, clubSlugs } = await renamedClub();
    const other = Object.values(committedClubSlugs()).find((v) => v !== clubSlugs['tm2-MANGO TIDE Juniors'])!;
    const two = { ...clubSlugs, 'tm2-MANGO TIDE': other };
    expect(() => rejoinClubs(file, two)).toThrow(/team g18mango1nc's rows map to two club records/);
    const capture = fixtureCapture();
    answer<Envelope>(capture, 'scheduler-teams?filter[event_id]=2136&page=1').data.find((t) => t.id === 265229)!.club_name = 'MANGO TIDE Juniors';
    await expect(loadAssembledFixture({ capture, clubSlugs: two })).rejects.toThrow(/team g18mango1nc's rows map to two club records/);
  });

  it('a club no clubSlugs entry maps is reported with the kept rows that name it', async () => {
    const { report } = await renamedClub();
    expect(report.unmappedClubs.find((u) => u.club === 'MANGO TIDE')).toEqual({ club: 'MANGO TIDE', rows: 2 });
    expect(report.unmappedClubs.some((u) => u.club === 'MANGO TIDE Juniors')).toBe(false);
  });
});

describe('flags', () => {
  it('a round whose flag is off keeps its schedule and teams and loses its results, and its age group its standings', async () => {
    const capture = fixtureCapture();
    const rounds = answer<Row[]>(capture, 'scheduler-rounds?filter[event_division_id]=10254');
    const m = base.matches.find((x) => x.id === 826442)!;
    const roundId = base.groups.find((g) => g.id === base.pools.find((p) => p.id === m.poolId)!.groupId)!.roundId;
    rounds.find((r) => r.id === roundId)!.is_result_lookup_public_view_enabled = false;
    const { file, report } = await loadAssembledFixture({ capture });
    const after = file.matches.find((x) => x.id === 826442)!;
    expect(isScored(after)).toBe(false);
    expect(after.one.team).toBe(m.one.team);
    expect(after.start).toBe(m.start);
    expect(file.teams).toEqual(base.teams);
    expect(file.standings.some((s) => s.ageGroupId === 10254)).toBe(false);
    expect(file.standings.some((s) => s.ageGroupId === 10251)).toBe(true);
    expect(report.flagsOff).toEqual([expect.stringContaining(`round ${roundId}`)]);
  });

  it('the event\'s flag off leaves every result out', async () => {
    const capture = fixtureCapture();
    (answer<{ schedulerEventProfile: Row }>(capture, 'events/2136').schedulerEventProfile).is_result_lookup_public_view_enabled = false;
    const { file } = await loadAssembledFixture({ capture });
    expect(file.event.resultsPublic).toBe(false);
    expect(file.matches.filter(isScored)).toEqual([]);
    expect(file.standings).toEqual([]);
    expect(file.matches).toHaveLength(base.matches.length);
  });
});

describe('the decision to write', () => {
  it('a first file is written; nothing is ever written while the event\'s flag has never been on', () => {
    expect(decideWrite(null, base).action).toBe('write');
    const hidden = { ...clone(base), event: { ...base.event, resultsPublic: false } };
    expect(() => decideWrite(null, hidden)).toThrow(/never been on/);
  });

  it('a read that changes no shown fact writes nothing, whatever its time', () => {
    expect(decideWrite(base, { ...clone(base), fetchedAt: '2026-12-13T07:20:00Z' })).toEqual({ action: 'unchanged', flagsTurnedOff: [] });
  });

  it('a read that drops a scored match is refused, or loses its score with no flag to explain it', () => {
    const missing = clone(base);
    const gone = missing.matches.find(isScored)!.id;
    missing.matches = missing.matches.filter((m) => m.id !== gone);
    expect(decideWrite(base, missing)).toMatchObject({ action: 'refuse', droppedScored: [gone], reasons: [expect.stringContaining('--allow-dropped-scores')] });
    const unscored = clone(base);
    const i = unscored.matches.findIndex(isScored);
    unscored.matches[i] = { ...unscored.matches[i], points: [], winner: null, loser: null, one: { ...unscored.matches[i].one, sets: null }, two: { ...unscored.matches[i].two, sets: null } };
    expect(decideWrite(base, unscored).action).toBe('refuse');
    expect(decideWrite(base, unscored, { allowDroppedScores: true })).toMatchObject({ action: 'write', droppedScored: [unscored.matches[i].id] });
  });

  it('a flag turned off is written, its results out, and named', async () => {
    const capture = fixtureCapture();
    (answer<{ schedulerEventProfile: Row }>(capture, 'events/2136').schedulerEventProfile).is_result_lookup_public_view_enabled = false;
    const { file } = await loadAssembledFixture({ capture });
    const d = decideWrite(base, file);
    expect(d).toEqual({
      action: 'write',
      flagsTurnedOff: ['event 2136 (2026 NCVA Girls Power League)'],
      droppedScored: [],
      losses: { matches: [], teamRows: [], standings: [] },
    });
  });

  it('a flag explains lost results, never lost matches: the event\'s flag off and its matches gone is refused', async () => {
    const capture = fixtureCapture();
    (answer<{ schedulerEventProfile: Row }>(capture, 'events/2136').schedulerEventProfile).is_result_lookup_public_view_enabled = false;
    const { file } = await loadAssembledFixture({ capture });
    const scoredIds = base.matches.filter(isScored).map((m) => m.id);
    const emptied = { ...clone(file), matches: [], courts: [], sites: [] };
    const d = decideWrite(base, emptied);
    expect(d.action).toBe('refuse');
    if (d.action === 'refuse') {
      expect(d.droppedScored).toEqual(scoredIds);
      expect(d.losses.matches).toHaveLength(base.matches.length);
      expect(d.reasons.join('\n')).toMatch(/matches are gone, more than the 5/);
    }
  });

  it('standings lines gone from an age group whose results are still public are refused, unless a person says so', () => {
    const next = clone(base);
    const lost = next.standings.splice(0, 1)[0];
    const d = decideWrite(base, next);
    expect(d).toMatchObject({ action: 'refuse', reasons: [expect.stringContaining(`${lost.ageGroupId}:${lost.team}`)] });
    expect(decideWrite(base, next, { allowLosses: true })).toMatchObject({ action: 'write', losses: { standings: [`${lost.ageGroupId}:${lost.team}`] } });
  });

  it('a few matches or team rows gone are written and reported (a cancelled match, a withdrawn team); more than lossAllowance are refused', () => {
    expect([lossAllowance(19), lossAllowance(787), lossAllowance(7695)]).toEqual([5, 7, 76]);
    const unplayed = base.matches.find((m) => !isScored(m))!;
    const withdrawn = base.teams.find((t) => t.slug === 'g13danvb1nc')!;
    const next = { ...clone(base), matches: base.matches.filter((m) => m.id !== unplayed.id), teams: base.teams.filter((t) => t !== withdrawn) };
    expect(decideWrite(base, next)).toMatchObject({ action: 'write', losses: { matches: [unplayed.id], teamRows: [258001], standings: [] } });

    // A committed file with 5 more unplayed matches and 5 more rows than the read: at the allowance, written.
    const atAllowance = clone(base);
    const extraMatches = (n: number) => Array.from({ length: n }, (_, i) => ({ ...structuredClone(unplayed), id: 990000000 + i }));
    const extraTeams = (n: number) => Array.from({ length: n }, (_, i) => ({ ...structuredClone(withdrawn), slug: `x${i}`, rows: [{ ...withdrawn.rows[0], id: 990000000 + i }] }));
    atAllowance.matches.push(...extraMatches(4));
    atAllowance.teams.push(...extraTeams(4));
    expect(decideWrite(atAllowance, next)).toMatchObject({ action: 'write', losses: { matches: { length: 5 }, teamRows: { length: 5 } } });
    // One more of each: refused, both named, until a person says so.
    const over = clone(base);
    over.matches.push(...extraMatches(5));
    over.teams.push(...extraTeams(5));
    const d = decideWrite(over, next);
    expect(d.action).toBe('refuse');
    if (d.action === 'refuse') {
      expect(d.reasons).toEqual([expect.stringMatching(/^6 matches are gone, more than the 5/), expect.stringMatching(/^6 team rows are gone, more than the 5/)]);
    }
    expect(decideWrite(over, next, { allowLosses: true }).action).toBe('write');
  });

  it('a former slug follows a team whose slug changes (a code-less row given a code)', async () => {
    const capture = fixtureCapture();
    const page = answer<Envelope>(capture, 'scheduler-teams?filter[event_id]=2136&page=1');
    page.data.find((t) => t.id === 256808)!.alternate_identifier = 'G14STRAY9NC';
    const { file } = await loadAssembledFixture({ capture, previous: base });
    expect(file.teams.find((t) => t.slug === 'g14stray9nc')!.formerSlugs).toEqual(['power-league-256808']);
  });

  it('a team by code keeps its former slugs when it re-enters under new row ids', async () => {
    // The committed file had MANGO TIDE (a code) with a former slug, under rows the read no longer lists.
    const previous = clone(base);
    const mango = previous.teams.find((t) => t.code === 'G18MANGO1NC')!;
    mango.formerSlugs = ['power-league-990000001'];
    mango.rows = mango.rows.map((r, i) => ({ ...r, id: 990000001 + i }));
    const { file, report } = await loadAssembledFixture({ previous });
    expect(file.teams.find((t) => t.slug === 'g18mango1nc')!.formerSlugs).toEqual(['power-league-990000001']);
    expect(report.contestedFormerSlugs).toEqual([]);
  });

  it('a code that splits into teams by row gives its old slug to neither, and reports it for a person', async () => {
    // The committed file had TuoCo's two rows as one team by code; the read splits them (two club_team_ids).
    const previous = clone(base);
    const [a, b] = previous.teams.filter((t) => t.code === 'G14TUCVBNC');
    const joined = { ...a, slug: 'g14tucvbnc', byRow: false, rows: [...a.rows, ...b.rows] };
    previous.teams = [...previous.teams.filter((t) => t.code !== 'G14TUCVBNC'), joined].sort((x, y) => (x.slug < y.slug ? -1 : 1));
    expect(NcvaEventFileSchema.safeParse(previous).success).toBe(true);
    const { file, report } = await loadAssembledFixture({ previous });
    const split = file.teams.filter((t) => t.code === 'G14TUCVBNC');
    expect(split.map((t) => [t.slug, t.formerSlugs])).toEqual([
      ['power-league-257024', undefined],
      ['power-league-257026', undefined],
    ]);
    expect(report.contestedFormerSlugs).toEqual([{ slug: 'g14tucvbnc', teams: ['power-league-257024', 'power-league-257026'] }]);
    // And the next read, from that file, still holds.
    expect((await loadAssembledFixture({ previous: file })).report.contestedFormerSlugs).toEqual([]);
  });
});

describe('re-joining clubs', () => {
  it('rewrites only the club slugs, from the clubSlugs it is given', () => {
    const slugs = committedClubSlugs();
    const team = base.teams.find((t) => t.clubSlug !== null)!;
    const without = Object.fromEntries(Object.entries(slugs).filter(([, v]) => v !== team.clubSlug));
    const next = rejoinClubs(base, without);
    expect(next.teams.find((t) => t.slug === team.slug)!.clubSlug).toBeNull();
    expect({ ...next, teams: next.teams.map((t) => ({ ...t, clubSlug: null })) }).toEqual({ ...base, teams: base.teams.map((t) => ({ ...t, clubSlug: null })) });
    expect(rejoinClubs(base, slugs)).toEqual(base);
  });
});

describe('scripts/fetch-ncva.ts', () => {
  let dir: string;
  let out: string;
  let clock: number;
  const now = () => clock;
  const sleep = async (ms: number) => {
    clock += ms;
  };

  beforeEach(() => {
    dir = mkdtempSync(path.join(tmpdir(), 'scvalfh-ncva-'));
    out = path.join(dir, 'ncva.json');
    clock = 1_000_000;
    vi.spyOn(console, 'log').mockImplementation(() => {});
    vi.spyOn(console, 'error').mockImplementation(() => {});
  });
  afterEach(() => vi.restoreAllMocks());

  /** TM2Sign as a capture answers it; records each request with its start on the test clock. */
  function upstream(capture: NcvaCapture = fixtureCapture()) {
    const byUrl = new Map(capture.answers.map((a) => [a.url, a.body]));
    const calls: Array<{ url: string; at: number; userAgent: string | undefined }> = [];
    const fetchImpl = (async (input: RequestInfo | URL, init?: RequestInit) => {
      const url = String(input);
      calls.push({ url, at: now(), userAgent: (init?.headers as Record<string, string> | undefined)?.['user-agent'] });
      if (!byUrl.has(url)) return new Response('not found', { status: 404 });
      return new Response(JSON.stringify(byUrl.get(url)), { headers: { 'content-type': 'application/json' } });
    }) as typeof fetch;
    return { fetchImpl, calls };
  }
  const run = (fetchImpl: typeof fetch, extra: string[] = []) =>
    main(['--event', 'power-league', '--season', 'archive', '--out', out, '--fetched-at', '2026-12-12T06:15:28Z', ...extra], fetchImpl, {
      sleep,
      now,
      clubSlugs: committedClubSlugs(),
    });

  it('reads the event whole with the polite User-Agent, a second apart, and writes the file the assembly gives', async () => {
    const { fetchImpl, calls } = upstream();
    expect(await run(fetchImpl)).toBe(0);
    expect(new Set(calls.map((c) => c.url)).size).toBe(calls.length);
    // The event, its age groups, two calls for each of the four kept age groups, one page each of groups, courts and
    // teams, and one page each of the four age groups' pools and matches: 21 (the fixture's other 4 answers are the
    // 12s', read only when a test keeps those ages).
    expect(calls).toHaveLength(21);
    expect(calls.every((c) => c.userAgent === POLITE_USER_AGENT)).toBe(true);
    expect(calls.slice(1).map((c, i) => c.at - calls[i].at).every((gap) => gap === 1000)).toBe(true);
    expect(readFileSync(out, 'utf8')).toBe(formatNcvaEventFile(base));
  });

  it('writes nothing, after one request, while the event\'s flag has never been on', async () => {
    const capture = fixtureCapture();
    (answer<{ schedulerEventProfile: Row }>(capture, 'events/2136').schedulerEventProfile).is_result_lookup_public_view_enabled = false;
    const { fetchImpl, calls } = upstream(capture);
    expect(await run(fetchImpl)).toBe(0);
    expect(calls.map((c) => c.url)).toEqual([eventUrl(2136)]);
    expect(existsSync(out)).toBe(false);
  });

  it('exits 3 when a flag that was on turns off, the file written with its results out', async () => {
    writeFileSync(out, formatNcvaEventFile(base));
    const capture = fixtureCapture();
    (answer<{ schedulerEventProfile: Row }>(capture, 'events/2136').schedulerEventProfile).is_result_lookup_public_view_enabled = false;
    expect(await run(upstream(capture).fetchImpl)).toBe(EXIT_FLAG_TURNED_OFF);
    const written = NcvaEventFileSchema.parse(JSON.parse(readFileSync(out, 'utf8')));
    expect(written.event.resultsPublic).toBe(false);
    expect(written.matches.filter(isScored)).toEqual([]);
  });

  it('leaves the file as it was when no shown fact changed', async () => {
    const committed = formatNcvaEventFile({ ...base, fetchedAt: '2026-12-01T00:00:00Z' });
    writeFileSync(out, committed);
    expect(await run(upstream().fetchImpl)).toBe(0);
    expect(readFileSync(out, 'utf8')).toBe(committed);
  });

  it('refuses a read that drops a scored match, exit 1, the file as it was', async () => {
    const previous = clone(base);
    previous.matches.push({ ...previous.matches.find(isScored)!, id: 999999999 });
    const committed = formatNcvaEventFile(NcvaEventFileSchema.parse(previous));
    writeFileSync(out, committed);
    expect(await run(upstream().fetchImpl)).toBe(1);
    expect(readFileSync(out, 'utf8')).toBe(committed);
  });

  it('reports the sets with a side over 99 (a typing error at the source), keeps them as stated, and still writes', async () => {
    const capture = fixtureCapture();
    const page = answer<Envelope>(capture, 'scheduler-matches?filter[event_id]=2136&filter[event_division_id]=10251&page=1');
    const match = page.data.find((m) => m.id === 866043)!;
    expect([match.position_one_score_one, match.position_two_score_one]).toEqual([25, 22]);
    match.position_one_score_one = 251;
    const log = vi.mocked(console.log);
    expect(await run(upstream(capture).fetchImpl)).toBe(0);
    expect(NcvaEventFileSchema.parse(JSON.parse(readFileSync(out, 'utf8'))).matches.find((m) => m.id === 866043)!.points[0]).toEqual([251, 22]);
    // The fixture holds one already (866045, as 2136 states it); the edit adds a second.
    expect(base.matches.filter((m) => m.points.some((p) => p.some((x) => x > 99))).map((m) => m.id)).toEqual([866045]);
    expect(log.mock.calls.map((c) => String(c[0])).filter((l) => l.includes('over 99'))).toEqual([expect.stringMatching(/: 2 sets with a side over 99 .*, matches 866043, 866045$/)]);
  });

  it('--rejoin reads nothing and rewrites the club slugs only', async () => {
    const stale = { ...clone(base), teams: base.teams.map((t) => ({ ...t, clubSlug: null })) };
    writeFileSync(out, formatNcvaEventFile(stale));
    const { fetchImpl, calls } = upstream();
    expect(await main(['--rejoin', '--event', 'power-league', '--season', 'archive', '--out', out], fetchImpl, { clubSlugs: committedClubSlugs() })).toBe(0);
    expect(calls).toEqual([]);
    expect(readFileSync(out, 'utf8')).toBe(formatNcvaEventFile(base));
  });

  it('a dry run writes nothing and never exits 3, and still saves its capture', async () => {
    const committed = formatNcvaEventFile(base);
    writeFileSync(out, committed);
    const capture = fixtureCapture();
    (answer<{ schedulerEventProfile: Row }>(capture, 'events/2136').schedulerEventProfile).is_result_lookup_public_view_enabled = false;
    const saved = path.join(dir, 'saved.json');
    expect(await run(upstream(capture).fetchImpl, ['--dry-run', '--capture', saved])).toBe(0);
    expect(readFileSync(out, 'utf8')).toBe(committed);
    expect((JSON.parse(readFileSync(saved, 'utf8')) as NcvaCapture).answers).toHaveLength(21);
  });

  it('--replay needs --out: a capture never replaces the committed file', async () => {
    await expect(main(['--event', 'power-league', '--season', 'archive', '--replay', path.join(dir, 'capture.json')], upstream().fetchImpl, { clubSlugs: committedClubSlugs() })).rejects.toThrow(
      /--replay needs --out/,
    );
  });

  it('--replay reads a capture and makes no request', async () => {
    const replay = path.join(dir, 'capture.json');
    writeFileSync(replay, JSON.stringify(fixtureCapture()));
    const { fetchImpl, calls } = upstream();
    expect(await run(fetchImpl, ['--replay', replay])).toBe(0);
    expect(calls).toEqual([]);
    expect(readFileSync(out, 'utf8')).toBe(formatNcvaEventFile(base));
  });

  it('--replay never writes a registered event\'s committed file, however the path is spelled, and reads nothing first', async () => {
    const committed = path.join(dir, ncvaFilePath(POWER_LEAGUE));
    mkdirSync(path.dirname(committed), { recursive: true });
    const bytes = formatNcvaEventFile(base);
    writeFileSync(committed, bytes);
    symlinkSync(path.dirname(committed), path.join(dir, 'link'));
    const missing = path.join(dir, 'no-such-capture.json');
    const { fetchImpl, calls } = upstream();
    for (const spelled of [committed, path.join(dir, 'data', '..', ncvaFilePath(POWER_LEAGUE)), path.join(dir, 'link', path.basename(committed))]) {
      // The capture does not exist: a refusal that came after reading it would fail on the read instead.
      await expect(main(['--event', 'power-league', '--season', 'archive', '--replay', missing, '--out', spelled], fetchImpl, { repo: dir, clubSlugs: committedClubSlugs() })).rejects.toThrow(
        /is a committed event file: a capture never replaces one\nUsage:/,
      );
    }
    // The real repository's committed path too (refused before anything is read, so the file is not touched).
    await expect(main(['--event', 'power-league', '--season', 'archive', '--replay', missing, '--out', path.join(REPO, ncvaFilePath(POWER_LEAGUE))], fetchImpl, { clubSlugs: committedClubSlugs() })).rejects.toThrow(
      /is a committed event file/,
    );
    expect(calls).toEqual([]);
    expect(readFileSync(committed, 'utf8')).toBe(bytes);
  });

  it('--capture is never an event file\'s path, a committed one or this run\'s --out; another path is saved on a dry run', async () => {
    const committed = path.join(dir, ncvaFilePath(POWER_LEAGUE));
    mkdirSync(path.dirname(committed), { recursive: true });
    const bytes = formatNcvaEventFile(base);
    writeFileSync(committed, bytes);
    writeFileSync(out, bytes);
    const { fetchImpl, calls } = upstream();
    const opts = { repo: dir, sleep, now, clubSlugs: committedClubSlugs() };
    await expect(main(['--dry-run', '--capture', committed], fetchImpl, opts)).rejects.toThrow(/is an event file's path: .*\nUsage:/);
    await expect(main(['--event', 'power-league', '--season', 'archive', '--out', out, '--dry-run', '--capture', committed], fetchImpl, opts)).rejects.toThrow(/is an event file's path/);
    await expect(main(['--event', 'power-league', '--season', 'archive', '--out', out, '--dry-run', '--capture', out], fetchImpl, opts)).rejects.toThrow(/is an event file's path/);
    await expect(main(['--dry-run', '--capture', path.join(REPO, ncvaFilePath(POWER_LEAGUE))], fetchImpl, { sleep, now, clubSlugs: committedClubSlugs() })).rejects.toThrow(/is an event file's path/);
    expect(calls).toEqual([]);
    expect(readFileSync(committed, 'utf8')).toBe(bytes);
    expect(readFileSync(out, 'utf8')).toBe(bytes);
    const saved = path.join(dir, 'saved.json');
    expect(await main(['--dry-run', '--capture', saved], fetchImpl, opts)).toBe(0);
    expect((JSON.parse(readFileSync(saved, 'utf8')) as NcvaCapture).answers).toHaveLength(21);
  });

  it('writes the event file whole or not at all: a failed write leaves the file as it was and no temporary file', async () => {
    const before = formatNcvaEventFile({ ...base, fetchedAt: '2026-12-01T00:00:00Z' });
    writeFileSync(out, before);
    const next = { ...clone(base), fetchedAt: '2026-12-13T00:00:00Z' };
    expect(() =>
      writeEventFile(out, next, (p, text) => {
        writeFileSync(p, text.slice(0, 100));
        throw new Error('disk full');
      }),
    ).toThrow('disk full');
    expect(readFileSync(out, 'utf8')).toBe(before);
    expect(readdirSync(dir)).toEqual(['ncva.json']);
    writeEventFile(out, next);
    expect(readFileSync(out, 'utf8')).toBe(formatNcvaEventFile(next));
    expect(readdirSync(dir)).toEqual(['ncva.json']);
    // A run's write leaves no temporary file either.
    rmSync(out);
    expect(await run(upstream().fetchImpl)).toBe(0);
    expect(readFileSync(out, 'utf8')).toBe(formatNcvaEventFile(base));
    expect(readdirSync(dir)).toEqual(['ncva.json']);
  });

  it('its entry refuses any build but volleyball, whose site the User-Agent names; pnpm fetch-ncva runs it as volleyball', () => {
    // `--out` with no value fails before any request, so a lost guard fails here without reaching the network.
    const res = runScript('scripts/fetch-ncva.ts', ['--out'], { env: { ...process.env, SCVAL_SPORT: 'field-hockey' } });
    expect(res.status).toBe(1);
    expect(res.stderr).toContain('SCVAL_SPORT=volleyball');
    const pkg = JSON.parse(readFileSync(path.join(REPO, 'package.json'), 'utf8')) as { scripts: Record<string, string> };
    expect(pkg.scripts['fetch-ncva']).toBe('SCVAL_SPORT=volleyball tsx scripts/fetch-ncva.ts');
  });

  it('knows only the registry\'s events', async () => {
    await expect(run(upstream().fetchImpl, ['--event', 'day', '--season', 'archive'])).rejects.toThrow(/no NCVA event day/);
    expect(NCVA_EVENTS.map((e) => [e.key, e.season, e.eventId])).toEqual([['power-league', 'archive', 2136]]);
  });
});
