/**
 * The shared refresh job of soccer, basketball and volleyball (update-data-sport.yml) and the three workflows that call
 * it. The job's steps run here with their own shell, in a scratch repository where `pnpm`, `date +%u` and the repo's
 * scripts are stand-ins; the callers are held to the inputs and permissions the job declares.
 */
import { existsSync } from 'node:fs';
import path from 'node:path';

import { describe, expect, it } from 'vitest';

import { REPO } from '../../support/helpers';
import { commitAll, fakeCommands, git, gitInit, put, runShell, scratchDir } from '../../support/shell';
import { CALLERS, SHARED_JOB } from '../../support/sport-refreshes';
import { cronLines, runBlock, stepBody, stepNames, withOf } from '../../support/workflow';

describe('the shared sport refresh job (update-data-sport.yml)', () => {
  it('is only ever called: no trigger of its own, and no concurrency group (its caller holds it)', () => {
    expect(SHARED_JOB).toMatch(/^on:\n {2}workflow_call:\n {4}inputs:$/m);
    expect(SHARED_JOB).not.toMatch(/^ {2}(schedule|workflow_dispatch|push|pull_request):/m);
    // A second group here would queue the job behind the very run that called it.
    expect(SHARED_JOB).not.toMatch(/^\s*concurrency:/m);
  });

  it('builds the caller’s sport for the whole job', () => {
    expect(SHARED_JOB).toMatch(/^ {4}env:\n {6}SCVAL_SPORT: \$\{\{ inputs\.sport \}\}$/m);
  });

  it('names no sport: every data file is under "$dir" (data/$SCVAL_SPORT) or is the registry’s', () => {
    const steps = SHARED_JOB.slice(SHARED_JOB.indexOf('    steps:\n'));
    const code = steps.split('\n').filter((l) => !l.trim().startsWith('#')).join('\n');
    expect(code).not.toMatch(/\b(soccer|basketball|volleyball|field-hockey)\b/);
    // The only literal data paths left are the registry's curation file, which the Push step compares.
    const paths = [...code.matchAll(/\bdata\/[\w./-]+\.json/g)].map((m) => m[0]);
    for (const p of paths) expect(['data/player-identity.json', 'data/players.json'], p).toContain(p);
    // Every step that names a file under "$dir" sets it, and to the job's sport: what `sharedJob` writes in.
    const using = stepNames(SHARED_JOB).filter((name) => runBlock(stepBody(SHARED_JOB, name)).includes('$dir'));
    expect(using).toEqual(['Commit the data that changed', 'Push']);
    for (const step of using) expect(runBlock(stepBody(SHARED_JOB, step))).toContain('dir="data/$SCVAL_SPORT"\n');
  });

  it('passes every input through env, never interpolated into a script', () => {
    const names = stepNames(SHARED_JOB);
    expect(names.length).toBeGreaterThan(10);
    for (const name of names) expect(runBlock(stepBody(SHARED_JOB, name)), name).not.toContain('inputs.');
    expect(stepBody(SHARED_JOB, 'Fetch data')).toContain("FORCE: ${{ inputs.force && '1' || '' }}");
  });

  /**
   * A scratch repository holding the sport's committed files, in which a step's own shell runs: `pnpm`, `date +%u` and
   * the repo's scripts are stand-ins that log how they were called.
   */
  function scratch(sport: string, files: Record<string, unknown> = {}) {
    const dir = scratchDir();
    const temp = scratchDir();
    const write = (file: string, value: unknown) => put(dir, file, `${JSON.stringify(value)}\n`);
    // Each call is one line, its arguments apart (a tab between them): two flags are never mistaken for one argument
    // holding both. FAIL_ON names a call that fails, with FAIL_CODE.
    const log = (name: string) => `{ printf '%s' ${name}; [ "$#" -eq 0 ] || printf '\\t%s' "$@"; echo; } >> "$CALLS"`;
    const bin = fakeCommands(path.join(temp, 'bin'), {
      pnpm: `${log('pnpm')}\nif [ "$*" = "\${FAIL_ON:-}" ]; then exit "\${FAIL_CODE:-1}"; fi`,
      // `date +%u` is the roster gate's day of the week; anything else is the real date.
      date: 'if [ "$*" = "+%u" ]; then echo "$FAKE_DOW"; else /bin/date "$@"; fi',
    });
    fakeCommands(path.join(dir, 'scripts', 'refresh'), {
      'refresh-player-registry.sh': `if [ "\${1:-}" = "--files" ]; then echo "data/players.json"; else ${log('registry')}; fi`,
      'restore-refused-files.sh': log('refresh-test'),
      'held-back-issues.sh': log('held-back'),
    });
    write('data/players.json', { v: 1 });
    for (const [file, value] of Object.entries(files)) write(`data/${sport}/${file}`, value);
    gitInit(dir);
    commitAll(dir, 'init');
    const runScript = (script: string, env: Record<string, string>) => {
      const r = runShell(script, { cwd: dir, bin, env: { RUNNER_TEMP: temp, SCVAL_SPORT: sport, ...env } });
      return { code: r.status, log: `${r.stdout}${r.stderr}`, calls: r.calls.map((line) => line.split('\t')), output: r.outputs };
    };
    const run = (step: string, env: Record<string, string>) => {
      const script = runBlock(stepBody(SHARED_JOB, step));
      expect(script, step).not.toBe('');
      return runScript(script, env);
    };
    return { git: (...args: string[]) => git(dir, ...args), write, run, runScript };
  }

  /** The calls a step is expected to make, each as its command and arguments. */
  const argv = (...calls: string[]) => calls.map((c) => c.split(' '));

  it('binds each step’s env to the input it is named for', () => {
    // The steps below are run with their env set by hand; this holds the env to the caller's inputs.
    const bound = (step: string, line: string) => expect(stepBody(SHARED_JOB, step), `${step}: ${line}`).toContain(`          ${line}\n`);
    bound('Fetch data', 'FETCH_ARGS: ${{ inputs.fetch_args }}');
    bound('Fetch JV games', 'JV_ARGS: ${{ inputs.jv_args }}');
    bound('Fetch rosters', 'ROSTERS_CRON: ${{ inputs.rosters_cron }}');
    bound('Fetch rosters', 'EVENT: ${{ github.event_name }}');
    bound('Fetch rosters', 'SCHEDULE: ${{ github.event.schedule }}');
    bound('Fetch rosters', 'FRESHMAN_LEVEL: ${{ inputs.freshman }}');
    bound('Commit the data that changed', 'FRESHMAN_LEVEL: ${{ inputs.freshman }}');
    bound('Held-back issues', 'FRESHMAN_LEVEL: ${{ inputs.freshman }}');
    for (const step of ['Fetch data', 'Fetch player stats', 'Fetch JV games', 'Fetch freshman games']) bound(step, "FORCE: ${{ inputs.force && '1' || '' }}");
  });

  it('Fetch data: the caller’s flags, split on spaces, then the manual force', () => {
    const s = scratch('soccer');
    expect(s.run('Fetch data', { FETCH_ARGS: '--no-vnn', FORCE: '' }).calls).toEqual(argv('pnpm fetch-data --no-vnn'));
    expect(s.run('Fetch data', { FETCH_ARGS: '--no-sblive --no-vnn --no-cifss', FORCE: '1' }).calls).toEqual(argv('pnpm fetch-data --no-sblive --no-vnn --no-cifss --force'));
    // No flag at all is an empty array, which `set -u` must not trip on.
    const bare = s.run('Fetch data', { FETCH_ARGS: '', FORCE: '' });
    expect(bare.code, bare.log).toBe(0);
    expect(bare.calls).toEqual(argv('pnpm fetch-data'));
  });

  it('Fetch JV games and Fetch freshman games: the same, the freshman level only where the sport has it', () => {
    const s = scratch('volleyball');
    expect(s.run('Fetch JV games', { JV_ARGS: '--no-sblive', FORCE: '' }).calls).toEqual(argv('pnpm fetch-jv --no-sblive'));
    expect(s.run('Fetch JV games', { JV_ARGS: '', FORCE: '1' }).calls).toEqual(argv('pnpm fetch-jv --force'));
    expect(s.run('Fetch freshman games', { FORCE: '' }).calls).toEqual(argv('pnpm fetch-jv --level freshman'));
    const freshman = stepBody(SHARED_JOB, 'Fetch freshman games');
    expect(freshman).toContain('        if: inputs.freshman\n');
    expect(freshman).toContain('continue-on-error: true');
  });

  it('Fetch rosters: a scheduled run reads them only on the caller’s Monday morning cron; any other run always', () => {
    // Owner decision, 2026-11-13: one scheduled run a week reads the roster pages; a manual run always does.
    const s = scratch('soccer');
    const morning = '30 14 * 1-3,11-12 *';
    const both = argv('pnpm fetch-rosters', 'pnpm fetch-rosters --level jv');
    // The scheduled run reads them inside the season window only.
    const inSeason = argv('pnpm fetch-rosters --in-season', 'pnpm fetch-rosters --level jv --in-season');
    const monday = s.run('Fetch rosters', { EVENT: 'schedule', SCHEDULE: morning, ROSTERS_CRON: morning, FAKE_DOW: '1' });
    expect(monday.calls).toEqual(inSeason);
    expect(monday.output.fetched).toBe('true');
    // The morning cron on another day, and the evening cron on a Monday: skipped, and green.
    const tuesday = s.run('Fetch rosters', { EVENT: 'schedule', SCHEDULE: morning, ROSTERS_CRON: morning, FAKE_DOW: '2' });
    expect([tuesday.code, tuesday.calls, tuesday.output.fetched]).toEqual([0, [], undefined]);
    const evening = s.run('Fetch rosters', { EVENT: 'schedule', SCHEDULE: '30 5 * 1-3,11-12 *', ROSTERS_CRON: morning, FAKE_DOW: '1' });
    expect([evening.code, evening.calls]).toEqual([0, []]);
    // A manual run, and every run of a refresh that names no cron (volleyball's, weekly itself).
    expect(s.run('Fetch rosters', { EVENT: 'workflow_dispatch', SCHEDULE: '', ROSTERS_CRON: morning, FAKE_DOW: '3' }).calls).toEqual(both);
    expect(s.run('Fetch rosters', { EVENT: 'schedule', SCHEDULE: '20 14 * 8-11 6', ROSTERS_CRON: '', FAKE_DOW: '6' }).calls).toEqual(inSeason);
    // A varsity read that fails does not cost the JV read: both are tried, the step fails, and nothing says "fetched".
    const failed = s.run('Fetch rosters', { EVENT: 'workflow_dispatch', SCHEDULE: '', ROSTERS_CRON: morning, FAKE_DOW: '3', FAIL_ON: 'fetch-rosters' });
    expect([failed.code, failed.calls, failed.output.fetched]).toEqual([1, both, undefined]);
    // A sport with a freshman level reads its freshman roster pages too, after the other two.
    const all = argv('pnpm fetch-rosters', 'pnpm fetch-rosters --level jv', 'pnpm fetch-rosters --level freshman');
    expect(s.run('Fetch rosters', { EVENT: 'workflow_dispatch', SCHEDULE: '', ROSTERS_CRON: morning, FAKE_DOW: '3', FRESHMAN_LEVEL: 'true' }).calls).toEqual(all);
    expect(s.run('Fetch rosters', { EVENT: 'workflow_dispatch', SCHEDULE: '', ROSTERS_CRON: morning, FAKE_DOW: '3', FRESHMAN_LEVEL: 'false' }).calls).toEqual(both);
  });

  it('Fetch rosters: a scheduled run keeps the season window at every level, and one that finds it closed did not read every page', () => {
    // "fetched" lets the Held-back issues step close the rosters' issue: a run that read nothing must not.
    const s = scratch('soccer');
    const morning = '30 14 * 1-3,11-12 *';
    const every = argv('pnpm fetch-rosters --in-season', 'pnpm fetch-rosters --level jv --in-season', 'pnpm fetch-rosters --level freshman --in-season');
    const scheduled = { EVENT: 'schedule', SCHEDULE: morning, ROSTERS_CRON: morning, FAKE_DOW: '1', FRESHMAN_LEVEL: 'true' };
    const open = s.run('Fetch rosters', scheduled);
    expect([open.code, open.calls, open.output.fetched]).toEqual([0, every, 'true']);
    // What scripts/refresh/fetch-rosters.ts exits with outside the window: green, and no level is read.
    const closed = s.run('Fetch rosters', { ...scheduled, FAIL_ON: 'fetch-rosters --in-season', FAIL_CODE: '3' });
    expect([closed.code, closed.calls, closed.output.fetched]).toEqual([0, every.slice(0, 1), undefined]);
  });

  it('Test and Held-back issues: the sport, then the refresh gate and the groups the sport has', () => {
    const s = scratch('basketball');
    const test = /^\s*run: (.+)$/m.exec(stepBody(SHARED_JOB, 'Test'))?.[1] ?? '';
    expect(s.runScript(test, {}).calls).toEqual(argv('refresh-test basketball tests/refresh'));
    expect(s.run('Held-back issues', { FRESHMAN_LEVEL: 'true' }).calls).toEqual(argv('held-back basketball stats jv freshman rosters'));
    expect(s.run('Held-back issues', { FRESHMAN_LEVEL: 'false' }).calls).toEqual(argv('held-back basketball stats jv rosters'));
  });

  describe('Commit the data that changed', () => {
    const base = {
      'snapshot.json': { games: [] },
      'snapshot.meta.json': { contentHash: 'a', today: '2026-12-05', counts: { games: 3, finals: 1 } },
      'player-stats.json': { counts: { players: 5 } },
      'jv.json': { counts: { games: 2, finals: 1 } },
      'rosters.json': { v: 1 },
      'jv-rosters.json': { v: 1 },
    };
    const committed = (s: ReturnType<typeof scratch>) => s.git('show', '--name-only', '--format=%s', 'HEAD').split('\n').filter(Boolean);

    it('a sport with no freshman level: commits the snapshot and the JV games that changed, under its own name', () => {
      const s = scratch('volleyball', base);
      s.write('data/volleyball/snapshot.meta.json', { contentHash: 'b', today: '2026-12-05', counts: { games: 4, finals: 2 } });
      s.write('data/volleyball/snapshot.json', { games: [1] });
      s.write('data/volleyball/claims.json', { claims: [] });
      s.write('data/volleyball/jv.json', { counts: { games: 6, finals: 3 } });
      const r = s.run('Commit the data that changed', { REGISTRY_SETTLED: 'true', FRESHMAN_LEVEL: 'false' });
      expect(r.code, r.log).toBe(0);
      expect(r.output).toEqual({ snapshot: 'true', stats: 'false', jv: 'true', freshman: 'false', rosters: 'false', changed: 'true' });
      const [subject, ...files] = committed(s);
      expect(subject).toMatch(/^data: refresh volleyball \d{4}-\d\d-\d\d · 4 games, 2 finals · 5 players · JV 6 games, 3 final$/);
      expect(files.sort()).toEqual(['data/volleyball/claims.json', 'data/volleyball/jv.json', 'data/volleyball/snapshot.json', 'data/volleyball/snapshot.meta.json']);
    });

    it('a sport with one: counts and commits the freshman games, and drops a snapshot whose content did not change', () => {
      const s = scratch('soccer', { ...base, 'freshman.json': { counts: { games: 1, finals: 0 } } });
      // Only the run timestamp moved: the same contentHash on the same Pacific day.
      s.write('data/soccer/snapshot.json', { games: [], fetchedAt: 'later' });
      s.write('data/soccer/claims.json', { claims: [] });
      s.write('data/soccer/freshman.json', { counts: { games: 4, finals: 2 } });
      const r = s.run('Commit the data that changed', { REGISTRY_SETTLED: 'true', FRESHMAN_LEVEL: 'true' });
      expect(r.code, r.log).toBe(0);
      expect(r.output).toEqual({ snapshot: 'false', stats: 'false', jv: 'false', freshman: 'true', rosters: 'false', changed: 'true' });
      const [subject, ...files] = committed(s);
      expect(subject).toMatch(/· JV 2 games, 1 final · freshman 4 games, 2 final$/);
      expect(files).toEqual(['data/soccer/freshman.json']);
      // The snapshot went back to the committed one, and the new, untracked claims file with it.
      expect(s.git('status', '--porcelain')).toBe('');
    });

    it('commits the rosters with the registry rebuilt from them, and neither when the registry step never settled', () => {
      const changed = () => {
        const s = scratch('basketball', { ...base, 'freshman.json': { counts: { games: 1, finals: 0 } } });
        s.write('data/basketball/rosters.json', { v: 2 });
        s.write('data/players.json', { v: 2 });
        return s;
      };
      const ok = changed();
      const r = ok.run('Commit the data that changed', { REGISTRY_SETTLED: 'true', FRESHMAN_LEVEL: 'true' });
      expect(r.output.rosters, r.log).toBe('true');
      expect(committed(ok).slice(1).sort()).toEqual(['data/basketball/rosters.json', 'data/players.json']);
      // The freshman roster pages are one of the rosters: committed with them, and put back with them.
      const freshman = () => {
        const s = scratch('basketball', { ...base, 'freshman.json': { counts: { games: 1, finals: 0 } }, 'freshman-rosters.json': { v: 1 } });
        s.write('data/basketball/freshman-rosters.json', { v: 2 });
        s.write('data/players.json', { v: 2 });
        return s;
      };
      const fOk = freshman();
      const fr = fOk.run('Commit the data that changed', { REGISTRY_SETTLED: 'true', FRESHMAN_LEVEL: 'true' });
      expect(fr.output.rosters, fr.log).toBe('true');
      expect(committed(fOk).slice(1).sort()).toEqual(['data/basketball/freshman-rosters.json', 'data/players.json']);
      const fFailed = freshman();
      const ff = fFailed.run('Commit the data that changed', { REGISTRY_SETTLED: '', FRESHMAN_LEVEL: 'true' });
      expect(ff.output, ff.log).toMatchObject({ rosters: 'false', changed: 'false', unsettled_rosters: 'true' });
      expect(ff.output.unsettled_stats).toBeUndefined();
      expect(fFailed.git('status', '--porcelain')).toBe('');
      const failed = changed();
      const f = failed.run('Commit the data that changed', { REGISTRY_SETTLED: '', FRESHMAN_LEVEL: 'true' });
      expect(f.code, f.log).toBe(0);
      expect(f.output).toMatchObject({ rosters: 'false', changed: 'false', unsettled_rosters: 'true' });
      expect(committed(failed)[0]).toBe('init');
      expect(failed.git('status', '--porcelain')).toBe('');
    });

    it('commits the registry with stats that changed alone: a stat line can name a player no roster lists', () => {
      // Committed without it, the stats would name a player the registry does not know.
      const changed = () => {
        const s = scratch('basketball', { ...base, 'freshman.json': { counts: { games: 1, finals: 0 } } });
        s.write('data/basketball/player-stats.json', { counts: { players: 6 } });
        s.write('data/players.json', { v: 2 });
        return s;
      };
      const ok = changed();
      const r = ok.run('Commit the data that changed', { REGISTRY_SETTLED: 'true', FRESHMAN_LEVEL: 'true' });
      expect(r.code, r.log).toBe(0);
      expect(r.output).toMatchObject({ stats: 'true', rosters: 'false', changed: 'true' });
      expect(committed(ok).slice(1).sort()).toEqual(['data/basketball/player-stats.json', 'data/players.json']);
      // A registry step its timeout killed: the stats go back with the registry they may have half rebuilt.
      const killed = changed();
      const k = killed.run('Commit the data that changed', { REGISTRY_SETTLED: '', FRESHMAN_LEVEL: 'true' });
      expect(k.code, k.log).toBe(0);
      expect(k.output).toMatchObject({ stats: 'false', rosters: 'false', changed: 'false', unsettled_stats: 'true' });
      expect(k.output.unsettled_rosters).toBeUndefined();
      expect(committed(killed)[0]).toBe('init');
      expect(killed.git('status', '--porcelain')).toBe('');
    });

    it('leaves a registry the stats did not change out of the commit, and takes nothing back from a settled step', () => {
      const s = scratch('basketball', { ...base, 'freshman.json': { counts: { games: 1, finals: 0 } } });
      s.write('data/basketball/player-stats.json', { counts: { players: 5 }, fetchedAt: 'later' });
      const r = s.run('Commit the data that changed', { REGISTRY_SETTLED: 'true', FRESHMAN_LEVEL: 'true' });
      expect(r.code, r.log).toBe(0);
      expect(committed(s).slice(1)).toEqual(['data/basketball/player-stats.json']);
      expect(r.output.unsettled_stats).toBeUndefined();
    });
  });
});

