/**
 * Field hockey's refresh (update-data.yml), what it does that no other refresh does: its own Test step puts back a
 * stats or JV file the gate refuses, and its `window` job stops an out-of-season run before anything is installed.
 */
import path from 'node:path';

import { describe, expect, it } from 'vitest';

import { seasonWindowBounds } from '../../../src/catalog/leagues/league-rules';
import { commitAll, fakeCommands, gitInit, put, runShell, scratchDir, textOf } from '../../support/shell';
import { cronLines, readWorkflow, runBlock, stepBody } from '../../support/workflow';

const update = readWorkflow('update-data.yml');

/**
 * The field hockey Test step runs after the stats and JV steps, which are allowed to fail; a file of theirs the gate
 * refuses must not cost the snapshot commit either. The step's own shell runs here, in a scratch git repo whose
 * `pnpm` fails whenever a data file says "bad".
 */
describe('the field hockey Test step never lets a stats or JV file block the snapshot', () => {
  const script = runBlock(stepBody(update, 'Test'));
  const GATE = 'pnpm exec vitest run tests/refresh';
  const committed = '{"stats":"good"}\n';
  const committedJv = '{"jv":"good"}\n';

  /** The step in a scratch repository that has the committed files, holding what this run's fetch steps wrote. */
  function runStep(files: { stats?: string; snapshot?: string; jv?: string }) {
    const dir = scratchDir();
    const temp = scratchDir();
    const data = (name: string) => path.join('data', 'field-hockey', name);
    put(dir, data('player-stats.json'), committed);
    put(dir, data('snapshot.json'), '{"snapshot":"good"}\n');
    put(dir, data('jv.json'), committedJv);
    gitInit(dir);
    commitAll(dir, 'init');
    if (files.stats) put(dir, data('player-stats.json'), files.stats);
    if (files.snapshot) put(dir, data('snapshot.json'), files.snapshot);
    if (files.jv) put(dir, data('jv.json'), files.jv);
    // The gate passes unless a data file says "bad"; every call is logged.
    const bin = fakeCommands(path.join(temp, 'bin'), {
      pnpm: 'echo "pnpm $*" >> "$CALLS"\n! grep -q bad data/field-hockey/player-stats.json data/field-hockey/snapshot.json data/field-hockey/jv.json',
    });
    const heldBack = path.join(temp, 'held-back');
    const r = runShell(script, { cwd: dir, bin, env: { RUNNER_TEMP: temp, HELD_BACK_DIR: heldBack } });
    return {
      code: r.status,
      stats: textOf(path.join(dir, data('player-stats.json'))),
      jv: textOf(path.join(dir, data('jv.json'))),
      output: r.output,
      calls: r.calls,
      held: { stats: textOf(path.join(heldBack, 'stats.txt')), jv: textOf(path.join(heldBack, 'jv.txt')) },
    };
  }

  it('passes as it is when the gate passes, keeping the new stats', () => {
    const r = runStep({ stats: '{"stats":"new"}\n' });
    expect(r.code).toBe(0);
    expect(r.stats).toBe('{"stats":"new"}\n');
    expect(r.calls).toEqual([GATE]);
    expect(r.output).toBe('');
    expect(r.held).toEqual({ stats: null, jv: null });
  });

  it('restores the committed stats file and passes when only the new one failed the gate, and says why it was held back', () => {
    const r = runStep({ stats: '{"stats":"bad"}\n' });
    expect(r.code).toBe(0);
    expect(r.stats).toBe(committed);
    expect(r.calls).toEqual([GATE, GATE]);
    expect(r.output).toContain('stats_restored=true');
    // The reason scripts/refresh/held-back-issues.sh files the issue with.
    expect(r.held.stats).toContain('data/field-hockey/player-stats.json');
    expect(r.held.jv).toBeNull();
  });

  it('still fails when the gate fails with the committed stats file restored', () => {
    const r = runStep({ stats: '{"stats":"bad"}\n', snapshot: '{"snapshot":"bad"}\n' });
    expect(r.code).toBe(1);
    expect(r.stats).toBe(committed);
    expect(r.calls).toEqual([GATE, GATE]);
  });

  it('fails at once, restoring nothing, when the stats file did not change', () => {
    const r = runStep({ snapshot: '{"snapshot":"bad"}\n' });
    expect(r.code).toBe(1);
    expect(r.calls).toEqual([GATE]);
    expect(r.output).toBe('');
  });

  it('restores the committed JV file first and passes when only the new one failed the gate', () => {
    const r = runStep({ stats: '{"stats":"new"}\n', jv: '{"jv":"bad"}\n' });
    expect(r.code).toBe(0);
    expect(r.jv).toBe(committedJv);
    expect(r.stats).toBe('{"stats":"new"}\n');
    expect(r.calls).toEqual([GATE, GATE]);
    expect(r.output).toContain('jv_restored=true');
    expect(r.output).not.toContain('stats_restored');
  });

  it('keeps a good new JV file when only the new stats file failed the gate', () => {
    const r = runStep({ stats: '{"stats":"bad"}\n', jv: '{"jv":"new"}\n' });
    expect(r.code).toBe(0);
    expect(r.jv).toBe('{"jv":"new"}\n');
    expect(r.stats).toBe(committed);
    expect(r.calls).toEqual([GATE, GATE, GATE]);
    expect(r.output).toContain('stats_restored=true');
    expect(r.output).not.toContain('jv_restored');
  });

  it('restores both files when neither alone is enough', () => {
    const r = runStep({ stats: '{"stats":"bad"}\n', jv: '{"jv":"bad"}\n' });
    expect(r.code).toBe(0);
    expect(r.jv).toBe(committedJv);
    expect(r.stats).toBe(committed);
    expect(r.calls).toEqual([GATE, GATE, GATE, GATE]);
    expect(r.output).toContain('jv_restored=true');
    expect(r.output).toContain('stats_restored=true');
  });

  it('fails when restoring the JV file was not enough and the stats file did not change', () => {
    const r = runStep({ jv: '{"jv":"new"}\n', snapshot: '{"snapshot":"bad"}\n' });
    expect(r.code).toBe(1);
    expect(r.jv).toBe(committedJv);
    expect(r.calls).toEqual([GATE, GATE]);
  });
});

