/** Runs a check that is a command of its own, and puts what it printed in the log. */
import { spawnSync } from 'node:child_process';
import { stripVTControlCharacters } from 'node:util';

const MINUTES = 8;

/** Null when it passes. When it fails, `refusal` and the lines of its output that `telling` matches, thirty at most. */
export function run(command: string, args: readonly string[], telling: RegExp, refusal: string): string | null {
  console.log(`$ ${command} ${args.join(' ')}`);
  const { status, signal, stdout, stderr } = spawnSync(command, args, { encoding: 'utf8', timeout: MINUTES * 60_000, maxBuffer: 256 * 1024 * 1024 });
  const output = `${stdout}${stderr}`;
  console.log(output);
  if (status === 0) return null;
  if (signal !== null) return `${refusal}: it did not finish in ${MINUTES} minutes`;
  const lines = stripVTControlCharacters(output).split('\n').filter((line) => telling.test(line));
  return [`${refusal}:`, ...lines.slice(0, 30).map((line) => line.trim())].join('\n');
}
