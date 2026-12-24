/**
 * Box scores (DATA-SOURCES §1.1k): MaxPreps' per-game team table (src/ingest/sources/maxpreps/game-stats.ts), one
 * team's box score for one game (src/ingest/sources/maxpreps/box-score.ts), their place in
 * data/field-hockey/player-stats.json (src/domain/players/player-stats-schema.ts BoxScoreSchema) and how
 * scripts/refresh/fetch-player-stats.ts reads them: only for the team's finals, and again only when the
 * game's row or the reader changes.
 *
 * Numbers are asserted on the captures in tests/fixtures/maxpreps (player-captures.json says what
 * each is). The committed file, which every refresh rewrites, is held to its contract in
 * tests/refresh/live-data.test.ts. The script's `main` runs in this process (tests/support/run-main.ts); its run as
 * a CLI is tests/data/player-stats-file.test.ts's.
 */

import { cpSync, mkdtempSync, readFileSync, rmSync, writeFileSync } from 'node:fs';
import { tmpdir } from 'node:os';
import path from 'node:path';

import { describe, expect, it } from 'vitest';

import {
  BoxScoreSchema,
  PlayerStatsFileSchema,
  TeamPlayerStatsSchema,
  type BoxScore,
  type PlayerStatsFile,
} from '../../../../src/domain/players/player-stats-schema';
import { readRosterCapture } from '../../../../src/ingest/player-registry/roster-captures';
import { BOX_SCORE_READER, toBoxScore } from '../../../../src/ingest/sources/maxpreps/box-score';
import { boxScoreUrl } from '../../../../src/ingest/sources/maxpreps/requests';
import { parseGameRows } from '../../../../src/ingest/sources/maxpreps/game-stats';
import { parsePlayerStats } from '../../../../src/ingest/sources/maxpreps/player-stats';
import { isOutdated, readBoxScores, type BoxScoreSource } from '../../../../src/ingest/team-files/box-scores';
import { getTeamBySlug } from '../../../../src/catalog/teams/teams';
import { BOX_SCORE_FIXES, type BoxScoreFix } from '../../../../src/domain/corrections/box-scores';
import { LEDGER_VIEW } from '../../../../src/domain/corrections/ledger';
import { UNCOUNTED_CONTESTS } from '../../../../src/domain/players/duplicate-games';
import { main } from '../../../../scripts/refresh/fetch-player-stats';
import { FIXTURE_DIR } from '../../../support/helpers';
import { runMain } from '../../../support/run-main';

const readCapture = (name: string) => JSON.parse(readFileSync(path.join(FIXTURE_DIR, name), 'utf8')) as unknown;
const PALO_ALTO = getTeamBySlug('palo-alto')!.id;
const DAVIS = getTeamBySlug('davis')!.id;
const DAVIS_GAME = '3630239d-6398-4033-a398-69af5675f6b5';
/** The three Palo Alto finals with a box score capture. */
const PALO_ALTO_BOXES = [
  '0e514547-6fda-4d35-a6ee-98c47c3a0e34',
  '47015ab4-f9d2-4366-a8f6-cdcd8e131df2',
  '80175ec7-ea39-42d1-a0ab-399100dc1925',
];

describe('parseGameRows', () => {
  const capture = readCapture('game-stats-palo-alto.json');

  it('gives each game a digest of its row, the same on every read', () => {
    const rows = parseGameRows(capture, { expectedTeamId: PALO_ALTO });
    expect(rows.length).toBeGreaterThan(10);
    expect(new Set(rows.map((r) => r.total.contestId)).size).toBe(rows.length);
    for (const r of rows) expect(r.rowKey).toMatch(/^[0-9a-f]{8}$/);
    expect(parseGameRows(capture).map((r) => r.rowKey)).toEqual(rows.map((r) => r.rowKey));
    for (const id of PALO_ALTO_BOXES) expect(rows.find((r) => r.total.contestId === id)?.entered, id).toBe(true);
  });

  it("changes one game's digest, and only that one, when a number in its row moves", () => {
    const edited = structuredClone(capture) as {
      data: { groups: Array<{ subgroups: Array<{ stats: { columns: Array<{ name: string }>; rows: Array<{ columns: Array<{ value: string | null }> }> } }> }> };
    };
    const table = edited.data.groups[0].subgroups[0].stats;
    const goalsAt = table.columns.findIndex((c) => c.name === 'Goals');
    const cell = table.rows[0].columns[goalsAt];
    cell.value = String(Number(cell.value ?? 0) + 1);
    const before = parseGameRows(capture);
    const after = parseGameRows(edited);
    const changed = after.filter((r, i) => r.rowKey !== before[i].rowKey);
    expect(changed).toHaveLength(1);
    expect(changed[0].total.goals).toBe(before.find((r) => r.total.contestId === changed[0].total.contestId)!.total.goals + 1);
  });

  it('marks a row of zeros as nothing entered (Homestead)', () => {
    const rows = parseGameRows(readCapture('game-stats-homestead.json'));
    expect(rows.find((r) => r.total.contestId === 'ed85ac7a-4f01-413a-86a2-7674922b90df')?.entered).toBe(true);
    expect(rows.find((r) => r.total.contestId === '4c02fa58-29a8-46d3-9820-2883a8c9d065')?.entered).toBe(false);
  });
});

