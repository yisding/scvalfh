/** scripts/refresh/commit-tournament.ts: when an event's refresh commits, and what its commit says. */
import path from 'node:path';
import { describe, expect, it } from 'vitest';

import { commitAll, git, gitInit, put, runScriptFile, scratchDir } from '../support/shell';

const games = (finals: number, of: number) => ({ games: Array.from({ length: of }, (_, i) => ({ status: i < finals ? 'final' : 'scheduled' })) });

/** Commits what a refresh of `event` wrote over the committed files. */
function commit(event: string, before: Record<string, unknown>, after: Record<string, unknown>) {
  const dir = path.join(scratchDir(), 'repo');
  const write = (files: Record<string, unknown>) => {
    for (const [name, value] of Object.entries(files)) put(dir, `data/field-hockey/${name}.json`, JSON.stringify(value));
  };
  gitInit(dir);
  write(before);
  put(dir, 'other.txt', '1');
  commitAll(dir, 'base');
  write(after);
  put(dir, 'other.txt', '2');
  const run = runScriptFile('scripts/refresh/commit-tournament.ts', [event], { cwd: dir });
  expect(run.status, run.output).toBe(0);
  const [subject, , ...files] = git(dir, 'show', '--name-only', '--format=%s', 'HEAD').split('\n');
  return { subject, files, changed: run.output };
}

describe('commit-tournament.ts', () => {
  it('commits the event’s file alone, with its finals', () => {
    const run = commit('shootingstar', { shootingstar: games(0, 2), festival: games(0, 2) }, { shootingstar: games(1, 2), festival: games(2, 2) });
    expect(run.subject).toMatch(/^data: refresh shootingstar \d{4}-\d\d-\d\d · 1 of 2 games final$/);
    expect([run.files, run.changed]).toEqual([['data/field-hockey/shootingstar.json'], 'changed=true']);
  });

  it('commits nothing when the refresh wrote nothing', () => {
    expect(commit('festival', { festival: games(1, 2) }, {})).toMatchObject({ subject: 'base', changed: 'changed=false' });
  });

  it('names each of the qualifiers’ sites that changed, or is new, and USA Field Hockey’s lists', () => {
    const before = { nitq: { sites: { brighton: games(1, 4), ithaca: games(0, 3) } }, 'nitq-qualified': [] };
    const run = commit('nitq', before, { nitq: { sites: { brighton: games(2, 4), ithaca: games(0, 3), downingtown: games(0, 5) } }, 'nitq-qualified': ['a team'] });
    expect(run.subject).toMatch(/ · brighton 2 of 4 games final, downingtown 0 of 5 games final, USA Field Hockey’s qualified lists$/);
    expect(run.files).toEqual(['data/field-hockey/nitq-qualified.json', 'data/field-hockey/nitq.json']);
    expect(commit('nitq', before, { 'nitq-qualified': ['a team'] }).subject).toMatch(/ · USA Field Hockey’s qualified lists$/);
  });
});
