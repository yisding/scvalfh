/**
 * scripts/refresh/restore-refused-files.sh, the Test step of the soccer, basketball and volleyball refreshes (which
 * pass it tests/refresh, the refresh gate): run in a scratch git repository with a stand-in `pnpm` on PATH whose tests
 * fail while a named file holds this run's content, so each case can say which file group the tests refuse.
 */
import { spawnSync } from 'node:child_process';
import { chmodSync, existsSync, mkdirSync, mkdtempSync, readFileSync, rmSync, writeFileSync } from 'node:fs';
import { tmpdir } from 'node:os';
import path from 'node:path';

import { afterAll, describe, expect, it } from 'vitest';

import { REPO } from '../support/helpers';

const SCRIPT = path.join(REPO, 'scripts', 'refresh', 'restore-refused-files.sh');

/** Each run's scratch directory, removed when the file is done. */
const scratch: string[] = [];
afterAll(() => {
  for (const dir of scratch) rmSync(dir, { recursive: true, force: true });
});

/**
 * A stand-in pnpm. `exec vitest` of the gate fails while any file named in $BAD (space-separated) still says "new".
 * `build-players` (the registry rebuilt by scripts/refresh/refresh-player-registry.sh --sync) writes a
 * data/players.json that says which rosters and stats it was built over, and fails while a file named in $BAD_BUILD
 * still says "new"; the registry's own tests, which --sync runs on it, fail while a file named in $BAD_REGISTRY still
 * does.
 */
const FAKE_PNPM = `#!/usr/bin/env bash
echo "pnpm $*" >> "$CALLS"
case "$*" in
  *build-players*)
    for f in $BAD_BUILD; do
      if grep -q new "$f"; then echo "FAILED: cannot build over $f"; exit 1; fi
    done
    printf 'rosters=%s stats=%s\\n' "$(cat data/soccer/rosters.json)" "$(cat data/soccer/player-stats.json)" > data/players.json
    exit 0 ;;
  *tests/ingest/player-registry/players-registry.test.ts*)
    for f in $BAD_REGISTRY; do
      if grep -q new "$f"; then echo "FAIL the registry over $f"; exit 1; fi
    done
    exit 0 ;;
esac
for f in $BAD; do
  if grep -q new "$f"; then echo "FAIL because of $f"; exit 1; fi
done
exit 0
`;

const git = (cwd: string, ...args: string[]) => {
  const r = spawnSync('git', args, { cwd, encoding: 'utf8' });
  if (r.status !== 0) throw new Error(`git ${args.join(' ')}: ${r.stderr}`);
  return r.stdout;
};

const FILES = {
  jv: ['data/soccer/jv.json'],
  freshman: ['data/soccer/freshman.json'],
  stats: ['data/soccer/player-stats.json'],
  rosters: ['data/soccer/rosters.json', 'data/soccer/jv-rosters.json'],
};
type Group = keyof typeof FILES;
/** The player registry: built from the rosters and the stats both, so a file of neither group. */
const REGISTRY = 'data/players.json';
const BUILD = 'pnpm -s build-players --no-stamp';
/** The registry's own tests, run by --sync on a registry it rebuilt. */
const REGISTRY_TEST = 'pnpm exec vitest run tests/ingest/player-registry/players-registry.test.ts';
const TEST = 'pnpm exec vitest run tests/refresh';

/**
 * A repository with every file committed as "old" (and the registry built over them); `changed` groups then hold
 * "new", with the registry as the registry step left it (built over this run's rosters and stats), and the tests
 * fail while any file of `bad` still does (`always`: they fail whatever is restored). The registry does not build
 * while a file of `badBuild` holds "new", and fails its own tests while a file of `badRegistry` does.
 */