describe('the field hockey refresh stops at the season window, before it installs anything', () => {
  // A fire outside the window costs no checkout, install or test run. The `window` job has none of the repo's code,
  // so it carries the two dates itself; this holds them to the sections' windows the scripts' own guard reads.
  // The job's only step, so its body ends where the next job starts.
  const gate = stepBody(update, 'Season window').split('\n  refresh:\n')[0];
  const script = runBlock(gate);
  const { start, end } = seasonWindowBounds();
  /** The day `n` days after `day` (YYYY-MM-DD). */
  const shift = (day: string, n: number) => new Date(Date.parse(`${day}T12:00:00Z`) + n * 86_400_000).toISOString().slice(0, 10);

  /** What the gate writes to GITHUB_OUTPUT on a given Pacific day (a `date` that prints it). */
  function runGate(today: string, force = ''): string {
    const r = runShell(script, {
      bin: fakeCommands(scratchDir(), { date: `echo ${today}` }),
      env: { SEASON_START: /SEASON_START: '([^']+)'/.exec(gate)![1], SEASON_END: /SEASON_END: '([^']+)'/.exec(gate)![1], FORCE: force },
    });
    expect(r.status, r.stderr).toBe(0);
    return r.output;
  }

  it('carries the sections’ own window, start and end', () => {
    expect(gate).toContain(`SEASON_START: '${start}'`);
    expect(gate).toContain(`SEASON_END: '${end}'`);
    expect(gate).toContain('TZ=America/Los_Angeles date +%F');
  });

  it('is in season on the window’s two ends and out of season the day before and the day after', () => {
    expect(runGate(start)).toBe('in_season=true');
    expect(runGate(end)).toBe('in_season=true');
    expect(runGate(shift(start, -1))).toBe('in_season=false');
    expect(runGate(shift(end, 1))).toBe('in_season=false');
  });

  it('runs out of season only when a manual run forces it', () => {
    expect(runGate(shift(end, 7), '1')).toBe('in_season=true');
    expect(runGate(shift(end, 7))).toBe('in_season=false');
  });

  it('the refresh job, checkout included, runs only when the window job says so', () => {
    expect(update).toMatch(/\n {2}refresh:\n {4}needs: window\n {4}if: needs\.window\.outputs\.in_season == 'true'\n/);
    expect(update).toMatch(/\n {2}window:\n[\s\S]*?\n {6}in_season: \$\{\{ steps\.check\.outputs\.in_season \}\}\n/);
    const windowJob = update.slice(update.indexOf('\n  window:\n'), update.indexOf('\n  refresh:\n'));
    expect(windowJob).not.toMatch(/uses: |pnpm/);
  });

  it('is scheduled in every month the window reaches', () => {
    // The cron's month field is the workflow's own copy of the window too: a window moved past it never fires there.
    const months = new Set<number>();
    for (const cron of cronLines(update)) {
      for (const part of cron.split(' ')[3].split(',')) {
        const [from, to = from] = part === '*' ? [1, 12] : part.split('-').map(Number);
        for (let m = from; m <= to; m++) months.add(m);
      }
    }
    expect(months.size).toBeGreaterThan(0);
    for (let m = Number(start.slice(5, 7)); m <= Number(end.slice(5, 7)); m++) expect(months, `month ${m}`).toContain(m);
  });
});
