/**
 * scripts/refresh-player-registry.sh, the refresh workflows' player-registry step: run in a scratch git repository
 * with a stand-in `pnpm` on PATH, so the build and the registry tests can be made to pass or fail at will.
 */
import { spawnSync } from 'node:child_process';
import { chmodSync, existsSync, mkdirSync, mkdtempSync, readFileSync, writeFileSync } from 'node:fs';
import { tmpdir } from 'node:os';
import path from 'node:path';

import { describe, expect, it } from 'vitest';

import { REPO } from './helpers';

const SCRIPT = path.join(REPO, 'scripts', 'refresh-player-registry.sh');

/** A stand-in pnpm: `build-players` writes a rebuilt registry or fails as the real one does; `exec vitest` passes or fails. */
const FAKE_PNPM = `#!/usr/bin/env bash
echo "pnpm $*" >> "$CALLS"
case "$*" in
  *build-players*)
    if [ "$FAKE_BUILD" = fail ]; then
      echo "build-players: soccer 26-27"
      echo 'FAILED: registry: data/player-identity.json sameAs ties "Jhayde Domingo" (macdonald) to MaxPreps career 36jirp6p2fr44, which no source lists'
      exit 1
    fi
    echo '{"rebuilt":true}' > data/players.json
    # A rebuild that retires an id something is filed under re-keys the person-filed files.
    if [ "$FAKE_BUILD" = rekey ]; then echo '{"rekeyed":true}' > data/commitments.json; fi ;;
  *vitest*)
    if [ "$FAKE_TEST" = fail ]; then echo "AssertionError: sameAs: Mic Borgonia's career dkfpoh6hcdatd: expected false to be true"; exit 1; fi ;;
esac
exit 0
`;

const git = (cwd: string, ...args: string[]) => {
  const r = spawnSync('git', args, { cwd, encoding: 'utf8' });
  if (r.status !== 0) throw new Error(`git ${args.join(' ')}: ${r.stderr}`);
  return r.stdout;
};

/** A repository with committed soccer rosters and registry; `edit` changes the rosters before the step runs. */
function run(opts: { editRosters: boolean; build?: 'ok' | 'fail' | 'rekey'; test?: 'ok' | 'fail'; heldBackDir?: boolean }) {
  const dir = mkdtempSync(path.join(tmpdir(), 'refresh-registry-'));
  const bin = path.join(dir, '.bin');
  mkdirSync(bin);
  mkdirSync(path.join(dir, 'data', 'soccer'), { recursive: true });
  writeFileSync(path.join(bin, 'pnpm'), FAKE_PNPM);
  chmodSync(path.join(bin, 'pnpm'), 0o755);
  writeFileSync(path.join(dir, 'data', 'soccer', 'rosters.json'), '{"v":1}\n');
  writeFileSync(path.join(dir, 'data', 'soccer', 'jv-rosters.json'), '{"v":1}\n');
  writeFileSync(path.join(dir, 'data', 'players.json'), '{"committed":true}\n');
  writeFileSync(path.join(dir, 'data', 'soccer', 'player-index.json'), '{"committed":true}\n');
  writeFileSync(path.join(dir, 'data', 'commitments.json'), '{"committed":true}\n');
  writeFileSync(path.join(dir, '.gitignore'), '.bin/\ncalls\nheld-back/\n');
  git(dir, 'init', '-q');
  git(dir, '-c', 'user.email=t@example.com', '-c', 'user.name=t', 'add', '.');
  git(dir, '-c', 'user.email=t@example.com', '-c', 'user.name=t', 'commit', '-q', '-m', 'base');
  if (opts.editRosters) writeFileSync(path.join(dir, 'data', 'soccer', 'rosters.json'), '{"v":2}\n');
  const calls = path.join(dir, 'calls');
  writeFileSync(calls, '');
  const res = spawnSync('bash', [SCRIPT, 'soccer'], {
    cwd: dir,
    encoding: 'utf8',
    env: {
      ...process.env,
      PATH: `${bin}:${process.env.PATH}`,
      CALLS: calls,
      FAKE_BUILD: opts.build ?? 'ok',
      FAKE_TEST: opts.test ?? 'ok',
      HELD_BACK_DIR: opts.heldBackDir ? path.join(dir, 'held-back') : '',
    },
  });
  const read = (rel: string) => readFileSync(path.join(dir, rel), 'utf8');
  return { ...res, read, calls: read('calls').trim().split('\n').filter(Boolean), changed: git(dir, 'status', '--porcelain').trimEnd() };
}