function run(changed: Group[], bad: string[] | 'always', badBuild: string[] = [], badRegistry: string[] = []) {
  const dir = mkdtempSync(path.join(tmpdir(), 'refresh-test-'));
  scratch.push(dir);
  const bin = path.join(dir, '.bin');
  mkdirSync(bin);
  mkdirSync(path.join(dir, 'data', 'soccer'), { recursive: true });
  writeFileSync(path.join(bin, 'pnpm'), FAKE_PNPM);
  chmodSync(path.join(bin, 'pnpm'), 0o755);
  writeFileSync(path.join(dir, 'always'), 'new\n');
  for (const f of Object.values(FILES).flat()) writeFileSync(path.join(dir, f), '"old"\n');
  writeFileSync(path.join(dir, REGISTRY), registryOver('old', 'old'));
  writeFileSync(path.join(dir, '.gitignore'), '.bin/\ncalls\nout\nalways\nheld-back/\n');
  git(dir, 'init', '-q');
  git(dir, '-c', 'user.email=t@example.com', '-c', 'user.name=t', 'add', '.');
  git(dir, '-c', 'user.email=t@example.com', '-c', 'user.name=t', 'commit', '-q', '-m', 'base');
  for (const g of changed) for (const f of FILES[g]) writeFileSync(path.join(dir, f), '"new"\n');
  if (changed.includes('rosters') || changed.includes('stats')) {
    writeFileSync(path.join(dir, REGISTRY), registryOver(changed.includes('rosters') ? 'new' : 'old', changed.includes('stats') ? 'new' : 'old'));
  }
  const calls = path.join(dir, 'calls');
  const out = path.join(dir, 'out');
  writeFileSync(calls, '');
  writeFileSync(out, '');
  const res = spawnSync('bash', [SCRIPT, 'soccer', 'tests/refresh'], {
    cwd: dir,
    encoding: 'utf8',
    env: {
      ...process.env,
      PATH: `${bin}:${process.env.PATH}`,
      CALLS: calls,
      GITHUB_OUTPUT: out,
      BAD: bad === 'always' ? 'always' : bad.join(' '),
      BAD_BUILD: badBuild.join(' '),
      BAD_REGISTRY: badRegistry.join(' '),
      HELD_BACK_DIR: path.join(dir, 'held-back'),
      // The script's own mktemp files land in the scratch directory, and go with it.
      TMPDIR: path.join(dir, '.bin'),
    },
  });
  const read = (rel: string) => readFileSync(path.join(dir, rel), 'utf8');
  const isNew = (g: Group) => FILES[g].every((f) => read(f).includes('new'));
  const held = (g: string) => existsSync(path.join(dir, 'held-back', `${g}.txt`));
  const calls_ = read('calls').trim().split('\n').filter(Boolean);
  return {
    ...res,
    read,
    isNew,
    held,
    calls: calls_,
    /** The runs of the gate, and the rebuilds of the registry between them. */
    runs: calls_.filter((c) => c === TEST),
    builds: calls_.filter((c) => c === BUILD),
    outputs: read('out').trim().split('\n').filter(Boolean),
  };
}

/** The stand-in registry built over rosters and stats of the given content. */
function registryOver(rosters: 'old' | 'new', stats: 'old' | 'new') {
  return `rosters="${rosters}" stats="${stats}"\n`;
}

