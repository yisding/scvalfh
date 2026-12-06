/**
 * The GitHub Actions workflows hold their logic in YAML shell, where a reworded step or a moved file fails silently.
 * These read the workflow files as text and hold them to the scripts and data they drive.
 */

import { spawnSync } from 'node:child_process';
import { mkdirSync, mkdtempSync, readFileSync, rmSync, writeFileSync, existsSync } from 'node:fs';
import { tmpdir } from 'node:os';
import path from 'node:path';

import { describe, expect, it } from 'vitest';

import { localDateKey } from '../lib/format';
import {
  FESTIVAL_EVENTS,
  festivalClubSlugs,
  festivalDivisionSlugs,
  festivalTeamSlugs,
  getFestival,
  type FestivalEventId,
  type FestivalSlot,
} from '../lib/festival/festival';
import { festivalCrons } from '../lib/festival/festival-crons';
import { withFixtureGames } from '../lib/results/fixture-games';
import { lastUpdatedUrl } from '../lib/sources/tourneymachine';

import { getClubSlugs } from '../lib/players/clubs';
import { getJvGameSlugs } from '../lib/jv/jv';
import { LEAGUE_IDS, TOURNAMENT_LEAGUE_IDS, seasonWindowBounds } from '../lib/leagues';
import { loadSnapshot } from '../lib/snapshot/snapshot-load';
import { REPO, runScript } from './helpers';

const read = (name: string) => readFileSync(path.join(REPO, '.github', 'workflows', name), 'utf8');
const update = read('update-data.yml');
/**
 * The one job the soccer, basketball and volleyball refreshes run (a reusable workflow, `on: workflow_call`): until
 * 2026-12-06 each of the three held a copy of it.
 */
const updateSport = read('update-data-sport.yml');
/** The soccer site's refresh (SCVAL_SPORT=soccer): its crons, its manual input, and what it tells the shared job. */
const updateSoccer = read('update-data-soccer.yml');
/** The basketball site's refresh (SCVAL_SPORT=basketball). */
const updateBasketball = read('update-data-basketball.yml');
/** The volleyball site's refresh (SCVAL_SPORT=volleyball). */
const updateVolleyball = read('update-data-volleyball.yml');
/** The VAL middle school soccer site's refresh (SCVAL_SPORT=val-soccer): the league's own pages, no players. */
const updateValSoccer = read('update-data-val-soccer.yml');
/** The National Hockey Festival's results (field hockey's build, data/field-hockey/festival.json), Nov 26-28 2026. */
const updateFestival = read('update-data-festival.yml');
/** Shooting Star Thanksgiving's results (field hockey's build, data/field-hockey/shootingstar.json), Nov 27-29 2026. */
const updateShootingStar = read('update-data-shootingstar.yml');
const updates = [update, updateSoccer, updateBasketball, updateVolleyball, updateValSoccer, updateFestival, updateShootingStar];

/**
 * The festival's game slots as TourneyMachine first published them (festivalSlots of data/field-hockey/festival.json on
 * 2026-11-26), frozen: the workflow's crons are held to the derivation over these, never over the live file.
 */
const FROZEN_SLOTS: FestivalSlot[] = JSON.parse(readFileSync(path.join(REPO, 'tests', 'fixtures', 'festival', 'slots-2026.json'), 'utf8'));
/** Shooting Star's slots as first published (2026-11-28), frozen the same way. */
const FROZEN_STAR_SLOTS: FestivalSlot[] = JSON.parse(readFileSync(path.join(REPO, 'tests', 'fixtures', 'shootingstar', 'slots-2026.json'), 'utf8'));

describe('the player stats step', () => {
  const step = stepBody(update, 'Fetch player stats');

  it('runs the stats script, after the snapshot and before the tests', () => {
    expect(step).toContain('pnpm fetch-player-stats "${args[@]}"');
    const at = (s: string) => update.indexOf(s);
    expect(at('- name: Fetch data')).toBeLessThan(at('- name: Fetch player stats'));
    expect(at('- name: Fetch player stats')).toBeLessThan(at('- name: Test'));
  });

  it('can never fail the run: a stats outage must not cost the day’s scores', () => {
    expect(step).toMatch(/continue-on-error: true/);
  });

  it('passes the manual force and leagues inputs through env, as fetch-data does, validated', () => {
    expect(step).toContain("FORCE: ${{ github.event_name == 'workflow_dispatch' && inputs.force && '1' || '' }}");
    expect(step).toContain("LEAGUES: ${{ github.event_name == 'workflow_dispatch' && inputs.leagues || '' }}");
    expect(step).toContain('[ -n "$FORCE" ] && args+=(--force)');
    expect(step).toContain('[[ "$LEAGUES" =~ ^[a-z0-9,-]+$ ]]');
    expect(step).toContain('args+=(--leagues "$LEAGUES")');
    // Never interpolated into the script itself.
    expect(step.slice(step.indexOf('run: |'))).not.toContain('inputs.');
  });

  it('is not described as SCVAL-only: it covers every league', () => {
    expect(update).not.toMatch(/SCVAL[- ]only/i);
    expect(update).not.toMatch(/15 SCVAL teams/);
  });
});

