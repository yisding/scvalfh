/**
 * scripts/deploy/deploy-gate.mjs, which decides whether a site is deployed: the decision itself, then the script as the
 * workflow runs it, in a clone one commit deep, with a stand-in for Cloudflare's answers.
 */
import { spawnSync } from 'node:child_process';
import path from 'node:path';

import { describe, expect, it } from 'vitest';

import { decide } from '../../scripts/deploy/deploy-gate.mjs';
import { REPO } from '../support/helpers';
import { commitAll, git, gitInit, put, scratchDir, textOf } from '../support/shell';

const COMMIT = 'a'.repeat(40);
const NOW = Date.parse('2026-12-28T12:00:00Z');
const live = { commit: COMMIT, builtAt: '2026-12-28T02:00:00Z' };

describe('decide', () => {
  it('deploys the site whose data changed, and leaves the other four', () => {
    const changed = ['data/soccer/snapshot.json', 'data/players.json', 'docs/x.md'];
    expect(decide('soccer', live, changed)).toEqual({ deploy: true, why: 'changed since aaaaaaaa: data/soccer/snapshot.json' });
    for (const other of ['field-hockey', 'basketball', 'volleyball', 'val-soccer'] as const) expect(decide(other, live, changed).deploy, other).toBe(false);
  });

  it('deploys on shared code, naming a few of the files', () => {
    const changed = ['src/a.ts', 'src/b.ts', 'src/c.ts', 'src/d.ts', 'src/e.ts'];
    expect(decide('volleyball', live, changed)).toEqual({ deploy: true, why: 'changed since aaaaaaaa: src/a.ts, src/b.ts, src/c.ts and 2 more' });
  });

  it('deploys what it cannot tell, and what it is told to', () => {
    expect(decide('soccer', null, null).deploy).toBe(true);
    expect(decide('soccer', { ...live, commit: null }, null).deploy).toBe(true);
    expect(decide('soccer', live, [], { force: true }).deploy).toBe(true);
  });

  it('deploys a version older than the age it is given, and never by age without one', () => {
    expect(decide('soccer', live, [], { now: NOW, maxAgeHours: 9 })).toEqual({ deploy: true, why: 'built 10 hours ago, and its pages go by the day they are built' });
    expect(decide('soccer', live, [], { now: NOW, maxAgeHours: 11 }).deploy).toBe(false);
    expect(decide('soccer', live, [], { now: NOW + 1e12, maxAgeHours: undefined }).deploy).toBe(false);
  });
});

describe('the script', () => {
  /** A repository with two commits, the second changing `file`, and a clone of its tip as the workflow checks it out. */
  function checkout(file: string) {
    const dir = scratchDir();
    const origin = path.join(dir, 'origin');
    gitInit(origin);
    git(origin, 'config', 'uploadpack.allowAnySHA1InWant', 'true');
    git(origin, 'config', 'uploadpack.allowFilter', 'true');
    put(origin, file, '1');
    commitAll(origin, 'first');
    const first = git(origin, 'rev-parse', 'HEAD');
    put(origin, file, '2');
    commitAll(origin, 'second');
    const clone = path.join(dir, 'clone');
    git(dir, 'clone', '-q', '--depth=1', `file://${origin}`, clone);
    return { dir, clone, first, second: git(origin, 'rev-parse', 'HEAD') };
  }

  /** Runs it with `answers` for Cloudflare's replies, by the end of the address asked. */
  function gate(at: { dir: string; clone: string }, answers: Record<string, { status?: number; result?: unknown }>, env: Record<string, string> = {}) {
    const stub = `globalThis.fetch = async (url, { headers }) => {
      if (headers.Authorization !== 'Bearer t0ken') throw new Error('no token');
      const [, a] = Object.entries(${JSON.stringify(answers)}).find(([end]) => String(url).endsWith(end)) ?? [];
      if (!a) throw new Error('not stubbed: ' + url);
      return new Response(JSON.stringify({ result: a.result }), { status: a.status ?? 200 });
    };`;
    const r = spawnSync(process.execPath, ['--import', `data:text/javascript,${encodeURIComponent(stub)}`, path.join(REPO, 'scripts/deploy/deploy-gate.mjs')], {
      cwd: at.clone,
      encoding: 'utf8',
      env: { PATH: process.env.PATH, HOME: at.dir, SCVAL_SPORT: 'soccer', CLOUDFLARE_API_TOKEN: 't0ken', CLOUDFLARE_ACCOUNT_ID: 'acc', GITHUB_OUTPUT: path.join(at.dir, 'out'), GITHUB_STEP_SUMMARY: path.join(at.dir, 'summary'), ...env } as unknown as NodeJS.ProcessEnv,
    });
    return { status: r.status, log: r.stdout + r.stderr, output: textOf(path.join(at.dir, 'out')), summary: textOf(path.join(at.dir, 'summary')) };
  }

  const serving = (tag?: string) => ({
    '/accounts/acc/workers/scripts/scvalfh-soccer/deployments': { result: { deployments: [{ versions: [{ version_id: 'v2', percentage: 100 }] }, { versions: [{ version_id: 'v1', percentage: 100 }] }] } },
    '/accounts/acc/workers/workers/scvalfh-soccer/versions/v2': { result: { created_on: '2026-12-28T02:00:00Z', annotations: { 'workers/triggered_by': 'version_upload', ...(tag ? { 'workers/tag': tag } : {}) } } },
  });

  it('compares main with the live commit, which the checkout does not hold', () => {
    const at = checkout('data/soccer/snapshot.json');
    const r = gate(at, serving(at.first));
    expect(r.status, r.log).toBe(0);
    expect(r.output).toBe(`deploy=true\ncommit=${at.second}\n`);
    expect(r.summary).toBe(`soccer: deploy, changed since ${at.first.slice(0, 8)}: data/soccer/snapshot.json\n`);
  });

  it('leaves the site when the change is not its own, and when main is what is live', () => {
    const at = checkout('data/basketball/snapshot.json');
    expect(gate(at, serving(at.first)).output).toBe(`deploy=false\ncommit=${at.second}\n`);
    const same = checkout('data/soccer/snapshot.json');
    expect(gate(same, serving(same.second)).output).toBe(`deploy=false\ncommit=${same.second}\n`);
  });

  it('deploys when the live version has no tag, or one that is no commit there', () => {
    for (const tag of [undefined, 'by-hand', '--upload-pack=x', 'b'.repeat(40)]) {
      const at = checkout('data/basketball/snapshot.json');
      expect(gate(at, serving(tag)).output, String(tag)).toContain('deploy=true\n');
    }
  });

  it('deploys through an outage at Cloudflare, and stops at a refusal or a setting that is missing', () => {
    const at = checkout('data/basketball/snapshot.json');
    const down = gate(at, { '/deployments': { status: 503 } });
    expect([down.status, down.output]).toEqual([0, `deploy=true\ncommit=${at.second}\n`]);
    const refused = gate(checkout('x'), { '/deployments': { status: 403 } });
    expect([refused.status, refused.output]).toEqual([1, null]);
    expect(refused.log).toContain('::error::Cloudflare answered 403 for scvalfh-soccer');
    const unset = gate(checkout('x'), {}, { CLOUDFLARE_API_TOKEN: '' });
    expect([unset.status, unset.output]).toEqual([1, null]);
    expect(unset.log).toContain('::error::CLOUDFLARE_API_TOKEN is not set');
  });
});