describe('scripts/refresh-player-registry.sh', () => {
  it('does nothing when the roster fetch changed no roster', () => {
    const r = run({ editRosters: false });
    expect(r.status, r.stderr).toBe(0);
    expect(r.calls).toEqual([]);
    expect(r.stdout).toContain('the soccer rosters did not change');
  });

  it('rebuilds the registry without stamping the curated files, tests it, and leaves both for the commit', () => {
    const r = run({ editRosters: true });
    expect(r.status, r.stdout + r.stderr).toBe(0);
    expect(r.calls).toEqual(['pnpm -s build-players --no-stamp', 'pnpm exec vitest run tests/players-registry.test.ts']);
    expect(r.read('data/players.json')).toContain('"rebuilt"');
    expect(r.changed.split('\n').sort()).toEqual([' M data/players.json', ' M data/soccer/rosters.json']);
    expect(r.stdout).not.toContain('::error');
  });

  it('when the build refuses the new rosters: restores rosters and registry, names the entry in one error annotation, exits 1', () => {
    const r = run({ editRosters: true, build: 'fail' });
    expect(r.status).toBe(1);
    expect(r.calls).toEqual(['pnpm -s build-players --no-stamp']);
    expect(r.changed).toBe('');
    expect(r.read('data/players.json')).toBe('{"committed":true}\n');
    const errors = r.stdout.split('\n').filter((l) => l.startsWith('::error'));
    expect(errors).toHaveLength(1);
    expect(errors[0]).toMatch(/^::error title=Player registry \(soccer rosters held back\)::pnpm build-players failed/);
    expect(errors[0]).toContain('"Jhayde Domingo" (macdonald) to MaxPreps career 36jirp6p2fr44');
  });

  it('when the rebuild re-keys a file filed by person: keeps it for the commit with the rosters and registry, warns which, exits 0', () => {
    // Held the rosters back until 2026-12-01, when one corrected spelling cost soccer every team's roster.
    const r = run({ editRosters: true, build: 'rekey' });
    expect(r.status, r.stdout + r.stderr).toBe(0);
    expect(r.calls).toEqual(['pnpm -s build-players --no-stamp', 'pnpm exec vitest run tests/players-registry.test.ts']);
    expect(r.changed.split('\n').sort()).toEqual([' M data/commitments.json', ' M data/players.json', ' M data/soccer/rosters.json']);
    expect(r.read('data/commitments.json')).toBe('{"rekeyed":true}\n');
    expect(r.stdout).not.toContain('::error');
    const warnings = r.stdout.split('\n').filter((l) => l.startsWith('::warning'));
    expect(warnings).toHaveLength(1);
    expect(warnings[0]).toMatch(/^::warning title=Player registry \(soccer records re-keyed\)::/);
    expect(warnings[0]).toContain('data/commitments.json');
  });

  it('when the registry tests refuse a re-keyed rebuild: restores the file filed by person with the rest, exits 1', () => {
    const r = run({ editRosters: true, build: 'rekey', test: 'fail' });
    expect(r.status).toBe(1);
    expect(r.changed).toBe('');
    expect(r.read('data/commitments.json')).toBe('{"committed":true}\n');
  });

  it('lists the registry a refresh commits with the files filed by person it may re-key, and fails outside a repository', () => {
    const r = spawnSync('bash', [SCRIPT, '--files'], { cwd: REPO, encoding: 'utf8' });
    expect(r.status).toBe(0);
    const files = r.stdout.trim().split(/\s+/);
    expect(files).toContain('data/players.json');
    expect(files).toEqual(expect.arrayContaining(['data/player-accounts.json', 'data/commitments.json', 'data/soccer/clubs.json']));
    const curated = (f: string) =>
      f === 'data/player-accounts.json' || f === 'data/commitments.json' || /^data\/[\w-]+\/clubs\.json$/.test(f) || f === 'data/volleyball/club-people.json';
    // The rosters as the pages show them are built with the registry, so they ride with it.
    expect(files).toEqual(expect.arrayContaining(['data/soccer/team-rosters.json', 'data/field-hockey/team-rosters.json']));
    // So does the club players' index the volleyball club pages read (lib/players/club-player-index.ts).
    expect(files).toContain('data/volleyball/club-player-index.json');
    expect(files.filter((f) => !f.endsWith('/player-index.json') && !f.endsWith('/team-rosters.json') && f !== 'data/volleyball/club-player-index.json' && f !== 'data/players.json' && !curated(f))).toEqual([]);
    expect(spawnSync('bash', [SCRIPT, '--files'], { cwd: tmpdir(), encoding: 'utf8' }).status).toBe(1);
  });

  it('says why it held the rosters back in $HELD_BACK_DIR/rosters.txt, for the held-back issue', () => {
    const r = run({ editRosters: true, build: 'fail', heldBackDir: true });
    expect(r.status).toBe(1);
    expect(r.read('held-back/rosters.txt')).toContain('pnpm build-players failed on the new soccer rosters');
  });

  it('when the registry tests fail: restores rosters and registry, says so in one error annotation, exits 1', () => {
    const r = run({ editRosters: true, test: 'fail' });
    expect(r.status).toBe(1);
    expect(r.calls).toHaveLength(2);
    expect(r.changed).toBe('');
    const errors = r.stdout.split('\n').filter((l) => l.startsWith('::error'));
    expect(errors).toHaveLength(1);
    expect(errors[0]).toContain('tests/players-registry.test.ts failed');
    expect(errors[0]).toContain("Mic Borgonia's career dkfpoh6hcdatd");
  });
});

