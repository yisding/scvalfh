/**
 * scripts/checks/lib/smoke-facts.ts as scripts/checks/smoke-server.sh reads it: by line number, and line 1 by position.
 * A field added, dropped or moved on one side only fails here, not as a wrong count in a server's report.
 */
import { spawnSync } from 'node:child_process';
import { readFileSync } from 'node:fs';
import path from 'node:path';
import { describe, expect, it } from 'vitest';

import { COUNT_FIELDS } from '../../scripts/checks/lib/smoke-facts';
import { REPO } from '../support/helpers';

const SMOKE = readFileSync(path.join(REPO, 'scripts', 'checks', 'smoke-server.sh'), 'utf8');

/** The lines for one sport, by the command smoke-server.sh runs. */
function factsOf(sport: string): string[] {
  const command = /^facts=\$\((.+)\)$/m.exec(SMOKE)![1]!;
  expect(command).toBe('node_modules/.bin/tsx scripts/checks/lib/smoke-facts.ts');
  const r = spawnSync('bash', ['-c', command], { cwd: REPO, encoding: 'utf8', env: { ...process.env, SCVAL_SPORT: sport } });
  expect(r.status, r.stderr).toBe(0);
  return r.stdout.replace(/\n$/, '').split('\n');
}

describe('smoke-facts', () => {
  it('names line 1’s fields as smoke-server.sh reads them, in order', () => {
    const names = /^read -r ([^<]+) <<< "\$\(sed -n 1p <<< "\$facts"\)"$/m.exec(SMOKE)![1]!;
    expect(names.replaceAll('\\\n', ' ').split(/\s+/)).toEqual([...COUNT_FIELDS]);
  });

  it('prints the counts, the league ids and each old game address, for a build with every kind of page', () => {
    const [first, tournamentLeagues, leagues, ...old] = factsOf('field-hockey');
    const field = Object.fromEntries(first!.split(' ').map((value, i) => [COUNT_FIELDS[i], value]));
    expect(Object.keys(field)).toEqual([...COUNT_FIELDS]);
    for (const [name, value] of Object.entries(field)) {
      if (name.startsWith('n_')) expect(Number(value), name).toBeGreaterThan(0);
      else if (name.startsWith('has_')) expect(['0', '1']).toContain(value);
      else expect(value, name).toMatch(/^\/[\w/-]*$/);
    }
    const ids = leagues!.split(' ');
    expect(ids).toHaveLength(Number(field.n_leagues));
    expect(tournamentLeagues!.split(' ').filter(Boolean)).toHaveLength(Number(field.n_tournaments));
    for (const id of tournamentLeagues!.split(' ').filter(Boolean)) expect(ids).toContain(id);
    expect(old.length).toBeGreaterThan(100);
    const segments = new Map(old.map((line) => line.split(' ') as [string, string]));
    expect(segments.size).toBe(old.length);
    for (const line of old) expect(line).toMatch(/^[\w-]+ [\w-]+$/);
    // No segment is itself a slug that something redirects to and that redirects on: a chain could loop.
    for (const slug of segments.values()) expect(segments.has(slug), slug).toBe(false);
  }, 60_000);

  it('prints zeros and `none` for the pages a build does not have', () => {
    const [first] = factsOf('val-soccer');
    const values = first!.split(' ');
    const at = (name: (typeof COUNT_FIELDS)[number]) => values[COUNT_FIELDS.indexOf(name)];
    expect(values).toHaveLength(COUNT_FIELDS.length);
    expect([at('n_tournament_pages'), at('live_edition'), at('nitq_edition'), at('has_hub'), at('n_national'), at('has_rankings'), at('has_college')]).toEqual(['0', 'none', 'none', '0', '0', '0', '0']);
  }, 60_000);
});
