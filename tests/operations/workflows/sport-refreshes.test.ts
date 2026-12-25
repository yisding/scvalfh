/**
 * What every sport's refresh keeps, whichever job it runs: its gate is tests/refresh and nothing else, a step that may
 * fail never costs the snapshot and a step that may not never fails quietly, no input is written into a script, and it
 * stages only its own files. Wording, cron lines, flags and commit messages are each workflow's own business.
 */
import { existsSync } from 'node:fs';
import path from 'node:path';

import { describe, expect, it } from 'vitest';

import { REPO } from '../../support/helpers';
import { REFRESHES } from '../../support/sport-refreshes';
import { cronLines, runScripts, stepBody, stepNames, uncommented } from '../../support/workflow';

/** The refreshes that rebuild the player registry from the rosters they fetch. */
const WITH_REGISTRY = REFRESHES.filter((r) => stepBody(r.yml, 'Rebuild the player registry') !== '');

/**
 * What a refresh runs on the files it just fetched: tests/refresh (tests/refresh/sport.ts) under its own SCVAL_SPORT,
 * and nothing else of the suite, so no test of fixed logic or of one day's state can hold a day's data back.
 */
describe.each(REFRESHES)('the $sport refresh gate ($file)', ({ sport, yml }) => {
  const test = uncommented(stepBody(yml, 'Test'));

  it('runs tests/refresh, and names no other test file', () => {
    const named = [...test.matchAll(/\btests\/[\w./-]+/g)].map((m) => m[0]);
    expect(named.length).toBeGreaterThan(0);
    expect([...new Set(named)]).toEqual(['tests/refresh']);
    for (const m of test.matchAll(/vitest run[^\n;}]*/g)) expect(m[0].trim()).toBe('vitest run tests/refresh');
    // Through scripts/refresh/restore-refused-files.sh (which puts back the file group the gate refuses), or the step's
    // own shell.
    const viaScript = /^\s*run: scripts\/refresh\/restore-refused-files\.sh (\S+) (.+)$/m.exec(test);
    if (viaScript) expect(viaScript.slice(1)).toEqual([sport, 'tests/refresh']);
    else expect(test).toContain('pnpm exec vitest run tests/refresh');
  });

  it('never runs the whole suite, and runs under its own sport', () => {
    expect(uncommented(yml)).not.toMatch(/\bpnpm (run )?test\b/);
    expect(uncommented(yml)).not.toMatch(/\bvitest run\s*($|[;&|}])/m);
    const sports = [...uncommented(yml).matchAll(/^\s+SCVAL_SPORT: (\S+)$/gm)].map((m) => m[1]);
    expect(sports).toEqual([sport]);
    // On the whole job, or on the Test step itself.
    expect(/^ {4}env:\n(?: {6}.*\n)*? {6}SCVAL_SPORT: /m.test(yml) || test.includes(`SCVAL_SPORT: ${sport}`)).toBe(true);
  });

  it('runs only test files and directories that exist', () => {
    const named = new Set([...uncommented(yml).matchAll(/\btests\/[\w./-]*\w/g)].map((m) => m[0]));
    expect(named).toContain('tests/refresh');
    for (const p of named) expect(existsSync(path.join(REPO, p)), p).toBe(true);
  });
});

