/**
 * scripts/bundler/build-id.ts, the build ID next.config.ts gives a build: the same for two builds that differ only in a
 * tournament's results, another one whenever a script or a layout could differ, and none where git cannot tell.
 */
import { existsSync, readdirSync, readFileSync } from 'node:fs';
import path from 'node:path';

import { describe, expect, it } from 'vitest';

import { buildId, RESULTS } from '../../scripts/bundler/build-id';
import { REPO } from '../support/helpers';
import { commitAll, gitInit, put, scratchDir } from '../support/shell';

const ORIGIN = 'https://ncfh.example';
const event = (score: number, over: object = {}) => ({ tournament: { endDate: '2026-12-20' }, teams: [{ slug: 'a', name: 'A' }], games: [{ score }], fetchedAt: `t${score}`, ...over });
const NOW = '2026-12-20T12:00:00Z';
const snapshot = (fetchedAt: string) => JSON.stringify({ fetchedAt });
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

  it('is another one after a change of code, of a dependency, of the snapshot, or of what a layout reads of an event', () => {
    const dir = repository();
    const ids = [buildId(dir, 'field-hockey', ORIGIN, NOW), buildId(dir, 'soccer', ORIGIN, NOW), buildId(dir, 'field-hockey', 'https://other.example', NOW)];
    for (const file of ['src/a.ts', 'pnpm-lock.yaml', 'patches/x.patch', 'data/commitments.json', 'a-new-folder/x.ts']) ids.push(idAfter(dir, file, '2'));
    ids.push(idAfter(dir, 'data/field-hockey/snapshot.json', snapshot('2026-12-20T10:00:00Z')));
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
