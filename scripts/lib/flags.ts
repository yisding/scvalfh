/**
 * The command-line flags of the scripts, read from a table: each flag names the argument it sets, and either the value it
 * sets it to (`is`) or how the word after it is read (`read`).
 *
 *   const FLAGS: FlagTable<Args> = {
 *     '--dry-run': { to: 'dryRun', is: true },
 *     '--out': { to: 'out', read: asPath },
 *   };
 *
 * A flag the table does not name stops the run, so a misspelled one never runs a fetch that was not asked for. A script
 * with a usage text has it repeated under every refusal.
 */

import path from 'node:path';

type Flag<Args, K extends keyof Args> =
  | {
      to: K;
      is: Args[K];
      /** Read nothing after this flag: `--help` prints the usage whatever else was typed. */
      last?: true;
    }
  | { to: K; read: (value: string, flag: string, args: Readonly<Args>) => Args[K] };

export type FlagTable<Args> = Readonly<Record<string, { [K in keyof Args]-?: Flag<Args, K> }[keyof Args]>>;

export const asText = (value: string): string => value;
export const asPath = (value: string): string => path.resolve(value);

/** `defaults` with what `argv` says; of a flag given twice, the later one. */
export function readFlags<Args extends object>(argv: readonly string[], defaults: Args, table: FlagTable<Args>, usage?: string): Args {
  const args = { ...defaults };
  const refusal = (message: string) => new Error(usage === undefined ? message : `${message}\n${usage}`);
  for (let i = 0; i < argv.length; i += 1) {
    const name = argv[i];
    if (!Object.hasOwn(table, name)) throw new Error(usage === undefined ? `unknown flag: ${name}` : `unknown flag ${name}\n${usage}`);
    const flag = table[name];
    if ('is' in flag) {
      args[flag.to] = flag.is;
      if (flag.last) break;
      continue;
    }
    i += 1;
    const value = argv[i];
    if (!value || value.startsWith('--')) throw refusal(`${name} needs a value`);
    args[flag.to] = flag.read(value, name, args);
  }
  return args;
}
