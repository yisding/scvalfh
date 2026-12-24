/**
 * What `pnpm build-players` would write (src/ingest/player-registry/registry-writes.ts): nothing for the committed registry, and,
 * for one that differs, the files that follow it in the order they are built from each other.
 */

import { mkdirSync, mkdtempSync, rmSync, writeFileSync } from 'node:fs';
import { tmpdir } from 'node:os';
import path from 'node:path';

import { afterEach, describe, expect, it } from 'vitest';

import { stableStringify } from '../../../src/core/stable-json';
import { BUILT_BY } from '../../../src/ingest/pipeline/built-by';
import { readAccountsFile, readPlayersFile } from '../../../src/ingest/player-registry/registry-file';
import type { PlayersFile } from '../../../src/ingest/player-registry/registry-schema';
import { planRegistryWrites } from '../../../src/ingest/player-registry/registry-writes';
import { build, row } from '../../support/registry-rows';

const heard: string[] = [];
const listen = { onWarning: (line: string) => heard.push(line), onSetAside: (line: string) => heard.push(line) };

const roots: string[] = [];
/** A repository holding only these files. */
function repositoryOf(files: Record<string, unknown>): string {
  const root = mkdtempSync(path.join(tmpdir(), 'registry-writes-'));
  roots.push(root);
  for (const [rel, body] of Object.entries(files)) {
    mkdirSync(path.dirname(path.join(root, rel)), { recursive: true });
    writeFileSync(path.join(root, rel), typeof body === 'string' ? body : `${JSON.stringify(body, null, 2)}\n`);
  }
  return root;
}
afterEach(() => {
  for (const root of roots.splice(0)) rmSync(root, { recursive: true, force: true });
  heard.length = 0;
});

describe('the committed repository', () => {
  const root = process.cwd();
  const committed = readPlayersFile(root)!;

  // Built as a refresh builds, without the stamps: when a coach re-enters a player's row, a refresh leaves the
  // overlay's record naming the old one until a person builds. What an overlay must hold is overlay-stamps.test.ts's.
  it('is as a build would leave it', () => {
    expect([...planRegistryWrites(root, committed, { builtBy: BUILT_BY.players, stamp: false, ...listen }).keys()]).toEqual([]);
  });

  it('follows a corrected name: the registry, the file her pages are filed in, then the rosters and indexes built from them', () => {
    const filed = new Set(readAccountsFile(root)!.players.map((p) => p.playerId));
    const person = committed.players.find((p) => filed.has(p.id) && p.stints.some((s) => s.sport === 'soccer' && s.season === '26-27' && s.level === 'varsity'))!;
    const registry: PlayersFile = { ...committed, players: committed.players.map((p) => (p === person ? { ...p, name: 'Corrected Spelling' } : p)) };
    const writes = [...planRegistryWrites(root, registry, { builtBy: BUILT_BY.players, stamp: true, ...listen }).keys()];
    expect(writes.slice(0, 2)).toEqual(['data/players.json', 'data/player-accounts.json']);
    expect(writes).toContain('data/soccer/team-rosters.json');
    const firstIndex = writes.findIndex((rel) => rel.endsWith('/player-index.json'));
    const lastRosters = writes.findLastIndex((rel) => rel.endsWith('/team-rosters.json'));
    if (firstIndex >= 0) expect(firstIndex).toBeGreaterThan(lastRosters);
  });
});

describe('a small repository', () => {
  const registry = build([row({ name: 'Ann Lee', careerIds: ['c1'], obs: { athleteId: 'a1' } })]);
  const [ann] = registry.players;
  const rosters = {
    season: '26-27',
    fetchedAt: '2026-12-05T15:00:00.000Z',
    teams: [
      {
        slug: 'alpha',
        status: 'ok',
        rosterUrl: 'https://www.maxpreps.com/alpha/roster/',
        fetchedAt: '2026-12-05T15:00:00.000Z',
        players: [{ athleteId: 'a1', careerProfileId: null, careerId: 'c1', careerUrl: null, firstName: 'Ann', lastName: 'Lee', fullName: 'Ann Lee', jersey: null, grade: null, positions: [], height: null, isCaptain: false }],
      },
    ],
  };
  const overlay = {
    season: '26-27',
    capturedAt: '2026-12-05',
    teams: [{ slug: 'alpha', players: [{ athleteId: 'a1', fullName: 'Ann Lee', sourceName: null, level: null, grade: null, positions: null, jersey: null, height: null, conflicts: [] }] }],
  };
  const files = { 'data/players.json': stableStringify(registry), 'data/field-hockey/rosters.json': rosters, 'data/field-hockey/rosters-enrichment.json': overlay };

  it('stamps an overlay record with the id of the person its row is, last, and only when asked', () => {
    const root = repositoryOf(files);
    const plan = (stamp: boolean) => planRegistryWrites(root, registry, { builtBy: 'test', stamp, ...listen });
    expect([...plan(true).keys()].at(-1)).toBe('data/field-hockey/rosters-enrichment.json');
    expect(JSON.parse(plan(true).get('data/field-hockey/rosters-enrichment.json')!).teams[0].players[0]).toMatchObject({ athleteId: 'a1', playerId: ann.id });
    expect([...plan(false).keys()]).not.toContain('data/field-hockey/rosters-enrichment.json');
  });

  it('refuses two different commitments for one person', () => {
    const commitment = (college: string) => ({ playerId: ann.id, name: 'Ann Lee', college, sport: 'field-hockey', sources: [{ url: `https://${college}.test` }] });
    const root = (colleges: string[]) => repositoryOf({ ...files, 'data/commitments.json': { commitments: colleges.map(commitment) } });
    const plan = (colleges: string[]) => () => planRegistryWrites(root(colleges), registry, { builtBy: 'test', stamp: true, ...listen });
    expect(plan(['north'])).not.toThrow();
    expect(plan(['north', 'north'])).not.toThrow();
    expect(plan(['north', 'south'])).toThrow(/would have two commitments/);
  });
});
