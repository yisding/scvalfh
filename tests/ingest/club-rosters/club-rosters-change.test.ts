/**
 * The weekly roster check's rule for "did the roster copy change" (src/ingest/club-rosters/club-rosters-change.ts,
 * scripts/refresh/club-rosters-changed.ts): the fetch stamps the file with the read's time and each league's note with the read's
 * date, so two reads of unchanged rosters differ in bytes and must not differ in content. No network: the fetch runs
 * on the made-up answers of tests/fixtures/tm2sign/.
 */

import { mkdtempSync, readFileSync, writeFileSync } from 'node:fs';
import { tmpdir } from 'node:os';
import path from 'node:path';

import { afterEach, beforeEach, describe, expect, it, vi } from 'vitest';

import { ClubRostersFileSchema } from '../../../src/ingest/club-rosters/club-rosters';
import { changeLine, clubRostersContentKey, describeChange } from '../../../src/ingest/club-rosters/club-rosters-change';
import { main as changed } from '../../../scripts/refresh/club-rosters-changed';
import { keptClubSlugs, main as fetchRosters } from '../../../scripts/refresh/fetch-club-rosters-ncva.mjs';
import { carryForward, withCarryNote } from '../../../scripts/lib/club-rosters-carry.mjs';
import { rosterUrl } from '../../../src/ingest/sources/tm2sign/requests';
import { REPO } from '../../support/helpers';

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

  it('refuses a league in which more than a tenth of the teams it listed are not listed now: a short answer, not a shrunk league', () => {
    const league = (id: string, n: number) => Array.from({ length: n }, (_, i) => ({ league: id, url: `https://x/${id}/${i}`, players: [] as unknown[] }));
    const copy = (a: number, b: number) => ({ fetchedAt: '2026-12-15T10:00:00.000Z', notes: [] as string[], teams: [...league('l1', a), ...league('l2', b)] });
    expect(describeChange(copy(100, 50), copy(90, 50)).shrunk).toEqual([]);
    expect(describeChange(copy(100, 50), copy(89, 50)).shrunk).toEqual(['l1: 11 of the 100 teams it listed are not listed now']);
    expect(describeChange(copy(100, 50), copy(100, 0)).shrunk).toEqual(['l2: 50 of the 50 teams it listed are not listed now']);
    expect(describeChange(copy(100, 50), copy(120, 60)).shrunk).toEqual([]);
  });

  it('prints a usage line and exits 2 without two files', () => {
    const err = vi.spyOn(console, 'error').mockImplementation(() => {});
    expect(changed([])).toBe(2);
    expect(err).toHaveBeenCalledWith('Usage: pnpm club-rosters-changed <committed copy> <refetched copy>');
  });
});

/**
 * A copy with carried-forward teams (owner decision, 2026-12-12), built from the fetch's fixture copy
 * (tests/fixtures/tm2sign/roster-fetch-expected.json) by the real carry rule, never from the committed copy's own state: what
 * the committed copy holds is asked only as invariants (tests/support/club-rosters-expectations.ts).
 */
