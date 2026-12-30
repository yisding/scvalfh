/**
 * scripts/refresh/season/check.ts: what a refresh read is held to the registry's tests and the gate before it is
 * committed, and one bad group of files costs no other. Run in a scratch repository (tests/support/season-repo.ts).
 */
import path from 'node:path';
import { describe, expect, it } from 'vitest';

import { heldBack, seasonRepo, SOCCER } from '../../support/season-repo';
import { git, put, runScriptFile, textOf } from '../../support/shell';

const BUILD = '-s build-players --no-stamp';
const REGISTRY_TEST = 'exec vitest run tests/ingest/player-registry/players-registry.test.ts';
const GATE = 'exec vitest run tests/refresh';

/** Checks a refresh that read these files, each given by what it now says. */
function check(read: Partial<Record<keyof typeof SOCCER, string>>, committed: typeof read = {}) {
  const { dir, bin, runnerTemp } = seasonRepo();
  if (Object.keys(committed).length > 0) {
    for (const [name, text] of Object.entries(committed)) put(dir, SOCCER[name as keyof typeof SOCCER], `${text}\n`);
    git(dir, 'commit', '-qam', 'earlier');
  }
  for (const [name, text] of Object.entries(read)) put(dir, SOCCER[name as keyof typeof SOCCER], `${text}\n`);
  const run = runScriptFile('scripts/refresh/season/check.ts', [], { cwd: dir, bin, env: { SCVAL_SPORT: 'soccer', RUNNER_TEMP: runnerTemp } });
  return {
    ...run,
    calls: run.calls.map((call) => call.replace(/ --reporter=.*/, '')),
    /** The files left for the commit, by name. */
    left: Object.entries(SOCCER).flatMap(([name, file]) => (git(dir, 'diff', '--name-only', 'HEAD', '--', file) ? [name] : [])),
    registry: textOf(path.join(dir, SOCCER.registry)),
    held: (group: string) => heldBack(runnerTemp, group),
    groups: ['jv', 'freshman', 'stats', 'rosters'].filter((group) => heldBack(runnerTemp, group) !== null),
    notes: run.stdout.split('\n').filter((line) => line.startsWith('::')),
  };
}

describe('files the tests accept', () => {
  it('runs the gate alone when neither the rosters nor the stats are new', () => {
    const run = check({ jv: 'new' });
    expect([run.status, run.calls, run.left, run.notes]).toEqual([0, [GATE], ['jv'], []]);
  });

  it.each(['rosters', 'jvRosters', 'stats'] as const)('builds the registry over new %s, once, and tests it before the gate', (file) => {
    const run = check({ [file]: 'new' });
    expect([run.status, run.calls]).toEqual([0, [BUILD, REGISTRY_TEST, GATE]]);
    expect(run.left).toEqual([file, 'registry']);
    expect(run.registry).toContain('new');
  });

  it('keeps the files filed by player that the build re-keyed, and warns which', () => {
    const run = check({ rosters: 're-keys' });
    expect([run.status, run.left]).toEqual([0, ['rosters', 'registry', 'commitments']]);
    expect(run.notes).toEqual([expect.stringMatching(/^::warning title=Re-keyed \(soccer\)::.*data\/commitments\.json/)]);
  });
});

describe('a group the player registry refuses', () => {
  it.each([
    ['breaks-build', /does not build over them:\nFAILED: registry: two players are one\n/],
    ['breaks-registry', /fails tests\/ingest\/player-registry\/players-registry\.test\.ts:\nAssertionError: expected one player\n/],
  ])('holds back rosters that say %s, and keeps the stats with a registry built from them', (wrong, why) => {
    const run = check({ jv: 'new', rosters: wrong, stats: 'new' });
    expect([run.status, run.left, run.groups]).toEqual([0, ['jv', 'stats', 'registry'], ['rosters']]);
    expect(run.held('rosters')).toMatch(why);
    expect(run.registry).toBe('built from committed committed new committed \n');
    expect(run.notes).toEqual([expect.stringMatching(/^::error title=Held back \(soccer rosters\)::.*%0A/)]);
  });

  it('holds back the stats, and keeps the rosters', () => {
    const run = check({ rosters: 'new', stats: 'breaks-registry' });
    expect([run.status, run.left, run.groups]).toEqual([0, ['rosters', 'registry'], ['stats']]);
  });

  it('holds back both when it refuses either, and leaves the registry as it was committed', () => {
    const run = check({ jv: 'new', rosters: 'breaks-build', stats: 'breaks-registry re-keys' });
    expect([run.status, run.left, run.groups]).toEqual([0, ['jv'], ['stats', 'rosters']]);
  });
});

describe('a group the gate refuses', () => {
  it.each(['jv', 'freshman'] as const)('holds back the %s games, and builds nothing again', (group) => {
    const run = check({ jv: 'new', freshman: 'new', stats: 'new', [group]: 'breaks-gate' });
    expect([run.status, run.groups]).toEqual([0, [group]]);
    expect(run.held(group)).toBe('the tests fail with them:\ntests/refresh/pages.test.ts: holds\n    AssertionError: it does not\n');
    expect(run.calls.filter((call) => call === BUILD)).toHaveLength(1);
    expect(run.left).toEqual([group === 'jv' ? 'freshman' : 'jv', 'stats', 'registry']);
  });

  it.each([['stats', 'rosters'], ['rosters', 'stats']] as const)('holds back the %s, and builds the registry again from the %s', (group, other) => {
    const run = check({ jv: 'new', [other]: 'new', [group]: 'breaks-gate' });
    expect([run.status, run.groups, run.left]).toEqual([0, [group], ['jv', other, 'registry']]);
    expect(run.registry).not.toContain('breaks-gate');
    expect(run.registry).toContain('new');
  });

  it('holds back every group when it takes more than one away', () => {
    const run = check({ jv: 'breaks-gate', freshman: 'new', rosters: 'breaks-gate' });
    expect([run.status, run.groups, run.left]).toEqual([0, ['jv', 'freshman', 'rosters'], []]);
  });

  it('fails when it refuses the results with every group put back', () => {
    const run = check({ results: 'breaks-gate', jv: 'new' });
    expect(run.status).toBe(1);
    expect(run.stderr).toContain('nothing is committed');
  });

  it('holds back nothing for a test that fails without the refresh too, and says that main is broken', () => {
    const run = check({ results: 'new', jv: 'new' }, { commitments: 'an earlier merge', jvRosters: 'breaks-gate' });
    expect([run.status, run.left, run.groups]).toEqual([0, ['results', 'jv'], []]);
    expect(run.notes).toEqual(['::warning title=main was broken before this refresh::tests/refresh/pages.test.ts: holds']);
  });
});
