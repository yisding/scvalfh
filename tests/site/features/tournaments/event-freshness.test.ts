/**
 * "New scores are in" (DESIGN §35.7; src/site/features/tournaments/event/freshness-poll.ts, EventFreshness.tsx):
 * an open page asks /tournaments/stamps.json for the stamp of each event's scores and compares its own event's with the
 * one it was built with. Here: the file has every live event, with the stamp its pages print, and the poll, driven with a
 * fake fetch, clock and tab, asks for that file, says so once on a change and otherwise keeps quiet, and never polls when
 * it cannot tell.
 */
import { existsSync } from 'node:fs';
import path from 'node:path';

import { renderToStaticMarkup } from 'react-dom/server';
import { describe, expect, it } from 'vitest';

import * as stampsRoute from '../../../../app/tournaments/stamps.json/route';
import { FRESHNESS_EVERY_MS, freshnessVerdict, pollFreshness, STAMPS_URL, type FreshnessEnv } from '../../../../src/site/features/tournaments/event/freshness-poll';
import { PLAIN_FILES } from '../../../../scripts/bundler/plain-files';
import { liveEditions } from '../../../../src/store/tournaments/tournaments';
import { getFestival } from '../../../../src/store/tournaments/live-event-files';
import { FESTIVAL_EVENTS } from '../../../../src/domain/tournaments/live-events';
import { festivalResultsStamp } from '../../../../src/domain/tournaments/results-stamp';
import { REPO } from '../../../support/helpers';
import { festivalRoutes } from '../../../support/tournament-routes';

// The festival's hub and club index, at /tournaments/festival/2026 (DESIGN §57), through the real route files.
const { Hub: FestivalPage, Clubs: ClubsPage } = festivalRoutes('festival');

const FILE = getFestival();
const EVENT = FESTIVAL_EVENTS.festival.base;
const OWN = '42d46798';
const NEWER = '0c1e5f22';
const stamps = (stamp: string | null) => ({ '/tournaments/other/2026': NEWER, ...(stamp === null ? {} : { [EVENT]: stamp }) });

/** A browser the poll can run in: `tick()` fires the interval once and lets the fetch settle. */
function fakeBrowser(bodies: unknown[], visible = true) {
  const calls: Array<{ url: string; init: unknown }> = [];
  let interval: (() => void) | null = null;
  let listener: (() => void) | null = null;
  const state = { visible };
  const env: FreshnessEnv = {
    fetch: async (url, init) => {
      calls.push({ url, init });
      const body = bodies.shift() ?? stamps(OWN);
      if (body instanceof Error) throw body;
      return { ok: true, json: async () => body };
    },
    visible: () => state.visible,
    onVisibility: (fn) => {
      listener = fn;
      return () => {
        listener = null;
      };
    },
    setInterval: (fn, ms) => {
      expect(ms).toBe(FRESHNESS_EVERY_MS);
      interval = fn;
      return 1;
    },
    clearInterval: () => {
      interval = null;
    },
  };
  const settle = () => new Promise((r) => setTimeout(r, 0));
  return {
    env,
    calls,
    state,
    running: () => interval !== null,
    listening: () => listener !== null,
    async tick() {
      interval?.();
      await settle();
    },
    async show(v: boolean) {
      state.visible = v;
      listener?.();
      await settle();
    },
  };
}

