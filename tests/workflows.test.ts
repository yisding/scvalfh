/**
 * The GitHub Actions workflows hold their logic in YAML shell, where a reworded step or a moved file fails silently
 * and only on a cron. Two kinds of test here: a step's own shell, run in a scratch directory with stand-in commands,
 * and a few things every refresh workflow must keep, read from the YAML text and held in a loop over all of them
 * (what its Test step runs, the order and the non-fatal steps, no input interpolated into a script, the files it
 * stages). Wording, cron strings, flags and commit messages are the workflows' own business.
 *
 * Soccer's, basketball's and volleyball's refreshes are one job, update-data-sport.yml, which each of their workflows
 * calls with its own inputs. The loop reads such a refresh as the job it runs: the caller's own text, then the
 * shared job with the caller's sport written in (`sharedJob`). The shared job's own steps are run further down.
 */

import { spawnSync } from 'node:child_process';
import { mkdirSync, mkdtempSync, readFileSync, rmSync, writeFileSync, existsSync } from 'node:fs';
import { tmpdir } from 'node:os';
import path from 'node:path';

import { describe, expect, it } from 'vitest';

import { FESTIVAL_EVENTS, getFestival, type FestivalEventId, type FestivalSlot } from '../lib/festival/festival';
import { festivalCrons } from '../lib/festival/festival-crons';
import { lastUpdatedUrl } from '../lib/sources/tourneymachine';

import { seasonWindowBounds } from '../lib/leagues';
import { REPO } from './helpers';

const read = (name: string) => readFileSync(path.join(REPO, '.github', 'workflows', name), 'utf8');

/** A sport's refresh: the workflow that rewrites data/<sport>/. The festival's and Shooting Star's are further down. */
interface Refresh {
  sport: string;
  file: string;
  yml: string;
}
/** The one job soccer's, basketball's and volleyball's refreshes call (`on: workflow_call`). */
const updateSport = read('update-data-sport.yml');
/** The refreshes that call it, each with its own text: crons, manual input, permissions, concurrency group, inputs. */
const CALLERS = [
  { sport: 'soccer', file: 'update-data-soccer.yml' },
  { sport: 'basketball', file: 'update-data-basketball.yml' },
  { sport: 'volleyball', file: 'update-data-volleyball.yml' },
].map((r) => ({ ...r, own: read(r.file) }));

/** What a caller passes the shared job: the `with:` block of its one job, as written (a quoted value unquoted). */
function withOf(text: string): Record<string, string> {
  const block = /^ {4}with:\n((?: {6}.*\n?|\n)+)/m.exec(text);
  const out: Record<string, string> = {};
  for (const m of (block?.[1] ?? '').matchAll(/^ {6}(\w+): (.*)$/gm)) out[m[1]] = m[2].replace(/^'(.*)'$/, '$1');
  return out;
}

/**
 * A calling refresh as the job it runs: its own text, then the shared job's with what the caller's inputs make of
 * it written in. The sport is the job's SCVAL_SPORT, `"$dir/<file>"` is `data/<sport>/<file>` (each step that names
 * a file sets `dir="data/$SCVAL_SPORT"`; a test below holds it to that), and the roster gate's cron is the caller's.
 */
function sharedJob(own: string, sport: string): string {
  const cron = withOf(own).rosters_cron;
  const job = updateSport
    .slice(updateSport.indexOf('\njobs:\n'))
    .replaceAll('${{ inputs.sport }}', sport)
    .replaceAll('"$SCVAL_SPORT"', sport)
    .replace(/"\$dir\/([\w.-]+)"/g, `data/${sport}/$1`);
  // A caller that names no cron reads the rosters on every run: its gate names none.
  return `${own}\n${cron ? job.replaceAll('"$ROSTERS_CRON"', `'${cron}'`) : job}`;
}

const REFRESHES: Refresh[] = [
  { sport: 'field-hockey', file: 'update-data.yml', yml: read('update-data.yml') },
  ...CALLERS.map((c) => ({ sport: c.sport, file: c.file, yml: sharedJob(c.own, c.sport) })),
  { sport: 'val-soccer', file: 'update-data-val-soccer.yml', yml: read('update-data-val-soccer.yml') },
];
const update = REFRESHES[0].yml;
/** The refreshes that rebuild the player registry from the rosters they fetch. */
const WITH_REGISTRY = REFRESHES.filter((r) => stepBody(r.yml, 'Rebuild the player registry') !== '');
/** The National Hockey Festival's results (field hockey's build, data/field-hockey/festival.json), Nov 26-28 2026. */
const updateFestival = read('update-data-festival.yml');
/** Shooting Star Thanksgiving's results (field hockey's build, data/field-hockey/shootingstar.json), Nov 27-29 2026. */
const updateShootingStar = read('update-data-shootingstar.yml');

/**
 * The festival's game slots as TourneyMachine first published them (festivalSlots of data/field-hockey/festival.json on
 * 2026-11-26), frozen: the workflow's crons are held to the derivation over these, never over the live file.
 */
const FROZEN_SLOTS: FestivalSlot[] = JSON.parse(readFileSync(path.join(REPO, 'tests', 'fixtures', 'festival', 'slots-2026.json'), 'utf8'));
/** Shooting Star's slots as first published (2026-11-28), frozen the same way. */
const FROZEN_STAR_SLOTS: FestivalSlot[] = JSON.parse(readFileSync(path.join(REPO, 'tests', 'fixtures', 'shootingstar', 'slots-2026.json'), 'utf8'));

/** The `run: |` block of a step, dedented: the shell GitHub runs. */
function runBlock(step: string): string {
  const lines = step.split('\n');
  const at = lines.findIndex((l) => /^\s*run: \|\s*$/.test(l));
  if (at < 0) return '';
  const body: string[] = [];
  let indent = -1;
  for (const line of lines.slice(at + 1)) {
    if (line.trim() === '') {
      body.push('');
      continue;
    }
    const n = line.length - line.trimStart().length;
    if (indent < 0) indent = n;
    if (n < indent) break;
    body.push(line.slice(indent));
  }
  return `${body.join('\n').trimEnd()}\n`;
}

/** The body of one named step: from its `- name:` line to the next step (or the file's end). */
function stepBody(text: string, name: string): string {
  const start = text.indexOf(`- name: ${name}\n`);
  if (start < 0) return '';
  const rest = text.slice(start + 1);
  const next = rest.search(/\n\s*- (name|uses): /);
  return next < 0 ? rest : rest.slice(0, next);
}

/** The names of a workflow's steps, in order. */
function stepNames(text: string): string[] {
  return [...text.matchAll(/^ {6}- name: (.+)$/gm)].map((m) => m[1]);
}

/** YAML or shell with its comment lines dropped: what runs, not what explains it. */
function uncommented(text: string): string {
  return text
    .split('\n')
    .filter((l) => !l.trimStart().startsWith('#'))
    .join('\n');
}

/** Every script a workflow runs: each `run: |` block and each one-line `run:`. */
function runScripts(text: string): string[] {
  const lines = text.split('\n');
  const out: string[] = [];
  lines.forEach((line, i) => {
    const one = /^\s*run: (?!\|\s*$)(.+)$/.exec(line);
    if (one) out.push(one[1]);
    else if (/^\s*run: \|\s*$/.test(line)) out.push(runBlock(lines.slice(i).join('\n')));
  });
  return out;
}

/**
 * What a refresh runs on the files it just fetched: tests/refresh (tests/refresh/sport.ts) under its own SCVAL_SPORT,
 * and nothing else of the suite, so no test of fixed logic or of one day's state can hold a day's data back.
 */
describe.each(REFRESHES)('the $sport refresh gate ($file)', ({ sport, yml }) => {
  const test = uncommented(stepBody(yml, 'Test'));

  it('runs tests/refresh, and names no other test file', () => {
    const named = [...test.matchAll(/\btests\/[\w./-]+/g)].map((m) => m[0]);
    expect(named.length).toBeGreaterThan(0);
    expect([...new Set(named)]).toEqual(['tests/refresh']);
    for (const m of test.matchAll(/vitest run[^\n;}]*/g)) expect(m[0].trim()).toBe('vitest run tests/refresh');
    // Through scripts/refresh-test.sh (which puts back the file group the gate refuses), or the step's own shell.
    const viaScript = /^\s*run: scripts\/refresh-test\.sh (\S+) (.+)$/m.exec(test);
    if (viaScript) expect(viaScript.slice(1)).toEqual([sport, 'tests/refresh']);
    else expect(test).toContain('pnpm exec vitest run tests/refresh');
  });

  it('never runs the whole suite, and runs under its own sport', () => {
    expect(uncommented(yml)).not.toMatch(/\bpnpm (run )?test\b/);
    expect(uncommented(yml)).not.toMatch(/\bvitest run\s*($|[;&|}])/m);
    const sports = [...uncommented(yml).matchAll(/^\s+SCVAL_SPORT: (\S+)$/gm)].map((m) => m[1]);
    expect(sports).toEqual([sport]);
    // On the whole job, or on the Test step itself.
    expect(/^ {4}env:\n(?: {6}.*\n)*? {6}SCVAL_SPORT: /m.test(yml) || test.includes(`SCVAL_SPORT: ${sport}`)).toBe(true);
  });

  it('runs only test files and directories that exist', () => {
    const named = new Set([...uncommented(yml).matchAll(/\btests\/[\w./-]*\w/g)].map((m) => m[0]));
    expect(named).toContain('tests/refresh');
    for (const p of named) expect(existsSync(path.join(REPO, p)), p).toBe(true);
  });
});