describe('the JV games step', () => {
  const step = stepBody(update, 'Fetch JV games');

  it('runs the JV script, after the stats and before the tests', () => {
    expect(step).toContain('pnpm fetch-jv "${args[@]}"');
    const at = (s: string) => update.indexOf(s);
    expect(at('- name: Fetch player stats')).toBeLessThan(at('- name: Fetch JV games'));
    expect(at('- name: Fetch JV games')).toBeLessThan(at('- name: Test'));
  });

  it('can never fail the run: a JV outage must not cost the day’s scores', () => {
    expect(step).toMatch(/continue-on-error: true/);
    expect(step).toMatch(/timeout-minutes: \d+/);
  });

  it('passes the manual force and leagues inputs through env, validated, never interpolated', () => {
    expect(step).toContain("FORCE: ${{ github.event_name == 'workflow_dispatch' && inputs.force && '1' || '' }}");
    expect(step).toContain("LEAGUES: ${{ github.event_name == 'workflow_dispatch' && inputs.leagues || '' }}");
    expect(step).toContain('[[ "$LEAGUES" =~ ^[a-z0-9,-]+$ ]]');
    expect(step.slice(step.indexOf('run: |'))).not.toContain('inputs.');
  });

  it('is committed when it changed, alone or riding along with the snapshot or the stats', () => {
    const commit = stepBody(update, 'Commit the data that changed');
    expect(commit).toContain('if git diff --quiet -- data/field-hockey/jv.json; then JV=false; else JV=true; fi');
    expect(commit).toContain('git commit -m "data: refresh JV games ${DAY} (${JV_SUMMARY})"');
    expect(commit).toContain('${JV_TAIL}"');
  });
});

/**
 * The Test step runs after the stats step, which is allowed to fail; a stats file the suite refuses
 * must not cost the snapshot commit either. The step's own shell runs here, in a scratch git repo
 * whose `pnpm test` fails whenever a data file says "bad".
 */
describe('the Test step never lets a stats file block the snapshot', () => {
  const step = stepBody(update, 'Test');
  const script = runBlock(step);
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
    // `pnpm test` passes unless a data file says "bad"; every call is logged.
    writeFileSync(
      path.join(bin, 'pnpm'),
      '#!/usr/bin/env bash\necho "pnpm $*" >> "$CALLS"\n! grep -q bad data/field-hockey/player-stats.json data/field-hockey/snapshot.json data/field-hockey/jv.json\n',
      { mode: 0o755 },
    );
    return { dir, bin };
  }

  function runStep(files: { stats?: string; snapshot?: string; jv?: string }) {
    const { dir, bin } = repo(files);
    const output = path.join(dir, '.github-output');
    const calls = path.join(dir, '.calls');
    writeFileSync(output, '');
    writeFileSync(calls, '');
    // GitHub's default shell for `run:` on ubuntu is `bash -e -o pipefail`.
    const res = spawnSync('bash', ['-e', '-o', 'pipefail', '-c', script], {
      cwd: dir,
      encoding: 'utf8',
      env: { ...process.env, PATH: `${bin}:${process.env.PATH}`, GITHUB_OUTPUT: output, CALLS: calls, RUNNER_TEMP: dir },
    });
    return {
      code: res.status,
      stats: readFileSync(path.join(dir, 'data', 'field-hockey', 'player-stats.json'), 'utf8'),
      jv: readFileSync(path.join(dir, 'data', 'field-hockey', 'jv.json'), 'utf8'),
      output: readFileSync(output, 'utf8'),
      calls: readFileSync(calls, 'utf8').trim().split('\n').filter(Boolean),
    };
  }

  it('found the step and its script', () => {
    expect(step).toContain('id: test');
    expect(step).not.toMatch(/continue-on-error/);
    expect(script).toContain('git checkout -- data/field-hockey/player-stats.json');
  });

  it('passes as it is when the suite passes, keeping the new stats', () => {
    const r = runStep({ stats: '{"stats":"new"}\n' });
    expect(r.code).toBe(0);
    expect(r.stats).toBe('{"stats":"new"}\n');
    expect(r.calls).toEqual(['pnpm test']);
    expect(r.output).toBe('');
  });

  it('restores the committed stats file and passes when only the new one failed the suite', () => {
    const r = runStep({ stats: '{"stats":"bad"}\n' });
    expect(r.code).toBe(0);
    expect(r.stats).toBe(committed);
    expect(r.calls).toEqual(['pnpm test', 'pnpm test']);
    expect(r.output).toContain('stats_restored=true');
  });

  it('still fails when the suite fails with the committed stats file restored', () => {
    const r = runStep({ stats: '{"stats":"bad"}\n', snapshot: '{"snapshot":"bad"}\n' });
    expect(r.code).toBe(1);
    expect(r.stats).toBe(committed);
    expect(r.calls).toEqual(['pnpm test', 'pnpm test']);
  });

  it('fails at once, restoring nothing, when the stats file did not change', () => {
    const r = runStep({ snapshot: '{"snapshot":"bad"}\n' });
    expect(r.code).toBe(1);
    expect(r.calls).toEqual(['pnpm test']);
    expect(r.output).toBe('');
  });

  it('restores the committed JV file first and passes when only the new one failed the suite', () => {
    const r = runStep({ stats: '{"stats":"new"}\n', jv: '{"jv":"bad"}\n' });
    expect(r.code).toBe(0);
    expect(r.jv).toBe(committedJv);
    expect(r.stats).toBe('{"stats":"new"}\n');
    expect(r.calls).toEqual(['pnpm test', 'pnpm test']);
    expect(r.output).toContain('jv_restored=true');
    expect(r.output).not.toContain('stats_restored');
  });

  it('keeps a good new JV file when only the new stats file failed the suite', () => {
    const r = runStep({ stats: '{"stats":"bad"}\n', jv: '{"jv":"new"}\n' });
    expect(r.code).toBe(0);
    expect(r.jv).toBe('{"jv":"new"}\n');
    expect(r.stats).toBe(committed);
    expect(r.calls).toEqual(['pnpm test', 'pnpm test', 'pnpm test']);
    expect(r.output).toContain('stats_restored=true');
    expect(r.output).not.toContain('jv_restored');
  });

  it('restores both files when neither alone is enough', () => {
    const r = runStep({ stats: '{"stats":"bad"}\n', jv: '{"jv":"bad"}\n' });
    expect(r.code).toBe(0);
    expect(r.jv).toBe(committedJv);
    expect(r.stats).toBe(committed);
    expect(r.calls).toEqual(['pnpm test', 'pnpm test', 'pnpm test', 'pnpm test']);
    expect(r.output).toContain('jv_restored=true');
    expect(r.output).toContain('stats_restored=true');
  });

  it('fails when restoring the JV file was not enough and the stats file did not change', () => {
    const r = runStep({ jv: '{"jv":"new"}\n', snapshot: '{"snapshot":"bad"}\n' });
    expect(r.code).toBe(1);
    expect(r.jv).toBe(committedJv);
    expect(r.calls).toEqual(['pnpm test', 'pnpm test']);
  });

  it('runs before the commit step, which reads the restored file as no stats change', () => {
    expect(update.indexOf('- name: Test')).toBeLessThan(update.indexOf('- name: Commit the data that changed'));
    expect(stepBody(update, 'Commit the data that changed')).toContain(
      'if git diff --quiet -- data/field-hockey/player-stats.json; then STATS=false; else STATS=true; fi',
    );
  });
});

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

