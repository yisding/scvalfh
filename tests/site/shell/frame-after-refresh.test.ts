/**
 * What is on every page (src/site/shell/RootShell.tsx) comes out the same, to the byte, after a refresh with new scores:
 * else every page is a new file, and the deploy uploads thousands for scores that are on a part of them
 * (scripts/bundler/build-id.ts).
 */
import { createElement } from 'react';
import { renderToStaticMarkup } from 'react-dom/server';
import { afterAll, beforeAll, describe, expect, it, vi } from 'vitest';

import type { Snapshot } from '../../../src/model/snapshot';
import { snapshot } from '../../../src/store/season/snapshot';
import { withGames } from '../../support/game-builder';
import { writeTempSnapshot } from '../../support/helpers';

vi.mock('next/navigation', () => ({ usePathname: () => '/about' }));

/** The frame of a build an hour after the snapshot was read, and what tells the test that the snapshot is the one read. */
async function frameOf(snap: Snapshot): Promise<{ html: string; at: string; games: number }> {
  vi.stubEnv('SCVAL_SNAPSHOT', writeTempSnapshot(snap, 'frame'));
  vi.stubEnv('SCVAL_BUILD_AT', new Date(Date.parse(snap.fetchedAt) + 3_600_000).toISOString());
  vi.resetModules();
  const { default: RootShell } = await import('../../../src/site/shell/RootShell');
  const store = await import('../../../src/store/season/snapshot');
  const { getGames: games } = await import('../../../src/store/season/games');
  return { html: renderToStaticMarkup(createElement(RootShell, { fontVariables: 'f' } as Parameters<typeof RootShell>[0], 'page')), at: store.getFetchedAt(), games: games().length };
}

describe('the frame around every page', () => {
  let before: Awaited<ReturnType<typeof frameOf>>;
  let after: Awaited<ReturnType<typeof frameOf>>;

  beforeAll(async () => {
    // The season under way, a day apart, with forty games fewer in the first.
    before = await frameOf(withGames(snapshot, [...snapshot.games].slice(40), { fetchedAt: '2026-10-07T19:00:00.000Z' }));
    after = await frameOf({ ...snapshot, fetchedAt: '2026-10-08T21:30:00.000Z' });
  });
  afterAll(() => {
    vi.unstubAllEnvs();
    vi.resetModules();
  });

  it('is the same after a day’s refresh', () => {
    expect(after.at).not.toBe(before.at);
    expect(after.games).toBe(before.games + 40);
    expect(before.html).toContain('>page</main>');
    expect(after.html).toBe(before.html);
  });
});
