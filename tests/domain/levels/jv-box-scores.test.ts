/**
 * JV box scores: scripts/refresh/fetch-jv.ts reading each school's per-game JV stats table and box scores (the varsity
 * reader, src/ingest/team-files/box-scores.ts, with the JV season id) offline over Monta Vista's captures in
 * tests/fixtures/jv-stats (README there), and the JV file's schema for them. The script's `main` runs in this process
 * (tests/support/run-main.ts); its run as a CLI is tests/store/levels/jv.test.ts's.
 *
 * What the committed file's box scores must hold, and the JV game page's Game stats section over them, is
 * tests/refresh/jv-box-scores.test.ts's.
 */

import { copyFileSync, mkdtempSync, readFileSync, readdirSync, writeFileSync } from 'node:fs';
import { tmpdir } from 'node:os';
import path from 'node:path';

import { beforeAll, describe, expect, it } from 'vitest';

import { JvFileSchema, JvTeamSchema, type JvFile } from '../../../src/domain/levels/level-file-schema';
import { main } from '../../../scripts/refresh/fetch-jv';
import { REPO } from '../../support/helpers';
import { runMain } from '../../support/run-main';

const FIXTURES = path.join(REPO, 'tests', 'fixtures', 'jv-stats');
const fetchedAt = '2026-11-27T12:00:00.000Z';

const run = (fixtures: string, out: string) =>
  runMain(main, ['--fixtures', fixtures, '--leagues', 'scval', '--no-sblive', '--out', out, '--fetched-at', fetchedAt]);
const team = (file: JvFile) => file.teams.find((t) => t.slug === 'monta-vista')!;
const read = (out: string) => JvFileSchema.parse(JSON.parse(readFileSync(out, 'utf8')));

/** The file the script builds from the captures: what the run printed, the file as written, and parsed. */
let builtRun: Awaited<ReturnType<typeof run>>;
let builtText: string;
let built: JvFile;

beforeAll(async () => {
  const out = path.join(mkdtempSync(path.join(tmpdir(), 'scvalfh-jv-box-')), 'jv.json');
  builtRun = await run(FIXTURES, out);
  builtText = readFileSync(out, 'utf8');
  built = read(out);
});

