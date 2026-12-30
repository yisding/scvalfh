/**
 * scripts/bundler/build-id.ts, the build ID next.config.ts gives a build: the same for two builds that differ only in what
 * a refresh brings, another one whenever a script or a layout could differ, and none where git cannot tell.
 */
import { existsSync, readdirSync, readFileSync } from 'node:fs';
import path from 'node:path';

import { describe, expect, it } from 'vitest';

import { buildId, RESULTS, SEASON } from '../../scripts/bundler/build-id';
import { REPO } from '../support/helpers';
import { bannedChain, modulesUnder, repoPath, resolveFile, specifierBase, SRC_ROOTS, type Target } from '../support/import-graph';
import { commitAll, gitInit, put, scratchDir } from '../support/shell';

const ORIGIN = 'https://ncfh.example';
const event = (score: number, over: object = {}) => ({ tournament: { endDate: '2026-12-20' }, teams: [{ slug: 'a', name: 'A' }], games: [{ score }], fetchedAt: `t${score}`, ...over });
const NOW = '2026-12-20T12:00:00Z';
const TEAMS = [{ slug: 'a', league: 'scval', shortName: 'A', record: 1 }];
const snapshot = (fetchedAt: string, over: object = {}) => JSON.stringify({ fetchedAt, teams: TEAMS, games: [1], ...over });
const NITQ = 'data/field-hockey/nitq.json';

function repository(): string {
  const dir = path.join(scratchDir(), 'repo');
  gitInit(dir);
  for (const file of ['src/a.ts', 'app/page.tsx', 'docs/x.md', 'public/logo.webp', 'pnpm-lock.yaml', 'patches/x.patch']) put(dir, file, '1');
  for (const sport of ['field-hockey', 'soccer']) put(dir, `data/${sport}/snapshot.json`, snapshot('2026-12-20T09:00:00Z'));
  put(dir, 'data/field-hockey/festival.json', JSON.stringify(event(1)));
  put(dir, NITQ, JSON.stringify({ sites: { brighton: event(1) } }));
  commitAll(dir, 'first');
  return dir;
}
const idAfter = (dir: string, file: string, text: string): string | null => {
  put(dir, file, text);
  commitAll(dir, file);
  return buildId(dir, 'field-hockey', ORIGIN, NOW);
};

describe('buildId', () => {
  it('is the same after an event’s new scores, and after a change that is not in this site', () => {
    const dir = repository();
    const id = buildId(dir, 'field-hockey', ORIGIN, NOW);
    expect(id).toMatch(/^[0-9a-f]{20}$/);
    expect(idAfter(dir, NITQ, JSON.stringify({ sites: { brighton: event(2) } }))).toBe(id);
    expect(idAfter(dir, 'data/field-hockey/festival.json', JSON.stringify(event(2)))).toBe(id);
    for (const file of ['data/soccer/snapshot.json', 'docs/x.md', 'public/logo.webp']) expect(idAfter(dir, file, '2'), file).toBe(id);
  });

  it('is the same after a daily refresh: its scores, its time and its other files', () => {
    const dir = repository();
    for (const file of ['jv', 'claims']) put(dir, `data/field-hockey/${file}.json`, '1');
    commitAll(dir, 'more files');
    const id = buildId(dir, 'field-hockey', ORIGIN, NOW);
    expect(idAfter(dir, 'data/field-hockey/snapshot.json', snapshot('2026-12-20T10:00:00Z', { games: [2], teams: [{ ...TEAMS[0], record: 2 }] }))).toBe(id);
    for (const file of ['jv', 'claims']) expect(idAfter(dir, `data/field-hockey/${file}.json`, '2'), file).toBe(id);
  });

  it('is another one with each snapshot that the root layout says is old, since it says when that was read', () => {
    const dir = repository();
    const later = '2026-12-25T00:00:00Z';
    const id = buildId(dir, 'field-hockey', ORIGIN, later);
    put(dir, 'data/field-hockey/snapshot.json', snapshot('2026-12-20T10:00:00Z'));
    commitAll(dir, 'still old');
    expect(buildId(dir, 'field-hockey', ORIGIN, later)).not.toBe(id);
  });

  it('is another one after a change of code, of a dependency, of a team, or of what a layout reads of an event', () => {
    const dir = repository();
    const ids = [buildId(dir, 'field-hockey', ORIGIN, NOW), buildId(dir, 'soccer', ORIGIN, NOW), buildId(dir, 'field-hockey', 'https://other.example', NOW)];
    for (const file of ['src/a.ts', 'pnpm-lock.yaml', 'patches/x.patch', 'data/commitments.json', 'a-new-folder/x.ts']) ids.push(idAfter(dir, file, '2'));
    for (const over of [{ slug: 'b' }, { league: 'bval' }, { shortName: 'B' }]) ids.push(idAfter(dir, 'data/field-hockey/snapshot.json', snapshot('2026-12-20T09:00:00Z', { teams: [{ ...TEAMS[0], ...over }] })));
    ids.push(idAfter(dir, NITQ, JSON.stringify({ sites: { brighton: event(1, { teams: [{ slug: 'b' }] }) } })));
    ids.push(idAfter(dir, NITQ, JSON.stringify({ sites: { brighton: event(1), ithaca: event(1) } })));
    ids.push(idAfter(dir, 'data/field-hockey/festival.json', JSON.stringify(event(1, { tournament: { endDate: '2026-12-21' } }))));
    expect(ids).not.toContain(null);
    expect(new Set(ids).size).toBe(ids.length);
  });

  it('is the same from day to day, until the root layout says the snapshot is old', () => {
    const dir = repository();
    const at = (now: string) => buildId(dir, 'field-hockey', ORIGIN, now);
    expect(at('2026-12-21T20:00:00Z')).toBe(at(NOW));
    expect(at('2026-12-21T22:00:00Z')).not.toBe(at(NOW));
    expect(at('2026-12-25T00:00:00Z')).toBe(at('2026-12-21T22:00:00Z'));
  });

  it('is none, so the build takes a random one, with something not committed and outside a repository', () => {
    const changed = repository();
    put(changed, 'data/field-hockey/snapshot.json', '2');
    expect(buildId(changed, 'field-hockey', ORIGIN, NOW)).toBeNull();
    const added = repository();
    put(added, 'src/b.ts', '1');
    expect(buildId(added, 'field-hockey', ORIGIN, NOW)).toBeNull();
    expect(buildId(path.join(scratchDir(), 'none'), 'field-hockey', ORIGIN, NOW)).toBeNull();
  });
});

