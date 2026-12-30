/**
 * The scripts around a server that ci.yml and `pnpm gate:d` share: one site step by step (site.sh), the wait for its
 * server, and the check of the Worker's output.
 */
import { createServer } from 'node:net';
import path from 'node:path';
import { describe, expect, it } from 'vitest';

import { WORKER_NAMES } from '../../scripts/bundler/site-paths.mjs';
import { REPO } from '../support/helpers';
import { fakeCommands, put, runScriptFile, runShell, scratchDir } from '../support/shell';
import { readWorkflow } from '../support/workflow';

/** A port nothing listens on: one the system just handed out and took back. */
const freePort = () =>
  new Promise<number>((resolve, reject) => {
    const server = createServer().on('error', reject);
    server.listen(0, '127.0.0.1', () => {
      const { port } = server.address() as { port: number };
      server.close(() => resolve(port));
    });
  });

describe('scripts/checks/wait-for-server.sh', () => {
  /** A step's shell in a directory of its own, with the script under test as "$WAIT". */
  const step = (script: string) =>
    runShell(script, { cwd: scratchDir(), env: { WAIT: path.join(REPO, 'scripts/checks/wait-for-server.sh') } });

  /** Starts a command as a CI step does and waits for it, stopping it afterwards. */
  const startAndWait = (port: number, command: string, seconds: number) =>
    step(
      `${command} > server.log 2>&1 &\npid=$!\nstatus=0\nbash "$WAIT" next ${port} $pid server.log ${seconds} || status=$?\n` +
        `kill $pid 2>/dev/null || true\nexit $status`,
    );

  it('ends as soon as the server answers 200, and leaves it running', async () => {
    const port = await freePort();
    const server = `node -e 'setTimeout(() => require("node:http").createServer((q, r) => r.end("ok")).listen(${port}, "127.0.0.1"), 300)'`;
    const r = step(
      `${server} > server.log 2>&1 &\npid=$!\nbash "$WAIT" next ${port} $pid server.log 30\n` +
        `kill -0 $pid && echo "still running"\nkill $pid`,
    );
    expect(r.stdout, r.stderr).toBe(`next up on :${port}\nstill running\n`);
    expect(r.status).toBe(0);
  });

  it('stops at once when the process is gone, and prints its log', async () => {
    const port = await freePort();
    const started = Date.now();
    const r = startAndWait(port, `sh -c 'echo "Error: no build found"; exit 1'`, 60);
    expect(r.status).toBe(1);
    expect(r.stderr).toContain(`next did not come up on :${port}; its log:\nError: no build found`);
    expect(Date.now() - started).toBeLessThan(20_000);
  });

  it('gives up on a server that runs and never answers', async () => {
    const port = await freePort();
    const r = startAndWait(port, 'sleep 30', 2);
    expect(r.status).toBe(1);
    expect(r.stderr).toContain(`next did not come up on :${port}`);
  });
});

describe('scripts/checks/site.sh', () => {
  /** What a step asks pnpm for, and the variables that go with it. */
  const site = (step: string, server: string, env: Record<string, string> = {}) =>
    runScriptFile('scripts/checks/site.sh', [step, server], {
      bin: fakeCommands(scratchDir(), { pnpm: 'echo "$*${SITE_URL:+ SITE_URL=$SITE_URL}${SCVAL_BASE_URL:+ at $SCVAL_BASE_URL}" >> "$CALLS"' }),
      env: { SITE_URL: '', ...env },
    });

  it('builds what the server serves, and a Worker for an address of its own', () => {
    expect(site('build', 'next').calls).toEqual(['build']);
    expect(site('build', 'node').calls).toEqual(['build:vinext']);
    expect(site('build', 'workers').calls).toEqual(['build:cloudflare SITE_URL=https://scvalfh.example.invalid']);
    expect(site('build', 'workers', { SITE_URL: 'https://ncfh.net' }).calls).toEqual(['build:cloudflare SITE_URL=https://ncfh.net']);
  });

  it('reads every built page once: vinext’s on Node are the Worker’s', () => {
    expect(site('read', 'next').calls).toEqual(['assert:prerender', 'assert:budgets', 'assert:copy', 'assert:text-runs']);
    expect(site('read', 'node').calls).toEqual(['assert:vinext']);
  });

  it('starts no server on a port that is taken: what listens there would be tested in its place', async () => {
    // Taken already by something else is as good.
    const other = createServer();
    await new Promise<void>((done) => other.once('listening', done).once('error', () => done()).listen(3118, '127.0.0.1'));
    const run = site('serve', 'node');
    other.close();
    expect([run.status, run.calls]).toEqual([1, []]);
    expect(run.stderr).toContain('port 3118 is taken');
  });

  it('points axe at the server its step started', () => {
    for (const [server, port] of [['next', 3117], ['node', 3118], ['workers', 3119]] as const) {
      expect(site('axe', server).calls).toEqual([`exec tsx scripts/checks/a11y-axe.mjs at http://127.0.0.1:${port}`]);
    }
  });

  it.each([['build', ''], ['build', 'vercel'], ['', 'next'], ['deploy', 'workers']])('refuses "%s" on "%s"', (step, server) => {
    const r = site(step, server);
    expect(r.status).toBe(2);
    expect(r.stderr).toContain('usage: ');
    expect(r.calls).toEqual([]);
  });

  it('is every step ci.yml takes with a site, in order', () => {
    const steps = [...readWorkflow('ci.yml').matchAll(/run: scripts\/checks\/site\.sh (\w+) \$\{\{ matrix\.server \}\}$/gm)].map((m) => m[1]);
    expect(steps).toEqual(['build', 'serve', 'read', 'smoke', 'axe']);
  });
});

describe('scripts/checks/assert-worker-output.sh', () => {
  const CONFIG = '.cloudflare/output/v0/config.json';
  const check = (files: readonly string[], { name = 'scvalfh', sport = 'field-hockey' } = {}) => {
    const dir = scratchDir();
    put(dir, '.cloudflare/output/v0/workers/default/worker.config.json', JSON.stringify({ name }));
    for (const file of files) put(dir, file, '{}\n');
    return runScriptFile('scripts/checks/assert-worker-output.sh', [], { cwd: dir, env: { SCVAL_SPORT: sport } });
  };

  it.each(Object.entries(WORKER_NAMES))('takes %s’s Worker under the name %s, and no other', (sport, name) => {
    expect(check([CONFIG], { sport, name }).status).toBe(0);
    const r = check([CONFIG], { sport, name: 'scvalfh-other' });
    expect(r.status).toBe(1);
    expect(r.stderr).toContain(`the Worker is named 'scvalfh-other'; ${sport}'s is ${name}`);
  });

  it('passes an output with its config and no env file', () => {
    const r = check([CONFIG, '.cloudflare/output/v0/assets/a.js']);
    expect([r.status, r.stdout, r.stderr]).toEqual([0, '', '']);
  });

  it('refuses an output without its config', () => {
    const r = check(['.cloudflare/output/v0/assets/a.js']);
    expect(r.status).toBe(1);
    expect(r.stderr).toContain('no Build Output config in .cloudflare/output');
  });

  it.each(['.env', '.env.local', '.dev.vars', '.dev.vars.cloudflare'])('refuses an output that holds %s', (name) => {
    const r = check([CONFIG, `.cloudflare/output/v0/workers/default/${name}`]);
    expect(r.status).toBe(1);
    expect(r.stderr).toContain(`env files in the Worker output:\n.cloudflare/output/v0/workers/default/${name}`);
  });
});
