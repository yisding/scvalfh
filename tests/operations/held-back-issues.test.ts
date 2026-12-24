/**
 * scripts/refresh/held-back-issues.sh: the refreshes' issue per file group held back, opened or updated while the group
 * is held back and closed when a run commits it again (or fetches it and the tests accept it). Run against a stand-in
 * `gh`.
 */
import { spawnSync } from 'node:child_process';
import { chmodSync, existsSync, mkdirSync, mkdtempSync, readFileSync, rmSync, writeFileSync } from 'node:fs';
import { tmpdir } from 'node:os';
import path from 'node:path';

import { afterAll, describe, expect, it } from 'vitest';

import { REPO } from '../support/helpers';

const SCRIPT = path.join(REPO, 'scripts', 'refresh', 'held-back-issues.sh');

/** Each run's scratch directory, removed when the file is done. */
const scratch: string[] = [];
afterAll(() => {
  for (const dir of scratch) rmSync(dir, { recursive: true, force: true });
});

/**
 * A stand-in gh: logs each call; `issue list` finds $OPEN_NUMBER for a search naming $OPEN_TITLE; a body file is kept.
 */
const FAKE_GH = `#!/usr/bin/env bash
printf '%s\\n' "gh $*" >> "$CALLS"
if [ "$1 $2" = "issue list" ] && [ -n "\${OPEN_TITLE:-}" ]; then
  for a in "$@"; do case "$a" in *"\\"$OPEN_TITLE\\""*) echo "$OPEN_NUMBER"; exit 0 ;; esac; done
fi
prev=''
for a in "$@"; do
  if [ "$prev" = --body-file ]; then cp "$a" "$BODY"; fi
  prev="$a"
done
exit 0
`;

function run(args: string[], env: Record<string, string>, opts: { openTitle?: string; reason?: [string, string] } = {}) {
  const dir = mkdtempSync(path.join(tmpdir(), 'held-back-issues-'));
  scratch.push(dir);
  const bin = path.join(dir, 'bin');
  mkdirSync(bin);
  writeFileSync(path.join(bin, 'gh'), FAKE_GH);
  chmodSync(path.join(bin, 'gh'), 0o755);
  const held = path.join(dir, 'held-back');
  if (opts.reason) {
    mkdirSync(held);
    writeFileSync(path.join(held, `${opts.reason[0]}.txt`), opts.reason[1]);
  }
  const calls = path.join(dir, 'calls');
  const body = path.join(dir, 'body');
  writeFileSync(calls, '');
  const res = spawnSync('bash', [SCRIPT, ...args], {
    cwd: dir,
    encoding: 'utf8',
    // Only what the script reads: a HELD_/COMMITTED_/TRIED_ flag in the test's own environment must not leak in.
    env: {
      NODE_ENV: process.env.NODE_ENV,
      HOME: process.env.HOME,
      PATH: `${bin}:${process.env.PATH}`,
      CALLS: calls,
      BODY: body,
      HELD_BACK_DIR: held,
      RUN_URL: 'https://github.com/o/r/actions/runs/1',
      OPEN_TITLE: opts.openTitle ?? '',
      OPEN_NUMBER: '7',
      ...env,
    },
  });
  const ghCalls = readFileSync(calls, 'utf8').trim().split('\n').filter(Boolean);
  return { ...res, ghCalls, writes: ghCalls.filter((c) => !c.startsWith('gh issue list')), body: existsSync(body) ? readFileSync(body, 'utf8') : '' };
}