describe('the scores stamp on the pages', () => {
  it('is in the file for every live event, and on that event’s pages', async () => {
    expect(stampsRoute.dynamic).toBe('force-static');
    const file = (await (await stampsRoute.GET()).json()) as Record<string, string>;
    expect(Object.keys(file).sort()).toEqual(liveEditions().map((e) => e.path).sort());
    for (const stamp of Object.values(file)) expect(stamp).toMatch(/^[0-9a-f]{8}$/);
    expect(file[EVENT]).toBe(festivalResultsStamp(FILE));
    for (const html of [renderToStaticMarkup(await ClubsPage()), renderToStaticMarkup(await FestivalPage())]) {
      expect(html).toContain(`data-fest-stamp="${file[EVENT]}"`);
    }
    // The address the poll asks for is this route's.
    expect(existsSync(path.join(REPO, 'app', STAMPS_URL, 'route.ts'))).toBe(true);
    expect(PLAIN_FILES).toContain(STAMPS_URL);
  });

  // TourneyMachine moves its version about once an hour with no new result (5:01:59, 6:02:01, 7:02:03 PM on
  // 2026-11-26), and the refresh commits it with a new fetchedAt: an open page must not be told of new scores then.
  it('stays the same when only the version and fetch time move, and changes with a score, a pool order or a placement team', () => {
    const stamp = festivalResultsStamp(FILE);
    const bumped = { ...structuredClone(FILE), fetchedAt: '2026-11-26T20:14:00.000Z', sourceVersion: 'v6_11/26/2026 8:02:00 PM' };
    expect(festivalResultsStamp(bumped)).toBe(stamp);
    // Each edit changes what the committed file holds, whatever state the event is in.
    const scored = structuredClone(FILE);
    const game = scored.games[0];
    game.status = 'final';
    game.score = game.score?.[0] === 9 ? [8, 0] : [9, 0];
    expect(festivalResultsStamp(scored)).not.toBe(stamp);
    const reordered = structuredClone(FILE);
    const pool = reordered.divisions[0].pools[0];
    pool.teamIds = [...pool.teamIds].reverse();
    expect(festivalResultsStamp(reordered)).not.toBe(stamp);
    const filled = structuredClone(FILE);
    const side = filled.games.find((g) => g.kind === 'placement')!.sides[0];
    side.teamId = side.teamId === filled.teams[0].id ? filled.teams[1].id : filled.teams[0].id;
    expect(festivalResultsStamp(filled)).not.toBe(stamp);
  });

  it('reads the verdict: same, changed, or unknown with no stamp', () => {
    expect(freshnessVerdict(OWN, EVENT, stamps(OWN))).toBe('same');
    expect(freshnessVerdict(OWN, EVENT, stamps(NEWER))).toBe('changed');
    for (const none of [stamps(null), {}, null, 'no', { [EVENT]: 7 }]) expect(freshnessVerdict(OWN, EVENT, none)).toBe('unknown');
  });
});

describe('the poll', () => {
  it('GETs the file uncached every minute, and keeps quiet while the stamp is the same', async () => {
    const b = fakeBrowser([stamps(OWN), stamps(OWN)]);
    let changed = 0;
    pollFreshness({ stamp: OWN, event: EVENT, complete: false, onChange: () => changed++, env: b.env });
    // Nothing on load: the page's own stamp is the baseline.
    expect(b.calls).toEqual([]);
    await b.tick();
    await b.tick();
    expect(b.calls).toEqual([
      { url: STAMPS_URL, init: { cache: 'no-store' } },
      { url: STAMPS_URL, init: { cache: 'no-store' } },
    ]);
    expect(changed).toBe(0);
    expect(b.running()).toBe(true);
  });

  it('says so once when the stamp moves, then stops', async () => {
    const b = fakeBrowser([stamps(OWN), stamps(NEWER)]);
    let changed = 0;
    pollFreshness({ stamp: OWN, event: EVENT, complete: false, onChange: () => changed++, env: b.env });
    await b.tick();
    await b.tick();
    expect(changed).toBe(1);
    expect(b.running()).toBe(false);
    expect(b.listening()).toBe(false);
    await b.tick();
    expect(b.calls).toHaveLength(2);
  });

  it('stops without a word when the file has no stamp of the event (it cannot tell), and keeps going after an error', async () => {
    const b = fakeBrowser([new Error('offline'), stamps(null)]);
    let changed = 0;
    pollFreshness({ stamp: OWN, event: EVENT, complete: false, onChange: () => changed++, env: b.env });
    await b.tick();
    expect(b.running()).toBe(true);
    await b.tick();
    expect(changed).toBe(0);
    expect(b.running()).toBe(false);
  });

  it('never polls without a stamp of its own or once every game is final', async () => {
    for (const opts of [
      { stamp: '', complete: false },
      { stamp: OWN, complete: true },
    ]) {
      const b = fakeBrowser([]);
      pollFreshness({ ...opts, event: EVENT, onChange: () => {}, env: b.env });
      await b.tick();
      expect(b.running()).toBe(false);
      expect(b.listening()).toBe(false);
      expect(b.calls).toEqual([]);
    }
  });

  it('pauses while the tab is hidden, and checks at once when it comes back', async () => {
    const b = fakeBrowser([stamps(OWN)], false);
    pollFreshness({ stamp: OWN, event: EVENT, complete: false, onChange: () => {}, env: b.env });
    expect(b.running()).toBe(false);
    await b.show(true);
    expect(b.calls).toHaveLength(1);
    expect(b.running()).toBe(true);
    await b.show(false);
    expect(b.running()).toBe(false);
  });
});