describe.each(REFRESHES)('what the $sport refresh must keep ($file)', ({ sport, yml }) => {
  const steps = stepNames(yml);
  const at = (name: string) => steps.indexOf(name);
  /** The fetches after the snapshot's, the registry rebuild and the drift report: each may fail without costing the snapshot. */
  const optional = steps.filter((s) => (s.startsWith('Fetch ') && s !== 'Fetch data') || s === 'Rebuild the player registry' || s === 'Report roster drift');

  it('fetches, then tests, then commits, then pushes', () => {
    const order = ['Fetch data', 'Test', 'Commit the data that changed', 'Push'].map(at);
    expect(order.every((i) => i >= 0), steps.join(' | ')).toBe(true);
    expect([...order].sort((a, b) => a - b)).toEqual(order);
    for (const s of optional) {
      expect(at(s), s).toBeGreaterThan(at('Fetch data'));
      expect(at(s), s).toBeLessThan(at('Commit the data that changed'));
    }
    // Everything fetched is fetched before the gate reads it.
    for (const s of optional.filter((s) => s !== 'Report roster drift')) expect(at(s), s).toBeLessThan(at('Test'));
  });

  it('never fails the run over a step that is allowed to fail, and never lets the snapshot or the gate fail quietly', () => {
    for (const s of optional) expect(stepBody(yml, s), s).toMatch(/^\s+continue-on-error: true$/m);
    for (const s of ['Fetch data', 'Test', 'Commit the data that changed', 'Push']) expect(uncommented(stepBody(yml, s)), s).not.toMatch(/continue-on-error/);
  });

  it('passes a manual run’s inputs through env, never interpolated into a script', () => {
    const scripts = runScripts(yml);
    expect(scripts.length).toBeGreaterThan(3);
    for (const script of scripts) expect(script).not.toMatch(/\$\{\{[^}]*\b(?:inputs\.|github\.event\.|github\.head_ref)/);
  });

  it('stages and restores only its own sport’s files, and the player registry its rosters rebuild', () => {
    const paths = [...yml.matchAll(/\bdata\/[\w./*-]+\.json/g)].map((m) => m[0]);
    expect(paths.length).toBeGreaterThan(0);
    // The files filed by person are staged only through `$registry` (scripts/refresh-player-registry.sh --files), when a rebuild re-keys them.
    const registry = WITH_REGISTRY.some((r) => r.sport === sport)
      ? ['data/players.json', 'data/player-identity.json', 'data/player-accounts.json', 'data/commitments.json', 'data/*/clubs.json']
      : [];
    for (const p of paths) expect(p.startsWith(`data/${sport}/`) || registry.includes(p), p).toBe(true);
  });

  it('stages the claims file wherever it stages the snapshot, and reverts it with it', () => {
    const adds = [...uncommented(yml).matchAll(/^\s*git add [^\n]*$/gm)].map((m) => m[0]);
    const snapshotAdds = adds.filter((l) => l.includes(`data/${sport}/snapshot.json`));
    expect(snapshotAdds.length).toBeGreaterThan(0);
    expect(adds.filter((l) => l.includes(`data/${sport}/claims.json`)).length).toBe(snapshotAdds.length);
    // The no-snapshot-change branch reverts it with the snapshot, removing a new untracked one.
    expect(yml).toContain(`git checkout -- data/${sport}/snapshot.json data/${sport}/snapshot.meta.json\n`);
    expect(yml).toMatch(new RegExp(`git checkout -- data/${sport}/claims\\.json\\b[^\n]*rm -f data/${sport}/claims\\.json`));
  });

  it('never runs beside another sport’s refresh: one concurrency group, never cancelled', () => {
    expect(yml).toMatch(/^concurrency:\n {2}group: update-data\n {2}cancel-in-progress: false$/m);
  });
});

describe('the shared sport refresh job (update-data-sport.yml)', () => {
  it('is only ever called: no trigger of its own, and no concurrency group (its caller holds it)', () => {
    expect(updateSport).toMatch(/^on:\n {2}workflow_call:\n {4}inputs:$/m);
    expect(updateSport).not.toMatch(/^ {2}(schedule|workflow_dispatch|push|pull_request):/m);
    // A second group here would queue the job behind the very run that called it.
    expect(updateSport).not.toMatch(/^\s*concurrency:/m);
  });

  it('builds the caller’s sport for the whole job', () => {
    expect(updateSport).toMatch(/^ {4}env:\n {6}SCVAL_SPORT: \$\{\{ inputs\.sport \}\}$/m);
  });

  it('names no sport: every data file is under "$dir" (data/$SCVAL_SPORT) or is the registry’s', () => {
    const steps = updateSport.slice(updateSport.indexOf('    steps:\n'));
    const code = steps.split('\n').filter((l) => !l.trim().startsWith('#')).join('\n');
    expect(code).not.toMatch(/\b(soccer|basketball|volleyball|field-hockey)\b/);
    // The only literal data paths left are the registry's curation file, which the Push step compares.
    const paths = [...code.matchAll(/\bdata\/[\w./-]+\.json/g)].map((m) => m[0]);
    for (const p of paths) expect(['data/player-identity.json', 'data/players.json'], p).toContain(p);
    // Every step that names a file under "$dir" sets it, and to the job's sport: what `sharedJob` writes in.
    const using = stepNames(updateSport).filter((name) => runBlock(stepBody(updateSport, name)).includes('$dir'));
    expect(using).toEqual(['Commit the data that changed', 'Push']);
    for (const step of using) expect(runBlock(stepBody(updateSport, step))).toContain('dir="data/$SCVAL_SPORT"\n');
  });

  it('passes every input through env, never interpolated into a script', () => {
    const names = [...updateSport.matchAll(/^ {6}- name: (.+)$/gm)].map((m) => m[1]);
    expect(names.length).toBeGreaterThan(10);
    for (const name of names) expect(runBlock(stepBody(updateSport, name)), name).not.toContain('inputs.');
    expect(stepBody(updateSport, 'Fetch data')).toContain("FORCE: ${{ inputs.force && '1' || '' }}");
  });

  /**
   * The steps' own shell, run as the runner runs it, in a scratch git repo: `pnpm`, `date +%u` and the repo's scripts
   * are stand-ins that log how they were called.
   */
  function scratch(sport: string, files: Record<string, unknown> = {}) {
    const dir = mkdtempSync(path.join(tmpdir(), 'scvalfh-sport-job-'));
    const git = (...args: string[]) => {
      const r = spawnSync('git', ['-c', 'user.name=t', '-c', 'user.email=t@example.com', ...args], { cwd: dir, encoding: 'utf8' });
      if (r.status !== 0) throw new Error(`git ${args.join(' ')}: ${r.stderr}`);
      return r.stdout;
    };
    const write = (file: string, value: unknown) => {
      mkdirSync(path.dirname(path.join(dir, file)), { recursive: true });
      writeFileSync(path.join(dir, file), `${JSON.stringify(value)}\n`);
    };
    const calls = path.join(dir, '.calls');
    const stub = (file: string, body: string) => {
      mkdirSync(path.dirname(path.join(dir, file)), { recursive: true });
      writeFileSync(path.join(dir, file), `#!/usr/bin/env bash\n${body}\n`, { mode: 0o755 });
    };
    // Each call is one line, its arguments apart (a tab between them): two flags are never mistaken for one argument
    // holding both. FAIL_ON names a call that fails.
    const log = (name: string) => `{ printf '%s' ${name}; [ "$#" -eq 0 ] || printf '\\t%s' "$@"; echo; } >> "$CALLS"`;
    stub('.bin/pnpm', `${log('pnpm')}\nif [ "$*" = "\${FAIL_ON:-}" ]; then exit 1; fi`);
    // `date +%u` is the roster gate's day of the week; anything else is the real date.
    stub('.bin/date', 'if [ "$*" = "+%u" ]; then echo "$FAKE_DOW"; else /bin/date "$@"; fi');
    stub('scripts/refresh-player-registry.sh', `if [ "\${1:-}" = "--files" ]; then echo "data/players.json"; else ${log('registry')}; fi`);
    stub('scripts/refresh-test.sh', log('refresh-test'));
    stub('scripts/held-back-issues.sh', log('held-back'));
    write('data/players.json', { v: 1 });
    for (const [file, value] of Object.entries(files)) write(`data/${sport}/${file}`, value);
    // The step's scratch files (RUNNER_TEMP is this folder here) are not the repository's.
    writeFileSync(path.join(dir, '.gitignore'), '.calls\n.output\nprevious-*-meta.json\n');
    git('init', '-q');
    git('add', '.');
    git('commit', '-q', '-m', 'init');
    const run = (step: string, env: Record<string, string>) => {
      const script = runBlock(stepBody(updateSport, step));
      expect(script, step).not.toBe('');
      return runScript(script, env);
    };
    const runScript = (script: string, env: Record<string, string>) => {
      const output = path.join(dir, '.output');
      writeFileSync(output, '');
      writeFileSync(calls, '');
      // GitHub's default shell for `run:` on ubuntu is `bash -e -o pipefail`.
      const res = spawnSync('bash', ['-e', '-o', 'pipefail', '-c', script], {
        cwd: dir,
        encoding: 'utf8',
        env: { ...process.env, PATH: `${path.join(dir, '.bin')}:${process.env.PATH}`, GITHUB_OUTPUT: output, CALLS: calls, RUNNER_TEMP: dir, SCVAL_SPORT: sport, ...env },
      });
      return {
        code: res.status,
        log: `${res.stdout}${res.stderr}`,
        calls: readFileSync(calls, 'utf8').split('\n').filter(Boolean).map((line) => line.split('\t')),
        output: Object.fromEntries(readFileSync(output, 'utf8').trim().split('\n').filter(Boolean).map((l) => l.split('=') as [string, string])),
      };
    };
    return { dir, git, write, run, runScript };
  }

  /** The calls a step is expected to make, each as its command and arguments. */
  const argv = (...calls: string[]) => calls.map((c) => c.split(' '));

  it('binds each step’s env to the input it is named for', () => {
    // The steps below are run with their env set by hand; this holds the env to the caller's inputs.
    const bound = (step: string, line: string) => expect(stepBody(updateSport, step), `${step}: ${line}`).toContain(`          ${line}\n`);
    bound('Fetch data', 'FETCH_ARGS: ${{ inputs.fetch_args }}');
    bound('Fetch JV games', 'JV_ARGS: ${{ inputs.jv_args }}');
    bound('Fetch rosters', 'ROSTERS_CRON: ${{ inputs.rosters_cron }}');
    bound('Fetch rosters', 'EVENT: ${{ github.event_name }}');
    bound('Fetch rosters', 'SCHEDULE: ${{ github.event.schedule }}');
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
    rmSync(s.dir, { recursive: true, force: true });
  });

  it('Fetch JV games and Fetch freshman games: the same, the freshman level only where the sport has it', () => {
    const s = scratch('volleyball');
    expect(s.run('Fetch JV games', { JV_ARGS: '--no-sblive', FORCE: '' }).calls).toEqual(argv('pnpm fetch-jv --no-sblive'));
    expect(s.run('Fetch JV games', { JV_ARGS: '', FORCE: '1' }).calls).toEqual(argv('pnpm fetch-jv --force'));
    expect(s.run('Fetch freshman games', { FORCE: '' }).calls).toEqual(argv('pnpm fetch-jv --level freshman'));
    const freshman = stepBody(updateSport, 'Fetch freshman games');
    expect(freshman).toContain('        if: inputs.freshman\n');
    expect(freshman).toContain('continue-on-error: true');
    rmSync(s.dir, { recursive: true, force: true });
  });

  it('Fetch rosters: a scheduled run reads them only on the caller’s Monday morning cron; any other run always', () => {
    // Owner decision, 2026-11-13: one scheduled run a week reads the roster pages; a manual run always does.
    const s = scratch('soccer');
    const morning = '30 14 * 1-3,11-12 *';
    const both = argv('pnpm fetch-rosters', 'pnpm fetch-rosters --level jv');
    const monday = s.run('Fetch rosters', { EVENT: 'schedule', SCHEDULE: morning, ROSTERS_CRON: morning, FAKE_DOW: '1' });
    expect(monday.calls).toEqual(both);
    expect(monday.output.fetched).toBe('true');
    // The morning cron on another day, and the evening cron on a Monday: skipped, and green.
    const tuesday = s.run('Fetch rosters', { EVENT: 'schedule', SCHEDULE: morning, ROSTERS_CRON: morning, FAKE_DOW: '2' });
    expect([tuesday.code, tuesday.calls, tuesday.output.fetched]).toEqual([0, [], undefined]);
    const evening = s.run('Fetch rosters', { EVENT: 'schedule', SCHEDULE: '30 5 * 1-3,11-12 *', ROSTERS_CRON: morning, FAKE_DOW: '1' });
    expect([evening.code, evening.calls]).toEqual([0, []]);
    // A manual run, and every run of a refresh that names no cron (volleyball's, weekly itself).
    expect(s.run('Fetch rosters', { EVENT: 'workflow_dispatch', SCHEDULE: '', ROSTERS_CRON: morning, FAKE_DOW: '3' }).calls).toEqual(both);
    expect(s.run('Fetch rosters', { EVENT: 'schedule', SCHEDULE: '20 14 * 8-11 6', ROSTERS_CRON: '', FAKE_DOW: '6' }).calls).toEqual(both);
    // A varsity read that fails does not cost the JV read: both are tried, the step fails, and nothing says "fetched".
    const failed = s.run('Fetch rosters', { EVENT: 'workflow_dispatch', SCHEDULE: '', ROSTERS_CRON: morning, FAKE_DOW: '3', FAIL_ON: 'fetch-rosters' });
    expect([failed.code, failed.calls, failed.output.fetched]).toEqual([1, both, undefined]);
    rmSync(s.dir, { recursive: true, force: true });
  });

  it('Test and Held-back issues: the sport, then the refresh gate and the groups the sport has', () => {
    const s = scratch('basketball');
    const test = /^\s*run: (.+)$/m.exec(stepBody(updateSport, 'Test'))?.[1] ?? '';
    expect(s.runScript(test, {}).calls).toEqual(argv('refresh-test basketball tests/refresh'));
    expect(s.run('Held-back issues', { FRESHMAN_LEVEL: 'true' }).calls).toEqual(argv('held-back basketball stats jv freshman rosters'));
    expect(s.run('Held-back issues', { FRESHMAN_LEVEL: 'false' }).calls).toEqual(argv('held-back basketball stats jv rosters'));
    rmSync(s.dir, { recursive: true, force: true });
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
    const committed = (s: ReturnType<typeof scratch>) => s.git('show', '--name-only', '--format=%s', 'HEAD').trim().split('\n').filter(Boolean);

    it('a sport with no freshman level: commits the snapshot and the JV games that changed, under its own name', () => {
      const s = scratch('volleyball', base);
      s.write('data/volleyball/snapshot.meta.json', { contentHash: 'b', today: '2026-12-05', counts: { games: 4, finals: 2 } });
      s.write('data/volleyball/snapshot.json', { games: [1] });
      s.write('data/volleyball/claims.json', { claims: [] });
      s.write('data/volleyball/jv.json', { counts: { games: 6, finals: 3 } });
      const r = s.run('Commit the data that changed', { REGISTRY: 'success', FRESHMAN_LEVEL: 'false' });
      expect(r.code, r.log).toBe(0);
      expect(r.output).toEqual({ snapshot: 'true', stats: 'false', jv: 'true', freshman: 'false', rosters: 'false', changed: 'true' });
      const [subject, ...files] = committed(s);
      expect(subject).toMatch(/^data: refresh volleyball \d{4}-\d\d-\d\d · 4 games, 2 finals · 5 players · JV 6 games, 3 final$/);
      expect(files.sort()).toEqual(['data/volleyball/claims.json', 'data/volleyball/jv.json', 'data/volleyball/snapshot.json', 'data/volleyball/snapshot.meta.json']);
      rmSync(s.dir, { recursive: true, force: true });
    });

    it('a sport with one: counts and commits the freshman games, and drops a snapshot whose content did not change', () => {
      const s = scratch('soccer', { ...base, 'freshman.json': { counts: { games: 1, finals: 0 } } });
      // Only the run timestamp moved: the same contentHash on the same Pacific day.
      s.write('data/soccer/snapshot.json', { games: [], fetchedAt: 'later' });
      s.write('data/soccer/claims.json', { claims: [] });
      s.write('data/soccer/freshman.json', { counts: { games: 4, finals: 2 } });
      const r = s.run('Commit the data that changed', { REGISTRY: 'success', FRESHMAN_LEVEL: 'true' });
      expect(r.code, r.log).toBe(0);
      expect(r.output).toEqual({ snapshot: 'false', stats: 'false', jv: 'false', freshman: 'true', rosters: 'false', changed: 'true' });
      const [subject, ...files] = committed(s);
      expect(subject).toMatch(/· JV 2 games, 1 final · freshman 4 games, 2 final$/);
      expect(files).toEqual(['data/soccer/freshman.json']);
      // The snapshot went back to the committed one, and the new, untracked claims file with it.
      expect(s.git('status', '--porcelain')).toBe('');
      rmSync(s.dir, { recursive: true, force: true });
    });

    it('commits the rosters with the registry rebuilt from them, and neither when the registry step did not succeed', () => {
      const changed = () => {
        const s = scratch('basketball', { ...base, 'freshman.json': { counts: { games: 1, finals: 0 } } });
        s.write('data/basketball/rosters.json', { v: 2 });
        s.write('data/players.json', { v: 2 });
        return s;
      };
      const ok = changed();
      const r = ok.run('Commit the data that changed', { REGISTRY: 'success', FRESHMAN_LEVEL: 'true' });
      expect(r.output.rosters, r.log).toBe('true');
      expect(committed(ok).slice(1).sort()).toEqual(['data/basketball/rosters.json', 'data/players.json']);
      rmSync(ok.dir, { recursive: true, force: true });
      const failed = changed();
      const f = failed.run('Commit the data that changed', { REGISTRY: 'failure', FRESHMAN_LEVEL: 'true' });
      expect(f.code, f.log).toBe(0);
      expect(f.output).toMatchObject({ rosters: 'false', changed: 'false' });
      expect(committed(failed)[0]).toBe('init');
      expect(failed.git('status', '--porcelain')).toBe('');
      rmSync(failed.dir, { recursive: true, force: true });
    });
  });
});

describe.each(CALLERS)('the $sport refresh calls the shared job ($file)', ({ sport, file, own }) => {
  const w = withOf(own);
  const crons = [...own.matchAll(/^ +- cron: '([^']+)'$/gm)].map((m) => m[1]);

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
    const inputs = updateSport.slice(0, updateSport.indexOf('\npermissions:'));
    const declared = [...inputs.matchAll(/^ {6}(\w+):$/gm)].map((m) => m[1]);
    expect(declared.length).toBeGreaterThan(0);
    for (const key of Object.keys(w)) expect(declared, key).toContain(key);
    const required = [...inputs.matchAll(/^ {6}(\w+):\n(?: {8}.*\n)*? {8}required: true$/gm)].map((m) => m[1]);
    for (const key of required) expect(Object.keys(w), key).toContain(key);
  });

  it('gives the job the permissions it uses: a called job can be given no more than its caller has', () => {
    const permissions = (text: string) => /^permissions:\n((?: {2}.*\n)+)/m.exec(text)?.[1].split('\n').filter((l) => l.trim() !== '' && !l.trim().startsWith('#')).sort();
    expect(permissions(updateSport)?.length).toBeGreaterThan(0);
    expect(permissions(own)).toEqual(permissions(updateSport));
  });

  it('says it has a freshman level exactly when the sport has the file', () => {
    expect(w.freshman === 'true').toBe(existsSync(path.join(REPO, 'data', sport, 'freshman.json')));
  });

  it('names, for the weekly roster read, a cron it runs on (or none, and reads them on every run)', () => {
    expect(crons.length).toBeGreaterThan(0);
    if (w.rosters_cron !== undefined) expect(crons).toContain(w.rosters_cron);
  });
});

describe('the festival’s and Shooting Star’s refreshes have their own concurrency groups', () => {
  // Their headers say why; each writes only its event's file.
  it('each its own, never cancelled', () => {
    expect(updateFestival).toMatch(/^concurrency:\n {2}group: update-data-festival\n {2}cancel-in-progress: false$/m);
    expect(updateShootingStar).toMatch(/^concurrency:\n {2}group: update-data-shootingstar\n {2}cancel-in-progress: false$/m);
  });
});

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

  function repo(files: { stats?: string; snapshot?: string; jv?: string }) {
    const dir = mkdtempSync(path.join(tmpdir(), 'scvalfh-test-step-'));
    const git = (...args: string[]) => {
      const r = spawnSync('git', ['-c', 'user.name=t', '-c', 'user.email=t@example.com', ...args], { cwd: dir, encoding: 'utf8' });
      if (r.status !== 0) throw new Error(`git ${args.join(' ')}: ${r.stderr}`);
    };
    mkdirSync(path.join(dir, 'data', 'field-hockey'), { recursive: true });
    writeFileSync(path.join(dir, 'data', 'field-hockey', 'player-stats.json'), committed);
    writeFileSync(path.join(dir, 'data', 'field-hockey', 'snapshot.json'), '{"snapshot":"good"}\n');
    writeFileSync(path.join(dir, 'data', 'field-hockey', 'jv.json'), committedJv);
    git('init', '-q');
    git('add', '.');
    git('commit', '-q', '-m', 'init');
    // What this run's fetch steps wrote.
    if (files.stats) writeFileSync(path.join(dir, 'data', 'field-hockey', 'player-stats.json'), files.stats);
    if (files.snapshot) writeFileSync(path.join(dir, 'data', 'field-hockey', 'snapshot.json'), files.snapshot);
    if (files.jv) writeFileSync(path.join(dir, 'data', 'field-hockey', 'jv.json'), files.jv);
    const bin = path.join(dir, '.bin');
    mkdirSync(bin);
    // The gate passes unless a data file says "bad"; every call is logged.
    writeFileSync(
      path.join(bin, 'pnpm'),
      '#!/usr/bin/env bash\necho "pnpm $*" >> "$CALLS"\n! grep -q bad data/field-hockey/player-stats.json data/field-hockey/snapshot.json data/field-hockey/jv.json\n',
      { mode: 0o755 },
    );
    return { dir, bin };
  }

  function runStep(files: { stats?: string; snapshot?: string; jv?: string }) {
    const { dir, bin } = repo(files);
    try {
      const output = path.join(dir, '.github-output');
      const calls = path.join(dir, '.calls');
      writeFileSync(output, '');
      writeFileSync(calls, '');
      // GitHub's default shell for `run:` on ubuntu is `bash -e -o pipefail`.
      const res = spawnSync('bash', ['-e', '-o', 'pipefail', '-c', script], {
        cwd: dir,
        encoding: 'utf8',
        env: { ...process.env, PATH: `${bin}:${process.env.PATH}`, GITHUB_OUTPUT: output, CALLS: calls, RUNNER_TEMP: dir, HELD_BACK_DIR: path.join(dir, '.held-back') },
      });
      const held = (group: string) => {
        const file = path.join(dir, '.held-back', `${group}.txt`);
        return existsSync(file) ? readFileSync(file, 'utf8') : null;
      };
      return {
        code: res.status,
        stats: readFileSync(path.join(dir, 'data', 'field-hockey', 'player-stats.json'), 'utf8'),
        jv: readFileSync(path.join(dir, 'data', 'field-hockey', 'jv.json'), 'utf8'),
        output: readFileSync(output, 'utf8'),
        calls: readFileSync(calls, 'utf8').trim().split('\n').filter(Boolean),
        held: { stats: held('stats'), jv: held('jv') },
      };
    } finally {
      rmSync(dir, { recursive: true, force: true });
    }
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
    // The reason scripts/held-back-issues.sh files the issue with.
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

describe('the VAL middle school soccer refresh', () => {
  it('reads no player: no roster, no player stats, no registry', () => {
    const val = REFRESHES.find((r) => r.sport === 'val-soccer')!;
    expect(uncommented(val.yml)).not.toMatch(/fetch-rosters|fetch-player-stats|refresh-player-registry/);
  });
});

describe.each(WITH_REGISTRY)('the $sport refresh rebuilds the player registry its rosters feed', ({ sport, yml }) => {
  const at = (name: string) => stepNames(yml).indexOf(name);

  it('after the roster fetch and before the gate, by scripts/refresh-player-registry.sh', () => {
    expect(stepBody(yml, 'Rebuild the player registry')).toContain(`run: scripts/refresh-player-registry.sh ${sport}`);
    const order = ['Fetch rosters', 'Rebuild the player registry', 'Test', 'Report roster drift', 'Commit the data that changed'].map(at);
    expect(order.every((i) => i >= 0)).toBe(true);
    expect([...order].sort((a, b) => a - b)).toEqual(order);
    expect(stepBody(yml, 'Report roster drift')).toContain('pnpm -s roster-drift --github');
  });

  it('commits neither rosters nor registry when the registry step did not succeed', () => {
    // Its timeout included, which kills the script before it restores.
    const commit = stepBody(yml, 'Commit the data that changed');
    expect(commit).toContain('REGISTRY: ${{ steps.registry.outcome }}');
    const guard = commit.indexOf('"$REGISTRY" != "success"');
    expect(guard).toBeGreaterThan(0);
    const restore = commit.slice(guard).match(/git checkout -- ([^\n]+)/);
    expect(restore?.[1]).toContain(`data/${sport}/rosters.json`);
    expect(restore?.[1]).toContain(`data/${sport}/jv-rosters.json`);
    expect(restore?.[1]).toContain('$registry');
    expect(guard).toBeLessThan(commit.indexOf('git add'));
  });

  it('rebuilds and retests it after a rebase onto changed curation, before it pushes', () => {
    const push = stepBody(yml, 'Push');
    const order = ['git pull --rebase', 'build-players', 'vitest run tests/players-registry.test.ts', 'git push'].map((s) => push.indexOf(s));
    expect(order.every((i) => i >= 0)).toBe(true);
    expect([...order].sort((a, b) => a - b)).toEqual(order);
  });
});

describe('the roster pages are read weekly', () => {
  // Owner decision, 2026-11-13: one scheduled run a week reads the roster pages; a manual run always does. The gate
  // names a cron, so it must name one the workflow has, or the rosters are silently never read again.
  const gated = WITH_REGISTRY.map((r) => ({ ...r, gate: stepBody(r.yml, 'Fetch rosters').match(/"\$SCHEDULE" != '([^']+)'/) })).filter((r) => r.gate !== null);

  it('some refresh gates them on one of its crons', () => {
    expect(gated.length).toBeGreaterThan(0);
  });

  it.each(gated)('$sport: the cron its gate names is one the workflow has', ({ yml, gate }) => {
    const crons = [...yml.matchAll(/cron: '([^']+)'/g)].map((m) => m[1]);
    expect(crons).toContain(gate![1]);
    // A manual run always reads them.
    expect(stepBody(yml, 'Fetch rosters')).toMatch(/if \[ "\$EVENT" = schedule \]/);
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

  /** The gate's script on a given Pacific day (a `date` that prints it), and what it wrote to GITHUB_OUTPUT. */
  function runGate(today: string, force = ''): string {
    const dir = mkdtempSync(path.join(tmpdir(), 'scvalfh-window-gate-'));
    try {
      writeFileSync(path.join(dir, 'date'), `#!/bin/sh\necho ${today}\n`, { mode: 0o755 });
      const out = path.join(dir, 'output');
      const r = spawnSync('bash', ['-c', script], {
        encoding: 'utf8',
        env: {
          ...process.env,
          PATH: `${dir}:${process.env.PATH}`,
          SEASON_START: /SEASON_START: '([^']+)'/.exec(gate)![1],
          SEASON_END: /SEASON_END: '([^']+)'/.exec(gate)![1],
          FORCE: force,
          GITHUB_OUTPUT: out,
          GITHUB_STEP_SUMMARY: path.join(dir, 'summary'),
        },
      });
      expect(r.status, r.stderr).toBe(0);
      return readFileSync(out, 'utf8').trim();
    } finally {
      rmSync(dir, { recursive: true, force: true });
    }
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
    for (const [, cron] of update.matchAll(/cron: '([^']+)'/g)) {
      for (const part of cron.split(' ')[3].split(',')) {
        const [from, to = from] = part === '*' ? [1, 12] : part.split('-').map(Number);
        for (let m = from; m <= to; m++) months.add(m);
      }
    }
    expect(months.size).toBeGreaterThan(0);
    for (let m = Number(start.slice(5, 7)); m <= Number(end.slice(5, 7)); m++) expect(months, `month ${m}`).toContain(m);
  });
});

/**
 * The National Hockey Festival's refresh (update-data-festival.yml): its crons are the ones lib/festival/festival-crons.ts
 * derives from the festival's slots as first published (a frozen copy, tests/fixtures/festival/slots-2026.json: this
 * suite also gates update-data.yml's Saturday refresh and ci, so it must not fail when TourneyMachine
 * moves a live slot; the job's own non-blocking drift check warns instead), its window is the festival's own dates,
 * and its cheap change check skips the refresh only when both version stamps were read and are equal. The checks
 * run their own shell here, with a `date`, `curl`, `gh` and `pnpm` that print what a case needs (jq is the runner's
 * own).
 */
interface RefreshSuite {
  label: string;
  event: FestivalEventId;
  yml: string;
  frozen: FestivalSlot[];
  slots: number;
  gateStep: string;
  fetchStep: string;
  fetchArgs: string;
  file: string;
  commit: string;
  cronsCmd: string;
  warnName: string;
  testFiles: string[];
  /** Days inside, and the first days outside, the window. */
  inside: string[];
  outside: string[];
}

const REFRESH_SUITES: RefreshSuite[] = [
  {
    label: 'the festival refresh',
    event: 'festival',
    yml: updateFestival,
    frozen: FROZEN_SLOTS,
    slots: 27,
    gateStep: 'Festival window',
    fetchStep: 'Fetch the festival',
    fetchArgs: 'args=()',
    file: 'data/field-hockey/festival.json',
    commit: 'git commit -m "data: refresh festival ${DAY} · ${SUMMARY}"',
    cronsCmd: 'pnpm -s festival-crons |',
    warnName: "the festival's",
    testFiles: ['tests/festival-file.test.ts', 'tests/tourneymachine.test.ts', 'tests/festival-clubs.test.ts'],
    inside: ['2026-11-26', '2026-11-28'],
    outside: ['2026-11-25', '2026-11-29', '2027-11-26'],
  },
  {
    label: 'the Shooting Star refresh',
    event: 'shootingstar',
    yml: updateShootingStar,
    frozen: FROZEN_STAR_SLOTS,
    slots: 30,
    gateStep: 'Tournament window',
    fetchStep: 'Fetch the tournament',
    fetchArgs: 'args=(--event shootingstar)',
    file: 'data/field-hockey/shootingstar.json',
    commit: 'git commit -m "data: refresh shootingstar ${DAY} · ${SUMMARY}"',
    cronsCmd: 'pnpm -s festival-crons --event shootingstar |',
    warnName: "Shooting Star's",
    testFiles: ['tests/festival-file.test.ts', 'tests/tourneymachine.test.ts', 'tests/festival-clubs.test.ts', 'tests/shootingstar-file.test.ts'],
    inside: ['2026-11-27', '2026-11-29'],
    outside: ['2026-11-26', '2026-11-30', '2027-11-27'],
  },
];

describe.each(REFRESH_SUITES)('$label', (suite) => {
  const updateFestival = suite.yml;
  const FROZEN_SLOTS = suite.frozen;
  const windowJob = updateFestival.slice(updateFestival.indexOf('\n  window:\n'), updateFestival.indexOf('\n  refresh:\n'));
  const gate = stepBody(updateFestival, suite.gateStep);
  const check = stepBody(updateFestival, 'Upstream change check');

  /** Fake commands in a scratch PATH directory: name → the script's body. */
  function bin(scripts: Record<string, string>): string {
    const dir = mkdtempSync(path.join(tmpdir(), 'festival-refresh-'));
    for (const [name, body] of Object.entries(scripts)) writeFileSync(path.join(dir, name), `#!/usr/bin/env bash\n${body}\n`, { mode: 0o755 });
    return dir;
  }

  /** A step's shell as GitHub runs it (`bash -e -o pipefail`), and what it wrote to GITHUB_OUTPUT. */
  function runStep(step: string, dir: string, env: Record<string, string>): { output: string; stdout: string } {
    const out = path.join(dir, 'output');
    writeFileSync(out, '');
    const r = spawnSync('bash', ['-e', '-o', 'pipefail', '-c', runBlock(step)], {
      encoding: 'utf8',
      env: {
        ...process.env,
        PATH: `${dir}:${process.env.PATH}`,
        GITHUB_OUTPUT: out,
        GITHUB_STEP_SUMMARY: path.join(dir, 'summary'),
        ...env,
      },
    });
    expect(r.status, r.stderr).toBe(0);
    return { output: readFileSync(out, 'utf8').trim(), stdout: r.stdout };
  }

  function runGate(today: string, force = ''): string {
    const dir = bin({ date: `echo ${today}` });
    try {
      return runStep(gate, dir, {
        FEST_START: /FEST_START: '([^']+)'/.exec(gate)![1],
        FEST_END: /FEST_END: '([^']+)'/.exec(gate)![1],
        FORCE: force,
      }).output;
    } finally {
      rmSync(dir, { recursive: true, force: true });
    }
  }

  const STAMP = 'v6_11/26/2026 3:26:47 PM';
  /** The endpoint's body: a JSON string, its slashes escaped. */
  const STAMP_BODY = JSON.stringify(STAMP).replaceAll('/', '\\/');

  /** The change check against a TourneyMachine and a contents API that answer as given (null: the call fails). */
  function runCheck(opts: { upstream: string | null; committed: string | null; force?: string }) {
    const dir = bin({
      curl: `echo "curl $*" >> "$CALLS"\n[ "$CURL_FAIL" = 1 ] && exit 22\nprintf '%s' "$CURL_BODY"`,
      gh: `echo "gh $*" >> "$CALLS"\n[ "$GH_FAIL" = 1 ] && exit 1\nprintf '%s' "$GH_BODY"`,
    });
    const calls = path.join(dir, 'calls');
    writeFileSync(calls, '');
    try {
      const r = runStep(check, dir, {
        CALLS: calls,
        CURL_FAIL: opts.upstream === null ? '1' : '',
        CURL_BODY: opts.upstream ?? '',
        GH_FAIL: opts.committed === null ? '1' : '',
        GH_BODY: opts.committed ?? '',
        FORCE: opts.force ?? '',
        LAST_UPDATED_URL: lastUpdatedUrl(FESTIVAL_EVENTS[suite.event].tournamentId),
        GITHUB_SERVER_URL: 'https://github.com',
        GITHUB_REPOSITORY: 'owner/repo',
        GITHUB_REF_NAME: 'main',
      });
      return { ...r, calls: readFileSync(calls, 'utf8').trim().split('\n').filter(Boolean) };
    } finally {
      rmSync(dir, { recursive: true, force: true });
    }
  }

  it('fires exactly when lib/festival/festival-crons.ts says, for the festival’s slots as first published', () => {
    const crons = [...updateFestival.matchAll(/cron: '([^']+)'/g)].map((m) => m[1]);
    const expected = festivalCrons(FROZEN_SLOTS);
    expect(expected.length).toBeGreaterThan(0);
    // The frozen slots, not the live file: a slot TourneyMachine moves mid-event must not fail this suite (it gates
    // field hockey's own refresh and ci). The refresh job's drift check reports that case.
    expect(crons).toEqual(expected);
  });

  it('keeps the frozen slots a slot list of the festival’s three days', () => {
    expect(FROZEN_SLOTS.length).toBe(suite.slots);
    const { startDate, endDate } = getFestival(suite.event).tournament;
    for (const slot of FROZEN_SLOTS) {
      expect(slot.start.slice(0, 10) >= startDate && slot.start.slice(0, 10) <= endDate, slot.start).toBe(true);
      expect(Date.parse(slot.endUtc) - Date.parse(slot.startUtc)).toBe(55 * 60_000);
    }
    expect(FROZEN_SLOTS.map((s) => s.startUtc)).toEqual([...FROZEN_SLOTS.map((s) => s.startUtc)].sort());
  });

  describe('the schedule drift check', () => {
    const step = stepBody(updateFestival, 'Schedule drift check');
    const lines = [...updateFestival.matchAll(/cron: '([^']+)'/g)].map((m) => `    - cron: '${m[1]}'`);

    /** The step with a `pnpm` that prints `printed` (null: it fails), in the repo, so it reads this workflow. */
    function runDrift(printed: string[] | null): string {
      const dir = bin({ pnpm: printed === null ? 'exit 1' : `printf '%s\\n' ${printed.map((l) => `"${l}"`).join(' ')}` });
      try {
        return runStep(step, dir, {}).stdout;
      } finally {
        rmSync(dir, { recursive: true, force: true });
      }
    }

    it('runs after the tests and before the commit, and can never fail the job', () => {
      expect(step).toContain('continue-on-error: true');
      expect(step).toContain(suite.cronsCmd);
      const at = (name: string) => updateFestival.indexOf(`- name: ${name}\n`);
      expect(at('Test')).toBeLessThan(at('Schedule drift check'));
      expect(at('Schedule drift check')).toBeLessThan(at('Commit the data that changed'));
    });

    it('is quiet when the derived lines are the workflow’s', () => {
      const out = runDrift(lines);
      expect(out).not.toContain('::warning::');
      expect(out).toContain('the cron lines match');
    });

    it('warns, with the lines to paste, when a slot moved', () => {
      const moved = [...lines.slice(0, -1), "    - cron: '40 22 28 11 *'"];
      const out = runDrift(moved);
      expect(out).toContain(`::warning::${suite.warnName} slots moved: paste these under schedule:`);
      expect(out).toContain("- cron: '40 22 28 11 *'");
    });

    it('warns, and still succeeds, when the lines cannot be derived', () => {
      expect(runDrift(null)).toContain(`::warning::could not derive ${suite.warnName} cron lines`);
    });
  });

  it('carries the festival’s own dates, by the Eastern day', () => {
    const { startDate, endDate } = getFestival(suite.event).tournament;
    expect(gate).toContain(`FEST_START: '${startDate}'`);
    expect(gate).toContain(`FEST_END: '${endDate}'`);
    expect(gate).toContain('TZ=America/New_York date +%F');
  });

  it('runs on the festival’s three days and not the day before or after, unless forced', () => {
    for (const day of suite.inside) expect(runGate(day), day).toBe('in_window=true');
    for (const day of suite.outside) expect(runGate(day), day).toBe('in_window=false');
    expect(runGate('2026-12-05', '1')).toBe('in_window=true');
    expect(gate).toContain("FORCE: ${{ github.event_name == 'workflow_dispatch' && inputs.force && '1' || '' }}");
    expect(gate.slice(gate.indexOf('run: |'))).not.toContain('inputs.');
  });

  it('reads TourneyMachine’s version stamp from the endpoint the fetch script reads, with a descriptive User-Agent', () => {
    expect(check).toContain(`LAST_UPDATED_URL: ${lastUpdatedUrl(FESTIVAL_EVENTS[suite.event].tournamentId)}\n`);
    const r = runCheck({ upstream: STAMP_BODY, committed: JSON.stringify({ sourceVersion: STAMP }) });
    const curl = r.calls.find((c) => c.startsWith('curl '));
    expect(curl).toContain(lastUpdatedUrl(FESTIVAL_EVENTS[suite.event].tournamentId));
    expect(curl).toMatch(/-A scvalfh\/1\.0 \(.*unofficial fan site; \+https:\/\/github\.com\/owner\/repo;/);
    const gh = r.calls.find((c) => c.startsWith('gh '));
    expect(gh).toContain(`repos/owner/repo/contents/${suite.file}?ref=main`);
    expect(check).toContain('GH_TOKEN: ${{ github.token }}');
  });

  it('skips the refresh only when both stamps were read and are equal', () => {
    expect(runCheck({ upstream: STAMP_BODY, committed: JSON.stringify({ sourceVersion: STAMP }) }).output).toBe('changed=false');
    expect(runCheck({ upstream: STAMP_BODY, committed: JSON.stringify({ sourceVersion: 'v6_11/26/2026 3:11:37 PM' }) }).output).toBe(
      'changed=true',
    );
  });

  it('refreshes on any failure of the check, never skipping on an error', () => {
    const committed = JSON.stringify({ sourceVersion: STAMP });
    expect(runCheck({ upstream: null, committed }).output).toBe('changed=true');
    expect(runCheck({ upstream: '<html>busy</html>', committed }).output).toBe('changed=true');
    expect(runCheck({ upstream: '""', committed }).output).toBe('changed=true');
    expect(runCheck({ upstream: STAMP_BODY, committed: null }).output).toBe('changed=true');
    expect(runCheck({ upstream: STAMP_BODY, committed: '{"games":[]}' }).output).toBe('changed=true');
    expect(runCheck({ upstream: STAMP_BODY, committed: 'not json' }).output).toBe('changed=true');
    expect(runCheck({ upstream: null, committed: null }).output).toBe('changed=true');
    // And the step itself can never fail the job.
    expect(check).toContain('continue-on-error: true');
    expect(check).toContain("if: steps.check.outputs.in_window == 'true'");
  });

  it('asks nothing of TourneyMachine on a forced run', () => {
    const r = runCheck({ upstream: STAMP_BODY, committed: JSON.stringify({ sourceVersion: STAMP }), force: '1' });
    expect(r.output).toBe('changed=true');
    expect(r.calls).toEqual([]);
  });

  it('checks nothing out in the window job, and refreshes only on a festival day with a changed (or unknown) stamp', () => {
    expect(windowJob).not.toMatch(/uses: |pnpm/);
    expect(windowJob).toContain('in_window: ${{ steps.check.outputs.in_window }}');
    expect(windowJob).toContain('changed: ${{ steps.upstream.outputs.changed }}');
    expect(updateFestival).toMatch(
      /\n {2}refresh:\n {4}needs: window\n {4}if: needs\.window\.outputs\.in_window == 'true' && needs\.window\.outputs\.changed != 'false'\n/,
    );
  });

  it('starts from the branch’s tip, so a run queued behind another builds on its commit', () => {
    expect(stepBody(updateFestival, 'Check out')).toContain('ref: ${{ github.ref_name }}');
    expect(updateFestival).toMatch(/\n {2}refresh:\n[\s\S]*?\n {4}timeout-minutes: 10\n/);
  });

  it('fetches with the manual force passed through env, never interpolated', () => {
    const step = stepBody(updateFestival, suite.fetchStep);
    expect(step).toContain(suite.fetchArgs);
    expect(step).toContain('pnpm fetch-festival "${args[@]}"');
    expect(step).toContain('[ -n "$FORCE" ] && args+=(--force)');
    expect(step.slice(step.indexOf('run: |'))).not.toContain('inputs.');
  });

  it('tests the festival data files it just wrote, with test files that exist', () => {
    const files = [...stepBody(updateFestival, 'Test').matchAll(/tests\/[\w.-]+\.test\.ts/g)].map((m) => m[0]);
    expect(files).toEqual(suite.testFiles);
    for (const f of files) expect(existsSync(path.join(REPO, f)), f).toBe(true);
  });

  it('commits and reads only its event’s file, as the gate expects', () => {
    const paths = [...updateFestival.matchAll(/\bdata\/[\w./-]+\.json/g)].map((m) => m[0]);
    expect(paths.length).toBeGreaterThan(0);
    for (const p of paths) expect(p, p).toBe(suite.file);
    const commit = stepBody(updateFestival, 'Commit the data that changed');
    expect(commit).toContain(suite.commit);
    expect(commit).toContain('process.stdout.write(`${finals} of ${f.games.length} games final`)');
  });

  it('pushes with a rebase, three tries, undoing a failed rebase between them', () => {
    const push = stepBody(updateFestival, 'Push');
    expect(push).toContain('for i in 1 2 3; do');
    expect(push).toContain('git pull --rebase --autostash origin "${GITHUB_REF_NAME}" && git push origin "HEAD:${GITHUB_REF_NAME}"');
    expect(push).toContain('git rebase --abort');
  });
});