describe('the claims file travels with the snapshot', () => {
  // How each workflow writes a file of its sport's folder: a literal path, or, in the shared job, `"$dir/<file>"`
  // (dir="data/$SCVAL_SPORT").
  const literal = (dir: string) => (file: string) => `${dir}/${file}`;
  const sports: [string, (file: string) => string, string][] = [
    ['field hockey', literal('data/field-hockey'), update],
    ['soccer, basketball and volleyball (the shared job)', (file) => `"$dir/${file}"`, updateSport],
    ['val-soccer', literal('data/val-soccer'), updateValSoccer],
  ];
  const esc = (v: string) => v.replace(/[.*+?^${}()|[\]\\/]/g, '\\$&');
  for (const [name, p, text] of sports) {
    it(`${name}: staged behind a guard wherever the snapshot is, and reverted with it`, () => {
      const claims = p('claims.json');
      // Every snapshot staging line is followed by a guarded add of the claims file (it may not exist yet).
      const snapAdds = [...text.matchAll(new RegExp(`^\\s*git add ${esc(p('snapshot.json'))} ${esc(p('snapshot.meta.json'))}[^\n]*$`, 'gm'))];
      const guarded = [...text.matchAll(new RegExp(`^\\s*git add [^\n]*\n\\s*if \\[ -e ${esc(claims)} \\]; then\n\\s*git add ${esc(claims)}\n\\s*fi$`, 'gm'))];
      expect(snapAdds.length).toBeGreaterThan(0);
      expect(guarded.length).toBe(snapAdds.length);
      // No other `git add` names it.
      expect([...text.matchAll(new RegExp(`git add [^\n]*${esc(claims)}`, 'g'))].length).toBe(snapAdds.length);
      // The no-snapshot-change branch reverts it with the snapshot, removing a new untracked one.
      expect(text).toContain(`git checkout -- ${p('snapshot.json')} ${p('snapshot.meta.json')}\n`);
      expect(text).toContain(`git checkout -- ${claims} 2>/dev/null || rm -f ${claims}`);
    });
  }
});

describe('the VAL middle school soccer refresh', () => {
  it('builds the VAL data: SCVAL_SPORT=val-soccer for the whole job', () => {
    expect(updateValSoccer).toMatch(/^ {4}env:\n {6}SCVAL_SPORT: val-soccer$/m);
  });

  it('commits and restores only data/val-soccer/ files, and reads no player', () => {
    const paths = [...updateValSoccer.matchAll(/git (?:add|checkout --) ([^\n|]+)/g)].flatMap((m) => m[1].replace(/ 2>.*$/, '').trim().split(/\s+/));
    expect(paths.length).toBeGreaterThan(0);
    for (const p of paths) expect(p.startsWith('data/val-soccer/'), p).toBe(true);
    expect(updateValSoccer).not.toMatch(/fetch-rosters|fetch-player-stats|refresh-player-registry/);
  });

  it('tests the VAL data files it just wrote', () => {
    expect(stepBody(updateValSoccer, 'Test')).toContain('vitest run tests/val-soccer.test.ts');
  });
});

/**
 * What a caller passes the shared job: the `with:` block of its one job, as written (a quoted value unquoted).
 */
function withOf(text: string): Record<string, string> {
  const block = /^ {4}with:\n((?: {6}.*\n?|\n)+)/m.exec(text);
  const out: Record<string, string> = {};
  for (const m of (block?.[1] ?? '').matchAll(/^ {6}(\w+): (.*)$/gm)) out[m[1]] = m[2].replace(/^'(.*)'$/, '$1');
  return out;
}