describe.each(CALLERS)('the $sport refresh calls the shared job ($file)', ({ sport, file, own }) => {
  const w = withOf(own);
  const crons = cronLines(own);

  it('for its own sport, with the manual force, and has no step of its own', () => {
    expect(own).toMatch(/^jobs:\n {2}refresh:\n(?: {4}#.*\n)* {4}uses: \.\/\.github\/workflows\/update-data-sport\.yml\n {4}with:$/m);
    expect(own).not.toMatch(/^\s*(steps|runs-on):/m);
    expect(w.sport).toBe(sport);
    expect(file).toBe(`update-data-${sport}.yml`);
    // A scheduled run has no input: the force is the manual run's alone.
    expect(w.force).toBe("${{ github.event_name == 'workflow_dispatch' && inputs.force }}");
    expect(own).toMatch(/^ {2}workflow_dispatch:\n {4}inputs:\n {6}force:\n {8}description: .*\n {8}type: boolean\n {8}default: false$/m);
  });

  it('passes only inputs the shared job declares, and every one it requires', () => {
    const inputs = SHARED_JOB.slice(0, SHARED_JOB.indexOf('\npermissions:'));
    const declared = [...inputs.matchAll(/^ {6}(\w+):$/gm)].map((m) => m[1]);
    expect(declared.length).toBeGreaterThan(0);
    for (const key of Object.keys(w)) expect(declared, key).toContain(key);
    const required = [...inputs.matchAll(/^ {6}(\w+):\n(?: {8}.*\n)*? {8}required: true$/gm)].map((m) => m[1]);
    for (const key of required) expect(Object.keys(w), key).toContain(key);
  });

  it('gives the job the permissions it uses: a called job can be given no more than its caller has', () => {
    const permissions = (text: string) => /^permissions:\n((?: {2}.*\n)+)/m.exec(text)?.[1].split('\n').filter((l) => l.trim() !== '' && !l.trim().startsWith('#')).sort();
    expect(permissions(SHARED_JOB)?.length).toBeGreaterThan(0);
    expect(permissions(own)).toEqual(permissions(SHARED_JOB));
  });

  it('says it has a freshman level exactly when the sport has the file', () => {
    expect(w.freshman === 'true').toBe(existsSync(path.join(REPO, 'data', sport, 'freshman.json')));
  });

  it('names, for the weekly roster read, a cron it runs on (or none, and reads them on every run)', () => {
    expect(crons.length).toBeGreaterThan(0);
    if (w.rosters_cron !== undefined) expect(crons).toContain(w.rosters_cron);
  });
});
