/** scripts/refresh/season/commit.ts: which of a refresh's files are a change, and what its commit says. */
import path from 'node:path';
import { describe, expect, it } from 'vitest';

import { commitAll, git, gitInit, put, runScriptFile, scratchDir, textOf } from '../../support/shell';

const META = { contentHash: 'a', today: '2026-12-01', counts: { games: 40, finals: 12 }, commitSummary: 'SCVAL +3 finals' };
const COUNTS = {
  'player-stats.json': { players: 852 },
  'jv.json': { games: 30, finals: 9 },
  'freshman.json': { games: 8, finals: 2 },
  'rosters.json': { players: 900 },
  'jv-rosters.json': { players: 500 },
};

/** Commits what a refresh wrote over a sport's committed files: its meta, and other files by repo path. */
function commit(meta: Partial<typeof META>, files: Record<string, string> = {}, { sport = 'soccer', without = [] as string[] } = {}) {
  const dir = path.join(scratchDir(), 'repo');
  const data = (file: string) => `data/${sport}/${file}`;
  gitInit(dir);
  put(dir, data('snapshot.json'), 'committed');
  put(dir, data('snapshot.meta.json'), JSON.stringify(META));
  for (const [file, counts] of Object.entries(COUNTS)) if (!without.includes(file)) put(dir, data(file), JSON.stringify({ counts }));
  put(dir, 'data/players.json', 'committed');
  commitAll(dir, 'base');
  put(dir, data('snapshot.json'), 'read again');
  put(dir, data('snapshot.meta.json'), JSON.stringify({ ...META, ...meta, fetchedAt: 'later' }));
  put(dir, data('claims.json'), 'new');
  for (const [file, text] of Object.entries(files)) put(dir, file, text);
  const run = runScriptFile('scripts/refresh/season/commit.ts', [], { cwd: dir, env: { SCVAL_SPORT: sport, GITHUB_ACTIONS: 'true' } });
  const committed = run.outputs.changed === 'true';
  return {
    ...run,
    dir,
    files: committed ? git(dir, 'show', '--name-only', '--format=', 'HEAD').split('\n').map((file) => path.basename(file)) : [],
    subject: committed ? git(dir, 'log', '-1', '--format=%s') : null,
    body: committed ? git(dir, 'log', '-1', '--format=%b') : null,
    leftOver: git(dir, 'status', '--porcelain'),
  };
}

const jv = JSON.stringify({ counts: { games: 31, finals: 10 } });

describe('what is a change', () => {
  it('not the time of reading alone: the results go back, and there is no commit', () => {
    const run = commit({});
    expect([run.status, run.outputs, run.leftOver]).toEqual([0, { changed: 'false' }, '']);
    expect(textOf(path.join(run.dir, 'data/soccer/claims.json'))).toBeNull();
  });

  it.each([{ contentHash: 'b' }, { today: '2026-12-02' }])('results that differ by %o, committed with their claims', (meta) => {
    const run = commit(meta);
    expect([run.status, run.outputs, run.leftOver]).toEqual([0, { changed: 'true' }, '']);
    expect(run.files).toEqual(['claims.json', 'snapshot.json', 'snapshot.meta.json']);
  });

  it('a group’s files alone, without the results they were read with', () => {
    const run = commit({}, { 'data/soccer/jv.json': jv });
    expect([run.files, run.leftOver, run.body]).toEqual([['jv.json'], '', '']);
  });

  it.each(['rosters.json', 'player-stats.json'])('%s, with the registry built from them', (file) => {
    const run = commit({}, { [`data/soccer/${file}`]: JSON.stringify({ counts: { players: 853 } }), 'data/players.json': 'built' });
    expect(run.files.sort()).toEqual(['players.json', file].sort());
  });
});

describe('what the commit says', () => {
  const day = /\d{4}-\d\d-\d\d/;

  it('what each file holds, and under it what moved', () => {
    const run = commit({ contentHash: 'b' }, { 'data/soccer/jv.json': jv });
    expect(run.subject!.replace(day, 'DAY')).toBe('data: refresh soccer DAY · 40 games, 12 finals · 852 players · JV 31 games, 10 final · freshman 8 games, 2 final');
    expect(run.body).toBe('SCVAL +3 finals');
    expect(git(run.dir, 'log', '-1', '--format=%an')).toBe('github-actions[bot]');
  });

  it('nothing of what the sport does not have, and its grades by their names', () => {
    const run = commit({ contentHash: 'b' }, { 'data/val-soccer/player-stats.json': '{"counts":{"players":0}}' }, { sport: 'val-soccer', without: ['freshman.json', 'rosters.json', 'jv-rosters.json'] });
    expect(run.subject!.replace(day, 'DAY')).toBe('data: refresh val-soccer DAY · 40 games, 12 finals · 6th/7th 30 games, 9 final');
  });
});
