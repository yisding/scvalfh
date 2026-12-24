/** The scripts' flag reader (scripts/lib/flags.ts): what a table says, and the words a refusal uses. */

import path from 'node:path';

import { describe, expect, it } from 'vitest';

import { asPath, asText, readFlags, type FlagTable } from '../../scripts/lib/flags';

interface Args {
  out: string;
  teams: string[];
  year: string | null;
  dryRun: boolean;
  help: boolean;
}
const NONE: Args = { out: 'here', teams: [], year: null, dryRun: false, help: false };
const FLAGS: FlagTable<Args> = {
  '--out': { to: 'out', read: asPath },
  '--team': { to: 'teams', read: (slug, _flag, args) => [...args.teams, slug] },
  '--year': { to: 'year', read: asText },
  '--dry-run': { to: 'dryRun', is: true },
  '--help': { to: 'help', is: true, last: true },
};
const read = (...argv: string[]) => readFlags(argv, NONE, FLAGS);

describe('readFlags', () => {
  it('sets what each flag names and leaves the rest at its default', () => {
    expect(read('--dry-run', '--out', 'x.json', '--year', '25-26')).toEqual({ ...NONE, dryRun: true, out: path.resolve('x.json'), year: '25-26' });
    expect(read()).toEqual(NONE);
    expect(NONE.dryRun).toBe(false);
  });

  it('gathers a flag that may be repeated, and takes the later of one that may not', () => {
    expect(read('--team', 'a', '--team', 'b').teams).toEqual(['a', 'b']);
    expect(read('--year', '24-25', '--year', '25-26').year).toBe('25-26');
  });

  it('reads nothing after a flag that ends the line', () => {
    expect(read('--help', '--nope').help).toBe(true);
    expect(() => read('--nope', '--help')).toThrow('unknown flag: --nope');
  });

  it('refuses a flag it does not know, and one whose value is missing, empty or another flag', () => {
    expect(() => read('--nope')).toThrow(/^unknown flag: --nope$/);
    expect(() => read('constructor')).toThrow(/^unknown flag: constructor$/);
    for (const argv of [['--out'], ['--out', ''], ['--out', '--dry-run']]) expect(() => read(...argv)).toThrow(/^--out needs a value$/);
  });

  it('repeats the usage under a refusal, where the script has one', () => {
    const withUsage = (...argv: string[]) => readFlags(argv, NONE, FLAGS, 'Usage: x');
    expect(() => withUsage('--nope')).toThrow(/^unknown flag --nope\nUsage: x$/);
    expect(() => withUsage('--out')).toThrow(/^--out needs a value\nUsage: x$/);
  });
});
