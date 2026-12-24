/**
 * The two scripts ci.yml and scripts/checks/stage-gate-d.sh share around a server: the wait for it, and the Worker's
 * output check.
 */
import { readFileSync } from 'node:fs';
import { createServer } from 'node:net';
import path from 'node:path';
import { describe, expect, it } from 'vitest';

import { REPO } from '../support/helpers';
import { put, runScriptFile, runShell, scratchDir } from '../support/shell';
import { readWorkflow, uncommented } from '../support/workflow';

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

  it('is how every server in ci.yml and the gate is waited for', () => {
    const ci = uncommented(readWorkflow('ci.yml'));
    const gate = readFileSync(path.join(REPO, 'scripts/checks/stage-gate-d.sh'), 'utf8');
    expect(ci.match(/bash scripts\/checks\/wait-for-server\.sh /g)).toHaveLength(4);
    expect(ci).not.toMatch(/seq 1 \d+/);
    expect(gate).toContain('bash scripts/checks/wait-for-server.sh "$name" "$port" "$pid" "$LOG_DIR/$name.log"');
    // Each step waits for the port its own command serves, and prints that command's log.
    const steps = [...ci.matchAll(/^ +pnpm exec (?:next start -p|vinext start --port|vite preview --mode cloudflare --port) (\d+).* > "(\S+)" 2>&1 &\n +bash scripts\/checks\/wait-for-server\.sh \w+ (\d+) \$! "(\S+)"$/gm)];
    expect(steps.map((m) => [m[1], m[2]])).toEqual(steps.map((m) => [m[3], m[4]]));
    expect(steps.map((m) => m[1])).toEqual(['3117', '3118', '3119', '3119']);
  });
});

describe('scripts/checks/assert-worker-output.sh', () => {
  const check = (files: readonly string[]) => {
    const dir = scratchDir();
    for (const file of files) put(dir, file, '{}\n');
    return runScriptFile('scripts/checks/assert-worker-output.sh', [], { cwd: dir });
  };
  const CONFIG = '.cloudflare/output/v0/config.json';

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