/**
 * The weekly club roster check (update-club-rosters-volleyball.yml, item 2b of docs/MULTI-SPORT.md's club volleyball plan):
 * what it must keep, read from the YAML; its "Decide what to commit" step's own shell, run in a scratch git repo on real
 * copies of the kept roster file (the fetch's fixture) and the real comparison script, with a stand-in for the whole suite;
 * and its "Push" step's, against a scratch origin that moves under it.
 */
describe('the weekly club roster check (update-club-rosters-volleyball.yml)', () => {
  const FILE = 'update-club-rosters-volleyball.yml';
  const yml = read(FILE);
  const code = uncommented(yml);
  const steps = stepNames(yml);
  const at = (name: string) => steps.indexOf(name);

  /** One cron field's values: `*`, lists, ranges and steps, within [lo, hi]. */
  function field(spec: string, lo: number, hi: number): Set<number> | null {
    if (spec === '*') return null;
    const out = new Set<number>();
    for (const part of spec.split(',')) {
      const [range, step] = part.split('/');
      const [a, b] = range === '*' ? [lo, hi] : range.includes('-') ? range.split('-').map(Number) : [Number(range), Number(range)];
      for (let v = a; v <= b; v += step ? Number(step) : 1) out.add(v);
    }
    return out;
  }
  /** Whether a cron line fires on a UTC date, as GitHub's cron does: a restricted day of month and day of week fire on either. */
  function firesOn(cron: string, d: Date): boolean {
    const [, , dom, month, dow] = cron.split(' ');
    const [days, months, weekdays] = [field(dom, 1, 31), field(month, 1, 12), field(dow, 0, 6)];
    if (months && !months.has(d.getUTCMonth() + 1)) return false;
    if (days && weekdays) return days.has(d.getUTCDate()) || weekdays.has(d.getUTCDay());
    if (days) return days.has(d.getUTCDate());
    if (weekdays) return weekdays.has(d.getUTCDay());
    return true;
  }
  const crons = [...yml.matchAll(/^ +- cron: '([^']+)'$/gm)].map((m) => m[1]);
  /** Every date, Dec 1 2026 to Dec 31 2028, on which some line fires. */
  const fired: string[] = [];
  for (let t = Date.UTC(2026, 11, 1); t <= Date.UTC(2028, 11, 31); t += 86_400_000) {
    const d = new Date(t);
    if (crons.some((c) => firesOn(c, d))) fired.push(d.toISOString().slice(0, 10));
  }

  it('runs weekly from Dec 15 to the end of February, on a Tuesday after Dec 15, and in no other month, in any year', () => {
    expect(crons).toHaveLength(2);
    expect(fired.filter((d) => ![12, 1, 2].includes(Number(d.slice(5, 7))))).toEqual([]);
    const first = fired.filter((d) => d >= '2026-12-01' && d <= '2027-02-28');
    expect(first).toEqual(['2026-12-15', '2026-12-22', '2026-12-29', '2027-01-05', '2027-01-12', '2027-01-19', '2027-01-26', '2027-02-02', '2027-02-09', '2027-02-16', '2027-02-23']);
    for (let i = 1; i < first.length; i++) expect((Date.parse(first[i]) - Date.parse(first[i - 1])) / 86_400_000, first[i]).toBe(7);
    // A later year keeps the same lines: three December dates (the 15th on) and every Tuesday of January and February.
    expect(fired.filter((d) => d.startsWith('2027-12'))).toEqual(['2027-12-15', '2027-12-22', '2027-12-29']);
    expect(fired.filter((d) => d.startsWith('2028-0') && d < '2028-03')).toHaveLength(9);
    expect(yml).toMatch(/^ {2}workflow_dispatch:$/m);
  });

  it('starts on no :00 minute, in an hour no other workflow’s cron uses', () => {
    for (const c of crons) expect(c.split(' ')[0], c).not.toBe('0');
    const hours = new Set(crons.flatMap((c) => [...(field(c.split(' ')[1], 0, 23) ?? [])]));
    expect([...hours]).toEqual([10]);
    for (const other of ['ci.yml', 'update-data.yml', 'update-data-basketball.yml', 'update-data-festival.yml', 'update-data-shootingstar.yml', 'update-data-soccer.yml', 'update-data-val-soccer.yml', 'update-data-volleyball.yml']) {
      for (const m of read(other).matchAll(/^ +- cron: '([^']+)'$/gm)) {
        const theirs = field(m[1].split(' ')[1], 0, 23) ?? new Set<number>();
        expect([...theirs].filter((h) => hours.has(h)), `${other}: ${m[1]}`).toEqual([]);
      }
    }
  });

  it('ends red only when a report did not run, or the issue could not be written on the default branch', () => {
    const step = stepBody(yml, 'Fail the run if the check did not finish');
    const final = (env: Record<string, string>) => {
      const r = spawnSync('bash', ['-e', '-c', runBlock(step)], { encoding: 'utf8', env: { ...process.env, MOVED_ROWS: '0', COMPARE_ROWS: '3', ISSUE: 'success', ON_DEFAULT: 'true', ...env } });
      return { status: r.status, out: r.stdout };
    };
    expect(final({})).toEqual({ status: 0, out: '' });
    expect(final({ MOVED_ROWS: '' })).toMatchObject({ status: 1, out: expect.stringContaining("a report did not run (moved ties: '', comparison: '3')") });
    expect(final({ COMPARE_ROWS: '' })).toMatchObject({ status: 1, out: expect.stringContaining("a report did not run (moved ties: '0', comparison: '')") });
    expect(final({ ISSUE: 'failure' })).toMatchObject({ status: 1, out: expect.stringContaining('the issue could not be written or closed (failure)') });
    // Off the default branch the issue step is skipped: that is no failure.
    expect(final({ ISSUE: 'skipped', ON_DEFAULT: 'false' })).toEqual({ status: 0, out: '' });
  });

  it('ci checks each pull request for a stale citation stored for a tie the same change wrote, against the base branch', () => {
    const ci = read('ci.yml');
    const step = stepBody(ci, 'Stale citations');
    expect(step).toContain("if: github.base_ref != ''");
    expect(runBlock(step)).toContain('pnpm -s stale-citations-check --base "$base" --github');
    // The base: the merge commit's first parent when HEAD is one, else the base branch's tip. Run on a shallow merge commit.
    const dir = mkdtempSync(path.join(tmpdir(), 'stale-base-'));
    try {
      const git = (cwd: string, ...args: string[]) => {
        const r = spawnSync('git', args, { cwd, encoding: 'utf8' });
        if (r.status !== 0) throw new Error(`git ${args.join(' ')}: ${r.stderr}`);
        return r.stdout.trim();
      };
      const origin = path.join(dir, 'origin');
      git(dir, 'init', '-q', '-b', 'main', origin);
      git(origin, 'config', 'user.email', 'a@b.c');
      git(origin, 'config', 'user.name', 'n');
      git(origin, 'config', 'uploadpack.allowReachableSHA1InWant', 'true');
      writeFileSync(path.join(origin, 'a'), '1');
      git(origin, 'add', '.');
      git(origin, 'commit', '-qm', 'base');
      const mergeBase = git(origin, 'rev-parse', 'HEAD');
      git(origin, 'checkout', '-qb', 'pr');
      writeFileSync(path.join(origin, 'b'), '1');
      git(origin, 'add', '.');
      git(origin, 'commit', '-qm', 'pr');
      git(origin, 'checkout', '-q', '--detach', mergeBase);
      git(origin, 'merge', '-q', '--no-ff', '-m', 'merge', 'pr');
      git(origin, 'update-ref', 'refs/pull/1/merge', 'HEAD');
      git(origin, 'checkout', '-q', 'main');
      // main moves on after the merge commit was made: its tip is not the base.
      writeFileSync(path.join(origin, 'a'), '2');
      git(origin, 'commit', '-qam', 'later on main');
      const clone = path.join(dir, 'clone');
      git(dir, 'init', '-q', clone);
      git(clone, 'fetch', '-q', '--depth=1', `file://${origin}`, 'refs/pull/1/merge');
      git(clone, 'checkout', '-q', 'FETCH_HEAD');
      git(clone, 'remote', 'add', 'origin', `file://${origin}`);
      const bin = path.join(dir, 'bin');
      mkdirSync(bin);
      writeFileSync(path.join(bin, 'pnpm'), '#!/usr/bin/env bash\necho "pnpm $*"; git cat-file -t "$4" >/dev/null && echo "base present"\n', { mode: 0o755 });
      const r = spawnSync('bash', ['-e', '-c', runBlock(step)], { cwd: clone, encoding: 'utf8', env: { ...process.env, PATH: `${bin}:${process.env.PATH}`, BASE_REF: 'main' } });
      expect(r.status, r.stderr).toBe(0);
      expect(r.stdout).toContain(`pnpm -s stale-citations-check --base ${mergeBase} --github`);
      expect(r.stdout).toContain('base present');
    } finally {
      rmSync(dir, { recursive: true, force: true });
    }
    expect(uncommented(step)).not.toMatch(/continue-on-error/);
    expect(ci.indexOf('- name: Stale citations')).toBeGreaterThan(ci.indexOf('- name: Roster drift'));
  });

  it('has its own concurrency group, never cancelled, and runs for longer than its fetch', () => {
    expect(yml).toMatch(/^concurrency:\n {2}group: update-club-rosters-volleyball\n {2}cancel-in-progress: false$/m);
    expect(code).not.toMatch(/group: update-data\b(?!-)/);
    const job = Number(/^ {4}timeout-minutes: (\d+)$/m.exec(yml)![1]);
    const fetch = Number(/timeout-minutes: (\d+)/.exec(stepBody(yml, 'Fetch the rosters'))![1]);
    // About 1,190 requests, one a second, a retry's wait on top: 25 minutes, and a margin.
    expect(fetch).toBeGreaterThanOrEqual(30);
    expect(job).toBeGreaterThan(fetch);
  });

  it('holds the least permissions it needs, and needs no secret but the default token', () => {
    expect(yml).toMatch(/^permissions:\n {2}contents: write\n {2}issues: write\n\n/m);
    expect(code).not.toMatch(/\bsecrets\./);
    expect(code).not.toMatch(/\$\{\{\s*inputs\./);
    expect([...code.matchAll(/\$\{\{ ([^}]*(?:github\.token|GITHUB_TOKEN)[^}]*) \}\}/g)].map((m) => m[1])).toEqual(['github.token']);
  });

  it('fetches, writes the stale citations, decides (with the whole suite as its gate), reports, commits, pushes, then summarises and files the issue', () => {
    const order = ['Fetch the rosters', 'Record the stale citations', 'Decide what to commit', 'Moved ties', 'Roster comparison', 'Commit the data that changed', 'Push', 'Summary', 'Club roster check issue', 'Fail the run if the check did not finish'].map(at);
    expect(order.every((i) => i >= 0), steps.join(' | ')).toBe(true);
    expect([...order].sort((a, b) => a - b)).toEqual(order);
    expect(at('Install dependencies')).toBeLessThan(at('Fetch the rosters'));
    // A failed fetch, a refused copy and a failed report are outcomes the later steps read, never the end of the run.
    for (const s of ['Fetch the rosters', 'Record the stale citations', 'Moved ties', 'Roster comparison', 'Club roster check issue']) expect(stepBody(yml, s), s).toMatch(/^\s+continue-on-error: true$/m);
    for (const s of ['Decide what to commit', 'Commit the data that changed', 'Push', 'Fail the run if the check did not finish']) expect(uncommented(stepBody(yml, s)), s).not.toMatch(/continue-on-error/);
    // The summary, the issue and the closing verdict come even after a failed push.
    for (const s of ['Summary', 'Club roster check issue', 'Fail the run if the check did not finish']) expect(stepBody(yml, s), s).toMatch(/^\s+if: (always\(\)|always\(\) && .*)$/m);
  });

  it('ends green when the copy was held back (the issue is the signal), and red only for a report that did not run or an issue not written', () => {
    const final = stepBody(yml, 'Fail the run if the check did not finish');
    expect(final).not.toContain('HELD');
    expect(final).toContain('ISSUE: ${{ steps.issue.outcome }}');
    expect(runBlock(final)).toContain('"$ISSUE" != success');
    expect(runBlock(final)).toContain('-z "$MOVED_ROWS"');
    expect(stepBody(yml, 'Decide what to commit')).not.toMatch(/exit [1-9]/);
  });

  it('runs the fetch as the volleyball build, and gates a changed copy on the WHOLE suite, before the commit and after a rebase', () => {
    expect(runBlock(stepBody(yml, 'Fetch the rosters'))).toContain('pnpm fetch-club-rosters:volleyball');
    const decide = runBlock(stepBody(yml, 'Decide what to commit'));
    const push = runBlock(stepBody(yml, 'Push'));
    // `pnpm test`, as ci runs it: no file named, no -t filter, no part of the suite left out.
    for (const block of [decide, push]) {
      expect(block).toMatch(/\btimeout -k 30s "\$SUITE_TIMEOUT" pnpm test > "\$RUNNER_TEMP\/\w+\.log" 2>&1 \|\| status=\$\?/);
      expect(block).not.toMatch(/vitest run|pnpm test [^>]/);
    }
    expect(push).toContain('pnpm --silent moved-club-ties:volleyball --write');
    // The suite takes 3 to 5 minutes: the steps that run it have room, and the job has room for the fetch and three of them.
    // Each suite's own bound sits under its step's, so a hung suite is a held copy with a reason, not a step cut off.
    const minutes = (s: string) => Number(/timeout-minutes: (\d+)/.exec(stepBody(yml, s))![1]);
    const bound = (s: string) => Number(/SUITE_TIMEOUT: (\d+)m/.exec(stepBody(yml, s))![1]);
    expect(minutes('Decide what to commit')).toBeGreaterThan(bound('Decide what to commit'));
    expect(minutes('Push')).toBeGreaterThan(3 * bound('Push'));
    expect(Number(/^ {4}timeout-minutes: (\d+)$/m.exec(yml)![1])).toBeGreaterThan(minutes('Fetch the rosters') + minutes('Decide what to commit') + minutes('Push'));
    // The issue is written whenever Decide ran, cut off or not (never only on the job's success), and only from the default
    // branch: a manual run on another branch leaves the shared issue alone, and its summary says so.
    expect(stepBody(yml, 'Club roster check issue')).toContain("if: always() && steps.keep.outcome != 'skipped' && github.ref_name == github.event.repository.default_branch");
    expect(stepBody(yml, 'Fail the run if the check did not finish')).toContain("if: always() && steps.keep.outcome != 'skipped'");
    expect(stepBody(yml, 'Summary')).toContain('not the default branch: the issue was not written, and this summary is the run\'s only report');
    expect(at('Test the refetched copy')).toBe(-1);
    // No switch anywhere: the suite and the gate are one test, which the stored list makes pass.
    expect(code).not.toContain('CLUB_ROSTERS_REFRESH');
    for (const f of ['tests/club-rosters-file.test.ts', 'tests/moved-club-ties.test.ts', 'scripts/moved-club-ties.ts']) expect(readFileSync(path.join(REPO, f), 'utf8'), f).not.toContain('CLUB_ROSTERS_REFRESH');
    expect(runBlock(stepBody(yml, 'Record the stale citations'))).toContain('pnpm --silent moved-club-ties:volleyball --write');
    // Both reports are the scripts a person runs by hand, and their scripts exist.
    const movedStep = runBlock(stepBody(yml, 'Moved ties'));
    expect(movedStep).toContain('pnpm --silent moved-club-ties:volleyball --json');
    // The findings open the issue; the carried-forward ties are counted apart and never are a finding.
    expect(movedStep).toContain("jq '.findings | length'");
    expect(movedStep).toContain("jq '.carried | length'");
    expect(runBlock(stepBody(yml, 'Roster comparison'))).toContain('pnpm --silent compare-club-rosters:volleyball --json');
    const scripts = JSON.parse(readFileSync(path.join(REPO, 'package.json'), 'utf8')).scripts as Record<string, string>;
    for (const name of ['fetch-club-rosters:volleyball', 'moved-club-ties:volleyball', 'compare-club-rosters:volleyball', 'club-rosters-changed']) expect(scripts[name], name).toBeDefined();
  });

  it('writes both reports to the run’s summary, even a report that did not run, in fences their text cannot close', () => {
    const summary = stepBody(yml, 'Summary');
    expect(summary).toContain('GITHUB_STEP_SUMMARY');
    for (const f of ['moved.txt', 'compare.txt', 'held-reason.txt']) expect(summary).toContain(f);
    expect(summary).toContain('bash scripts/fenced-block.sh');
    expect(runBlock(summary)).not.toMatch(/echo '```'/);
    // The block runs as a script (it was once a line whose nested double quotes were lost).
    const dir = mkdtempSync(path.join(tmpdir(), 'club-roster-summary-'));
    try {
      writeFileSync(path.join(dir, 'moved.txt'), 'Team ```` Name\n');
      const out = path.join(dir, 'summary.md');
      const r = spawnSync('bash', ['-e', '-o', 'pipefail', '-c', runBlock(summary)], {
        cwd: REPO,
        encoding: 'utf8',
        env: { ...process.env, RUNNER_TEMP: dir, GITHUB_STEP_SUMMARY: out, FETCH: 'success', SUITE: 'passed', HELD: 'false', CHANGE: 'x', PUSH: 'pushed', MOVED_ROWS: '0', PAST_ROWS: '0', CARRIED_ROWS: '0', COMPARE_ROWS: '' },
      });
      expect(r.status, r.stderr).toBe(0);
      const text = readFileSync(out, 'utf8');
      expect(text).toContain('`````\nTeam ```` Name\n`````');
      expect(text).toContain('(the report did not run');
      expect(text).toContain('No tie was written: a person moves or adds each one (README, "Club rosters in the other sports").');
      // A held copy: put back, or said not to be when the restore failed (never both).
      const heldSummary = (restored: string): string => {
        const file = path.join(dir, `held-${restored}.md`);
        writeFileSync(path.join(dir, 'held-reason.txt'), 'the suite failed\n');
        const h = spawnSync('bash', ['-e', '-o', 'pipefail', '-c', runBlock(summary)], {
          cwd: REPO,
          encoding: 'utf8',
          env: { ...process.env, RUNNER_TEMP: dir, GITHUB_STEP_SUMMARY: file, FETCH: 'success', SUITE: 'failed', HELD: 'true', RESTORED: restored, ON_DEFAULT: 'true', CHANGE: '', PUSH: '', MOVED_ROWS: '0', PAST_ROWS: '0', CARRIED_ROWS: '0', COMPARE_ROWS: '0' },
        });
        expect(h.status, h.stderr).toBe(0);
        return readFileSync(file, 'utf8');
      };
      expect(heldSummary('true')).toContain('The committed copy was put back and nothing was committed');
      const notRestored = heldSummary('false');
      expect(notRestored).not.toContain('The committed copy was put back');
      expect(notRestored).toContain('the committed copy could not be put back in the run\'s working tree');
      expect(notRestored).toContain('the reports below are of the refetched copy');
    } finally {
      rmSync(dir, { recursive: true, force: true });
    }
  });

  it('commits and stages only the roster copy, with a data: refresh message, and pushes as the festival does', () => {
    const paths = [...code.matchAll(/\bdata\/[\w./-]+\.json/g)].map((m) => m[0]);
    expect(paths.length).toBeGreaterThan(0);
    for (const p of paths) expect(p, p).toBe('data/volleyball/club-rosters.json');
    const commit = stepBody(yml, 'Commit the data that changed');
    expect(commit).toContain('if: steps.keep.outputs.changed == \'true\'');
    expect(commit).toContain('git add data/volleyball/club-rosters.json');
    expect(commit).toContain('git commit -m "data: refresh volleyball club rosters ${DAY} · ${CHANGE}"');
    expect(uncommented(commit)).not.toMatch(/git add (-A|\.)/);
    const push = stepBody(yml, 'Push');
    expect(push).toContain("if: steps.keep.outputs.changed == 'true'");
    expect(push).toContain('for i in 1 2 3; do');
    expect(push).toContain('git pull --rebase --autostash origin "${GITHUB_REF_NAME}"');
    expect(push).toContain('git push origin "HEAD:${GITHUB_REF_NAME}"');
    expect(push).toContain('git rebase --abort');
    expect(push).toContain('exit 1');
    expect(uncommented(push)).not.toMatch(/continue-on-error/);
  });

  it('keeps one issue through scripts/roster-check-issue.sh, with the default token and the reports', () => {
    const step = stepBody(yml, 'Club roster check issue');
    expect(step).toContain('run: scripts/roster-check-issue.sh volleyball');
    expect(step).toContain('GH_TOKEN: ${{ github.token }}');
    for (const v of ['HELD', 'HELD_REASON', 'MOVED_ROWS', 'PAST_ROWS', 'CARRIED_ROWS', 'COMPARE_ROWS', 'MOVED_REPORT', 'COMPARE_REPORT', 'PUSH', 'CHANGE', 'RUN_URL']) expect(step, v).toMatch(new RegExp(`^\\s+${v}: `, 'm'));
    // The push's outcome, so a refresh committed but not pushed is never told as "had not changed", and never closes the issue.
    expect(step).toContain("PUSH: ${{ steps.push.outputs.state || (steps.push.outcome == 'failure' && 'failed') || '' }}");
    expect(existsSync(path.join(REPO, 'scripts', 'roster-check-issue.sh'))).toBe(true);
  });

  /**
   * The "Decide what to commit" step, in a scratch git repo that has the committed copy, with the real comparison script
   * and a stand-in for the whole suite (`pnpm test`: exits $SUITE_STATUS after printing $SUITE_LOG, and logs that it ran).
   */
  describe('Decide what to commit', () => {
    const step = stepBody(yml, 'Decide what to commit');
    const stepEnv = step;
    const FILE_PATH = 'data/volleyball/club-rosters.json';
    const copy = JSON.parse(readFileSync(path.join(REPO, 'tests', 'fixtures', 'tm2sign', 'roster-fetch-expected.json'), 'utf8'));
    const bytes = (c: unknown) => `${JSON.stringify(c, null, 1)}\n`;

    function decide(opts: { fetch: string; stale?: string; working: string | null; suite?: { status: number; log: string; sleep?: number }; timeout?: string; logs?: { fetch?: string }; gitFails?: string[] }) {
      const dir = mkdtempSync(path.join(tmpdir(), 'club-roster-check-'));
      try {
        const repo = path.join(dir, 'repo');
        const temp = path.join(dir, 'temp');
        mkdirSync(path.join(repo, 'data', 'volleyball'), { recursive: true });
        mkdirSync(temp);
        // Stands in for pnpm: the comparison as the real tsx script; `test` as the suite, whose tree it records.
        const bin = path.join(dir, 'bin');
        mkdirSync(bin);
        writeFileSync(
          path.join(bin, 'pnpm'),
          [
            '#!/usr/bin/env bash',
            '[ "$1" = --silent ] && shift',
            'if [ "$1" = test ]; then echo "ran on $(git hash-object data/volleyball/club-rosters.json)" >> "$SUITE_RAN"; printf "%s" "$SUITE_LOG"; [ "$SUITE_SLEEP" = 0 ] || exec sleep "$SUITE_SLEEP"; exit "$SUITE_STATUS"; fi',
            '[ "$1" = club-rosters-changed ] && shift',
            // Quoted, so a checkout path with a space in it still works.
            `exec "${path.join(REPO, 'node_modules', '.bin', 'tsx')}" "${path.join(REPO, 'scripts', 'club-rosters-changed.ts')}" "$@"`,
            '',
          ].join('\n'),
          { mode: 0o755 },
        );
        const git = (...args: string[]) => spawnSync('git', args, { cwd: repo, encoding: 'utf8' });
        if (opts.gitFails) {
          // A git that fails the named subcommands inside the step (the setup above and below uses the real one by path).
          const real = spawnSync('bash', ['-c', 'command -v git'], { encoding: 'utf8' }).stdout.trim();
          writeFileSync(path.join(bin, 'git'), `#!/usr/bin/env bash\ncase " ${opts.gitFails.join(' ')} " in *" $1 "*) echo "git $1 failed" >&2; exit 1 ;; esac\nexec "${real}" "$@"\n`, { mode: 0o755 });
        }
        git('init', '-q');
        git('config', 'user.email', 'a@b.c');
        git('config', 'user.name', 'n');
        writeFileSync(path.join(repo, FILE_PATH), bytes(copy));
        git('add', '.');
        git('commit', '-qm', 'committed');
        if (opts.working !== null) writeFileSync(path.join(repo, FILE_PATH), opts.working);
        if (opts.logs?.fetch) writeFileSync(path.join(temp, 'fetch.log'), opts.logs.fetch);
        const out = path.join(dir, 'output');
        const ran = path.join(dir, 'suite-ran');
        writeFileSync(out, '');
        writeFileSync(ran, '');
        const r = spawnSync('bash', ['-e', '-o', 'pipefail', '-c', runBlock(step)], {
          cwd: repo,
          encoding: 'utf8',
          env: {
            ...process.env,
            PATH: `${bin}:${process.env.PATH}`,
            RUNNER_TEMP: temp,
            GITHUB_OUTPUT: out,
            FETCH: opts.fetch,
            STALE: opts.stale ?? 'success',
            SUITE_STATUS: String(opts.suite?.status ?? 0),
            SUITE_LOG: opts.suite?.log ?? ' Test Files  1 passed (1)\n',
            SUITE_SLEEP: String(opts.suite?.sleep ?? 0),
            // The step's own value unless a case bounds the suite tighter.
            SUITE_TIMEOUT: opts.timeout ?? /SUITE_TIMEOUT: (\S+)/.exec(stepEnv)![1],
            SUITE_RAN: ran,
          },
        });
        const outputs = Object.fromEntries(readFileSync(out, 'utf8').trim().split('\n').map((l) => [l.slice(0, l.indexOf('=')), l.slice(l.indexOf('=') + 1)]));
        return {
          status: r.status,
          stdout: r.stdout,
          outputs,
          rawOutput: readFileSync(out, 'utf8'),
          file: readFileSync(path.join(repo, FILE_PATH), 'utf8'),
          reason: readFileSync(path.join(temp, 'held-reason.txt'), 'utf8'),
          dirty: git('status', '--porcelain').stdout.trim(),
          suiteRan: readFileSync(ran, 'utf8').trim().split('\n').filter(Boolean),
          blob: (text: string) => spawnSync('git', ['hash-object', '--stdin'], { input: text, encoding: 'utf8' }).stdout.trim(),
        };
      } finally {
        rmSync(dir, { recursive: true, force: true });
      }
    }
    const committed = bytes(copy);
    const withPlayer = () => {
      const edited = structuredClone(copy);
      edited.fetchedAt = '2026-12-22T10:31:00.000Z';
      edited.teams[0].players.push({ firstName: 'New', lastName: 'Player', gradYear: null, position: null, playerType: null });
      edited.counts.players += 1;
      return bytes(edited);
    };

    it('puts back the committed copy and holds when the fetch failed, saying why, and runs no suite', () => {
      const r = decide({ fetch: 'failure', working: '{ half a file', logs: { fetch: 'one\ntwo\nFAILED: tm2sign: 503\n' } });
      expect(r.status).toBe(0);
      expect(r.outputs).toMatchObject({ held: 'true', changed: 'false', change: '', suite: 'not run' });
      expect(r.file).toBe(committed);
      expect(r.dirty).toBe('');
      expect(r.reason).toContain('the fetch did not finish');
      expect(r.reason).toContain('FAILED: tm2sign: 503');
      expect(r.suiteRan).toEqual([]);
    });

    it('keeps the new copy to commit when a roster changed and the whole suite passed ON THAT COPY, with a line saying what', () => {
      const working = withPlayer();
      const r = decide({ fetch: 'success', working });
      expect(r.outputs).toMatchObject({ held: 'false', changed: 'true', suite: 'passed' });
      expect(r.outputs.change).toMatch(/^\d+ teams, \d+ players \(\d+ before\); 1 rosters changed, 0 added, 0 dropped$/);
      expect(r.file).toBe(working);
      expect(r.suiteRan).toEqual([`ran on ${r.blob(working)}`]);
    });

    it('puts back the committed copy and holds when the whole suite fails on the new one, naming the tests that failed', () => {
      const log = [' ✓ tests/a.test.ts (3 tests)', ' FAIL  tests/moved-club-ties.test.ts > a case > its name', '\u001b[31mAssertionError: expected 1 to be 2\u001b[39m', 'noise', ' Test Files  1 failed | 300 passed (301)', '      Tests  2 failed | 9000 passed (9002)', ''].join('\n');
      const r = decide({ fetch: 'success', working: withPlayer(), suite: { status: 1, log } });
      expect(r.status).toBe(0);
      expect(r.outputs).toMatchObject({ held: 'true', changed: 'false', suite: 'failed' });
      expect(r.file).toBe(committed);
      expect(r.dirty).toBe('');
      expect(r.reason).toContain('the whole suite (pnpm test) failed on the tree to be committed');
      expect(r.reason).toContain('FAIL  tests/moved-club-ties.test.ts > a case > its name');
      expect(r.reason).toContain('Test Files  1 failed | 300 passed (301)');
      expect(r.reason).toContain('Tests  2 failed | 9000 passed (9002)');
      expect(r.reason).not.toContain('noise');
      expect(r.reason).not.toContain('tests/a.test.ts');
    });

    it('writes one record per output whatever a club name from the source holds (a line break cannot set changed= or held=)', () => {
      const evil = structuredClone(copy);
      evil.fetchedAt = '2026-12-22T10:31:00.000Z';
      const name = 'Evil\nheld=false\nchanged=true\r';
      evil.teams.push({ ...structuredClone(evil.teams[0]), clubId: name, clubName: name, teamId: 9700, url: 'https://tm2sign.com/api/public/scheduler-teams/9700/roster' });
      evil.counts.teams += 1;
      evil.counts.players += evil.teams[0].players.length;
      const r = decide({ fetch: 'success', working: bytes(evil), suite: { status: 1, log: ' Test Files  1 failed (1)\n' } });
      expect(r.rawOutput.trim().split('\n').map((l) => l.slice(0, l.indexOf('=')))).toEqual(['held', 'changed', 'change', 'suite', 'restored']);
      expect(r.outputs).toMatchObject({ held: 'true', changed: 'false', suite: 'failed' });
      expect(r.outputs.change).toContain('new club names with no record mapped: Evil held=false changed=true');
    });

    it('puts the committed bytes back from git show when git checkout fails, and says so when that fails too (the reports are then of the refetched copy)', () => {
      const r = decide({ fetch: 'failure', working: '{ half a file', gitFails: ['checkout'] });
      expect(r.outputs).toMatchObject({ held: 'true', restored: 'true' });
      expect(r.file).toBe(committed);
      expect(r.stdout).toContain('it was written from git show HEAD:data/volleyball/club-rosters.json');
      const both = decide({ fetch: 'failure', working: '{ half a file', gitFails: ['checkout', 'show'] });
      expect(both.status).toBe(0);
      expect(both.outputs).toMatchObject({ held: 'true', restored: 'false' });
      expect(both.file).toBe('{ half a file');
      expect(both.reason).toContain('the committed copy could not be put back (git checkout and git show HEAD:data/volleyball/club-rosters.json both failed)');
    });

    it('bounds the suite: one that does not finish in time is a held copy with a reason, never a step cut off with no outputs', () => {
      expect(step).toMatch(/^\s+SUITE_TIMEOUT: \d+m$/m);
      expect(step).toContain('timeout -k 30s "$SUITE_TIMEOUT" pnpm test');
      const r = decide({ fetch: 'success', working: withPlayer(), suite: { status: 0, log: ' RUN  v4\n', sleep: 30 }, timeout: '1s' });
      expect(r.status).toBe(0);
      expect(r.outputs).toMatchObject({ held: 'true', changed: 'false', suite: 'timed out' });
      expect(r.file).toBe(committed);
      expect(r.dirty).toBe('');
      expect(r.reason).toContain('the whole suite (pnpm test) did not finish within 1s on the tree to be committed');
    });

    it('says what a person does when a league is refused as short: nothing for a short answer, the commands for an event gone or a rolled league list', () => {
      const short = structuredClone(copy);
      const league = short.teams[0].league;
      short.teams = short.teams.filter((t: { league: string }, i: number) => !(t.league === league && i === 0));
      short.counts.teams = short.teams.length;
      short.counts.players = short.teams.reduce((n: number, t: { players: unknown[] }) => n + t.players.length, 0);
      const r = decide({ fetch: 'success', working: bytes(short) });
      expect(r.outputs).toMatchObject({ held: 'true', changed: 'false' });
      expect(r.reason).toContain('A short answer from the source (a list cut off for a week): nothing');
      expect(r.reason).toContain('LEAGUES rolled to a new season');
      for (const command of ['pnpm fetch-club-rosters:volleyball', 'pnpm --silent moved-club-ties:volleyball --write', 'pnpm club-rosters-changed /tmp/committed.json data/volleyball/club-rosters.json', 'pnpm test', 'git commit -m']) expect(r.reason).toContain(command);
    });

    it('points a fetch that fails on a 404 week after week at the league list', () => {
      const r = decide({ fetch: 'failure', working: null, logs: { fetch: 'FAILED: tm2sign: 404\n' } });
      expect(r.reason).toContain('remove it from the fetch\'s LEAGUES');
    });

    it('commits nothing, runs no suite, and puts back the committed bytes, when only the read’s time and the notes’ dates changed', () => {
      const later = structuredClone(copy);
      later.fetchedAt = '2026-12-22T10:31:00.000Z';
      later.notes = later.notes.map((n: string) => n.replace(/read on \d{4}-\d{2}-\d{2}/, 'read on 2026-12-22'));
      expect(bytes(later)).not.toBe(committed);
      const r = decide({ fetch: 'success', working: bytes(later) });
      expect(r.outputs).toMatchObject({ held: 'false', changed: 'false', suite: 'not run' });
      expect(r.outputs.change).toMatch(/^unchanged \(/);
      expect(r.file).toBe(committed);
      expect(r.dirty).toBe('');
      expect(r.suiteRan).toEqual([]);
    });

    it('refuses a copy in which more than a tenth of a league’s listed teams are not listed, a short answer, and puts the committed one back', () => {
      const short = structuredClone(copy);
      const league = short.teams[0].league;
      short.teams = short.teams.filter((t: { league: string }, i: number) => !(t.league === league && i === 0));
      short.counts.teams = short.teams.length;
      short.counts.players = short.teams.reduce((n: number, t: { players: unknown[] }) => n + t.players.length, 0);
      const r = decide({ fetch: 'success', working: bytes(short) });
      expect(r.outputs).toMatchObject({ held: 'true', changed: 'false' });
      expect(r.reason).toContain('the refetched copy was refused');
      expect(r.reason).toContain(`${league}: 1 of the `);
      expect(r.file).toBe(committed);
      expect(r.suiteRan).toEqual([]);
    });

    it('holds, and commits nothing, when the stale citations could not be written', () => {
      const r = decide({ fetch: 'success', stale: 'failure', working: bytes(copy) });
      expect(r.outputs).toMatchObject({ held: 'true', changed: 'false' });
      expect(r.reason).toContain('the stale citations could not be written');
      expect(r.file).toBe(committed);
    });

    it('holds, rather than committing, a copy it cannot read', () => {
      const r = decide({ fetch: 'success', working: '{ not json' });
      expect(r.status).toBe(0);
      expect(r.outputs).toMatchObject({ held: 'true', changed: 'false' });
      expect(r.reason).toContain('the two copies could not be compared');
      expect(r.file).toBe(committed);
    });
  });

  /**
   * The "Push" step, in a clone of a scratch origin, after the run's own commit: the origin can move under it (another
   * commit pushed during the run), refuse every push, or stay as it was. Stand-ins for pnpm: `--write` rewrites the copy when
   * $REWRITE is set (the ties changed under it), and `test` is the whole suite (exits $SUITE_STATUS, logs the tree it ran on).
   */
  describe('Push', () => {
    const step = stepBody(yml, 'Push');
    const FILE_PATH = 'data/volleyball/club-rosters.json';

    function push(opts: { moved?: boolean; samePatch?: boolean; rewrite?: boolean; verdict?: string; suite?: number; sleep?: number; timeout?: string; refuse?: boolean }) {
      const dir = mkdtempSync(path.join(tmpdir(), 'club-roster-push-'));
      try {
        const run = (cwd: string, ...args: string[]) => {
          const r = spawnSync('git', args, { cwd, encoding: 'utf8' });
          if (r.status !== 0) throw new Error(`git ${args.join(' ')}: ${r.stderr}`);
          return r.stdout.trim();
        };
        const origin = path.join(dir, 'origin.git');
        const seed = path.join(dir, 'seed');
        const repo = path.join(dir, 'repo');
        const temp = path.join(dir, 'temp');
        mkdirSync(temp);
        run(dir, 'init', '-q', '--bare', '-b', 'main', origin);
        run(dir, 'init', '-q', '-b', 'main', seed);
        for (const r of [seed]) {
          run(r, 'config', 'user.email', 'a@b.c');
          run(r, 'config', 'user.name', 'n');
        }
        mkdirSync(path.join(seed, 'data', 'volleyball'), { recursive: true });
        writeFileSync(path.join(seed, FILE_PATH), '{"copy": 1}\n');
        writeFileSync(path.join(seed, 'clubs.txt'), 'ties 1\n');
        run(seed, 'add', '.');
        run(seed, 'commit', '-qm', 'base');
        run(seed, 'push', '-q', origin, 'main');
        run(dir, 'clone', '-q', origin, repo);
        run(repo, 'config', 'user.email', 'bot@b.c');
        run(repo, 'config', 'user.name', 'bot');
        // The run's own commit, made after the gate passed on the base.
        writeFileSync(path.join(repo, FILE_PATH), '{"copy": 2}\n');
        run(repo, 'commit', '-qam', 'data: refresh volleyball club rosters');
        if (opts.samePatch) {
          // The same refresh, already pushed (an earlier run's): the rebase drops this run's commit as already applied.
          writeFileSync(path.join(seed, FILE_PATH), '{"copy": 2}\n');
          run(seed, 'commit', '-qam', 'data: refresh volleyball club rosters (earlier)');
          run(seed, 'push', '-q', origin, 'main');
        }
        if (opts.moved) {
          // A person's commit, pushed during the run: it changes the ties.
          writeFileSync(path.join(seed, 'clubs.txt'), 'ties 2\n');
          run(seed, 'commit', '-qam', 'a tie moved');
          run(seed, 'push', '-q', origin, 'main');
        }
        if (opts.refuse) writeFileSync(path.join(origin, 'hooks', 'pre-receive'), '#!/bin/sh\nexit 1\n', { mode: 0o755 });
        const bin = path.join(dir, 'bin');
        mkdirSync(bin);
        writeFileSync(
          path.join(bin, 'pnpm'),
          [
            '#!/usr/bin/env bash',
            '[ "$1" = --silent ] && shift',
            'if [ "$1" = test ]; then echo "suite on $(cat clubs.txt) / $(cat data/volleyball/club-rosters.json)" >> "$CALLS"; [ "$SUITE_SLEEP" = 0 ] || exec sleep "$SUITE_SLEEP"; exit "$SUITE_STATUS"; fi',
            'if [ "$1" = moved-club-ties:volleyball ] && [ "$2" = --write ]; then echo "write" >> "$CALLS"; [ -z "$REWRITE" ] || echo \'{"copy": 2, "staleCitations": 1}\' > data/volleyball/club-rosters.json; exit 0; fi',
            'if [ "$1" = club-rosters-changed ]; then echo "compare $(cat "$2") / $(cat "$3")" >> "$CALLS"; echo "$VERDICT"; exit 0; fi',
            // The two reports, run again on the tree to be pushed: counts the summary and the issue then read.
            'if [ "$1" = moved-club-ties:volleyball ] && [ "$2" = --json ]; then echo \'{"findings": [1, 2], "past": [], "carried": [3]}\' > "$3"; echo "moved again"; exit 0; fi',
            'if [ "$1" = compare-club-rosters:volleyball ] && [ "$2" = --json ]; then echo \'[{"outcome": "match", "tie": "none"}]\' > "$3"; echo "compared again"; exit 0; fi',
            'exit 9',
            '',
          ].join('\n'),
          { mode: 0o755 },
        );
        const out = path.join(dir, 'output');
        const calls = path.join(dir, 'calls');
        writeFileSync(out, '');
        writeFileSync(calls, '');
        const r = spawnSync('bash', ['-e', '-o', 'pipefail', '-c', runBlock(step).replace(/sleep \$\(\(i \* 5\)\)/g, 'true')], {
          cwd: repo,
          encoding: 'utf8',
          env: { ...process.env, PATH: `${bin}:${process.env.PATH}`, RUNNER_TEMP: temp, GITHUB_OUTPUT: out, GITHUB_REF_NAME: 'main', SUITE_STATUS: String(opts.suite ?? 0), SUITE_SLEEP: String(opts.sleep ?? 0), VERDICT: opts.verdict ?? 'changed: 1 rosters changed', SUITE_TIMEOUT: opts.timeout ?? /SUITE_TIMEOUT: (\S+)/.exec(step)![1], REWRITE: opts.rewrite ? '1' : '', CALLS: calls },
        });
        const reasonFile = path.join(temp, 'held-reason.txt');
        const output = readFileSync(out, 'utf8');
        return {
          status: r.status,
          output,
          outputs: Object.fromEntries(output.trim().split('\n').filter(Boolean).map((l) => [l.slice(0, l.indexOf('=')), l.slice(l.indexOf('=') + 1)])),
          stdout: r.stdout,
          moved: existsSync(path.join(temp, 'moved.txt')) ? readFileSync(path.join(temp, 'moved.txt'), 'utf8') : '',
          calls: readFileSync(calls, 'utf8').trim().split('\n').filter(Boolean),
          // The origin's history, newest first, and its copy.
          log: run(dir, '--git-dir', origin, 'log', '--format=%s', 'main').split('\n'),
          pushed: run(dir, '--git-dir', origin, 'show', `main:${FILE_PATH}`),
          reason: existsSync(reasonFile) ? readFileSync(reasonFile, 'utf8') : '',
        };
      } finally {
        rmSync(dir, { recursive: true, force: true });
      }
    }

    it('pushes the tested commit as it is when nothing moved under it: no second write, no second suite', () => {
      const r = push({});
      expect(r.status).toBe(0);
      expect(r.output).toBe('state=pushed\n');
      expect(r.calls).toEqual([]);
      expect(r.log).toEqual(['data: refresh volleyball club rosters', 'base']);
    });

    it('after a rebase onto a commit pushed during the run, writes the stale citations, compares with the new base and runs the whole suite on the tree it then pushes, and runs both reports again on it', () => {
      const r = push({ moved: true });
      expect(r.status).toBe(0);
      expect(r.outputs).toEqual({ state: 'pushed', moved_rows: '2', past_rows: '0', carried_rows: '1', compare_rows: '1' });
      expect(r.calls).toEqual(['write', 'compare {"copy": 1} / {"copy": 2}', 'suite on ties 2 / {"copy": 2}']);
      expect(r.moved).toBe('moved again\n');
      expect(r.log).toEqual(['data: refresh volleyball club rosters', 'a tie moved', 'base']);
    });

    it('holds, pushing nothing, when the copy against the new base is refused as short or is no change', () => {
      for (const verdict of ['refused: ncva-power-2026: 600 of the 600 teams it listed are not listed now', 'unchanged: only the read\'s time and the notes\' dates differ']) {
        const r = push({ moved: true, verdict });
        expect(r.status).toBe(0);
        expect(r.outputs.state, verdict).toBe('held');
        expect(r.log).toEqual(['a tie moved', 'base']);
        expect(r.reason).toContain(`the copy against the new base's is not a change to push (${verdict}); nothing was pushed`);
        expect(r.calls.some((c) => c.startsWith('suite'))).toBe(false);
      }
    });

    it('treats a refresh upstream already holds (the rebase dropped the commit) as pushed, never amending upstream’s commit', () => {
      const r = push({ samePatch: true });
      expect(r.status).toBe(0);
      expect(r.outputs).toEqual({ state: 'pushed', already: 'true' });
      expect(r.stdout).toContain('upstream already held this run\'s refresh');
      expect(r.log).toEqual(['data: refresh volleyball club rosters (earlier)', 'base']);
      // The stored list changed against upstream's ties: a commit of its own on top, tested and pushed.
      const w = push({ samePatch: true, rewrite: true });
      expect(w.outputs).toMatchObject({ state: 'pushed', already: 'true' });
      expect(w.log).toEqual(["data: volleyball club rosters' stale citations after the refresh", 'data: refresh volleyball club rosters (earlier)', 'base']);
      expect(w.pushed).toBe('{"copy": 2, "staleCitations": 1}');
      expect(w.calls).toEqual(['write', 'compare {"copy": 2} / {"copy": 2, "staleCitations": 1}', 'suite on ties 1 / {"copy": 2, "staleCitations": 1}']);
    });

    it('amends its own commit when the stored list changed after the rebase, and tests and pushes that', () => {
      const r = push({ moved: true, rewrite: true });
      expect(r.outputs.state).toBe('pushed');
      expect(r.calls).toEqual(['write', 'compare {"copy": 1} / {"copy": 2, "staleCitations": 1}', 'suite on ties 2 / {"copy": 2, "staleCitations": 1}']);
      expect(r.pushed).toBe('{"copy": 2, "staleCitations": 1}');
      expect(r.log).toEqual(['data: refresh volleyball club rosters', 'a tie moved', 'base']);
    });

    it('pushes nothing when the suite fails after the rebase: the copy is held, the reason written, and the step (the run) stays green', () => {
      const r = push({ moved: true, suite: 1 });
      expect(r.status).toBe(0);
      expect(r.output).toBe('state=held\n');
      expect(r.moved).toBe('');
      expect(r.log).toEqual(['a tie moved', 'base']);
      expect(r.pushed).toBe('{"copy": 1}');
      expect(r.reason).toContain('the whole suite (pnpm test) failed or did not finish within 10m, so nothing was pushed');
    });

    it('holds, and pushes nothing, when the suite does not finish in time after the rebase', () => {
      expect(step).toMatch(/^\s+SUITE_TIMEOUT: \d+m$/m);
      const r = push({ moved: true, sleep: 30, timeout: '1s' });
      expect(r.status).toBe(0);
      expect(r.output).toBe('state=held\n');
      expect(r.log).toEqual(['a tie moved', 'base']);
      expect(r.reason).toContain('did not finish within 1s, so nothing was pushed');
    });

    it('fails the step after three refused pushes, saying so in its output for the issue', () => {
      const r = push({ refuse: true });
      expect(r.status).toBe(1);
      expect(r.output).toBe('state=failed\n');
      expect(r.log).toEqual(['base']);
    });
  });
});