describe('scripts/refresh/held-back-issues.sh', () => {
  it('opens one issue for a group held back, with the reason and the run, and an error annotation (the run stays green)', () => {
    const r = run(['soccer', 'stats', 'jv', 'rosters'], { HELD_ROSTERS: 'true', TRIED_ROSTERS: 'true' }, { reason: ['rosters', 'FAIL tests/catalog/leagues/soccer.test.ts > the clubs'] });
    expect(r.status, r.stdout + r.stderr).toBe(0);
    expect(r.writes).toEqual([expect.stringMatching(/^gh issue create --title Data refresh held back: soccer rosters --body-file /)]);
    expect(r.body).toContain('FAIL tests/catalog/leagues/soccer.test.ts > the clubs');
    expect(r.body).toContain('https://github.com/o/r/actions/runs/1');
    expect(r.body).toContain('keeps serving the last committed copy');
    expect(r.stdout).toMatch(/^::error title=Data refresh held back::the soccer rosters were held back/m);
  });

  it('edits the open issue instead of opening a second one (an edit sends no mail)', () => {
    const r = run(['basketball', 'jv'], { HELD_JV: 'true' }, { openTitle: 'Data refresh held back: basketball JV games' });
    expect(r.status, r.stdout + r.stderr).toBe(0);
    expect(r.writes).toEqual([expect.stringMatching(/^gh issue edit 7 --body-file /)]);
    expect(r.body).toContain('no reason recorded');
  });

  it('closes the open issue when this run committed the group again', () => {
    const r = run(['soccer', 'rosters'], { COMMITTED_ROSTERS: 'true', TRIED_ROSTERS: 'true' }, { openTitle: 'Data refresh held back: soccer rosters' });
    expect(r.status, r.stdout + r.stderr).toBe(0);
    expect(r.writes).toHaveLength(1);
    expect(r.writes[0]).toMatch(/^gh issue close 7 --comment Flowing again: https:\/\/github.com\/o\/r\/actions\/runs\/1 .* committed them\.$/);
  });

  it('closes it too when this run fetched the group and the tests accepted it unchanged', () => {
    const r = run(['field-hockey', 'stats'], { TRIED_STATS: 'true' }, { openTitle: 'Data refresh held back: field-hockey player stats' });
    expect(r.writes).toHaveLength(1);
    expect(r.writes[0]).toContain('the tests accepted them');
  });

  it('leaves an open issue alone when this run did not fetch the group (rosters outside the Monday run, an upstream failure)', () => {
    const r = run(['soccer', 'rosters'], {}, { openTitle: 'Data refresh held back: soccer rosters' });
    expect(r.status, r.stdout + r.stderr).toBe(0);
    expect(r.writes).toEqual([]);
  });

  it('does nothing for a group neither held back nor with an open issue', () => {
    const r = run(['soccer', 'stats', 'jv', 'freshman', 'rosters'], { COMMITTED_STATS: 'true', TRIED_JV: 'true' });
    expect(r.status, r.stdout + r.stderr).toBe(0);
    expect(r.writes).toEqual([]);
    expect(r.ghCalls).toHaveLength(4);
  });

  it('names each group in words, one issue title per sport and group', () => {
    const r = run(['soccer', 'freshman'], { HELD_FRESHMAN: 'true' });
    expect(r.writes[0]).toContain('--title Data refresh held back: soccer freshman games ');
  });

  it('refuses to run without a sport and a group', () => {
    expect(run([], {}).status).toBe(1);
    expect(run(['soccer'], {}).status).toBe(1);
  });
});

describe('the refreshes run it', () => {
  // update-data-sport is the one job the soccer, basketball and volleyball refreshes call.
  const workflows = ['update-data', 'update-data-sport', 'update-data-val-soccer'];
  for (const w of workflows) {
    it(`${w}: after the push, never fatal, with issues: write, and HELD_/COMMITTED_/TRIED_ for each group it names`, () => {
      const yml = readFileSync(path.join(REPO, '.github', 'workflows', `${w}.yml`), 'utf8');
      expect(yml).toMatch(/^permissions:\n(?: {2}.*\n)*? {2}issues: write$/m);
      // The job-level env cannot read the runner context (GitHub rejects the whole workflow): a plain path.
      expect(yml).toContain('      HELD_BACK_DIR: /tmp/held-back\n');
      const step = yml.slice(yml.indexOf('      - name: Held-back issues\n'), yml.indexOf('      - name: Summary\n'));
      expect(step.length).toBeGreaterThan(0);
      // A changed group clears its issue only through a successful push, never as "fetched and unchanged".
      for (const m of step.matchAll(/TRIED_([A-Z]+): \$\{\{ (.*) \}\}/g)) expect(m[2], m[1]).toContain(`steps.commit.outputs.${m[1].toLowerCase()} != 'true'`);
      expect(yml.indexOf('      - name: Push\n')).toBeLessThan(yml.indexOf('      - name: Held-back issues\n'));
      expect(step).toContain("if: always() && steps.commit.outcome == 'success'");
      expect(step).toContain('continue-on-error: true');
      // The run's own token: `github.token` in the called workflow, which has no `secrets` of its caller's to name.
      expect(step).toContain(w === 'update-data-sport' ? 'GH_TOKEN: ${{ github.token }}' : 'GH_TOKEN: ${{ secrets.GITHUB_TOKEN }}');
      // The groups the step names: on its run line, or (the shared job, whose freshman group depends on the sport)
      // in the array it builds.
      const groups =
        w === 'update-data-sport'
          ? [...step.matchAll(/groups\+?=\((\w+(?: \w+)*)\)/g)].flatMap((g) => g[1].split(' '))
          : (/run: scripts\/refresh\/held-back-issues\.sh ([\w-]+) ([\w ]+)\n/.exec(step)?.[2] ?? '').trim().split(' ').filter(Boolean);
      expect(groups.length, 'the groups the step names').toBeGreaterThan(0);
      if (w === 'update-data-sport') expect(groups).toEqual(['stats', 'jv', 'freshman', 'rosters']);
      for (const g of groups) {
        for (const k of ['HELD', 'COMMITTED', 'TRIED']) expect(step, `${k}_${g.toUpperCase()}`).toContain(`${k}_${g.toUpperCase()}: \${{ `);
      }
      // The steps whose outputs it reads have those ids.
      for (const id of new Set([...step.matchAll(/steps\.([\w-]+)\./g)].map((x) => x[1]))) expect(yml, id).toContain(`        id: ${id}\n`);
    });
  }
});