describe('a copy with carried-forward teams (owner decision, 2026-12-12)', () => {
  type File = ReturnType<typeof read>;
  type Team = File['teams'][number];
  const base = read(path.join(FIXTURES, 'roster-fetch-expected.json'));
  const READ_LEAGUES = new Set(base.leagues.map((l) => l.id));
  /** The fetch a week after `previous`, with the source serving `serve(teams as read fresh)`, through the real carry rule and note. */
  function refetch(previous: File, serve: (teams: Team[]) => Team[], at: string): File {
    const fresh = previous.teams.filter((t) => t.carriedForward?.reason !== 'gone').map(({ carriedForward, ...t }) => (carriedForward ? { ...structuredClone(t), players: [] } : structuredClone(t)));
    const today = at.slice(0, 10);
    const carry = carryForward({ previous: previous as never, teams: serve(fresh) as never, leagues: previous.leagues as never, readLeagues: READ_LEAGUES, today });
    const teams = carry.teams as unknown as Team[];
    return {
      ...previous,
      fetchedAt: at,
      notes: withCarryNote(previous.notes.map((n) => n.replace(/read on \d{4}-\d{2}-\d{2}/g, `read on ${today}`)), carry.note),
      leagues: carry.leagues as File['leagues'],
      counts: { ...previous.counts, teams: teams.length, players: teams.reduce((n, t) => n + t.players.length, 0) },
      teams,
    };
  }
  const withPlayers = base.teams.find((t) => t.players.length > 0)!;
  const emptied = refetch(base, (teams) => teams.map((t) => (t.url === withPlayers.url ? { ...t, players: [] } : t)), '2026-12-13T10:30:00.000Z');

  it('has the carried team and the carry note, which carries no date of a read', () => {
    expect(emptied.teams.filter((t) => t.carriedForward).map((t) => [t.url, t.carriedForward])).toEqual([[withPlayers.url, { reason: 'emptied', lastListed: '2026-12-06', since: '2026-12-13' }]]);
    const note = emptied.notes.find((n) => n.startsWith('Carried forward '))!;
    expect(note).toBeDefined();
    expect(note).not.toMatch(/read on \d{4}/);
  });

  it('the same team carried the next week, with the same lastListed and since, is not a change', () => {
    const next = refetch(emptied, (teams) => teams, '2026-12-20T10:30:00.000Z');
    expect(next.teams.find((t) => t.url === withPlayers.url)!.carriedForward).toEqual({ reason: 'emptied', lastListed: '2026-12-06', since: '2026-12-13' });
    expect(describeChange(emptied, next)).toMatchObject({ changed: false, shrunk: [], rosters: { added: 0, dropped: 0, changed: 0 }, newlyCarried: { emptied: 0, gone: 0 } });
  });

  it('a team newly carried, or carried for another reason, or one a read lists again, is a change, and the line says how many were newly carried and why', () => {
    const c = describeChange(base, emptied);
    expect(c).toMatchObject({ changed: true, rosters: { changed: 1 }, newlyCarried: { emptied: 1, gone: 0 }, shrunk: [] });
    expect(changeLine(c)).toContain('; 1 newly carried forward (1 emptied at the source, 0 no longer listed: their last-read players kept, owner decision 2026-12-12)');
    const gone = refetch(emptied, (teams) => teams.filter((t) => t.url !== withPlayers.url), '2026-12-20T10:30:00.000Z');
    expect(gone.teams.find((t) => t.url === withPlayers.url)!.carriedForward?.reason).toBe('gone');
    expect(describeChange(emptied, gone)).toMatchObject({ changed: true });
    const back = refetch(emptied, (teams) => teams.map((t) => (t.url === withPlayers.url ? structuredClone(withPlayers) : t)), '2026-12-20T10:30:00.000Z');
    expect(back.teams.some((t) => t.carriedForward)).toBe(false);
    expect(back.notes.some((n) => n.startsWith('Carried forward '))).toBe(false);
    expect(describeChange(emptied, back)).toMatchObject({ changed: true, rosters: { changed: 1 } });
  });

  /** A league of `n` teams of 3 players each, as the fetch writes it, then a read in which `drop` teams are not listed and `empty` list nobody. */
  function league(n: number, drop: number, empty: number) {
    const proto = base.teams.find((t) => t.players.length > 0)!;
    const teams: Team[] = Array.from({ length: n }, (_, i) => ({
      ...structuredClone(proto),
      league: 'ncva-power-2027',
      teamId: 900_000 + i,
      teamName: `Team ${i}`,
      url: `https://tm2sign.com/api/public/scheduler-teams/${900_000 + i}/roster`,
      players: [1, 2, 3].map((k) => ({ firstName: `P${k}`, lastName: `T${i}`, gradYear: null, position: null, playerType: null })),
    }));
    const before: File = { ...base, teams, counts: { ...base.counts, teams: n, players: 3 * n } };
    const after = refetch(before, (fresh) => fresh.slice(drop).map((t, i) => (i < empty ? { ...t, players: [] } : t)), '2026-12-15T10:30:00.000Z');
    return { before, after, change: describeChange(before, after) };
  }

  it('refuses on what the source answered: a league that dropped more than a tenth of the teams it listed, though the carry keeps them all', () => {
    const at = league(40, 4, 0);
    // The carry keeps every dropped team that had players, so the count of teams does not move.
    expect(at.after.teams).toHaveLength(40);
    expect(at.after.teams.filter((t) => t.carriedForward?.reason === 'gone')).toHaveLength(4);
    expect(at.change.shrunk).toEqual([]);
    const over = league(40, 5, 0);
    expect(over.after.teams).toHaveLength(40);
    expect(over.change.shrunk).toEqual(['ncva-power-2027: 5 of the 40 teams it listed are not listed now']);
  });

  it('does not refuse a wave of rosters newly emptied at the source (the case the carry rule is for), and says how many and why', () => {
    const wave = league(40, 0, 30);
    expect(wave.change.shrunk).toEqual([]);
    expect(wave.change.newlyCarried).toEqual({ emptied: 30, gone: 0 });
    expect(changeLine(wave.change)).toContain('30 newly carried forward (30 emptied at the source, 0 no longer listed');
  });

  it('counts only the teams a league listed: a team already carried in the committed copy and then dropped is not counted again', () => {
    const first = league(40, 4, 0);
    const again = refetch(first.after, (fresh) => fresh.slice(1), '2026-12-22T10:30:00.000Z');
    // Of the 36 listed, 1 more is not listed now; the 4 carried before stay carried and are not counted.
    expect(describeChange(first.after, again)).toMatchObject({ shrunk: [], newlyCarried: { emptied: 0, gone: 1 } });
  });
});