describe('scripts/refresh/fetch-jv.ts JV box scores, offline over Monta Vista’s captures', () => {
  const boxFiles = readdirSync(FIXTURES).filter((f) => f.startsWith('jv-box-monta-vista-'));

  it('reads the per-game table and every captured box score, joined to the rosters on the career id', () => {
    // The other SCVAL schools have no capture, so their feeds fail and the run exits 1; Monta Vista is read.
    expect(builtRun.status, builtRun.output).toBe(1);
    const mv = team(built);
    expect(mv.maxpreps.status).toBe('ok');
    expect(mv.stats?.status).toBe('ok');
    expect(mv.stats?.rowCount).toBeGreaterThanOrEqual(boxFiles.length);
    // Offline, a game with no box capture is simply not read: neither kept nor unread.
    expect(mv.boxScores?.map((b) => `jv-box-monta-vista-${b.contestId}.json`).sort()).toEqual([...boxFiles].sort());
    expect(mv.unreadBoxScores).toBeUndefined();
    for (const box of mv.boxScores ?? []) {
      expect(box.players.length).toBeGreaterThan(0);
      // Every line is a roster's full name or the stats sheet's short form ("G. Mathew").
      for (const p of box.players) expect(p.name).toMatch(/\S/);
    }
    // Every box score is for one of the school's MaxPreps JV finals in the same file.
    const finals = new Set(built.games.filter((g) => g.status === 'final').map((g) => g.contestId));
    for (const box of mv.boxScores ?? []) expect(finals.has(box.contestId)).toBe(true);
    expect(builtRun.stdout).toMatch(/monta-vista .* · 2 box scores/);
  });

  it('keeps the previous box scores when the table is missing or cannot be read', async () => {
    const out = path.join(mkdtempSync(path.join(tmpdir(), 'scvalfh-jv-box-')), 'jv.json');
    writeFileSync(out, builtText);
    const first = team(built);

    // No per-game capture: the school keeps what the previous file had, as it had it.
    const noTable = mkdtempSync(path.join(tmpdir(), 'scvalfh-jv-box-fx-'));
    copyFileSync(path.join(FIXTURES, 'jv-sched-monta-vista.json'), path.join(noTable, 'jv-sched-monta-vista.json'));
    await run(noTable, out);
    expect(team(read(out)).boxScores).toEqual(first.boxScores);
    expect(team(read(out)).stats).toEqual(first.stats);

    // A table that does not parse: carried forward, box scores kept.
    const broken = mkdtempSync(path.join(tmpdir(), 'scvalfh-jv-box-fx-'));
    copyFileSync(path.join(FIXTURES, 'jv-sched-monta-vista.json'), path.join(broken, 'jv-sched-monta-vista.json'));
    writeFileSync(path.join(broken, 'jv-game-stats-monta-vista.json'), '{"status":200,"data":{"teamId":"x"}}');
    const r = await run(broken, out);
    expect(r.output).toMatch(/WARN monta-vista JV stats:/);
    const after = team(read(out));
    expect(after.stats?.status).toBe('carried-forward');
    expect(after.stats?.fetchedAt).toBe(first.stats?.fetchedAt);
    expect(after.boxScores).toEqual(first.boxScores);
  });

  it('takes a table that lists no game for a blip only while the school still has a game with a box score', async () => {
    const out = path.join(mkdtempSync(path.join(tmpdir(), 'scvalfh-jv-box-')), 'jv.json');
    writeFileSync(out, builtText);
    const [moved, kept] = team(built).boxScores!.map((b) => b.contestId);

    // What MaxPreps answers when it has no JV stats for the school, over a schedule it took the contests in `gone` off.
    const noStats = mkdtempSync(path.join(tmpdir(), 'scvalfh-jv-box-fx-'));
    writeFileSync(path.join(noStats, 'jv-game-stats-monta-vista.json'), '{"status":400,"message":"No data was found","data":null}');
    const runWithout = async (gone: string[]) => {
      const schedule = JSON.parse(readFileSync(path.join(FIXTURES, 'jv-sched-monta-vista.json'), 'utf8')) as {
        data: { contest: { contestId: string }; calculatedFields: { contestState: number } }[];
      };
      for (const row of schedule.data) if (gone.includes(row.contest.contestId)) row.calculatedFields.contestState = 1; // deleted
      writeFileSync(path.join(noStats, 'jv-sched-monta-vista.json'), JSON.stringify(schedule));
      await run(noStats, out);
      return team(read(out));
    };

    const blip = await runWithout([]);
    expect(blip.stats?.status).toBe('carried-forward');
    expect(blip.boxScores).toEqual(team(built).boxScores);

    // MaxPreps moved a game to another level: its box score goes, and the other one is still not wiped.
    const one = await runWithout([moved]);
    expect(one.stats?.status).toBe('carried-forward');
    expect(one.boxScores?.map((b) => b.contestId)).toEqual([kept]);

    const none = await runWithout([moved, kept]);
    expect(none.stats).toEqual({ status: 'ok', rowCount: 0, fetchedAt, error: null });
    expect(none.boxScores).toBeUndefined();
  });
});

describe('the JV file’s box scores', () => {
  const box = { contestId: 'c1', rowKey: 'abcd1234', tracked: { field: [], goalkeeping: [] }, players: [{ name: 'A. Player', jersey: '1', field: {}, goalkeeping: null }], warnings: [] };
  const stats = { status: 'ok' as const, rowCount: 1, fetchedAt, error: null };

  it('needs a stats read, one box score per contest, and no contest both kept and unread', () => {
    const strip = { ...team(built), stats: undefined, boxScores: undefined, unreadBoxScores: undefined };
    expect(JvTeamSchema.safeParse({ ...strip, stats, boxScores: [box] }).success).toBe(true);
    expect(JvTeamSchema.safeParse({ ...strip, boxScores: [box] }).success).toBe(false);
    expect(JvTeamSchema.safeParse({ ...strip, stats, boxScores: [box, box] }).success).toBe(false);
    expect(JvTeamSchema.safeParse({ ...strip, stats, boxScores: [box], unreadBoxScores: ['c1'] }).success).toBe(false);
  });
});