const cronsOf = (text: string): string[] => [...text.matchAll(/^ +- cron: '([^']+)'$/gm)].map((m) => m[1]);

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
    for (const step of ['Commit the data that changed', 'Push']) expect(runBlock(stepBody(updateSport, step))).toContain('dir="data/$SCVAL_SPORT"\n');
  });

  it('passes every input through env, never interpolated into a script', () => {
    const names = [...updateSport.matchAll(/^ {6}- name: (.+)$/gm)].map((m) => m[1]);
    expect(names.length).toBeGreaterThan(10);
    for (const name of names) expect(runBlock(stepBody(updateSport, name)), name).not.toContain('inputs.');
    expect(stepBody(updateSport, 'Fetch data')).toContain("FORCE: ${{ inputs.force && '1' || '' }}");
  });

  it('rebuilds and tests the player registry after the roster fetch, and never fails the refresh over it', () => {
    const body = stepBody(updateSport, 'Rebuild the player registry');
    expect(body).toContain('run: scripts/refresh-player-registry.sh "$SCVAL_SPORT"');
    expect(body).toContain('continue-on-error: true');
    const order = ['Fetch rosters', 'Rebuild the player registry', 'Test'].map((n) => updateSport.indexOf(`- name: ${n}\n`));
    expect(order.every((i) => i >= 0)).toBe(true);
    expect([...order].sort((a, b) => a - b)).toEqual(order);
    // The Test step puts back only the file group the tests refuse; its rosters group carries the registry rebuilt
    // from them (scripts/refresh-test.sh, tests/refresh-test.test.ts).
    expect(runBlock(stepBody(updateSport, 'Test'))).toContain('scripts/refresh-test.sh "$SCVAL_SPORT" "${tests[@]}"');
    // Roster drift is reported after the tests, never fatal, and before the commit.
    const drift = stepBody(updateSport, 'Report roster drift');
    expect(drift).toContain('run: pnpm -s roster-drift --github');
    expect(drift).toContain('continue-on-error: true');
    expect(updateSport.indexOf('- name: Test\n')).toBeLessThan(updateSport.indexOf('- name: Report roster drift\n'));
    expect(updateSport.indexOf('- name: Report roster drift\n')).toBeLessThan(updateSport.indexOf('- name: Commit the data that changed\n'));
    // A registry step that did not succeed, its timeout included (which kills the script before it restores),
    // commits neither rosters nor registry.
    const commit = stepBody(updateSport, 'Commit the data that changed');
    expect(commit).toContain('REGISTRY: ${{ steps.registry.outcome }}');
    expect(commit).toContain('registry="$(scripts/refresh-player-registry.sh --files)"\n          if [ "$REGISTRY" != "success" ]; then\n            git checkout -- "$dir/rosters.json" "$dir/jv-rosters.json" $registry');
    expect(commit.indexOf('"$REGISTRY" != "success"')).toBeLessThan(commit.indexOf('git add'));
    // A rebase onto a commit that changed the registry's curation rebuilds and retests it before pushing, or pushes nothing.
    const push = stepBody(updateSport, 'Push');
    // ($registry carries the files filed by person: a rebuild that re-keys them commits them, never holds the refresh back.)
    expect(push).toContain('git diff --quiet "$before" HEAD~1 -- data/player-identity.json $registry');
    expect(push).toContain('pnpm -s build-players --no-stamp \\\n');
    expect(push).not.toMatch(/build-players --no-stamp && git diff --quiet/);
    expect(push).toContain('&& pnpm exec vitest run tests/players-registry.test.ts');
    expect(push.indexOf('git pull --rebase')).toBeLessThan(push.indexOf('build-players'));
    expect(push.indexOf('build-players')).toBeLessThan(push.indexOf('git push'));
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
    stub('.bin/pnpm', 'echo "pnpm $*" >> "$CALLS"');
    // `date +%u` is the roster gate's day of the week; anything else is the real date.
    stub('.bin/date', 'if [ "$*" = "+%u" ]; then echo "$FAKE_DOW"; else /bin/date "$@"; fi');
    stub('scripts/refresh-player-registry.sh', 'if [ "${1:-}" = "--files" ]; then echo "data/players.json"; else echo "registry $*" >> "$CALLS"; fi');
    stub('scripts/refresh-test.sh', 'echo "refresh-test $*" >> "$CALLS"');
    stub('scripts/held-back-issues.sh', 'echo "held-back $*" >> "$CALLS"');
    write('data/players.json', { v: 1 });
    for (const [file, value] of Object.entries(files)) write(`data/${sport}/${file}`, value);
    // The step's scratch files (RUNNER_TEMP is this folder here) are not the repository's.
    writeFileSync(path.join(dir, '.gitignore'), '.calls\n.output\nprevious-*-meta.json\n');
    git('init', '-q');
    git('add', '.');
    git('commit', '-q', '-m', 'init');
    const run = (step: string, env: Record<string, string>) => {
      const output = path.join(dir, '.output');
      writeFileSync(output, '');
      writeFileSync(calls, '');
      const script = runBlock(stepBody(updateSport, step));
      expect(script, step).not.toBe('');
      // GitHub's default shell for `run:` on ubuntu is `bash -e -o pipefail`.
      const res = spawnSync('bash', ['-e', '-o', 'pipefail', '-c', script], {
        cwd: dir,
        encoding: 'utf8',
        env: { ...process.env, PATH: `${path.join(dir, '.bin')}:${process.env.PATH}`, GITHUB_OUTPUT: output, CALLS: calls, RUNNER_TEMP: dir, SCVAL_SPORT: sport, ...env },
      });
      return {
        code: res.status,
        log: `${res.stdout}${res.stderr}`,
        calls: readFileSync(calls, 'utf8').trim().split('\n').filter(Boolean),
        output: Object.fromEntries(readFileSync(output, 'utf8').trim().split('\n').filter(Boolean).map((l) => l.split('=') as [string, string])),
      };
    };
    return { dir, git, write, run };
  }

  it('Fetch data: the caller’s flags, split on spaces, then the manual force', () => {
    const s = scratch('soccer');
    expect(s.run('Fetch data', { FETCH_ARGS: '--no-vnn', FORCE: '' }).calls).toEqual(['pnpm fetch-data --no-vnn']);
    expect(s.run('Fetch data', { FETCH_ARGS: '--no-sblive --no-vnn --no-cifss', FORCE: '1' }).calls).toEqual(['pnpm fetch-data --no-sblive --no-vnn --no-cifss --force']);
    // No flag at all is an empty array, which `set -u` must not trip on.
    const bare = s.run('Fetch data', { FETCH_ARGS: '', FORCE: '' });
    expect(bare.code, bare.log).toBe(0);
    expect(bare.calls).toEqual(['pnpm fetch-data']);
    rmSync(s.dir, { recursive: true, force: true });
  });

  it('Fetch JV games and Fetch freshman games: the same, the freshman level only where the sport has it', () => {
    const s = scratch('volleyball');
    expect(s.run('Fetch JV games', { JV_ARGS: '--no-sblive', FORCE: '' }).calls).toEqual(['pnpm fetch-jv --no-sblive']);
    expect(s.run('Fetch JV games', { JV_ARGS: '', FORCE: '1' }).calls).toEqual(['pnpm fetch-jv --force']);
    expect(s.run('Fetch freshman games', { FORCE: '' }).calls).toEqual(['pnpm fetch-jv --level freshman']);
    const freshman = stepBody(updateSport, 'Fetch freshman games');
    expect(freshman).toContain('        if: inputs.freshman\n');
    expect(freshman).toContain('continue-on-error: true');
    rmSync(s.dir, { recursive: true, force: true });
  });

  it('Fetch rosters: a scheduled run reads them only on the caller’s Monday morning cron; any other run always', () => {
    // Owner decision, 2026-11-13: one scheduled run a week reads the roster pages; a manual run always does.
    const s = scratch('soccer');
    const morning = '30 14 * 1-3,11-12 *';
    const both = ['pnpm fetch-rosters', 'pnpm fetch-rosters --level jv'];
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
    rmSync(s.dir, { recursive: true, force: true });
  });

  it('Test and Held-back issues: the sport, then the caller’s test files and the groups the sport has', () => {
    const s = scratch('basketball');
    expect(s.run('Test', { TESTS: 'tests/basketball.test.ts tests/game-aliases.test.ts' }).calls).toEqual(['refresh-test basketball tests/basketball.test.ts tests/game-aliases.test.ts']);
    expect(s.run('Held-back issues', { FRESHMAN_LEVEL: 'true' }).calls).toEqual(['held-back basketball stats jv freshman rosters']);
    expect(s.run('Held-back issues', { FRESHMAN_LEVEL: 'false' }).calls).toEqual(['held-back basketball stats jv rosters']);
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

describe.each([
  { sport: 'soccer', text: updateSoccer, crons: ['30 14 * 1-3,11-12 *', '30 5 * 1-3,11-12 *'] },
  // After the other two refreshes, in the basketball season's months.
  { sport: 'basketball', text: updateBasketball, crons: ['7 15 * 1-3,11-12 *', '7 6 * 1-3,11-12 *'] },
  // Owner decision, 2026-11-21: weekly, Saturday mornings, with the season over; after field hockey's refresh.
  { sport: 'volleyball', text: updateVolleyball, crons: ['20 14 * 8-11 6'] },
])('the $sport refresh', ({ sport, text, crons }) => {
  const w = withOf(text);

  it(`calls the shared job for ${sport}, with the manual force and nothing else of its own to run`, () => {
    expect(text).toMatch(/^jobs:\n {2}refresh:\n(?: {4}#.*\n)* {4}uses: \.\/\.github\/workflows\/update-data-sport\.yml\n {4}with:$/m);
    expect(text).not.toMatch(/^\s*(steps|runs-on):/m);
    expect(w.sport).toBe(sport);
    expect(w.force).toBe("${{ github.event_name == 'workflow_dispatch' && inputs.force }}");
    expect(text).toMatch(/^ {2}workflow_dispatch:\n {4}inputs:\n {6}force:\n {8}description: .*\n {8}type: boolean\n {8}default: false$/m);
    expect(text).toContain(`name: update-data-${sport}\n`);
  });

  it('passes only inputs the shared job declares', () => {
    const declared = [...updateSport.slice(0, updateSport.indexOf('\npermissions:')).matchAll(/^ {6}(\w+):$/gm)].map((m) => m[1]);
    expect(declared).toEqual(['sport', 'force', 'fetch_args', 'jv_args', 'freshman', 'rosters_cron', 'tests']);
    for (const key of Object.keys(w)) expect(declared, key).toContain(key);
  });

  it('gives the job the permissions it uses: it can be given no more than its caller has', () => {
    expect(text).toMatch(/^permissions:\n {2}contents: write\n(?: {2}#.*\n)* {2}issues: write$/m);
  });

  it('runs on its own crons', () => {
    expect(cronsOf(text)).toEqual(crons);
  });

  it('tests the data files it just wrote, with test files that exist', () => {
    const files = w.tests.split(' ');
    expect(files[0]).toBe(`tests/${sport}.test.ts`);
    // The file that follows every old game URL of the snapshot to its page (lib/game-urls.ts aliases).
    expect(files).toContain('tests/game-aliases.test.ts');
    for (const f of files) expect(existsSync(path.join(REPO, f)), f).toBe(true);
  });

  if (sport === 'volleyball') {
    it('reads no si.com page, no school calendar and no cifsshome.org listing', () => {
      // A girls volleyball season is past the listing's 60-page cap in every Section, so its report is never whole.
      expect(w.fetch_args).toBe('--no-sblive --no-vnn --no-cifss');
      expect(w.jv_args).toBe('--no-sblive');
    });

    it('has no freshman level, and reads the roster pages on every run, the refresh being weekly itself', () => {
      expect(w.freshman).toBeUndefined();
      expect(w.rosters_cron).toBeUndefined();
      expect(existsSync(path.join(REPO, 'data', sport, 'freshman.json'))).toBe(false);
    });
  } else {
    it('reads si.com (scores and JV team pages) but no school calendar, which is field hockey’s', () => {
      expect(w.fetch_args).toBe('--no-vnn');
      expect(w.jv_args).toBeUndefined();
    });

    it('has a freshman level, and reads the roster pages on its Monday morning cron, which exists', () => {
      expect(w.freshman).toBe('true');
      expect(existsSync(path.join(REPO, 'data', sport, 'freshman.json'))).toBe(true);
      expect(crons).toContain(w.rosters_cron);
      // The morning run: its hour (UTC) is 14 or 15, never an evening run's.
      expect(Number(w.rosters_cron.split(' ')[1])).toBeGreaterThanOrEqual(13);
    });
  }
});

describe('the refreshes never run beside each other', () => {
  it('one concurrency group, never cancelled: field hockey’s and every sport’s', () => {
    // The festival's and Shooting Star's refreshes alone have their own groups (their headers say why); only each
    // writes its event's file.
    for (const u of updates.filter((u) => u !== updateFestival && u !== updateShootingStar)) {
      expect(u).toMatch(/^concurrency:\n {2}group: update-data\n {2}cancel-in-progress: false$/m);
    }
    expect(updateFestival).toMatch(/^concurrency:\n {2}group: update-data-festival\n {2}cancel-in-progress: false$/m);
    expect(updateShootingStar).toMatch(/^concurrency:\n {2}group: update-data-shootingstar\n {2}cancel-in-progress: false$/m);
  });
});

describe('the manual fetch inputs', () => {
  const fetch = stepBody(update, 'Fetch data');

  it('passes accept_regression as --accept-regression, through env and validated', () => {
    expect(update).toMatch(/^ {6}accept_regression:\n {8}description: /m);
    expect(fetch).toContain("ACCEPT_REGRESSION: ${{ github.event_name == 'workflow_dispatch' && inputs.accept_regression || '' }}");
    expect(fetch).toContain('[[ "$ACCEPT_REGRESSION" =~ ^[a-z0-9,-]+$ ]]');
    expect(fetch).toContain('args+=(--accept-regression "$ACCEPT_REGRESSION")');
    // Never interpolated into the script itself.
    expect(fetch.slice(fetch.indexOf('run: |'))).not.toContain('inputs.');
  });
});

describe('the field hockey refresh stops at the season window, before it installs anything', () => {
  // Owner decision, 2026-11-14: the window ends after the last final (Nov 14; extended on 2026-11-21 to Nov 28,
  // for one weekly run), and a fire outside it costs no checkout, install or test run. The `window` job has none of the repo's code, so it carries the
  // two dates itself; this holds them to the sections' windows the scripts' own guard reads.
  // The job's only step, so its body ends where the next job starts.
  const gate = stepBody(update, 'Season window').split('\n  refresh:\n')[0];
  const script = gate
    .slice(gate.indexOf('run: |') + 'run: |'.length)
    .split('\n')
    .map((l) => l.replace(/^ {10}/, ''))
    .join('\n');

  /** The gate's script on a given Pacific day (a `date` that prints it), and what it wrote to GITHUB_OUTPUT. */
  function runGate(today: string, force = ''): string {
    const dir = mkdtempSync(path.join(tmpdir(), 'window-gate-'));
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
    const { start, end } = seasonWindowBounds();
    expect(gate).toContain(`SEASON_START: '${start}'`);
    expect(gate).toContain(`SEASON_END: '${end}'`);
    expect(gate).toContain('TZ=America/Los_Angeles date +%F');
  });

  it('is in season on the window’s two ends and out of season the day before and the day after', () => {
    expect(runGate('2026-08-01')).toBe('in_season=true');
    expect(runGate('2026-11-28')).toBe('in_season=true');
    expect(runGate('2026-07-31')).toBe('in_season=false');
    expect(runGate('2026-11-29')).toBe('in_season=false');
  });

  it('runs out of season only when a manual run forces it, the input passed through env', () => {
    expect(runGate('2026-12-05', '1')).toBe('in_season=true');
    expect(gate).toContain("FORCE: ${{ github.event_name == 'workflow_dispatch' && inputs.force && '1' || '' }}");
    expect(gate.slice(gate.indexOf('run: |'))).not.toContain('inputs.');
  });

  it('the refresh job, checkout included, runs only when the window job says so', () => {
    expect(update).toMatch(/\n {2}refresh:\n {4}needs: window\n {4}if: needs\.window\.outputs\.in_season == 'true'\n/);
    expect(update).toMatch(/\n {2}window:\n[\s\S]*?\n {6}in_season: \$\{\{ steps\.check\.outputs\.in_season \}\}\n/);
    const windowJob = update.slice(update.indexOf('\n  window:\n'), update.indexOf('\n  refresh:\n'));
    expect(windowJob).not.toMatch(/uses: |pnpm/);
  });

  it('fires once a week, in no month the window never reaches: every in-window run is August to November in UTC', () => {
    // Owner decision, 2026-11-21: weekly (Saturday mornings) with the season over.
    const crons = [...update.matchAll(/cron: '([^']+)'/g)].map((m) => m[1]);
    expect(crons).toEqual(['0 14 * 8-11 6']);
    // The window's last Pacific day is a Saturday, and its 14:00 UTC fire is the same UTC day.
    const { end } = seasonWindowBounds();
    const lastFire = new Date(`${end}T14:00:00Z`);
    expect(lastFire.getUTCDay()).toBe(6);
    expect(lastFire.getUTCMonth() + 1).toBeLessThanOrEqual(11);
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

describe('the Stage D gate runs the cloudflare job’s checks', () => {
  const ci = read('ci.yml');
  const gate = readFileSync(path.join(REPO, 'scripts', 'stage-gate-d.sh'), 'utf8');

  it('requires the Build Output config and fails on an env file in the Worker output', () => {
    for (const text of [ci, gate]) {
      expect(text).toContain('pnpm exec tsx scripts/assert-vinext-prerender.ts --cloudflare');
      expect(text).toContain('pnpm exec tsx scripts/assert-budgets.ts --worker-only');
      expect(text).toContain('test -f .cloudflare/output/v0/config.json');
      expect(text).toContain(`find .cloudflare/output \\( -name '.dev.vars*' -o -name '.env*' \\) -print`);
    }
  });
});

/**
 * scripts/assert-prerender.ts over a synthetic `.next/server/app` that holds exactly what the
 * build prerenders for data/field-hockey/snapshot.json and data/field-hockey/clubs.json, plus whatever a case adds. `next
 * start` caches the 404 of an unknown param's opengraph-image there (a 0-byte `.body` + a `.meta`
 * with status 404), so the assertion must still pass on a `.next` that has served the smoke script
 * or a crawler.
 */
describe('assert:prerender on a .next that has served traffic', () => {
  const SNAPSHOT = path.join(REPO, 'data', 'field-hockey', 'snapshot.json');
  // Loaded as the build (and the script) loads it: a file written before a league was added is upgraded.
  const stored = loadSnapshot(JSON.parse(readFileSync(SNAPSHOT, 'utf8')));
  // As the site reads it (lib/data.ts): a league fixture no source lists is a game with a page of its own.
  const snapshot = { ...stored, games: withFixtureGames(stored.games, stored.officialFixtures ?? [], localDateKey(stored.fetchedAt), stored.fetchedAt).games };
  const OK_META = JSON.stringify({ status: 200, headers: { 'content-type': 'image/png' } });
  const NOT_FOUND_META = JSON.stringify({ headers: {}, status: 404 });

  function tree(extra: Record<string, string>): string {
    const root = mkdtempSync(path.join(tmpdir(), 'scvalfh-prerender-'));
    const app = path.join(root, '.next', 'server', 'app');
    const put = (rel: string, body = '') => {
      mkdirSync(path.dirname(path.join(app, rel)), { recursive: true });
      writeFileSync(path.join(app, rel), body);
    };
    for (const p of ['index', 'about', 'standings', 'schedule', 'playoffs', 'teams', 'leaders', 'history/2025-26', 'clubs', 'club-calendar', 'commits', 'recruiting', 'jv', 'draft/awards', 'festival', 'festival/schedule', 'festival/clubs', 'shootingstar', 'shootingstar/schedule', 'shootingstar/clubs', 'winterescape', 'sunshine']) {
      put(`${p}.html`);
    }
    put('opengraph-image.body');
    put('standings/opengraph-image.body');
    const families: Record<string, string[]> = {
      standings: [...LEAGUE_IDS],
      schedule: [...LEAGUE_IDS],
      playoffs: [...TOURNAMENT_LEAGUE_IDS],
      game: snapshot.games.map((g) => g.slug!),
      scores: [...new Set(snapshot.games.map((g) => g.dateKey))],
      teams: snapshot.teams.map((t) => t.slug),
      // One page per listed JV game (app/jv/game/[id]), each with its OG card.
      'jv/game': getJvGameSlugs(),
    };
    // A team page carries both sections on every team, in every league.
    const body = (family: string) =>
      family === 'teams' ? '<main><section id="player-stats"></section><section id="roster"></section></main>' : '';
    for (const [family, params] of Object.entries(families)) {
      for (const p of params) {
        put(`${family}/${p}.html`, body(family));
        put(`${family}/${p}/opengraph-image.body`, 'png');
        put(`${family}/${p}/opengraph-image.meta`, OK_META);
      }
    }
    // One page per club of data/field-hockey/clubs.json (DESIGN §17), and no OG card: the clubs pages take the
    // root one.
    for (const slug of getClubSlugs()) put(`clubs/${slug}.html`);
    // One JV calendar per league (app/jv/[league]), no OG card either.
    for (const league of LEAGUE_IDS) put(`jv/${league}.html`);
    // The National Hockey Festival (DESIGN §35): one page per division (beside the fixed festival/schedule and
    // festival/clubs pages), club and team of data/field-hockey/festival.json, all on the root OG card.
    for (const division of festivalDivisionSlugs()) put(`festival/${division}.html`);
    for (const club of festivalClubSlugs()) put(`festival/clubs/${club}.html`);
    for (const team of festivalTeamSlugs()) put(`festival/teams/${team}.html`);
    for (const division of festivalDivisionSlugs('shootingstar')) put(`shootingstar/${division}.html`);
    for (const club of festivalClubSlugs('shootingstar')) put(`shootingstar/clubs/${club}.html`);
    for (const team of festivalTeamSlugs('shootingstar')) put(`shootingstar/teams/${team}.html`);
    for (const [rel, body] of Object.entries(extra)) put(rel, body);
    return root;
  }

  function run(root: string) {
    return runScript('scripts/assert-prerender.ts', [], { cwd: root, env: { ...process.env, SCVAL_SNAPSHOT: SNAPSHOT } });
  }

  const notFound = (rel: string) => ({ [`${rel}.body`]: '', [`${rel}.meta`]: NOT_FOUND_META });

  it('passes on the build alone', () => {
    const r = run(tree({}));
    expect(r.output).toContain('assert-prerender: ok');
    expect(r.status).toBe(0);
  });

  it('ignores the opengraph-image 404s next start cached for unknown params', () => {
    const r = run(
      tree({
        ...notFound('standings/nope/opengraph-image'),
        ...notFound('standings/__proto__/opengraph-image'),
        ...notFound('schedule/nope/opengraph-image'),
        ...notFound('playoffs/scval/opengraph-image'),
        ...notFound('scores/2026-01-01/opengraph-image'),
        ...notFound('teams/nope/opengraph-image'),
        ...notFound('game/sblive:1/opengraph-image'),
      }),
    );
    expect(r.output).toContain('ignoring 7 opengraph-image 404(s)');
    expect(r.output).toContain('assert-prerender: ok');
    expect(r.status).toBe(0);
  });

  it('fails a team page that lost its Roster or Player stats section, naming the team', () => {
    const slug = snapshot.teams[30].slug; // a BVAL/PCAL/MCAL team, not an SCVAL one
    const r = run(tree({ [`teams/${slug}.html`]: '<main><section id="roster"></section></main>' }));
    expect(r.output).toContain(`team page section(s) missing: ${slug} (#player-stats)`);
    expect(r.status).toBe(1);
  });

  it('fails a clubs page that is not a club of data/field-hockey/clubs.json, or a club with no page, naming it', () => {
    const extra = run(tree({ 'clubs/nope.html': '' }));
    expect(extra.output).toContain('FAIL clubs/: 1 unexpected page(s) prerendered: nope');
    expect(extra.status).toBe(1);

    const root = tree({});
    const slug = getClubSlugs()[0];
    rmSync(path.join(root, '.next', 'server', 'app', 'clubs', `${slug}.html`));
    const missing = run(root);
    expect(missing.output).toContain(`FAIL clubs/: 1 expected page(s) not prerendered: ${slug}`);
    expect(missing.status).toBe(1);
  });

  it('holds each festival family to its own pages: the fixed ones beside the divisions are none, a stray one is named', () => {
    const ok = run(tree({}));
    expect(ok.output).toMatch(new RegExp(`festival ${festivalDivisionSlugs().length}/${festivalDivisionSlugs().length} divisions`));
    const extra = run(tree({ 'festival/nope.html': '', 'festival/teams/nope.html': '' }));
    expect(extra.output).toContain('FAIL festival/: 1 unexpected page(s) prerendered: nope');
    expect(extra.output).toContain('FAIL festival/teams/: 1 unexpected page(s) prerendered: nope');
    expect(extra.status).toBe(1);

    const root = tree({});
    const team = festivalTeamSlugs()[0];
    rmSync(path.join(root, '.next', 'server', 'app', 'festival', 'teams', `${team}.html`));
    const missing = run(root);
    expect(missing.output).toContain(`FAIL festival/teams/: 1 expected page(s) not prerendered: ${team}`);
    expect(missing.status).toBe(1);
  });

  it('still fails on a served card without its page, with or without a .meta', () => {
    const extras: Array<Record<string, string>> = [
      { 'standings/nope/opengraph-image.body': 'png', 'standings/nope/opengraph-image.meta': OK_META },
      { 'standings/nope/opengraph-image.body': 'png' },
    ];
    for (const extra of extras) {
      const r = run(tree(extra));
      expect(r.output).toContain('FAIL standings/: opengraph-image without its page: standings/nope/opengraph-image');
      expect(r.status).toBe(1);
    }
  });
});

/**
 * scripts/assert-vinext-prerender.ts reports like the other build-output gates: a missing build is
 * one line and exit 1, never a stack trace.
 */
describe('assert-vinext-prerender before a vinext build', () => {
  it('fails in one line, naming the file it needs and the build that writes it', () => {
    const root = mkdtempSync(path.join(tmpdir(), 'scvalfh-vinext-'));
    const res = runScript('scripts/assert-vinext-prerender.ts', [], { cwd: root });
    expect(res.stderr.trim()).toBe(
      'assert-vinext-prerender: dist/server/vinext-prerender.json does not exist; ' +
        'run `pnpm build:vinext` (or `pnpm build:cloudflare`) first',
    );
    expect(res.status).toBe(1);
  });
});