describe("the refresh's Push step: a registry rebuilt before the rebase", () => {
  /** The shared sport job's Push step script (update-data-sport.yml), as the runner gets it for soccer's refresh. */
  const pushScript = (() => {
    const yml = readFileSync(path.join(REPO, '.github', 'workflows', 'update-data-sport.yml'), 'utf8');
    const step = yml.slice(yml.indexOf('      - name: Push\n'));
    const run = step.slice(step.indexOf('run: |\n') + 'run: |\n'.length).split('\n');
    const end = run.findIndex((l) => l.trim() !== '' && !l.startsWith(' '.repeat(10)));
    return run.slice(0, end).map((l) => l.slice(10)).join('\n');
  })();

  /**
   * A remote with one commit, a clone that commits a rebuilt data/players.json (the refresh), and a second commit
   * on the remote meanwhile touching `upstreamFile`; then the Push step runs in the clone.
   */
  function race(upstreamFile: string, build: 'ok' | 'fail', opts: { alsoStats?: boolean } = {}) {
    const root = mkdtempSync(path.join(tmpdir(), 'refresh-push-'));
    const remote = path.join(root, 'remote.git');
    const seed = path.join(root, 'seed');
    const clone = path.join(root, 'clone');
    const bin = path.join(root, 'bin');
    mkdirSync(bin);
    writeFileSync(path.join(bin, 'pnpm'), FAKE_PNPM);
    chmodSync(path.join(bin, 'pnpm'), 0o755);
    const id = ['-c', 'user.email=t@example.com', '-c', 'user.name=t'];
    spawnSync('git', ['init', '-q', '--bare', '-b', 'main', remote]);
    mkdirSync(path.join(seed, 'data', 'soccer'), { recursive: true });
    git(seed, 'init', '-q', '-b', 'main');
    for (const f of ['data/players.json', 'data/player-identity.json', 'data/soccer/player-stats.json']) writeFileSync(path.join(seed, f), '{"v":1}\n');
    // The Push step names the registry's files through the script (--files), as the workflow runs it from the repository.
    mkdirSync(path.join(seed, 'scripts'));
    writeFileSync(path.join(seed, 'scripts', 'refresh-player-registry.sh'), readFileSync(SCRIPT, 'utf8'));
    chmodSync(path.join(seed, 'scripts', 'refresh-player-registry.sh'), 0o755);
    git(seed, 'add', '.');
    git(seed, ...id, 'commit', '-q', '-m', 'base');
    git(seed, 'remote', 'add', 'origin', remote);
    git(seed, 'push', '-q', 'origin', 'main');
    git(root, 'clone', '-q', remote, clone);
    git(clone, 'config', 'user.email', 'bot@example.com');
    git(clone, 'config', 'user.name', 'bot');
    writeFileSync(path.join(clone, 'data', 'players.json'), '{"v":"refresh"}\n');
    if (opts.alsoStats) writeFileSync(path.join(clone, 'data', 'soccer', 'player-stats.json'), '{"v":"refresh"}\n');
    git(clone, 'commit', '-q', '-am', 'data: refresh soccer');
    writeFileSync(path.join(seed, upstreamFile), '{"v":"upstream"}\n');
    git(seed, ...id, 'commit', '-q', '-am', 'meanwhile');
    git(seed, 'push', '-q', 'origin', 'main');
    const calls = path.join(root, 'calls');
    writeFileSync(calls, '');
    const res = spawnSync('bash', ['-c', pushScript], {
      cwd: clone,
      encoding: 'utf8',
      env: { ...process.env, PATH: `${bin}:${process.env.PATH}`, CALLS: calls, FAKE_BUILD: build, FAKE_TEST: 'ok', GITHUB_REF_NAME: 'main', SCVAL_SPORT: 'soccer', GITHUB_OUTPUT: path.join(root, 'output'), HELD_BACK_DIR: path.join(root, 'held-back') },
    });
    const pushed = git(remote, 'log', '--format=%s', 'main').trim().split('\n');
    const remotePlayers = spawnSync('git', ['show', 'main:data/players.json'], { cwd: remote, encoding: 'utf8' }).stdout;
    const remoteStats = spawnSync('git', ['show', 'main:data/soccer/player-stats.json'], { cwd: remote, encoding: 'utf8' }).stdout;
    const output = existsSync(path.join(root, 'output')) ? readFileSync(path.join(root, 'output'), 'utf8') : '';
    return { ...res, pushed, remotePlayers, remoteStats, output, calls: readFileSync(calls, 'utf8').trim().split('\n').filter(Boolean) };
  }

  it('pushes as it is when the commits it was rebased onto left the curation alone (a stats refresh meanwhile)', () => {
    const r = race('data/soccer/player-stats.json', 'ok');
    expect(r.status, r.stdout + r.stderr).toBe(0);
    expect(r.calls).toEqual([]);
    expect(r.pushed).toEqual(['data: refresh soccer', 'meanwhile', 'base']);
    expect(r.remotePlayers).toBe('{"v":"refresh"}\n');
  });

  it('rebuilds and retests the registry over the rebased files when the curation changed meanwhile, then pushes', () => {
    const r = race('data/player-identity.json', 'ok');
    expect(r.status, r.stdout + r.stderr).toBe(0);
    expect(r.calls).toEqual(['pnpm -s build-players --no-stamp', 'pnpm exec vitest run tests/players-registry.test.ts']);
    expect(r.pushed).toEqual(['data: refresh soccer', 'meanwhile', 'base']);
    expect(r.remotePlayers).toBe('{"rebuilt":true}\n');
  });

  it('holds back only the rosters and registry when they no longer rebuild over the changed curation: nothing else to push', () => {
    const r = race('data/player-identity.json', 'fail');
    expect(r.status, r.stdout + r.stderr).toBe(0);
    expect(r.stdout).toMatch(/^::error title=Player registry \(soccer rosters held back\)::main changed the registry's curation/m);
    expect(r.stdout).toContain('nothing left to push without the rosters');
    expect(r.output).toContain('rosters_held=true');
    expect(r.pushed).toEqual(['meanwhile', 'base']);
  });

  it('…and pushes the rest of the refresh without them (main keeps its registry)', () => {
    // Until 2026-12-01 this pushed nothing at all: the day's stats and snapshot waited behind the rosters.
    const r = race('data/player-identity.json', 'fail', { alsoStats: true });
    expect(r.status, r.stdout + r.stderr).toBe(0);
    expect(r.output).toContain('rosters_held=true');
    expect(r.pushed).toEqual(['data: refresh soccer', 'meanwhile', 'base']);
    expect(r.remoteStats).toBe('{"v":"refresh"}\n');
    expect(r.remotePlayers).toBe('{"v":1}\n');
  });
});