describe('a box score', () => {
  const page = parsePlayerStats(readCapture(`box-davis-${DAVIS_GAME}.json`), {
    expectedTeamId: DAVIS,
    url: boxScoreUrl(DAVIS, DAVIS_GAME),
  })!;
  const box = toBoxScore(page, readRosterCapture().teams.find((t) => t.slug === 'davis')?.players ?? [], DAVIS_GAME, 'abc')!;

  it("reads with the season rollup's rules: tracked stats, the game's own counts, no per-game columns", () => {
    expect(box.tracked.field).toEqual(['goals', 'assists', 'points', 'shots', 'shotsOnGoal', 'steals']);
    expect(box.tracked.goalkeeping).toEqual(['opponentShotsOnGoal', 'saves', 'goalsAgainst', 'shutouts', 'wins']);
    expect(box.players.reduce((n, p) => n + (p.field?.goals ?? 0), 0)).toBe(7);
    expect(box.players.reduce((n, p) => n + (p.goalkeeping?.saves ?? 0), 0)).toBe(4);
    expect(BoxScoreSchema.parse(box)).toEqual(box);
  });

  it('keeps only the numbers each player has, and the two field tables as one line', () => {
    const scorer = box.players.find((p) => p.jersey === '33')!;
    expect(scorer.field).toEqual({ goals: 3, assists: 1, points: 7, shots: 8, shotsOnGoal: 5, steals: 3 });
    const stealer = box.players.find((p) => p.jersey === '18')!;
    expect(stealer.field).toEqual({ steals: 1 });
    const keepers = box.players.filter((p) => p.goalkeeping);
    expect(keepers.map((k) => k.jersey)).toEqual(['3', '28']);
    for (const p of box.players) {
      for (const v of [...Object.values(p.field ?? {}), ...Object.values(p.goalkeeping ?? {})]) expect(v).not.toBeNull();
    }
  });

  it('leaves out a line under MaxPreps’ form text that several of the roster’s players share, and is none when no line is left', () => {
    const [first] = page.players;
    const form = { ...first, careerId: 'shared', shortName: 'P. Name' };
    const roster = ['Ava Lee', 'Bea Ortiz'].map((fullName, i) => ({ careerId: 'shared', athleteId: `a${i}`, fullName, jersey: String(i) }));
    const kept = toBoxScore({ ...page, players: [form, ...page.players.slice(1)] }, roster, DAVIS_GAME, 'abc')!;
    expect(kept.players).toHaveLength(page.players.length - 1);
    expect(kept.players.map((p) => p.name)).not.toContain('P. Name');
    expect(toBoxScore({ ...page, players: [form] }, roster, DAVIS_GAME, 'abc')).toBeNull();
  });

  it("reads MaxPreps' no-data answer as no box score", () => {
    expect(parsePlayerStats({ status: 400, message: 'No data was found for this request.', data: null })).toBeNull();
  });

  it('refuses a stat the box score does not track, two box scores for one game, and box scores on a team with none', () => {
    const untracked = structuredClone(box);
    untracked.players[0].field = { ...untracked.players[0].field, gameWinningGoals: 1 };
    expect(BoxScoreSchema.safeParse(untracked).success).toBe(false);

    // A team whose stats were read, with one stat line: the least a team with box scores holds.
    const team = {
      slug: 'davis', teamId: DAVIS, name: getTeamBySlug('davis')!.name, maxprepsTeamId: DAVIS, statsUrl: null, status: 'ok', lastUpdated: null,
      tracked: { field: [], goalkeeping: [] }, totals: { field: {}, goalkeeping: {} },
      players: [{ careerId: null, careerUrl: null, athleteId: null, fullName: 'A. Player', shortName: 'A. Player', jersey: null, onRoster: false, field: null, goalkeeping: null }],
      warnings: [], fetchedAt: '2026-10-24T21:00:00.000Z', error: null,
    };
    expect(TeamPlayerStatsSchema.safeParse({ ...team, games: [box] }).success).toBe(true);
    expect(TeamPlayerStatsSchema.safeParse({ ...team, games: [box, box] }).success).toBe(false);
    const none = { ...team, status: 'none', players: [], games: [box] };
    expect(TeamPlayerStatsSchema.safeParse(none).success).toBe(false);
  });
});

