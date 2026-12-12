/**
 * The weekly roster check's rule for "did the roster copy change" (lib/players/club-rosters-change.ts,
 * scripts/club-rosters-changed.ts): the fetch stamps the file with the read's time and each league's note with the read's
 * date, so two reads of unchanged rosters differ in bytes and must not differ in content. No network: the fetch runs
 * on the made-up answers of tests/fixtures/tm2sign/.
 */

import { mkdtempSync, readFileSync, writeFileSync } from 'node:fs';
import { tmpdir } from 'node:os';
import path from 'node:path';

import { afterEach, beforeEach, describe, expect, it, vi } from 'vitest';

import { ClubRostersFileSchema } from '../lib/players/club-rosters';
import { clubRostersContentKey, describeChange } from '../lib/players/club-rosters-change';
import { main as changed } from '../scripts/club-rosters-changed';
import { main as fetchRosters } from '../scripts/fetch-club-rosters-ncva.mjs';
import { REPO } from './helpers';

const FIXTURES = path.join(REPO, 'tests', 'fixtures', 'tm2sign');
const upstream = JSON.parse(readFileSync(path.join(FIXTURES, 'roster-fetch-upstream.json'), 'utf8')) as { previous: unknown; responses: Record<string, unknown> };
const read = (file: string) => ClubRostersFileSchema.parse(JSON.parse(readFileSync(file, 'utf8')));

let dir: string;
beforeEach(() => {
  dir = mkdtempSync(path.join(tmpdir(), 'scvalfh-roster-change-'));
  vi.spyOn(console, 'log').mockImplementation(() => {});
});
afterEach(() => vi.restoreAllMocks());

/** The script as the weekly run drives it, with TM2Sign answering the fixture's answers and the clock pinned to `at`. */
async function fetchAt(at: string): Promise<string> {
  const out = path.join(dir, `${at}.json`);
  writeFileSync(out, JSON.stringify(upstream.previous));
  const fetchImpl = (async (input: RequestInfo | URL) => {
    const body = upstream.responses[String(input)];
    return body === undefined ? new Response('not found', { status: 404 }) : new Response(JSON.stringify(body), { headers: { 'content-type': 'application/json' } });
  }) as typeof fetch;
  let clock = 0;
  expect(await fetchRosters(['--out', out, '--fetched-at', at], fetchImpl, async (ms) => void (clock += ms), () => clock)).toBe(0);
  return out;
}

/** What the script prints for two files. */
function verdict(a: string, b: string): string {
  const log = vi.mocked(console.log);
  log.mockClear();
  expect(changed([a, b])).toBe(0);
  return String(log.mock.calls.at(-1)?.[0]);
}

describe('a week with no roster change commits nothing', () => {
  it('two reads of the same rosters differ in bytes (the time and the notes’ dates) and not in content', async () => {
    const [a, b] = [await fetchAt('2026-12-15T10:23:00.000Z'), await fetchAt('2026-12-22T10:24:30.000Z')];
    expect(readFileSync(a, 'utf8')).not.toBe(readFileSync(b, 'utf8'));
    expect(read(a).notes.join('\n')).toContain('read on 2026-12-15');
    expect(read(b).notes.join('\n')).toContain('read on 2026-12-22');
    expect(clubRostersContentKey(read(a))).toBe(clubRostersContentKey(read(b)));
    expect(verdict(a, b)).toBe("unchanged: only the read's time and the notes' dates differ");
  });

  it('a roster that gained a player, a team that was renamed or dropped, or a note reworded, is a change', async () => {
    const a = await fetchAt('2026-12-15T10:23:00.000Z');
    const file = read(a);
    let n = 0;
    const edit = (change: (f: ReturnType<typeof read>) => void): string => {
      const copy = structuredClone(file);
      change(copy);
      const p = path.join(dir, `edit-${n++}.json`);
      writeFileSync(p, JSON.stringify(copy));
      return p;
    };
    const withPlayer = edit((f) => {
      f.teams.find((x) => x.players.length > 0)!.players.push({ firstName: 'New', lastName: 'Player', gradYear: null, position: null, playerType: null });
      f.counts.players += 1;
    });
    expect(verdict(a, withPlayer)).toMatch(/^changed: .*1 rosters changed, 0 added, 0 dropped$/);
    expect(verdict(a, edit((f) => void (f.teams[0].teamName = 'Renamed')))).toMatch(/^changed: .*1 rosters changed/);
    const dropped = edit((f) => {
      f.teams.pop();
      f.counts.teams -= 1;
      f.counts.players = f.teams.reduce((k, t) => k + t.players.length, 0);
    });
    expect(describeChange(file, read(dropped))).toMatchObject({ changed: true, rosters: { added: 0, dropped: 1, changed: 0 } });
    // The notes' wording, unlike their dates, is content.
    expect(verdict(a, edit((f) => void (f.notes[0] = `${f.notes[0]} Changed.`)))).toMatch(/^changed:/);
  });

  it('refuses a league that lost more than a tenth of its teams: a short answer, not a shrunk league', () => {
    const league = (id: string, n: number) => Array.from({ length: n }, (_, i) => ({ league: id, url: `https://x/${id}/${i}`, players: [] as unknown[] }));
    const copy = (a: number, b: number) => ({ fetchedAt: '2026-12-15T10:00:00.000Z', notes: [] as string[], teams: [...league('l1', a), ...league('l2', b)] });
    expect(describeChange(copy(100, 50), copy(90, 50)).shrunk).toEqual([]);
    expect(describeChange(copy(100, 50), copy(89, 50)).shrunk).toEqual(['l1: 100 → 89 teams']);
    expect(describeChange(copy(100, 50), copy(100, 0)).shrunk).toEqual(['l2: 50 → 0 teams']);
    expect(describeChange(copy(100, 50), copy(120, 60)).shrunk).toEqual([]);
  });

  it('prints a usage line and exits 2 without two files', () => {
    const err = vi.spyOn(console, 'error').mockImplementation(() => {});
    expect(changed([])).toBe(2);
    expect(err).toHaveBeenCalledWith('Usage: pnpm club-rosters-changed <committed copy> <refetched copy>');
  });
});

