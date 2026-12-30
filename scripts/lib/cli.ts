/**
 * How the data, fetch and build CLIs in scripts/ end: `runCli(main)` awaits `main(argv)`, turns a
 * thrown error into a `FAILED: <message>` line on stderr and exit code 1, and exits with the code
 * `main` returned otherwise. Exit codes are the contract with the refreshes (.github/workflows/), CI and the
 * tests that spawn these scripts, so `main` decides every other code by returning it (0 ok, 1
 * failed) — never by calling process.exit itself, which would skip whatever the caller still had
 * to log.
 *
 * Two kinds of script keep their own endings. The assert:* gates (assert-prerender,
 * assert-budgets, assert-vinext-prerender, assert-copy) are top-level checks over the build output
 * with no `main`: they print their own `FAIL <problem>` lines and exit 1 themselves. So does
 * scripts/checks/a11y-axe.mjs, which runs with tsx for the one .ts module it reads. scripts/by-hand/typecheck-scope.mjs
 * runs on plain node and can import none. scripts/refresh/fetch-club-rosters-ncva.mjs runs with tsx too: it imports
 * src/ingest/sources and ends as the .ts scripts do, and keeps its name because the file it writes names it.
 *
 * Every such script ends with `runCliIfMain(import.meta.url, main)` and exports `main`: it runs
 * only when the file is the process's entry point (the one `tsx` is given), so a test or another
 * script can import it without starting a run.
 */

import { realpathSync } from 'node:fs';
import path from 'node:path';
import { fileURLToPath } from 'node:url';

export async function runCli(
  main: (argv: readonly string[]) => Promise<number> | number,
  argv: readonly string[] = process.argv.slice(2),
): Promise<never> {
  let code: number;
  try {
    code = await main(argv);
  } catch (err) {
    console.error(`FAILED: ${err instanceof Error ? err.message : String(err)}`);
    code = 1;
  }
  process.exit(code);
}

/** The realpath of `p`, or undefined when it does not exist. */
function realpathOrUndefined(p: string): string | undefined {
  try {
    return realpathSync(p);
  } catch {
    return undefined;
  }
}

/**
 * Whether the module at `importMetaUrl` is the script node was started with (`argv1`, normally
 * process.argv[1]). Both sides are compared as realpaths, because node's loader gives a module its
 * realpath while argv[1] keeps the path the caller typed: a symlinked checkout, a symlinked temp
 * directory or `tsx scripts/<name>` without the extension must all still count as the entry point.
 */
export function isEntryPoint(importMetaUrl: string, argv1: string | undefined = process.argv[1]): boolean {
  if (argv1 === undefined) return false;
  const self = fileURLToPath(importMetaUrl);
  const selfReal = realpathOrUndefined(self) ?? self;
  const typed = path.resolve(argv1);
  return [typed, `${typed}.ts`].some((candidate) => realpathOrUndefined(candidate) === selfReal);
}

/** `runCli(main)` when the module at `importMetaUrl` is the script node was started with; else nothing. */
export function runCliIfMain(
  importMetaUrl: string,
  main: (argv: readonly string[]) => Promise<number> | number,
): void {
  if (isEntryPoint(importMetaUrl)) void runCli(main);
}
