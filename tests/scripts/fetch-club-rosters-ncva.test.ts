/**
 * scripts/refresh/fetch-club-rosters-ncva.mjs, the volleyball club-roster fetch, on src/ingest/sources/http.ts's HttpClient and
 * src/ingest/sources/tm2sign/ (DATA-SOURCES §1.17, §1.18).
 *
 * `tests/fixtures/tm2sign/roster-fetch-upstream.json` is a MADE-UP upstream: the answers of the nine addresses
 * one run reads (two unpaged team lists and seven rosters), in the source's shapes, with no real team, club or
 * person, plus the clock and the previous file's `clubSlugs`. `roster-fetch-expected.json` is the file the script
 * as it stood before the move to HttpClient (plain node, its own fetch loop) wrote from those answers with the
 * clock held, plus the 2026 league's 18s team the fetch keeps since 2026-12-13 (DESIGN §43);
 * tests/fixtures/tm2sign/README.md says how. The same answers must still give the same bytes.
 *
 * No test here touches the network or reads the clock: the script is driven through its `fetchImpl` and `sleep`
 * seams, as the field hockey build (so the User-Agent is compared with the imported POLITE_USER_AGENT); one test
 * spawns the script to see its entry refuse that build, with an argument that fails before any request.
 */

import { mkdtempSync, readFileSync, writeFileSync } from 'node:fs';
import { tmpdir } from 'node:os';
import path from 'node:path';

import { afterEach, beforeEach, describe, expect, it, vi } from 'vitest';

import { ClubRostersFileSchema } from '../../src/ingest/club-rosters/club-rosters';
import { POLITE_USER_AGENT } from '../../src/ingest/sources/http';
import { rosterUrl, teamsUrl } from '../../src/ingest/sources/tm2sign/requests';
import { eventKeepsAge, keptClubSlugs, main, readOnce, sameRosterRows } from '../../scripts/refresh/fetch-club-rosters-ncva.mjs';
import { REPO, runScript } from '../support/helpers';

const FIXTURES = path.join(REPO, 'tests', 'fixtures', 'tm2sign');

interface Upstream {
  clock: string;
  previous: { clubSlugs: Record<string, string> };
  responses: Record<string, unknown>;
}

const fx = JSON.parse(readFileSync(path.join(FIXTURES, 'roster-fetch-upstream.json'), 'utf8')) as Upstream;
const EXPECTED = readFileSync(path.join(FIXTURES, 'roster-fetch-expected.json'), 'utf8');

/** The nine requests of one run, in order: each league's unpaged team list, then its rosters by row id. */
const REQUESTS = [
  teamsUrl(2136),
  rosterUrl(9001),
  rosterUrl(9002),
  rosterUrl(9003),
  rosterUrl(9005),
  rosterUrl(9009),
  teamsUrl(2585),
  rosterUrl(9101),
  rosterUrl(9102),
];

/** A canned answer: a JSON body, or a status (and body) of its own. */
type Answer = { json: unknown } | { status: number; body?: string; contentType?: string };

/** An envelope as TM2Sign's `page=N` answers, its next-page address without the filters (as the source's is). */
function envelope(rows: unknown[], page: number, perPage: number) {
  const lastPage = Math.max(1, Math.ceil(rows.length / perPage));
  return {
    current_page: page,
    data: rows.slice((page - 1) * perPage, page * perPage),
    first_page_url: 'https://tm2sign.com/api/public/scheduler-teams?page=1',
    last_page: lastPage,
    next_page_url: page < lastPage ? `https://tm2sign.com/api/public/scheduler-teams?page=${page + 1}` : null,
    path: 'https://tm2sign.com/api/public/scheduler-teams',
    per_page: perPage,
    total: rows.length,
  };
}