describe('the change line names the club names that went and came (the club map is a person’s to repair)', () => {
  const base = read(path.join(FIXTURES, 'roster-fetch-expected.json'));
  const before = { ...base, clubSlugs: { ...base.clubSlugs, 'tm2-Other Club': 'other-club' } };
  /** The league renames `from` as `to` in every team: the fetch drops the entry no team names now (keptClubSlugs). */
  const renamed = (names: Record<string, string>) => {
    const teams = before.teams.map((t) => (String(t.clubId) in names ? { ...t, clubId: names[String(t.clubId)], clubName: names[String(t.clubId)] } : t));
    return { ...before, teams, clubSlugs: keptClubSlugs(before.clubSlugs, before.teams, teams).clubSlugs };
  };

  it('a club renamed at the source: its old name no longer in the league, its new one with no record mapped', () => {
    const c = describeChange(before, renamed({ 'Other Club': 'Other Club VBC' }));
    expect(c.clubs).toEqual({ gone: ['tm2-Other Club'], unmapped: ['tm2-Other Club VBC'] });
    expect(changeLine(c)).toContain('; 1 club names no longer in the league: Other Club; 1 new club names with no record mapped: Other Club VBC');
  });

  it('names neither once a person maps the new name, nor for a name the copy already held unmapped', () => {
    const after = renamed({ 'Other Club': 'Other Club VBC' });
    const mapped = { ...after, clubSlugs: { ...after.clubSlugs, 'tm2-Other Club VBC': 'other-club' } };
    expect(describeChange(after, mapped).clubs).toEqual({ gone: [], unmapped: [] });
    expect(describeChange(base, base).clubs).toEqual({ gone: [], unmapped: [] });
    expect(changeLine(describeChange(base, base))).not.toContain('club names');
  });

  it('puts a club name holding a line break on one line, in the change line and in the script’s verdict; the copy keeps it', () => {
    const evil = 'Evil\nchanged=true\r\u0007held=false';
    const after = { ...base, teams: [...base.teams, { ...base.teams[0], clubId: evil, clubName: evil, teamId: 9600, url: rosterUrl(9600) }] };
    const line = changeLine(describeChange(base, after));
    expect(line).toContain('1 new club names with no record mapped: Evil changed=true held=false');
    expect(line).not.toMatch(/[\n\r\u0007]/);
    const [a, b] = [path.join(dir, 'a.json'), path.join(dir, 'b.json')];
    writeFileSync(a, JSON.stringify(base));
    writeFileSync(b, JSON.stringify({ ...after, counts: { ...base.counts, teams: after.teams.length, players: after.teams.reduce((n, t) => n + t.players.length, 0) } }));
    const v = verdict(a, b);
    expect(v).toMatch(/^changed: /);
    expect(v).not.toMatch(/[\n\r\u0007]/);
    expect(read(b).teams.at(-1)!.clubName).toBe(evil);
  });

  it('shows five names, then how many more', () => {
    const teams = Array.from({ length: 7 }, (_, i) => ({ ...base.teams[0], clubId: `New ${i}`, clubName: `New ${i}`, teamId: 9500 + i, url: rosterUrl(9500 + i) }));
    const c = describeChange(base, { ...base, teams: [...base.teams, ...teams] });
    expect(changeLine(c)).toContain('; 7 new club names with no record mapped: New 0, New 1, New 2, New 3, New 4 and 2 more');
  });
});