describe.each(REFRESHES)('what the $sport refresh must keep ($file)', ({ sport, yml }) => {
  const steps = stepNames(yml);
  const at = (name: string) => steps.indexOf(name);
  /**
   * The fetches after the snapshot's, the registry rebuild and the reports: each may fail without costing the
   * snapshot.
   */
  const optional = steps.filter((s) => (s.startsWith('Fetch ') && s !== 'Fetch data') || s === 'Rebuild the player registry' || s.startsWith('Report '));

  it('fetches, then tests, then commits, then pushes', () => {
    const order = ['Fetch data', 'Test', 'Commit the data that changed', 'Push'].map(at);
    expect(order.every((i) => i >= 0), steps.join(' | ')).toBe(true);
    expect([...order].sort((a, b) => a - b)).toEqual(order);
    for (const s of optional) {
      expect(at(s), s).toBeGreaterThan(at('Fetch data'));
      expect(at(s), s).toBeLessThan(at('Commit the data that changed'));
    }
    // Everything fetched is fetched before the gate reads it.
    for (const s of optional.filter((s) => !s.startsWith('Report '))) expect(at(s), s).toBeLessThan(at('Test'));
  });

  it('never fails the run over a step that is allowed to fail, and never lets the snapshot or the gate fail quietly', () => {
    for (const s of optional) expect(stepBody(yml, s), s).toMatch(/^\s+continue-on-error: true$/m);
    for (const s of ['Fetch data', 'Test', 'Commit the data that changed', 'Push']) expect(uncommented(stepBody(yml, s)), s).not.toMatch(/continue-on-error/);
  });

  it.runIf(at('Fetch player stats') >= 0)('reports the JV players its varsity league box scores hold, from the files the gate left', () => {
    const report = 'Report JV players in varsity league games';
    expect(stepBody(yml, report)).toContain('run: pnpm -s squad-levels --github');
    expect(at(report)).toBeGreaterThan(at('Test'));
  });

  it('passes a manual run’s inputs through env, never interpolated into a script', () => {
    const scripts = runScripts(yml);
    expect(scripts.length).toBeGreaterThan(3);
    for (const script of scripts) expect(script).not.toMatch(/\$\{\{[^}]*\b(?:inputs\.|github\.event\.|github\.head_ref)/);
  });

  it('stages and restores only its own sport’s files, and the player registry its rosters rebuild', () => {
    const paths = [...yml.matchAll(/\bdata\/[\w./*-]+\.json/g)].map((m) => m[0]);
    expect(paths.length).toBeGreaterThan(0);
    // The files filed by person are staged only through `$registry` (scripts/refresh/refresh-player-registry.sh
    // --files), when a rebuild re-keys them.
    const registry = WITH_REGISTRY.some((r) => r.sport === sport)
      ? ['data/players.json', 'data/player-identity.json', 'data/player-accounts.json', 'data/commitments.json', 'data/*/clubs.json']
      : [];
    for (const p of paths) expect(p.startsWith(`data/${sport}/`) || registry.includes(p), p).toBe(true);
  });

  it('stages the claims file wherever it stages the snapshot, and reverts it with it', () => {
    const adds = [...uncommented(yml).matchAll(/^\s*git add [^\n]*$/gm)].map((m) => m[0]);
    const snapshotAdds = adds.filter((l) => l.includes(`data/${sport}/snapshot.json`));
    expect(snapshotAdds.length).toBeGreaterThan(0);
    expect(adds.filter((l) => l.includes(`data/${sport}/claims.json`)).length).toBe(snapshotAdds.length);
    // The no-snapshot-change branch reverts it with the snapshot, removing a new untracked one.
    expect(yml).toContain(`git checkout -- data/${sport}/snapshot.json data/${sport}/snapshot.meta.json\n`);
    expect(yml).toMatch(new RegExp(`git checkout -- data/${sport}/claims\\.json\\b[^\n]*rm -f data/${sport}/claims\\.json`));
  });

  it('never runs beside another sport’s refresh: one concurrency group, never cancelled', () => {
    expect(yml).toMatch(/^concurrency:\n {2}group: update-data\n {2}cancel-in-progress: false$/m);
  });
});

describe.each(WITH_REGISTRY)('the $sport refresh rebuilds the player registry its rosters and player stats feed', ({ sport, yml }) => {
  const at = (name: string) => stepNames(yml).indexOf(name);

  it('after the roster fetch and before the gate, by scripts/refresh/refresh-player-registry.sh', () => {
    expect(stepBody(yml, 'Rebuild the player registry')).toContain(`run: scripts/refresh/refresh-player-registry.sh ${sport}`);
    const order = ['Fetch rosters', 'Rebuild the player registry', 'Test', 'Report roster drift', 'Commit the data that changed'].map(at);
    expect(order.every((i) => i >= 0)).toBe(true);
    expect([...order].sort((a, b) => a - b)).toEqual(order);
    expect(stepBody(yml, 'Report roster drift')).toContain('pnpm -s roster-drift --github');
  });

  it('commits neither rosters, stats nor registry when the registry step never settled', () => {
    // Its timeout, which kills the script before it restores. A step that held a group back itself did settle: what
    // it left agrees, and is committed.
    const commit = stepBody(yml, 'Commit the data that changed');
    expect(commit).toContain('REGISTRY_SETTLED: ${{ steps.registry.outputs.settled }}');
    const guard = commit.indexOf('"$REGISTRY_SETTLED" != "true"');
    expect(guard).toBeGreaterThan(0);
    const restore = commit.slice(guard).match(/git checkout -- ([^\n]+)/);
    expect(restore?.[1]).toContain(`data/${sport}/rosters.json`);
    expect(restore?.[1]).toContain(`data/${sport}/jv-rosters.json`);
    expect(restore?.[1]).toContain(`data/${sport}/player-stats.json`);
    expect(restore?.[1]).toContain('$registry');
    expect(guard).toBeLessThan(commit.indexOf('git add'));
  });

  it('tells the held-back issues which group waited, whichever step held it', () => {
    const held = stepBody(yml, 'Held-back issues');
    for (const group of ['rosters', 'stats']) {
      const line = held.split('\n').find((l) => l.includes(`HELD_${group.toUpperCase()}:`));
      for (const from of [`steps.registry.outputs.${group}_held`, `steps.commit.outputs.unsettled_${group}`, `steps.test.outputs.restored_${group}`, `steps.push.outputs.${group}_held`]) {
        expect(line, from).toContain(`${from} == 'true'`);
      }
    }
    // Stats the Push step took back out were not committed.
    expect(held).toMatch(/COMMITTED_STATS: .*steps\.push\.outputs\.stats_held != 'true'/);
  });

  it('rebuilds and retests it after a rebase onto changed curation, before it pushes', () => {
    const push = stepBody(yml, 'Push');
    const order = ['git pull --rebase', 'build-players', 'vitest run tests/ingest/player-registry/players-registry.test.ts', 'git push'].map((s) => push.indexOf(s));
    expect(order.every((i) => i >= 0)).toBe(true);
    expect([...order].sort((a, b) => a - b)).toEqual(order);
  });
});

describe('the roster pages are read weekly', () => {
  // Owner decision, 2026-11-13: one scheduled run a week reads the roster pages; a manual run always does. The gate
  // names a cron, so it must name one the workflow has, or the rosters are silently never read again.
  const gated = WITH_REGISTRY.map((r) => ({ ...r, gate: stepBody(r.yml, 'Fetch rosters').match(/"\$SCHEDULE" != '([^']+)'/) })).filter((r) => r.gate !== null);

  it('some refresh gates them on one of its crons', () => {
    expect(gated.length).toBeGreaterThan(0);
  });

  it.each(gated)('$sport: the cron its gate names is one the workflow has', ({ yml, gate }) => {
    expect(cronLines(yml)).toContain(gate![1]);
    // A manual run always reads them.
    expect(stepBody(yml, 'Fetch rosters')).toMatch(/if \[ "\$EVENT" = schedule \]/);
  });
});