describe('scripts/refresh/fetch-club-rosters-ncva.mjs', () => {
  let dir: string;
  let out: string;
  let seeded: string;
  let slept: number[];
  /** A clock only the injected sleep moves: the pacing's and the starts' recorded below. */
  let clock: number;
  const now = () => clock;
  const sleep = async (ms: number) => {
    slept.push(ms);
    clock += ms;
  };

  beforeEach(() => {
    dir = mkdtempSync(path.join(tmpdir(), 'scvalfh-ncva-rosters-'));
    out = path.join(dir, 'club-rosters.json');
    seeded = JSON.stringify(fx.previous);
    writeFileSync(out, seeded);
    slept = [];
    clock = 1_000_000;
    vi.spyOn(console, 'log').mockImplementation(() => {});
  });

  afterEach(() => {
    vi.restoreAllMocks();
  });

  /**
   * TM2Sign as the script sees it: the fixture's answers, with `overrides` in front (a list of answers is given
   * one per request, the last repeating). Records every request, with its start on the test's clock, and the most
   * in flight at once; 404 elsewhere.
   */
  function upstream(overrides: Record<string, Answer | Answer[]> = {}) {
    const calls: Array<{ url: string; at: number; userAgent: string | undefined; accept: string | undefined }> = [];
    const asked = new Map<string, number>();
    let inFlight = 0;
    let peak = 0;
    const fetchImpl = (async (input: RequestInfo | URL, init?: RequestInit) => {
      const url = String(input);
      const headers = init?.headers as Record<string, string> | undefined;
      calls.push({ url, at: now(), userAgent: headers?.['user-agent'], accept: headers?.accept });
      inFlight += 1;
      peak = Math.max(peak, inFlight);
      try {
        await new Promise((r) => setTimeout(r, 1));
        const n = asked.get(url) ?? 0;
        asked.set(url, n + 1);
        const given = overrides[url];
        const answer: Answer | undefined = Array.isArray(given)
          ? given[Math.min(n, given.length - 1)]
          : (given ?? (url in fx.responses ? { json: fx.responses[url] } : undefined));
        if (answer === undefined) return new Response('not found', { status: 404 });
        if ('json' in answer) return new Response(JSON.stringify(answer.json), { headers: { 'content-type': 'application/json' } });
        return new Response(answer.body ?? '', { status: answer.status, headers: { 'content-type': answer.contentType ?? 'text/plain' } });
      } finally {
        inFlight -= 1;
      }
    }) as typeof fetch;
    return { fetchImpl, calls, peak: () => peak };
  }

  const run = (fetchImpl: typeof fetch, extra: string[] = []) =>
    main(['--out', out, '--fetched-at', fx.clock, ...extra], fetchImpl, sleep, now);

  it('writes the bytes the script wrote before the move, from the same answers', async () => {
    const { fetchImpl } = upstream();
    expect(await run(fetchImpl)).toBe(0);
    const text = readFileSync(out, 'utf8');
    expect(text).toBe(EXPECTED);
    expect(ClubRostersFileSchema.safeParse(JSON.parse(text)).success).toBe(true);
  });

  it('makes the same nine requests in the same order: each league\'s unpaged list, then its rosters', async () => {
    const { fetchImpl, calls } = upstream();
    await run(fetchImpl);
    expect(calls.map((c) => c.url)).toEqual(REQUESTS);
  });

  it('sends the polite User-Agent, asks for JSON, and starts one request at a time a second apart', async () => {
    const { fetchImpl, calls, peak } = upstream();
    await run(fetchImpl);
    expect(calls.every((c) => c.userAgent === POLITE_USER_AGENT)).toBe(true);
    expect(calls.every((c) => c.accept === 'application/json')).toBe(true);
    expect(peak()).toBe(1);
    // Start to start, a second: on a clock only the waits move, one wait of the whole second before each request
    // after the first. HttpClient's default (500 ms) or no pacing at all fails here.
    expect(slept).toEqual(REQUESTS.slice(1).map(() => 1000));
    expect(calls.slice(1).map((c, i) => c.at - calls[i].at)).toEqual(REQUESTS.slice(1).map(() => 1000));
  });

  it('makes the same requests on --dry-run and leaves the file as it was', async () => {
    const { fetchImpl, calls } = upstream();
    expect(await run(fetchImpl, ['--dry-run'])).toBe(0);
    expect(calls.map((c) => c.url)).toEqual(REQUESTS);
    expect(readFileSync(out, 'utf8')).toBe(seeded);
  });

  it('never writes a roster\'s staff, and keeps of a player her two names and her jersey number alone', async () => {
    const { fetchImpl } = upstream();
    await run(fetchImpl);
    const text = readFileSync(out, 'utf8');
    // The file's own note says "Not kept: staff", so the word alone is no test: the staff entry's name and its keys
    // are, and the source's own key for a jersey (the copy's is `number`).
    for (const word of ['Coach', '"staff"', 'staff_position', 'uniform']) expect(text).not.toContain(word);
    const file = JSON.parse(text) as { teams: Array<{ teamId: number; players: Array<Record<string, unknown>> }> };
    for (const t of file.teams) {
      for (const p of t.players) {
        expect(Object.keys(p).sort(), `${t.teamId}`).toEqual(['firstName', 'gradYear', 'lastName', 'number', 'playerType', 'position']);
        expect([p.gradYear, p.position, p.playerType]).toEqual([null, null, null]);
      }
    }
    // Each number is the roster's own `uniform_number`, by team and name.
    const given = (fx.responses[rosterUrl(9001)] as { players: Array<{ first_name: string | null; last_name: string | null; uniform_number: number }> }).players;
    const kept = file.teams.find((t) => t.teamId === 9001)!.players;
    expect(kept.length).toBeGreaterThan(0);
    for (const p of kept) expect(p.number, `${p.firstName} ${p.lastName}`).toBe(given.find((g) => (g.first_name ?? '').trim() === p.firstName && (g.last_name ?? '').trim() === p.lastName)!.uniform_number);
    // A row with both names blank is left out, and its number with it.
    expect(kept.map((p) => p.number)).not.toContain(99);
  });

  it('reads a team list that comes as a page page by page, from its own addresses, and writes the same file', async () => {
    const rows = fx.responses[teamsUrl(2136)] as unknown[];
    const { fetchImpl, calls } = upstream({
      [teamsUrl(2136)]: { json: envelope(rows, 1, 6) },
      [teamsUrl(2136, 1)]: { json: envelope(rows, 1, 6) },
      [teamsUrl(2136, 2)]: { json: envelope(rows, 2, 6) },
    });
    expect(await run(fetchImpl)).toBe(0);
    expect(calls.map((c) => c.url)).toEqual([teamsUrl(2136), teamsUrl(2136, 1), teamsUrl(2136, 2), ...REQUESTS.slice(1)]);
    expect(calls.some((c) => c.url.includes('?page='))).toBe(false);
    expect(readFileSync(out, 'utf8')).toBe(EXPECTED);
  });

  it('reads an unpaged list of exactly 100 rows again by page, where an unpaged list may stop', async () => {
    const rows = fx.responses[teamsUrl(2136)] as Array<Record<string, unknown>>;
    const pad = Array.from({ length: 100 - rows.length }, (_, i) => ({
      ...rows[0],
      id: 9500 + i,
      club_team_id: 9500 + i,
      alternate_identifier: 'G16PADCL1SC',
      name: `Pad Club 16 ${i}`,
      club_name: 'Pad Club',
      region: 'SC',
    }));
    const all = [...rows, ...pad];
    expect(all).toHaveLength(100);
    const paged = Object.fromEntries([1, 2, 3, 4, 5].map((p) => [teamsUrl(2136, p), { json: envelope(all, p, 20) }]));
    const { fetchImpl, calls } = upstream({ [teamsUrl(2136)]: { json: all }, ...paged });
    expect(await run(fetchImpl)).toBe(0);
    expect(calls.map((c) => c.url).slice(0, 6)).toEqual([teamsUrl(2136), ...[1, 2, 3, 4, 5].map((p) => teamsUrl(2136, p))]);
    expect(readFileSync(out, 'utf8')).toBe(EXPECTED);
  });

  it('retries a 503 and writes the same file', async () => {
    const url = rosterUrl(9002);
    const { fetchImpl, calls } = upstream({ [url]: [{ status: 503 }, { json: fx.responses[url] }] });
    expect(await run(fetchImpl)).toBe(0);
    expect(calls.filter((c) => c.url === url)).toHaveLength(2);
    expect(readFileSync(out, 'utf8')).toBe(EXPECTED);
  });

  it('starts a retry, and the request after it, a second after the one before, on the shortest backoff', async () => {
    // Jitter at its lowest: the client's first backoff is 800 ms, and its gate alone would let the retry out then
    // and the next address at once after it.
    vi.spyOn(Math, 'random').mockReturnValue(0);
    const url = rosterUrl(9002);
    const { fetchImpl, calls } = upstream({ [url]: [{ status: 503 }, { json: fx.responses[url] }] });
    expect(await run(fetchImpl)).toBe(0);
    const urls = calls.map((c) => c.url);
    const retry = urls.lastIndexOf(url);
    expect(urls.slice(retry - 1, retry + 2)).toEqual([url, url, rosterUrl(9003)]);
    expect(slept).toContain(800);
    const gaps = calls.slice(1).map((c, i) => c.at - calls[i].at);
    expect(gaps.every((ms) => ms >= 1000), String(gaps)).toBe(true);
    expect(gaps[retry - 1]).toBe(1000);
    expect(gaps[retry]).toBe(1000);
  });

  it('fails at once on a 404, naming the address, and writes nothing', async () => {
    const url = rosterUrl(9003);
    const { fetchImpl, calls } = upstream({ [url]: { status: 404 } });
    await expect(run(fetchImpl)).rejects.toThrow(`tm2sign: ${url}: HTTP 404`);
    expect(calls.filter((c) => c.url === url)).toHaveLength(1);
    expect(readFileSync(out, 'utf8')).toBe(seeded);
  });

  it('fails on a team list that answers an HTML page with a 200', async () => {
    const { fetchImpl } = upstream({ [teamsUrl(2136)]: { status: 200, body: '<!DOCTYPE html><html></html>', contentType: 'text/html' } });
    await expect(run(fetchImpl)).rejects.toThrow('did not answer JSON');
    expect(readFileSync(out, 'utf8')).toBe(seeded);
  });

  it('fails on a roster answered with no list of players, naming the address, and writes nothing', async () => {
    // An error answered with a 200 must not be written as a team with no players.
    const url = rosterUrl(9003);
    for (const json of [{ message: 'Server Error' }, { staff: [] }, { players: null }]) {
      const { fetchImpl } = upstream({ [url]: { json } });
      await expect(run(fetchImpl), JSON.stringify(json)).rejects.toThrow(`tm2sign: ${url} did not answer a roster`);
      expect(readFileSync(out, 'utf8')).toBe(seeded);
    }
  });

  it('reads a team listed twice once: its code in a second division, or its club_team_id again; one code twice in one division is two teams', async () => {
    const rows = fx.responses[teamsUrl(2136)] as Array<Record<string, unknown>>;
    const near17 = rows.find((r) => r.id === 9001)!;
    const near16 = rows.find((r) => r.id === 9003)!;
    const other13 = rows.find((r) => r.id === 9009)!;
    const extra = [
      // 9001's code in "18/17 League" with no club_team_id and no region (the 2026 league's three such rows).
      { ...near17, id: 9011, club_team_id: null, region: null, event_division_id: 11649 },
      // 9003's code again in its own division, another club_team_id: another team (TuoCo Elite 13/14 and 14s).
      { ...near16, id: 9012, name: 'Near Club 16 White', club_team_id: 507 },
      // 9009's club_team_id under another code in its own division: one team entered twice (Danville 13 Mikey).
      { ...other13, id: 9013, alternate_identifier: 'G13OTHER2NC' },
    ];
    const { fetchImpl, calls } = upstream({
      [teamsUrl(2136)]: { json: [...rows, ...extra] },
      [rosterUrl(9012)]: { json: fx.responses[rosterUrl(9003)] },
    });
    expect(await run(fetchImpl)).toBe(0);
    expect(calls.map((c) => c.url)).toEqual([...REQUESTS.slice(0, 5), rosterUrl(9009), rosterUrl(9012), ...REQUESTS.slice(6)]);
    const file = JSON.parse(readFileSync(out, 'utf8')) as { teams: Array<{ teamId: number; sameRoster?: number[] }> };
    expect(file.teams.map((t) => t.teamId)).toEqual([9001, 9002, 9003, 9005, 9009, 9012, 9101, 9102]);
    // The team entered under a second code is named on the row that was read, so its page finds the one roster; a
    // second row of a team's own code (9007, 9011) is the same team by its code and is not named.
    expect(file.teams.filter((t) => t.sameRoster !== undefined).map((t) => [t.teamId, t.sameRoster])).toEqual([[9009, [9013]]]);
    expect(ClubRostersFileSchema.safeParse(file).success).toBe(true);
  });

  it('keeps an age group with no class of its own in high school where the league\'s event file keeps it, compared on the classes playing up', async () => {
    expect(await run(upstream().fetchImpl)).toBe(0);
    const file = JSON.parse(readFileSync(out, 'utf8')) as { teams: Array<{ league: string; division: string; teamId: number; classYears: number[]; players: unknown[] }> };
    // The 2026 league's 18s (classes 2025 and 2026): the archive event file keeps the 13s to the 18s, so the team
    // has a page and its roster is kept; its own classes have graduated, so it is compared on the classes of 2027
    // and 2028, the players who played up on it (2026-12-13).
    const eighteens = file.teams.find((t) => t.teamId === 9005)!;
    expect(eighteens).toMatchObject({ league: 'ncva-power-2026', division: '18s', classYears: [2027, 2028] });
    expect(eighteens.players).toHaveLength(2);
    // The 2027 league's 13s (9103): no class in high school and no page (its event file keeps the 14s up), not read.
    expect(file.teams.some((t) => t.teamId === 9103)).toBe(false);
    expect(file.teams.filter((t) => t.classYears.length === 0).map((t) => t.teamId)).toEqual([]);
    expect(eventKeepsAge(2136, 18)).toBe(true);
    expect(eventKeepsAge(2136, 13)).toBe(true);
    expect(eventKeepsAge(2136, 12)).toBe(false);
    expect(eventKeepsAge(2585, 13)).toBe(false);
    expect(eventKeepsAge(2585, 18)).toBe(true);
    expect(eventKeepsAge(1, 16)).toBe(false);
  });

  it('sameRosterRows names an unread row only on the read row of its registered team under another code', () => {
    const row = (id: number, code: string, clubTeam: number | null) => ({ id, alternate_identifier: code, club_team_id: clubTeam });
    const rows = [row(1, 'G13AAAAA1NC', 10), row(2, 'G13AAAAA2NC', 10), row(3, 'G13AAAAA1NC', 10), row(4, 'G13BBBBB1NC', null), row(5, 'G13AAAAA3NC', 10), row(6, 'G13CCCCC1NC', 11)];
    expect([...sameRosterRows(rows, new Set([1, 4, 6]))]).toEqual([[1, [2, 5]]]);
    expect([...sameRosterRows(rows, new Set([1, 2, 3, 4, 5, 6]))]).toEqual([]);
  });

  it('does not carry forward a row the read-once rule leaves unread, though an earlier copy listed players for it', async () => {
    const rows = fx.responses[teamsUrl(2136)] as Array<Record<string, unknown>>;
    const near17 = rows.find((r) => r.id === 9001)!;
    // 9001's code again in "18/17 League": the same team, still in the league's list, not read.
    const again = { ...near17, id: 9011, club_team_id: null, region: null, event_division_id: 11649 };
    // The copy being replaced read that row once, with players: a team the league dropped would be carried forward.
    const before = JSON.parse(EXPECTED) as { teams: Array<Record<string, unknown>> };
    const first = before.teams.find((t) => t.teamId === 9001)!;
    before.teams.push({ ...first, teamId: 9011, url: rosterUrl(9011) });
    writeFileSync(out, JSON.stringify(before));
    const { fetchImpl } = upstream({ [teamsUrl(2136)]: { json: [...rows, again] } });
    expect(await run(fetchImpl)).toBe(0);
    const file = JSON.parse(readFileSync(out, 'utf8')) as { teams: Array<{ teamId: number; carriedForward?: unknown }> };
    expect(file.teams.map((t) => t.teamId)).toEqual([9001, 9002, 9003, 9005, 9009, 9101, 9102]);
    expect(file.teams.some((t) => t.carriedForward)).toBe(false);
    // The same copy with the row gone from the league's list: a dropped team, carried.
    writeFileSync(out, JSON.stringify(before));
    expect(await run(upstream().fetchImpl)).toBe(0);
    const dropped = JSON.parse(readFileSync(out, 'utf8')) as { teams: Array<{ teamId: number; carriedForward?: { reason: string } }> };
    expect(dropped.teams.find((t) => t.teamId === 9011)?.carriedForward?.reason).toBe('gone');
  });

  it('keeps the club map for the clubs the copy holds: drops a name no team has now, keeps a mapped name, and names the new names no record is mapped to', async () => {
    const logged = () => (console.log as unknown as { mock: { calls: unknown[][] } }).mock.calls.map((c) => String(c[0]));
    const before = JSON.parse(EXPECTED) as { clubSlugs: Record<string, string>; teams: Array<Record<string, unknown>> };
    // A name no team of the read has (the club renamed at the source, or gone), and a name the read still has, mapped.
    before.clubSlugs = { 'tm2-Near Club': 'near-club', 'tm2-Old Club': 'old-club', 'tm2-Other Club': 'other-club' };
    writeFileSync(out, JSON.stringify(before));
    expect(await run(upstream().fetchImpl)).toBe(0);
    const file = JSON.parse(readFileSync(out, 'utf8')) as { clubSlugs: Record<string, string> };
    expect(file.clubSlugs).toEqual({ 'tm2-Near Club': 'near-club', 'tm2-Other Club': 'other-club' });
    expect(logged()).toContain('clubSlugs: dropped 1 club name no team of the copy has now: tm2-Old Club');
    expect(logged().filter((l) => l.includes('with no record mapped'))).toEqual([]);

    // The league renames a club: the old name goes, the new one is named for a person to map by hand.
    const renamed = JSON.parse(EXPECTED) as { clubSlugs: Record<string, string>; teams: Array<Record<string, unknown>> };
    renamed.teams = renamed.teams.map((t) => (t.clubId === 'Other Club' ? { ...t, clubId: 'Other Club Old', clubName: 'Other Club Old' } : t));
    renamed.clubSlugs = { 'tm2-Near Club': 'near-club', 'tm2-Other Club Old': 'other-club' };
    writeFileSync(out, JSON.stringify(renamed));
    vi.mocked(console.log).mockClear();
    expect(await run(upstream().fetchImpl)).toBe(0);
    expect((JSON.parse(readFileSync(out, 'utf8')) as { clubSlugs: unknown }).clubSlugs).toEqual({ 'tm2-Near Club': 'near-club' });
    expect(logged()).toContain('clubSlugs: dropped 1 club name no team of the copy has now: tm2-Other Club Old');
    expect(logged()).toContain('clubSlugs: 1 new club name with no record mapped: tm2-Other Club');

    // A person maps the new name by hand: the next fetch keeps it.
    const mapped = JSON.parse(readFileSync(out, 'utf8')) as { clubSlugs: Record<string, string> };
    mapped.clubSlugs['tm2-Other Club'] = 'other-club';
    writeFileSync(out, JSON.stringify(mapped));
    vi.mocked(console.log).mockClear();
    expect(await run(upstream().fetchImpl)).toBe(0);
    expect((JSON.parse(readFileSync(out, 'utf8')) as { clubSlugs: unknown }).clubSlugs).toEqual({ 'tm2-Near Club': 'near-club', 'tm2-Other Club': 'other-club' });
    expect(logged().filter((l) => l.startsWith('clubSlugs:'))).toEqual([]);
  });

  it('writes --fetched-at as UTC, whatever offset it is given in', async () => {
    const { fetchImpl } = upstream();
    expect(await main(['--out', out, '--fetched-at', '2026-12-06T13:00:00+01:00'], fetchImpl, sleep, now)).toBe(0);
    expect(readFileSync(out, 'utf8')).toBe(EXPECTED);
  });

  it('refuses an unknown flag before any request, and prints its usage on --help', async () => {
    const { fetchImpl, calls } = upstream();
    await expect(main(['--nope'], fetchImpl, sleep)).rejects.toThrow('unknown flag --nope');
    expect(await main(['--help'], fetchImpl, sleep)).toBe(0);
    expect(calls).toEqual([]);
  });

  it('its entry refuses any build but volleyball, whose site the User-Agent names', () => {
    // `--out` with no value fails before any request, so a lost guard would fail here without reaching the network.
    const res = runScript('scripts/refresh/fetch-club-rosters-ncva.mjs', ['--out'], { env: { ...process.env, SCVAL_SPORT: 'field-hockey' } });
    expect(res.status).toBe(1);
    expect(res.stderr).toContain('SCVAL_SPORT=volleyball');
  });

  it('is run with tsx as the volleyball build', () => {
    const pkg = JSON.parse(readFileSync(path.join(REPO, 'package.json'), 'utf8')) as { scripts: Record<string, string> };
    expect(pkg.scripts['fetch-club-rosters:volleyball']).toBe('SCVAL_SPORT=volleyball tsx scripts/refresh/fetch-club-rosters-ncva.mjs');
  });
});

