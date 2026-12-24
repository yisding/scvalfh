/**
 * Runs a script's exported `main(argv)` in the test's own process and returns what it printed, in the shape
 * tests/support/helpers.ts `runScript` returns for a spawned run. Every data script exports `main` for this
 * (scripts/lib/cli.ts): it decides its exit code by returning it and never calls process.exit, so a test of what a run
 * writes need not pay for a tsx process each time. A thrown error ends as `runCli` ends it: a `FAILED: <message>` line
 * and status 1.
 *
 * A script reads its sport at import, so a run for another build than field hockey imports the script after
 * `vi.stubEnv('SCVAL_SPORT', …)` and `vi.resetModules()`. Each script keeps one spawned test of its own, as the check
 * that the file still runs as a CLI.
 */
import { format } from 'node:util';

import { vi } from 'vitest';

import type { CliRun } from './helpers';

export async function runMain(
  main: (argv: readonly string[]) => Promise<number> | number,
  args: readonly string[],
): Promise<Omit<CliRun, 'out'>> {
  const stdout: string[] = [];
  const stderr: string[] = [];
  const output: string[] = [];
  const into = (sink: string[]) => (...parts: unknown[]) => {
    const line = `${format(...parts)}\n`;
    sink.push(line);
    output.push(line);
  };
  const spies = [
    vi.spyOn(console, 'log').mockImplementation(into(stdout)),
    vi.spyOn(console, 'info').mockImplementation(into(stdout)),
    vi.spyOn(console, 'warn').mockImplementation(into(stderr)),
    vi.spyOn(console, 'error').mockImplementation(into(stderr)),
  ];
  let status: number;
  try {
    status = await main(args);
  } catch (err) {
    into(stderr)(`FAILED: ${err instanceof Error ? err.message : String(err)}`);
    status = 1;
  } finally {
    for (const spy of spies) spy.mockRestore();
  }
  return { status, stdout: stdout.join(''), stderr: stderr.join(''), output: output.join('') };
}