describe('scripts/refresh/fetch-player-stats.ts and box scores', () => {
  const tmp = () => mkdtempSync(path.join(tmpdir(), 'scvalfh-box-'));
  async function build(fixtures: string, out: string, fetchedAt: string): Promise<PlayerStatsFile> {
    const res = await runMain(main, ['--fixtures', fixtures, '--leagues', 'scval', '--out', out, '--fetched-at', fetchedAt]);
    expect(res.status, res.output).toBe(0);
    return PlayerStatsFileSchema.parse(JSON.parse(readFileSync(out, 'utf8')) as unknown);
  }
  const paloAlto = (f: PlayerStatsFile) => f.teams.find((t) => t.slug === 'palo-alto')!;

  it("reads a box score for each of the team's captured finals, against its row's digest", async () => {
    const built = await build(FIXTURE_DIR, path.join(tmp(), 'player-stats.json'), '2026-10-24T21:00:00.000Z');
    const rows = parseGameRows(readCapture('game-stats-palo-alto.json'));
    const games = paloAlto(built).games!;
    expect(games.map((g) => g.contestId)).toEqual(PALO_ALTO_BOXES);
    for (const g of games) expect(g.rowKey).toBe(rows.find((r) => r.total.contestId === g.contestId)!.rowKey);
    // A team with no per-game capture is simply not read offline: no box scores, no warning.
    const fremont = built.teams.find((t) => t.slug === 'fremont')!;
    expect(fremont.games).toBeUndefined();
    expect(fremont.warnings.filter((w) => w.includes('box score'))).toEqual([]);
  });

  it('keeps a stored box score while its row is unchanged, and reads it again once the row moves', async () => {
    const dir = tmp();
    const fixtures = path.join(dir, 'fixtures');
    cpSync(FIXTURE_DIR, fixtures, { recursive: true });
    const out = path.join(dir, 'player-stats.json');
    const first = paloAlto(await build(fixtures, out, '2026-10-24T21:00:00.000Z')).games!;

    // The box score changes upstream but its row does not: the stored one is kept, with no call.
    const id = PALO_ALTO_BOXES[2];
    const boxFile = path.join(fixtures, `box-palo-alto-${id}.json`);
    // E. Rainey's number 15 becomes 51 on the sheet.
    const renumbered = readFileSync(boxFile, 'utf8').replaceAll('{"value":"15","href":null', '{"value":"51","href":null');
    expect(renumbered).not.toBe(readFileSync(boxFile, 'utf8'));
    writeFileSync(boxFile, renumbered);
    const kept = paloAlto(await build(fixtures, out, '2026-10-24T22:00:00.000Z')).games!;
    expect(kept).toEqual(first);

    // Its row moves: the box score is read again.
    const tableFile = path.join(fixtures, 'game-stats-palo-alto.json');
    const table = JSON.parse(readFileSync(tableFile, 'utf8')) as {
      data: { groups: Array<{ subgroups: Array<{ stats: { rows: Array<{ columns: Array<{ value: string | null; href?: string | null }> }> } }> }> };
    };
    const row = table.data.groups[0].subgroups[0].stats.rows.find((r) => r.columns[1].href?.includes(id))!;
    row.columns[0].value = `${row.columns[0].value ?? ''}Z`;
    writeFileSync(tableFile, JSON.stringify(table));
    const reread = paloAlto(await build(fixtures, out, '2026-10-24T23:00:00.000Z')).games!;
    const before = first.find((g) => g.contestId === id)!;
    const after = reread.find((g) => g.contestId === id)!;
    expect(after.rowKey).not.toBe(before.rowKey);
    expect(after.players.map((l) => l.jersey)).toContain('51');
    expect(before.players.map((l) => l.jersey)).not.toContain('51');
    // The others were left alone.
    expect(reread.filter((g) => g.contestId !== id)).toEqual(first.filter((g) => g.contestId !== id));

    // A box score that can no longer be read keeps the stored one, with a warning.
    writeFileSync(boxFile, '{"status":500}');
    row.columns[0].value = `${row.columns[0].value ?? ''}Z`;
    writeFileSync(tableFile, JSON.stringify(table));
    const failed = paloAlto(await build(fixtures, out, '2026-10-25T00:00:00.000Z'));
    expect(failed.games!.find((g) => g.contestId === id)).toEqual(after);
    expect(failed.warnings.some((w) => w.startsWith(`box score ${id} not read`) && w.endsWith('the previous one is kept'))).toBe(true);

    // A per-game table answering "No data" for a team with season stats keeps every box score.
    writeFileSync(tableFile, '{"status":400,"message":"No data was found for this request.","data":null}');
    const emptied = paloAlto(await build(fixtures, out, '2026-10-25T01:00:00.000Z'));
    expect(emptied.games).toEqual(failed.games);
    expect(emptied.warnings).toContain('box scores: per-game table not read (the per-game table lists no game); the previous box scores are kept');
    rmSync(dir, { recursive: true, force: true });
  });

  it('reads a box score an older reader read again though its row has not moved, so many a run', async () => {
    const roster = readRosterCapture().teams.find((t) => t.slug === 'palo-alto')!.players;
    const rows = parseGameRows(readCapture('game-stats-palo-alto.json'));
    const src = (left: number): BoxScoreSource => ({ client: null as never, fixtures: FIXTURE_DIR, capture: null, all: false, outdated: { left }, prefix: '' });
    const read = (from: BoxScoreSource, stored: BoxScore[]) => readBoxScores(from, 'palo-alto', PALO_ALTO, rows, new Set(PALO_ALTO_BOXES), roster, stored, []);
    const { games } = await read(src(0), []);
    expect(games.map((g) => g.reader)).toEqual([BOX_SCORE_READER, BOX_SCORE_READER, BOX_SCORE_READER]);
    expect((await read(src(9), games)).read, 'read by this reader').toBe(0);

    // Stored by the first reader, which wrote no version and here read no player's stats.
    const older = games.map((g): BoxScore => ({ ...g, reader: undefined, tracked: { field: [], goalkeeping: [] }, players: g.players.map((p) => ({ ...p, field: null, goalkeeping: null })) }));
    expect(older.every(isOutdated)).toBe(true);
    const two = src(2);
    const first = await read(two, older);
    expect([first.read, two.outdated.left]).toEqual([2, 0]);
    expect(first.games.filter(isOutdated)).toHaveLength(1);
    const next = await read(src(2), first.games);
    expect(next.read).toBe(1);
    expect(next.games).toEqual(games);
  });

  it('reads the box score of a contest that is no game, which no snapshot lists, and keeps the team’s last read without it', async () => {
    const dir = tmp();
    const fixtures = path.join(dir, 'fixtures');
    cpSync(FIXTURE_DIR, fixtures, { recursive: true });
    const out = path.join(dir, 'player-stats.json');
    const args = ['--fixtures', fixtures, '--leagues', 'scval', '--out', out, '--snapshot', path.join(dir, 'none.json'), '--fetched-at', '2026-10-24T21:00:00.000Z'];
    const [scrimmage] = PALO_ALTO_BOXES;
    const uncounted = UNCOUNTED_CONTESTS as Set<string>;
    const read = () => paloAlto(PlayerStatsFileSchema.parse(JSON.parse(readFileSync(out, 'utf8')) as unknown));
    uncounted.add(scrimmage);
    try {
      await runMain(main, args);
      expect(read().games!.map((g) => g.contestId)).toEqual([scrimmage]);
      writeFileSync(path.join(fixtures, `box-palo-alto-${scrimmage}.json`), '{"status":500}');
      const res = await runMain(main, [...args, '--all-box-scores']);
      expect(res.output).toContain(`box score ${scrimmage} not read: its contest is no game`);
      expect(read()).toMatchObject({ status: 'carried-forward', games: [{ contestId: scrimmage }] });
    } finally {
      uncounted.delete(scrimmage);
      rmSync(dir, { recursive: true, force: true });
    }
  });

  it('keeps the last read of a team whole when a box score the corrections list may be older than the season totals read', async () => {
    const dir = tmp();
    const fixtures = path.join(dir, 'fixtures');
    cpSync(FIXTURE_DIR, fixtures, { recursive: true });
    const out = path.join(dir, 'player-stats.json');
    const first = paloAlto(await build(fixtures, out, '2026-10-24T21:00:00.000Z'));
    const [wrong, copyOf] = first.games!;
    const fixes = BOX_SCORE_FIXES as BoxScoreFix[];
    fixes.push({ team: 'palo-alto', contestId: wrong.contestId, rowKey: wrong.rowKey, copyOf: copyOf.contestId, why: 'It is the other game’s' });
    /** The next run, with the file `name` holding `body`: what it printed, and Palo Alto as it wrote it. */
    const runOver = async (name: string, body: string, ...extra: string[]) => {
      const at = path.join(fixtures, name);
      const captured = readFileSync(at, 'utf8');
      writeFileSync(at, body);
      const res = await runMain(main, ['--fixtures', fixtures, '--leagues', 'scval', '--out', out, '--fetched-at', '2026-10-25T00:00:00.000Z', ...extra]);
      writeFileSync(at, captured);
      return { ...res, team: paloAlto(PlayerStatsFileSchema.parse(JSON.parse(readFileSync(out, 'utf8')) as unknown)) };
    };
    const whole = { status: 'carried-forward', players: first.players, totals: first.totals, games: first.games, fetchedAt: first.fetchedAt };
    const boxFile = `box-palo-alto-${wrong.contestId}.json`;
    try {
      const noTable = await runOver('game-stats-palo-alto.json', '{"status":500}');
      expect([noTable.status, noTable.output]).toEqual([1, expect.stringContaining(`box score ${wrong.contestId} may be older than the season totals`)]);
      expect(noTable.team).toMatchObject(whole);

      // Its own read failing is no matter while its row in the table is the one it was read against.
      const sameRow = await runOver(boxFile, '{"status":500}', '--all-box-scores');
      expect([sameRow.status, sameRow.team.status]).toEqual([0, 'ok']);

      // The row has moved: the coach may have corrected the game, and the totals with it.
      const tableFile = path.join(fixtures, 'game-stats-palo-alto.json');
      const table = JSON.parse(readFileSync(tableFile, 'utf8')) as { data: { groups: Array<{ subgroups: Array<{ stats: { rows: Array<{ columns: Array<{ value: string | null; href?: string | null }> }> } }> }> } };
      table.data.groups[0].subgroups[0].stats.rows.find((r) => r.columns[1].href?.includes(wrong.contestId))!.columns[0].value += 'Z';
      writeFileSync(tableFile, JSON.stringify(table));
      const moved = await runOver(boxFile, '{"status":500}');
      expect([moved.status, moved.team]).toEqual([1, expect.objectContaining({ ...whole, players: sameRow.team.players, games: sameRow.team.games, fetchedAt: sameRow.team.fetchedAt })]);
    } finally {
      fixes.pop();
      rmSync(dir, { recursive: true, force: true });
    }
  });

  it('keeps the last read of a team whole when a box score of a game MaxPreps lists twice cannot be read', async () => {
    const dir = tmp();
    const fixtures = path.join(dir, 'fixtures');
    cpSync(FIXTURE_DIR, fixtures, { recursive: true });
    const out = path.join(dir, 'player-stats.json');
    const first = paloAlto(await build(fixtures, out, '2026-10-24T21:00:00.000Z'));
    // The ledger comes to call one of Palo Alto's three finals a second row of another.
    const [kept, second] = PALO_ALTO_BOXES;
    const duplicates = LEDGER_VIEW.duplicates as Record<string, string>;
    duplicates[second] = kept;
    try {
      for (const id of [kept, second]) {
        const boxFile = path.join(fixtures, `box-palo-alto-${id}.json`);
        const body = readFileSync(boxFile, 'utf8');
        writeFileSync(boxFile, '{"status":500}');
        const res = await runMain(main, ['--fixtures', fixtures, '--leagues', 'scval', '--out', out, '--fetched-at', '2026-10-25T00:00:00.000Z', '--all-box-scores']);
        expect(res.output).toContain(`box score ${id} not read: MaxPreps lists its game twice`);
        const failed = paloAlto(PlayerStatsFileSchema.parse(JSON.parse(readFileSync(out, 'utf8')) as unknown));
        expect(failed).toMatchObject({ status: 'carried-forward', players: first.players, totals: first.totals, games: first.games, fetchedAt: first.fetchedAt });
        writeFileSync(boxFile, body);
      }
      // Nor when the per-game table is not: whether the totals still count the second row is not known then.
      const tableFile = path.join(fixtures, 'game-stats-palo-alto.json');
      const table = readFileSync(tableFile, 'utf8');
      writeFileSync(tableFile, '{"status":500}');
      const res = await runMain(main, ['--fixtures', fixtures, '--leagues', 'scval', '--out', out, '--fetched-at', '2026-10-25T00:00:00.000Z']);
      expect([res.status, res.output]).toEqual([1, expect.stringContaining(`box score ${second} may be older than the season totals`)]);
      writeFileSync(tableFile, table);
      expect(paloAlto(await build(fixtures, out, '2026-10-25T01:00:00.000Z')).status).toBe('ok');
    } finally {
      delete duplicates[second];
      rmSync(dir, { recursive: true, force: true });
    }
  });
});