/** A team row as `readOnce` reads it. */
function row(id: number, code: string, division: number, clubTeamId: number | null) {
  return { id, alternate_identifier: code, event_division_id: division, club_team_id: clubTeamId };
}

describe('readOnce: each team of an event once', () => {
  const ids = (rows: ReturnType<typeof row>[]) => readOnce(rows).map((t) => t.id);

  it("skips a code's row in a second division whether or not that row has a club_team_id", () => {
    // The 2026 league's 17s and 18s: a championship row and an "18/17 League" row, with the same club_team_id, with
    // another, or with none.
    expect(ids([row(1, 'G17AAAA1NC', 10, 500), row(2, 'G17AAAA1NC', 99, 500)])).toEqual([1]);
    expect(ids([row(1, 'G17AAAA1NC', 10, 500), row(2, 'G17AAAA1NC', 99, 501)])).toEqual([1]);
    expect(ids([row(1, 'G17AAAA1NC', 10, 500), row(2, 'G17AAAA1NC', 99, null)])).toEqual([1]);
    expect(ids([row(1, 'G17AAAA1NC', 10, null), row(2, 'G17AAAA1NC', 99, null)])).toEqual([1]);
  });

  it('reads the row with a club_team_id, not the one without, whichever comes first', () => {
    // The 2026 league's five 18s teams: "18 Championship" with no club_team_id, "18/17 League" with none, then "18
    // Championship" again with one.
    expect(ids([row(1, 'G18AAAA1NC', 10, null), row(2, 'G18AAAA1NC', 99, null), row(3, 'G18AAAA1NC', 10, 500)])).toEqual([3]);
    expect(ids([row(1, 'G18AAAA1NC', 10, 500), row(2, 'G18AAAA1NC', 10, null)])).toEqual([1]);
    // The row without one comes first and in the other division: the registered row's division is the code's.
    expect(ids([row(1, 'G18AAAA1NC', 99, null), row(2, 'G18AAAA1NC', 10, 500)])).toEqual([2]);
  });

  it('reads one of two rows of a code that both lack a club_team_id', () => {
    expect(ids([row(1, 'G18AAAA1NC', 10, null), row(2, 'G18AAAA1NC', 10, null)])).toEqual([1]);
  });

  it('reads two rows of one code in one division with two club_team_ids as two teams', () => {
    expect(ids([row(1, 'G14AAAA1NC', 10, 500), row(2, 'G14AAAA1NC', 10, 501)])).toEqual([1, 2]);
  });

  it('reads a club_team_id once, under two codes or under one', () => {
    expect(ids([row(1, 'G13AAAA1NC', 10, 500), row(2, 'G13AAAB1NC', 10, 500)])).toEqual([1]);
    expect(ids([row(1, 'G12AAAA1NC', 10, 500), row(2, 'G12AAAA1NC', 10, 500)])).toEqual([1]);
    // The second code's row in another division is still not read, though its first row was skipped for its
    // club_team_id: the code's division is its first registered row's, read or not.
    expect(ids([row(1, 'G17AAAA1NC', 10, 500), row(2, 'G17AAAB1NC', 10, 500), row(3, 'G17AAAB1NC', 99, 501)])).toEqual([1]);
    expect(ids([row(1, 'G17AAAA1NC', 10, 500), row(2, 'G17AAAB1NC', 10, 500), row(3, 'G17AAAB1NC', 99, null)])).toEqual([1]);
  });

  it('answers in id order and leaves its argument as it was', () => {
    const rows = [row(3, 'G16AAAC1NC', 10, 502), row(1, 'G16AAAA1NC', 10, 500), row(2, 'G16AAAB1NC', 10, 501)];
    expect(ids(rows)).toEqual([1, 2, 3]);
    expect(rows.map((t) => t.id)).toEqual([3, 1, 2]);
  });
});

describe('keptClubSlugs: the club map the fetch writes', () => {
  const t = (clubId: string, id: number) => ({ clubId, url: rosterUrl(id) });
  it('keeps an entry some team of the written copy names (a carried team counts), and drops the others', () => {
    // 9003 stands for a carried team: it is in the teams the fetch writes, whatever the source served.
    const kept = keptClubSlugs({ 'tm2-A': 'a', 'tm2-B': 'b', 'tm2-C': 'c' }, [t('A', 1), t('B', 2), t('C', 3)], [t('A', 1), t('C', 3)]);
    expect(kept).toEqual({ clubSlugs: { 'tm2-A': 'a', 'tm2-C': 'c' }, dropped: ['tm2-B'], unmapped: [] });
  });
  it('names only the new names with no entry: a name the copy already held unmapped is not new', () => {
    const kept = keptClubSlugs({ 'tm2-A': 'a' }, [t('A', 1), t('Held', 2)], [t('A', 1), t('Held', 2), t('New', 3), t('New', 4)]);
    expect(kept).toEqual({ clubSlugs: { 'tm2-A': 'a' }, dropped: [], unmapped: ['tm2-New'] });
  });
});
