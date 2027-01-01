/**
 * scripts/deploy/plan.mjs, which decides what sites are deployed: the decision itself, then the script as the workflow
 * runs it, in a clone one commit deep, with a stand-in for Cloudflare's answers.
 */
import { spawnSync } from 'node:child_process';
import path from 'node:path';

import { describe, expect, it } from 'vitest';

import { SITE_ORIGINS, SITE_SPORTS, WORKER_NAMES } from '../../scripts/bundler/site-paths.mjs';
import { decide } from '../../scripts/deploy/plan.mjs';
import { REPO } from '../support/helpers';
import { commitAll, git, gitInit, put, scratchDir, textOf } from '../support/shell';

const COMMIT = 'a'.repeat(40);
/** Both on December 28, Pacific. */
const now = Date.parse('2026-12-28T20:00:00Z');
const live = { commit: COMMIT, builtAt: '2026-12-28T08:30:00Z' };

describe('decide', () => {
  it('deploys the site whose data changed, and leaves the other four', () => {
    const changed = ['data/soccer/snapshot.json', 'data/players.json', 'docs/x.md'];
    expect(decide('soccer', live, changed, { now })).toEqual({ deploy: true, why: 'changed since aaaaaaaa: data/soccer/snapshot.json' });
    for (const other of ['field-hockey', 'basketball', 'volleyball', 'val-soccer'] as const) expect(decide(other, live, changed, { now }).deploy, other).toBe(false);
  });

  it('deploys on shared code, naming a few of the files', () => {
    const changed = ['src/a.ts', 'src/b.ts', 'src/c.ts', 'src/d.ts', 'src/e.ts'];
    expect(decide('volleyball', live, changed)).toEqual({ deploy: true, why: 'changed since aaaaaaaa: src/a.ts, src/b.ts, src/c.ts and 2 more' });
  });

  it('deploys what it cannot tell, and what it is told to', () => {
    expect(decide('soccer', null, null).deploy).toBe(true);
    expect(decide('soccer', { ...live, commit: null }, null).deploy).toBe(true);
    expect(decide('soccer', live, [], { now, force: true }).deploy).toBe(true);
  });

  it('deploys a version built on an earlier day, Pacific, however few hours ago', () => {
    const builtAt = '2026-12-28T07:30:00Z';
    expect(decide('soccer', { ...live, builtAt }, [], { now: Date.parse('2026-12-28T07:59:00Z') }).deploy).toBe(false);
    expect(decide('soccer', { ...live, builtAt }, [], { now: Date.parse('2026-12-28T08:01:00Z') })).toEqual({ deploy: true, why: 'built on 2026-12-27, and its pages go by the day they are built' });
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

  interface Answer {
    status?: number;
    result?: unknown;
  }

  /** Cloudflare's answers for one site: the version serving it, built today unless told, from the commit `tag` names. */
  const serving = (sport: keyof typeof WORKER_NAMES, tag?: string, builtAt = new Date().toISOString()): Record<string, Answer> => ({
    [`/scripts/${WORKER_NAMES[sport]}/deployments`]: { result: { deployments: [{ versions: [{ version_id: 'v2', percentage: 100 }] }, { versions: [{ version_id: 'v1', percentage: 100 }] }] } },
    [`/workers/${WORKER_NAMES[sport]}/versions/v2`]: { result: { created_on: builtAt, annotations: { 'workers/triggered_by': 'version_upload', ...(tag ? { 'workers/tag': tag } : {}) } } },
  });
  const allServing = (tag?: string) => Object.assign({}, ...SITE_SPORTS.map((sport) => serving(sport, tag))) as Record<string, Answer>;

  /** Runs it with `answers` for Cloudflare's replies, by the end of the address asked, and reads the sites it names. */
  function plan(at: { dir: string; clone: string }, answers: Record<string, Answer>, env: Record<string, string> = {}) {
    const stub = `globalThis.fetch = async (url, { headers }) => {
      if (headers.Authorization !== 'Bearer t0ken') throw new Error('no token');
      const [, a] = Object.entries(${JSON.stringify(answers)}).find(([end]) => String(url).endsWith(end)) ?? [];
      if (!a) throw new Error('not stubbed: ' + url);
      return new Response(JSON.stringify({ result: a.result }), { status: a.status ?? 200 });
    };`;
    const r = spawnSync(process.execPath, ['--import', `data:text/javascript,${encodeURIComponent(stub)}`, path.join(REPO, 'scripts/deploy/plan.mjs')], {
      cwd: at.clone,
      encoding: 'utf8',
      env: { PATH: process.env.PATH, HOME: at.dir, CLOUDFLARE_API_TOKEN: 't0ken', CLOUDFLARE_ACCOUNT_ID: 'acc', GITHUB_OUTPUT: path.join(at.dir, 'out'), GITHUB_STEP_SUMMARY: path.join(at.dir, 'summary'), ...env } as unknown as NodeJS.ProcessEnv,
    });
    const output = textOf(path.join(at.dir, 'out'));
    const sites = output === null ? null : (JSON.parse(/^sites=(.+)\n$/.exec(output)![1]!) as { sport: string; origin: string }[]);
    return { status: r.status, log: r.stdout + r.stderr, sites, sports: sites?.map((s) => s.sport), summary: textOf(path.join(at.dir, 'summary')) };
  }

  it('names the site whose files changed since the commit it serves, which the checkout does not hold', () => {
    const at = checkout('data/soccer/snapshot.json');
    const r = plan(at, allServing(at.first));
    expect(r.status, r.log).toBe(0);
    expect(r.sites).toEqual([{ sport: 'soccer', origin: SITE_ORIGINS.soccer }]);
    expect(r.summary).toContain(`| soccer | **deploy** | changed since ${at.first.slice(0, 8)}: data/soccer/snapshot.json |\n`);
    expect(r.summary).toContain(`| volleyball | up to date | nothing it is built from has changed since ${at.first.slice(0, 8)} |\n`);
  });

  it('names every site for shared code, and none when main is what is live', () => {
    const at = checkout('src/a.ts');
    expect(plan(at, allServing(at.first)).sports).toEqual(SITE_SPORTS);
    const same = checkout('src/a.ts');
    expect(plan(same, allServing(same.second)).sites).toEqual([]);
    const asked = checkout('src/a.ts');
    expect(plan(asked, allServing(asked.second), { FORCE: 'true' }).sports).toEqual(SITE_SPORTS);
  });

  it('compares each site with its own live commit', () => {
    const at = checkout('src/a.ts');
    expect(plan(at, { ...allServing(at.second), ...serving('basketball', at.first) }).sports).toEqual(['basketball']);
  });

  it('names a site built on an earlier day, with nothing changed since', () => {
    const at = checkout('docs/a.md');
    expect(plan(at, { ...allServing(at.second), ...serving('volleyball', at.second, '2026-12-28T02:00:00Z') }).sports).toEqual(['volleyball']);
  });

  it('names a site whose live version has no tag, or one that is no commit there', () => {
    for (const tag of [undefined, 'by-hand', '--upload-pack=x', 'b'.repeat(40)]) {
      const at = checkout('docs/a.md');
      expect(plan(at, { ...allServing(at.second), ...serving('soccer', tag) }).sports, String(tag)).toEqual(['soccer']);
    }
  });

  it('deploys through an outage at Cloudflare, and through a refusal for one site', () => {
    const at = checkout('docs/a.md');
    const down = plan(at, Object.fromEntries(SITE_SPORTS.map((sport) => [`/scripts/${WORKER_NAMES[sport]}/deployments`, { status: 503 }])));
    expect([down.status, down.sports]).toEqual([0, SITE_SPORTS]);
    const one = checkout('docs/a.md');
    const missing = plan(one, { ...allServing(one.second), '/scripts/scvalfh-soccer/deployments': { status: 404 } });
    expect([missing.status, missing.sports]).toEqual([0, ['soccer']]);
    expect(missing.log).toContain('::warning::Cloudflare answered 404 for scvalfh-soccer');
  });

  it('stops when Cloudflare refuses every question, or a setting is missing', () => {
    const refused = plan(checkout('x'), Object.fromEntries(SITE_SPORTS.map((sport) => [`/scripts/${WORKER_NAMES[sport]}/deployments`, { status: 403 }])));
    expect([refused.status, refused.sites]).toEqual([1, null]);
    expect(refused.log).toContain('::error::Cloudflare answered 403 for scvalfh');
    const unset = plan(checkout('x'), {}, { CLOUDFLARE_API_TOKEN: '' });
    expect([unset.status, unset.sites]).toEqual([1, null]);
    expect(unset.log).toContain('::error::CLOUDFLARE_API_TOKEN is not set');
  });
});