describe('a copy with carried-forward teams (owner decision, 2026-12-12)', () => {
  const committed = read(path.join(REPO, 'data', 'volleyball', 'club-rosters.json'));
  const carried = committed.teams.filter((t) => t.carriedForward);

  it('has carried teams and the carry note, which carry no date of a read', () => {
    expect(carried.length).toBeGreaterThan(0);
    const note = committed.notes.find((n) => n.startsWith('Carried forward '))!;
    expect(note).toBeDefined();
    expect(note).not.toMatch(/read on \d{4}/);
  });

  it('the same teams carried the next week, with the same lastListed and since, are not a change', () => {
    const next = { ...structuredClone(committed), fetchedAt: '2026-12-22T10:24:30.000Z', notes: committed.notes.map((n) => n.replace(/read on \d{4}-\d{2}-\d{2}/, 'read on 2026-12-22')) };
    expect(describeChange(committed, next)).toMatchObject({ changed: false, shrunk: [], rosters: { added: 0, dropped: 0, changed: 0 } });
  });

  it('a team newly carried, or carried for another reason, or one a read lists again, is a change', () => {
    const edit = (change: (f: typeof committed) => void) => {
      const f = structuredClone(committed);
      change(f);
      return describeChange(committed, f);
    };
    expect(edit((f) => void delete f.teams.find((t) => t.carriedForward)!.carriedForward)).toMatchObject({ changed: true, rosters: { changed: 1 } });
    expect(edit((f) => void (f.teams.find((t) => t.carriedForward)!.carriedForward!.since = '2026-12-19'))).toMatchObject({ changed: true, rosters: { changed: 1 } });
    expect(edit((f) => void (f.teams.find((t) => t.carriedForward)!.carriedForward!.reason = 'gone'))).toMatchObject({ changed: true });
  });

  it('counts a carried team as a team for the shrink refusal: dropping carried teams and nothing else is a shrink only past a tenth', () => {
    const f = structuredClone(committed);
    const league = carried[0].league;
    const inLeague = committed.teams.filter((t) => t.league === league).length;
    f.teams = f.teams.filter((t) => !t.carriedForward);
    expect(describeChange(committed, f).shrunk).toEqual(carried.length > inLeague * 0.1 ? [`${league}: ${inLeague} → ${inLeague - carried.length} teams`] : []);
    expect(describeChange(committed, f).teams.before).toBe(committed.teams.length);
  });
});

describe('the committed copy', () => {
  it('is unchanged against itself with any other read time', () => {
    const file = read(path.join(REPO, 'data', 'volleyball', 'club-rosters.json'));
    const later = { ...file, fetchedAt: '2026-12-22T10:24:30.000Z', notes: file.notes.map((n) => n.replace(/read on \d{4}-\d{2}-\d{2}/, 'read on 2026-12-22')) };
    expect(file.notes.some((n) => /read on \d{4}-\d{2}-\d{2}/.test(n))).toBe(true);
    expect(describeChange(file, later)).toMatchObject({ changed: false, shrunk: [], rosters: { added: 0, dropped: 0, changed: 0 } });
  });
});
