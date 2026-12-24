/**
 * scripts/refresh/refresh-player-registry.sh, the refresh workflows' player-registry step: run in a scratch git
 * repository with a stand-in `pnpm` on PATH, so the build and the registry tests can be made to pass or fail at will.
 */
import { spawnSync } from 'node:child_process';
import { chmodSync, existsSync, mkdirSync, mkdtempSync, readFileSync, writeFileSync } from 'node:fs';
import { tmpdir } from 'node:os';
import path from 'node:path';

import { describe, expect, it } from 'vitest';

import { REPO } from '../support/helpers';

const SCRIPT = path.join(REPO, 'scripts', 'refresh', 'refresh-player-registry.sh');

/**
 * A stand-in pnpm: `build-players` writes a rebuilt registry (naming the roster and stats files it was built over) or
 * fails as the real one does, always (FAKE_BUILD=fail) or while a file named in $FAKE_BAD still holds this run's
 * "new" content; `exec vitest` passes or fails.
 */
const FAKE_PNPM = `#!/usr/bin/env bash
echo "pnpm $*" >> "$CALLS"
case "$*" in
  *build-players*)
    refused=""
    for f in \${FAKE_BAD:-}; do if grep -q new "$f"; then refused="$f"; fi; done
    if [ "$FAKE_BUILD" = fail ] || [ -n "$refused" ]; then
      echo "build-players: soccer 26-27"
      echo 'FAILED: registry: data/player-identity.json sameAs ties "Jhayde Domingo" (macdonald) to MaxPreps career 36jirp6p2fr44, which no source lists'
      exit 1
    fi
    printf '{"rebuilt":true,"rosters":%s,"stats":%s}\\n' "$(cat data/soccer/rosters.json 2>/dev/null || echo null)" "$(cat data/soccer/player-stats.json 2>/dev/null || echo null)" > data/players.json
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

/**
 * A repository with committed soccer rosters, player stats and registry; `editRosters` and `editStats` give them this
 * run's content before the step runs, `bad` names the files the build refuses while they hold it, and `dirtyRegistry`
 * leaves a registry an earlier build wrote.
 */
function run(opts: {
  editRosters: boolean;
  editStats?: boolean;
  build?: 'ok' | 'fail' | 'rekey';
  test?: 'ok' | 'fail';
  bad?: string[];
  heldBackDir?: boolean;
  sync?: boolean;
  dirtyRegistry?: boolean;
}) {
  const dir = mkdtempSync(path.join(tmpdir(), 'refresh-registry-'));
  const bin = path.join(dir, '.bin');
  mkdirSync(bin);
  mkdirSync(path.join(dir, 'data', 'soccer'), { recursive: true });
  writeFileSync(path.join(bin, 'pnpm'), FAKE_PNPM);
  chmodSync(path.join(bin, 'pnpm'), 0o755);
  writeFileSync(path.join(dir, 'data', 'soccer', 'rosters.json'), '{"v":1}\n');
  writeFileSync(path.join(dir, 'data', 'soccer', 'jv-rosters.json'), '{"v":1}\n');
  writeFileSync(path.join(dir, 'data', 'soccer', 'player-stats.json'), '{"v":1}\n');
  writeFileSync(path.join(dir, 'data', 'players.json'), '{"committed":true}\n');
  writeFileSync(path.join(dir, 'data', 'soccer', 'player-index.json'), '{"committed":true}\n');
  writeFileSync(path.join(dir, 'data', 'commitments.json'), '{"committed":true}\n');
  writeFileSync(path.join(dir, '.gitignore'), '.bin/\ncalls\nout\nheld-back/\n');
  git(dir, 'init', '-q');
  git(dir, '-c', 'user.email=t@example.com', '-c', 'user.name=t', 'add', '.');
  git(dir, '-c', 'user.email=t@example.com', '-c', 'user.name=t', 'commit', '-q', '-m', 'base');
  if (opts.editRosters) writeFileSync(path.join(dir, 'data', 'soccer', 'rosters.json'), '{"v":"new"}\n');
  if (opts.editStats) writeFileSync(path.join(dir, 'data', 'soccer', 'player-stats.json'), '{"v":"new"}\n');
  if (opts.dirtyRegistry) writeFileSync(path.join(dir, 'data', 'players.json'), '{"built":"over files since put back"}\n');
  const calls = path.join(dir, 'calls');
  const out = path.join(dir, 'out');
  writeFileSync(calls, '');
  writeFileSync(out, '');
  const res = spawnSync('bash', [SCRIPT, ...(opts.sync ? ['--sync'] : []), 'soccer'], {
    cwd: dir,
    encoding: 'utf8',
    env: {
      ...process.env,
      PATH: `${bin}:${process.env.PATH}`,
      CALLS: calls,
      FAKE_BUILD: opts.build ?? 'ok',
      FAKE_TEST: opts.test ?? 'ok',
      FAKE_BAD: (opts.bad ?? []).join(' '),
      GITHUB_OUTPUT: out,
      HELD_BACK_DIR: opts.heldBackDir ? path.join(dir, 'held-back') : '',
    },
  });
  const read = (rel: string) => readFileSync(path.join(dir, rel), 'utf8');
  return {
    ...res,
    read,
    exists: (rel: string) => existsSync(path.join(dir, rel)),
    calls: read('calls').trim().split('\n').filter(Boolean),
    changed: git(dir, 'status', '--porcelain').trimEnd(),
    outputs: read('out').trim().split('\n').filter(Boolean),
    errors: res.stdout.split('\n').filter((l) => l.startsWith('::error')),
  };
}

const BUILD = 'pnpm -s build-players --no-stamp';
const TEST = 'pnpm exec vitest run tests/ingest/player-registry/players-registry.test.ts';
const ROSTERS = 'data/soccer/rosters.json';
const STATS = 'data/soccer/player-stats.json';

describe('scripts/refresh/refresh-player-registry.sh', () => {
  it('does nothing when the fetches changed no roster and no stats', () => {
    const r = run({ editRosters: false });
    expect(r.status, r.stderr).toBe(0);
    expect(r.calls).toEqual([]);
    expect(r.stdout).toContain('the soccer rosters and player stats did not change');
    expect(r.outputs).toEqual(['settled=true']);
  });

  it('rebuilds the registry when only the player stats changed: a stat line can name a player no roster lists', () => {
    // Basketball, 2026-12-20: the stats added three players, the rosters did not change, and the committed registry
    // stayed behind the committed stats until a person rebuilt it.
    const r = run({ editRosters: false, editStats: true });
    expect(r.status, r.stdout + r.stderr).toBe(0);
    expect(r.calls).toEqual([BUILD, TEST]);
    expect(r.read('data/players.json')).toContain('"stats":{"v":"new"}');
    expect(r.changed.split('\n').sort()).toEqual([' M data/players.json', ` M ${STATS}`]);
    expect(r.errors).toEqual([]);
    expect(r.outputs).toEqual(['settled=true']);
    expect(r.stdout).toContain('rebuilt the registry from the new soccer player stats');
  });

  it('rebuilds the registry without stamping the curated files, tests it, and leaves both for the commit', () => {
    const r = run({ editRosters: true });
    expect(r.status, r.stdout + r.stderr).toBe(0);
    expect(r.calls).toEqual(['pnpm -s build-players --no-stamp', 'pnpm exec vitest run tests/ingest/player-registry/players-registry.test.ts']);
    expect(r.read('data/players.json')).toContain('"rebuilt"');
    expect(r.changed.split('\n').sort()).toEqual([' M data/players.json', ' M data/soccer/rosters.json']);
    expect(r.stdout).not.toContain('::error');
    expect(r.outputs).toEqual(['settled=true']);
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
    expect(r.outputs).toEqual(['rosters_held=true', 'settled=true']);
  });

  it('when the rebuild re-keys a file filed by person: keeps it for the commit with the rosters and registry, warns which, exits 0', () => {
    // Held the rosters back until 2026-12-01, when one corrected spelling cost soccer every team's roster.
    const r = run({ editRosters: true, build: 'rekey' });
    expect(r.status, r.stdout + r.stderr).toBe(0);
    expect(r.calls).toEqual(['pnpm -s build-players --no-stamp', 'pnpm exec vitest run tests/ingest/player-registry/players-registry.test.ts']);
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
    // So does the club players' index the volleyball club pages read (src/store/clubs/club-player-index.ts).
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
    expect(errors[0]).toContain('tests/ingest/player-registry/players-registry.test.ts failed');
    expect(errors[0]).toContain("Mic Borgonia's career dkfpoh6hcdatd");
  });
});

describe('scripts/refresh/refresh-player-registry.sh, when the registry is refused: the one group it is refused over waits', () => {
  it('the stats alone changed: restores them and the registry, one error annotation for the stats, exits 1', () => {
    const r = run({ editRosters: false, editStats: true, build: 'fail', heldBackDir: true });
    expect(r.status).toBe(1);
    expect(r.calls).toEqual([BUILD]);
    expect(r.changed).toBe('');
    expect(r.errors).toHaveLength(1);
    expect(r.errors[0]).toMatch(/^::error title=Player registry \(soccer player stats held back\)::pnpm build-players failed on the new soccer player stats/);
    expect(r.outputs).toEqual(['stats_held=true', 'settled=true']);
    expect(r.read('held-back/stats.txt')).toContain('pnpm build-players failed on the new soccer player stats');
    expect(r.exists('held-back/rosters.txt')).toBe(false);
  });

  it('both changed and the rosters are refused: the rosters wait, the stats stay with a registry built over them', () => {
    const r = run({ editRosters: true, editStats: true, bad: [ROSTERS], heldBackDir: true });
    expect(r.status).toBe(1);
    // All of it (refused), then without the rosters (built and tested).
    expect(r.calls).toEqual([BUILD, BUILD, TEST]);
    expect(r.changed.split('\n').sort()).toEqual([' M data/players.json', ` M ${STATS}`]);
    expect(r.read('data/players.json')).toBe('{"rebuilt":true,"rosters":{"v":1},"stats":{"v":"new"}}\n');
    expect(r.errors).toHaveLength(1);
    expect(r.errors[0]).toMatch(/^::error title=Player registry \(soccer rosters held back\)::pnpm build-players failed on the new soccer rosters, so they are not committed/);
    expect(r.outputs).toEqual(['rosters_held=true', 'settled=true']);
    expect(r.read('held-back/rosters.txt')).toContain('pnpm build-players failed on the new soccer rosters');
  });

  it('both changed and the stats are refused: the stats wait, the rosters stay with a registry built over them', () => {
    const r = run({ editRosters: true, editStats: true, bad: [STATS] });
    expect(r.status).toBe(1);
    // All of it, without the rosters (still refused), then without the stats.
    expect(r.calls).toEqual([BUILD, BUILD, BUILD, TEST]);
    expect(r.changed.split('\n').sort()).toEqual([' M data/players.json', ` M ${ROSTERS}`]);
    expect(r.read('data/players.json')).toBe('{"rebuilt":true,"rosters":{"v":"new"},"stats":{"v":1}}\n');
    expect(r.errors).toHaveLength(1);
    expect(r.errors[0]).toMatch(/^::error title=Player registry \(soccer player stats held back\)::pnpm build-players failed on the new soccer player stats, so they are not committed/);
    expect(r.outputs).toEqual(['stats_held=true', 'settled=true']);
  });

  it('both changed and neither alone is the reason: both wait, and the registry stays the committed one', () => {
    const r = run({ editRosters: true, editStats: true, build: 'fail' });
    expect(r.status).toBe(1);
    expect(r.calls).toEqual([BUILD, BUILD, BUILD]);
    expect(r.changed).toBe('');
    expect(r.read('data/players.json')).toBe('{"committed":true}\n');
    expect(r.errors.map((e) => /\((soccer [a-z ]+) held back\)/.exec(e)?.[1])).toEqual(['soccer rosters', 'soccer player stats']);
    expect(r.outputs).toEqual(['rosters_held=true', 'stats_held=true', 'settled=true']);
  });

  it('a registry the tests refuse over the rosters is not left behind when the stats are kept', () => {
    // The first build wrote a registry and re-keyed a file; the tests refused it. Each later build starts from the
    // committed registry and files filed by person.
    const r = run({ editRosters: true, editStats: true, build: 'rekey', test: 'fail' });
    expect(r.status).toBe(1);
    expect(r.changed).toBe('');
    expect(r.read('data/commitments.json')).toBe('{"committed":true}\n');
    expect(r.outputs).toEqual(['rosters_held=true', 'stats_held=true', 'settled=true']);
  });
});

describe('scripts/refresh/refresh-player-registry.sh --sync, for the refresh gate after it put a group back', () => {
  it('restores the committed registry, building nothing, when the rosters and stats are the committed ones', () => {
    const r = run({ editRosters: false, sync: true, dirtyRegistry: true });
    expect(r.status, r.stdout + r.stderr).toBe(0);
    expect(r.calls).toEqual([]);
    expect(r.changed).toBe('');
    expect(r.outputs).toEqual([]);
  });

  it('rebuilds over what is in the working tree, holds it to the registry tests, and reports nothing', () => {
    const r = run({ editRosters: false, editStats: true, sync: true, dirtyRegistry: true });
    expect(r.status, r.stdout + r.stderr).toBe(0);
    expect(r.calls).toEqual([BUILD, TEST]);
    expect(r.read('data/players.json')).toBe('{"rebuilt":true,"rosters":{"v":1},"stats":{"v":"new"}}\n');
    expect(r.outputs).toEqual([]);
    expect(r.errors).toEqual([]);
  });

  it('exits with the build’s status when it fails, leaving the committed registry and no annotation', () => {
    const r = run({ editRosters: true, sync: true, dirtyRegistry: true, build: 'fail' });
    expect(r.status).toBe(1);
    expect(r.calls).toEqual([BUILD]);
    expect(r.read('data/players.json')).toBe('{"committed":true}\n');
    expect(r.errors).toEqual([]);
    expect(r.outputs).toEqual([]);
  });

  it('exits 1 when the rebuilt registry fails its tests (the gate does not run them), with no annotation', () => {
    const r = run({ editRosters: true, sync: true, dirtyRegistry: true, test: 'fail' });
    expect(r.status).toBe(1);
    expect(r.calls).toEqual([BUILD, TEST]);
    expect(r.errors).toEqual([]);
    expect(r.outputs).toEqual([]);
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
   * A remote with one commit, a clone that commits this run's `refreshed` groups with the registry rebuilt over
   * them (the refresh), and a second commit on the remote meanwhile touching `upstreamFile`; then the Push step runs
   * in the clone. The build fails always (`build: 'fail'`), or while a file named in `bad` holds this run's content.
   */
  function race(upstreamFile: string, build: 'ok' | 'fail', refreshed: ('rosters' | 'stats')[], opts: { bad?: string[] } = {}) {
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
    for (const f of ['data/players.json', 'data/player-identity.json', ROSTERS, STATS]) writeFileSync(path.join(seed, f), '{"v":1}\n');
    // The Push step names the registry's files through the script (--files), as the workflow runs it from the
    // repository.
    mkdirSync(path.join(seed, 'scripts', 'refresh'), { recursive: true });
    writeFileSync(path.join(seed, 'scripts', 'refresh', 'refresh-player-registry.sh'), readFileSync(SCRIPT, 'utf8'));
    chmodSync(path.join(seed, 'scripts', 'refresh', 'refresh-player-registry.sh'), 0o755);
    git(seed, 'add', '.');
    git(seed, ...id, 'commit', '-q', '-m', 'base');
    git(seed, 'remote', 'add', 'origin', remote);
    git(seed, 'push', '-q', 'origin', 'main');
    git(root, 'clone', '-q', remote, clone);
    git(clone, 'config', 'user.email', 'bot@example.com');
    git(clone, 'config', 'user.name', 'bot');
    writeFileSync(path.join(clone, 'data', 'players.json'), '{"v":"refresh"}\n');
    if (refreshed.includes('rosters')) writeFileSync(path.join(clone, ROSTERS), '{"v":"new"}\n');
    if (refreshed.includes('stats')) writeFileSync(path.join(clone, STATS), '{"v":"new"}\n');
    git(clone, 'commit', '-q', '-am', 'data: refresh soccer');
    writeFileSync(path.join(seed, upstreamFile), '{"v":"upstream"}\n');
    git(seed, 'add', '-A');
    git(seed, ...id, 'commit', '-q', '-m', 'meanwhile');
    git(seed, 'push', '-q', 'origin', 'main');
    const calls = path.join(root, 'calls');
    writeFileSync(calls, '');
    const res = spawnSync('bash', ['-c', pushScript], {
      cwd: clone,
      encoding: 'utf8',
      env: { ...process.env, PATH: `${bin}:${process.env.PATH}`, CALLS: calls, FAKE_BUILD: build, FAKE_TEST: 'ok', FAKE_BAD: (opts.bad ?? []).join(' '), GITHUB_REF_NAME: 'main', SCVAL_SPORT: 'soccer', GITHUB_OUTPUT: path.join(root, 'output'), HELD_BACK_DIR: path.join(root, 'held-back') },
    });
    const pushed = git(remote, 'log', '--format=%s', 'main').trim().split('\n');
    const remotePlayers = spawnSync('git', ['show', 'main:data/players.json'], { cwd: remote, encoding: 'utf8' }).stdout;
    const remoteStats = spawnSync('git', ['show', `main:${STATS}`], { cwd: remote, encoding: 'utf8' }).stdout;
    const remoteRosters = spawnSync('git', ['show', `main:${ROSTERS}`], { cwd: remote, encoding: 'utf8' }).stdout;
    const output = existsSync(path.join(root, 'output')) ? readFileSync(path.join(root, 'output'), 'utf8').trim().split('\n').filter(Boolean) : [];
    const held = (group: string) => (existsSync(path.join(root, 'held-back', `${group}.txt`)) ? readFileSync(path.join(root, 'held-back', `${group}.txt`), 'utf8') : null);
    const errors = res.stdout.split('\n').filter((l) => l.startsWith('::error'));
    return { ...res, pushed, remotePlayers, remoteStats, remoteRosters, output, held, errors, calls: readFileSync(calls, 'utf8').trim().split('\n').filter(Boolean) };
  }

  it('pushes as it is when the commits it was rebased onto left the curation alone (another file meanwhile)', () => {
    const r = race('data/soccer/jv.json', 'ok', ['rosters']);
    expect(r.status, r.stdout + r.stderr).toBe(0);
    expect(r.calls).toEqual([]);
    expect(r.pushed).toEqual(['data: refresh soccer', 'meanwhile', 'base']);
    expect(r.remotePlayers).toBe('{"v":"refresh"}\n');
  });

  it('rebuilds and retests the registry over the rebased files when the curation changed meanwhile, then pushes', () => {
    const r = race('data/player-identity.json', 'ok', ['rosters']);
    expect(r.status, r.stdout + r.stderr).toBe(0);
    expect(r.calls).toEqual([BUILD, TEST]);
    expect(r.pushed).toEqual(['data: refresh soccer', 'meanwhile', 'base']);
    expect(r.remotePlayers).toBe('{"rebuilt":true,"rosters":{"v":"new"},"stats":{"v":1}}\n');
  });

  it('does so for a refresh of the stats alone, whose registry may not have changed before the rebase', () => {
    const r = race('data/player-identity.json', 'ok', ['stats']);
    expect(r.status, r.stdout + r.stderr).toBe(0);
    expect(r.calls).toEqual([BUILD, TEST]);
    expect(r.remotePlayers).toBe('{"rebuilt":true,"rosters":{"v":1},"stats":{"v":"new"}}\n');
    expect(r.remoteStats).toBe('{"v":"new"}\n');
  });

  it('holds back only the rosters and registry when they no longer rebuild over the changed curation: nothing else to push', () => {
    const r = race('data/player-identity.json', 'fail', ['rosters']);
    expect(r.status, r.stdout + r.stderr).toBe(0);
    expect(r.errors).toHaveLength(1);
    expect(r.errors[0]).toMatch(/^::error title=Player registry \(soccer rosters held back\)::main changed the registry's curation/);
    expect(r.stdout).toContain('nothing left to push without the rosters');
    expect(r.output).toEqual(['rosters_held=true']);
    expect(r.held('rosters')).toContain("main changed the registry's curation");
    expect(r.held('stats')).toBeNull();
    expect(r.pushed).toEqual(['meanwhile', 'base']);
  });

  it('…and pushes the stats without them, with a registry rebuilt over main’s rosters and the stats', () => {
    // Until 2026-12-01 this pushed nothing at all: the day's stats and snapshot waited behind the rosters. Until
    // 2026-12-20 it pushed the stats with main's registry, which was not built over them.
    const r = race('data/player-identity.json', 'ok', ['rosters', 'stats'], { bad: [ROSTERS] });
    expect(r.status, r.stdout + r.stderr).toBe(0);
    expect(r.calls).toEqual([BUILD, BUILD, TEST]);
    expect(r.output).toEqual(['rosters_held=true']);
    expect(r.errors).toHaveLength(1);
    expect(r.pushed).toEqual(['data: refresh soccer', 'meanwhile', 'base']);
    expect(r.remoteStats).toBe('{"v":"new"}\n');
    expect(r.remoteRosters).toBe('{"v":1}\n');
    expect(r.remotePlayers).toBe('{"rebuilt":true,"rosters":{"v":1},"stats":{"v":"new"}}\n');
  });

  it('holds the stats back too when the registry rebuilds over neither: main keeps its stats and its registry', () => {
    const r = race('data/player-identity.json', 'fail', ['rosters', 'stats']);
    expect(r.status, r.stdout + r.stderr).toBe(0);
    expect(r.calls).toEqual([BUILD, BUILD]);
    expect(r.output).toEqual(['rosters_held=true', 'stats_held=true']);
    expect(r.errors.map((e) => /\((soccer [a-z ]+) held back\)/.exec(e)?.[1])).toEqual(['soccer rosters', 'soccer player stats']);
    expect(r.held('stats')).toContain("main changed the registry's curation");
    expect(r.pushed).toEqual(['meanwhile', 'base']);
    expect(r.remoteStats).toBe('{"v":1}\n');
    expect(r.remotePlayers).toBe('{"v":1}\n');
  });

  it('holds back a stats-only refresh the registry no longer rebuilds over, after one build', () => {
    const r = race('data/player-identity.json', 'fail', ['stats']);
    expect(r.status, r.stdout + r.stderr).toBe(0);
    expect(r.calls).toEqual([BUILD]);
    expect(r.output).toEqual(['stats_held=true']);
    expect(r.errors).toHaveLength(1);
    expect(r.errors[0]).toMatch(/^::error title=Player registry \(soccer player stats held back\)::/);
    expect(r.pushed).toEqual(['meanwhile', 'base']);
  });
});