describe('scripts/refresh/restore-refused-files.sh', () => {
  it('runs the named tests once, and restores nothing, when they pass', () => {
    const r = run(['jv', 'stats', 'rosters'], []);
    expect(r.status, r.stdout).toBe(0);
    expect(r.calls).toEqual([TEST]);
    expect(r.outputs).toEqual([]);
    expect(['jv', 'stats', 'rosters'].every((g) => r.isNew(g as Group))).toBe(true);
    expect(r.read(REGISTRY)).toBe(registryOver('new', 'new'));
  });

  it('puts back only the rosters when they are what the tests refuse, keeps the stats and JV games, and leaves the registry the kept stats build', () => {
    const r = run(['jv', 'stats', 'rosters'], ['data/soccer/rosters.json']);
    expect(r.status, r.stdout).toBe(0);
    expect(r.isNew('jv')).toBe(true);
    expect(r.isNew('stats')).toBe(true);
    for (const f of FILES.rosters) expect(r.read(f), f).toContain('old');
    expect(r.outputs).toEqual(['restored=true', 'restored_rosters=true']);
    expect(r.stdout).toContain("::warning::the soccer tests refused this run's rosters");
    // Until 2026-12-20 the committed registry went back with the rosters, behind the stats this run kept.
    expect(r.read(REGISTRY)).toBe(registryOver('old', 'new'));
  });

  it('puts this run’s registry back after a trial that was not the answer, before the next', () => {
    // The stats are tried first (the registry rebuilt without them; the tests still fail), then the rosters.
    const r = run(['stats', 'rosters'], ['data/soccer/rosters.json']);
    expect(r.status, r.stdout).toBe(0);
    expect(r.calls).toEqual([TEST, BUILD, REGISTRY_TEST, TEST, BUILD, REGISTRY_TEST, TEST]);
    expect(r.isNew('stats')).toBe(true);
    expect(r.outputs).toEqual(['restored=true', 'restored_rosters=true']);
    expect(r.read(REGISTRY)).toBe(registryOver('old', 'new'));
  });

  it('says why it held a group back in $HELD_BACK_DIR/<group>.txt (the held-back issue quotes it), and nothing for the others', () => {
    const r = run(['jv', 'stats', 'rosters'], ['data/soccer/rosters.json']);
    expect(r.status, r.stdout).toBe(0);
    expect(r.read('held-back/rosters.txt')).toContain("the soccer tests (tests/refresh) failed with this run's rosters");
    expect(r.read('held-back/rosters.txt')).toContain('FAIL because of data/soccer/rosters.json');
    for (const g of ['jv', 'stats']) expect(r.held(g), g).toBe(false);
  });

  it('puts back only the stats file when it is the one refused, and keeps the rosters', () => {
    const r = run(['jv', 'stats', 'rosters'], ['data/soccer/player-stats.json']);
    expect(r.status, r.stdout).toBe(0);
    expect(r.isNew('jv')).toBe(true);
    expect(r.isNew('rosters')).toBe(true);
    expect(r.read('data/soccer/player-stats.json')).toContain('old');
    expect(r.outputs).toEqual(['restored=true', 'restored_stats=true']);
    // The registry never lists a player of stats that are not committed: it is rebuilt over the rosters alone.
    expect(r.read(REGISTRY)).toBe(registryOver('new', 'old'));
    expect(r.builds).toHaveLength(1);
  });

  it('restores the committed registry, with no rebuild, when the refused stats were all the registry was rebuilt over', () => {
    const r = run(['jv', 'stats'], ['data/soccer/player-stats.json']);
    expect(r.status, r.stdout).toBe(0);
    expect(r.isNew('jv')).toBe(true);
    expect(r.outputs).toEqual(['restored=true', 'restored_stats=true']);
    expect(r.read(REGISTRY)).toBe(registryOver('old', 'old'));
    expect(r.builds).toEqual([]);
  });

  it('leaves the registry alone when the group refused is not one it is built from', () => {
    const r = run(['jv', 'stats', 'rosters'], ['data/soccer/jv.json']);
    expect(r.status, r.stdout).toBe(0);
    expect(r.calls).toEqual([TEST, TEST]);
    expect(r.outputs).toEqual(['restored=true', 'restored_jv=true']);
    expect(r.read(REGISTRY)).toBe(registryOver('new', 'new'));
  });

  it('does not take a group for the answer when the registry does not rebuild without it', () => {
    // Without this run's stats the registry does not build (over the new rosters), so the tests are not asked;
    // without its rosters they still fail; with both back the committed registry stands and they pass.
    const r = run(['stats', 'rosters'], ['data/soccer/player-stats.json'], ['data/soccer/rosters.json']);
    expect(r.status, r.stdout).toBe(0);
    expect(r.stdout).toContain("::warning::the player registry does not rebuild, or fails its tests, without this run's stats");
    expect(r.calls).toEqual([TEST, BUILD, BUILD, REGISTRY_TEST, TEST, TEST]);
    expect(r.outputs).toEqual(['restored=true', 'restored_stats=true', 'restored=true', 'restored_rosters=true']);
    expect(r.read(REGISTRY)).toBe(registryOver('old', 'old'));
  });

  it('nor when the registry rebuilt without it fails its own tests, which the gate does not run', () => {
    // The gate refuses the stats, and would pass without them; but the registry built over the new rosters alone
    // fails tests/ingest/player-registry/players-registry.test.ts, so that registry is not committed: both go back.
    const r = run(['stats', 'rosters'], ['data/soccer/player-stats.json'], [], ['data/soccer/rosters.json']);
    expect(r.status, r.stdout).toBe(0);
    expect(r.calls).toEqual([TEST, BUILD, REGISTRY_TEST, BUILD, REGISTRY_TEST, TEST, TEST]);
    expect(r.outputs).toEqual(['restored=true', 'restored_stats=true', 'restored=true', 'restored_rosters=true']);
    expect(r.read(REGISTRY)).toBe(registryOver('old', 'old'));
  });

  it('never tries a group this run did not change', () => {
    const r = run(['rosters'], ['data/soccer/rosters.json']);
    expect(r.status, r.stdout).toBe(0);
    expect(r.calls).toEqual([TEST, TEST]);
    expect(r.outputs).toEqual(['restored=true', 'restored_rosters=true']);
    expect(r.read(REGISTRY)).toBe(registryOver('old', 'old'));
  });

  it('puts every changed group back for a last run when no one group explains the failure', () => {
    const r = run(['jv', 'stats', 'rosters'], ['data/soccer/jv.json', 'data/soccer/rosters.json']);
    expect(r.status, r.stdout).toBe(0);
    expect(r.runs).toHaveLength(5);
    expect(r.builds).toHaveLength(2);
    expect(['jv', 'stats', 'rosters'].some((g) => r.isNew(g as Group))).toBe(false);
    expect(r.read(REGISTRY)).toBe(registryOver('old', 'old'));
    expect(r.outputs).toEqual(['restored=true', 'restored_jv=true', 'restored=true', 'restored_stats=true', 'restored=true', 'restored_rosters=true']);
  });

  it('puts back this run’s freshman games alone when they are what the tests refuse', () => {
    const r = run(['jv', 'freshman', 'stats'], ['data/soccer/freshman.json']);
    expect(r.status, r.stdout).toBe(0);
    expect(r.isNew('freshman')).toBe(false);
    expect(r.isNew('jv') && r.isNew('stats')).toBe(true);
    expect(r.outputs).toEqual(['restored=true', 'restored_freshman=true']);
  });

  it('fails when the tests fail on the committed files too (a bad snapshot), and when nothing it could restore changed', () => {
    expect(run(['jv', 'rosters'], 'always').status).toBe(1);
    const none = run([], 'always');
    expect(none.status).toBe(1);
    expect(none.stdout).toContain('::error::the soccer tests failed and none of the soccer stats, JV or freshman games or rosters changed in this run');
  });
});