describe('the SEASON files', () => {
  const bySport = readdirSync(path.join(REPO, 'data'), { withFileTypes: true }).filter((d) => d.isDirectory()).flatMap((d) => readdirSync(path.join(REPO, 'data', d.name)).map((f) => `data/${d.name}/${f}`));
  const [, others] = SEASON;

  it('are those a refresh of the season writes, in every sport', () => {
    const files = (pattern: RegExp) => bySport.filter((f) => pattern.test(f));
    expect(files(SEASON[0]![0])).toHaveLength(5);
    const names = [...new Set(files(others![0]).map((f) => path.basename(f, '.json')))].sort();
    expect(names).toEqual(['claims', 'club-player-index', 'club-rosters', 'freshman', 'freshman-rosters', 'jv', 'jv-rosters', 'player-index', 'player-stats', 'rosters', 'snapshot.meta', 'team-rosters']);
    for (const f of files(SEASON[0]![0])) expect(SEASON[0]![1](JSON.parse(readFileSync(path.join(REPO, f), 'utf8')) as never), f).not.toEqual([]);
  });

  it('give the root layout the teams, and when it is old the snapshot’s time and whether the season is over', () => {
    // By name: through its imports the layout reaches most of the data. frame-after-refresh.test.ts renders it.
    const read = modulesUnder(['src/site/shell'])
      .filter((f) => !f.includes('sitemap'))
      .flatMap((f) => [...readFileSync(f, 'utf8').matchAll(/import \{([^}]+)\} from '[^']*\/store\/[^']*'/g)].map((m) => [path.basename(f), m[1]!.trim()]));
    expect(read.sort()).toEqual([
      ['RootShell.tsx', 'getFestival'],
      ['RootShell.tsx', 'getFetchedAt'],
      ['RootShell.tsx', 'getTeams'],
      ['SiteHeader.tsx', 'getSitePhase'],
    ]);
  });

  it('but the snapshot reach no script, through its imports', () => {
    const toOthers = (spec: string, from: string): Target => {
      const base = specifierBase(spec, from, REPO);
      if (base === null) return { kind: 'external' };
      const file = repoPath(base, REPO);
      if (others![0].test(file)) return { kind: 'banned', name: file };
      const found = resolveFile(base);
      return found ? { kind: 'file', file: found } : { kind: 'external' };
    };
    const scripts = modulesUnder(SRC_ROOTS).filter((f) => /^'use client';/m.test(readFileSync(f, 'utf8')));
    expect(scripts.length).toBeGreaterThan(20);
    for (const entry of scripts) expect(bannedChain(entry, REPO, toOthers), 'say in SEASON what is read of it').toBeNull();
    expect(bannedChain(path.join(REPO, 'app/jv/page.tsx'), REPO, toOthers), 'the walk finds them where they are').not.toBeNull();
  });
});

describe('the RESULTS files', () => {
  const read = (file: string) => readFileSync(path.join(REPO, file), 'utf8');

  it('are there, in the shape the ID reads', () => {
    for (const [pattern, facts] of RESULTS) {
      const files = ['field-hockey', 'volleyball'].flatMap((s) => readdirSync(path.join(REPO, 'data', s)).map((f) => `data/${s}/${f}`)).filter((f) => pattern.test(f));
      expect(files.length, String(pattern)).toBeGreaterThan(0);
      for (const f of files) expect(() => facts(JSON.parse(read(f)) as never), f).not.toThrow();
    }
  });

  it('give the layouts their dates and their teams, and nothing that a new score changes', () => {
    const layouts = ['app/layout.tsx', 'app/tournaments/[series]/[edition]/layout.tsx'];
    const found = readdirSync(path.join(REPO, 'app'), { recursive: true, encoding: 'utf8' }).filter((f) => path.basename(f) === 'layout.tsx').map((f) => `app/${f}`);
    expect(found.sort(), 'a new layout: does it show results?').toEqual(layouts);
    const shell = read('src/site/shell/RootShell.tsx');
    const event = read('src/site/features/tournaments/event/pages/EventLayout.tsx');
    expect(shell.replace(/getFestival\([^)]*\)\.tournament\b/g, '')).not.toMatch(/getFestival\(/);
    expect(/import \{([^}]+)\} from '[^']*live-event-files'/.exec(event)![1]!.split(',').map((n) => n.trim())).toEqual(['festivalTeamSlugs', 'hasFestival']);
    expect(event).not.toMatch(/liveWindowsOf|event-model|build-model/);
    expect(existsSync(path.join(REPO, 'src/site/features/tournaments/event/EventLiveWindow.tsx'))).toBe(true);
  });
});
