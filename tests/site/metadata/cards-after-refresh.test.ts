/**
 * The preview images (app/**\/opengraph-image.tsx) come out the same after a refresh that found nothing new: else each is
 * drawn and uploaded again at every refresh, one for every team and league. So a card may print a result's day, never
 * when the scores were read.
 */
import { globSync } from 'node:fs';
import path from 'node:path';

import { afterEach, describe, expect, it, vi } from 'vitest';

import type { Snapshot } from '../../../src/model/snapshot';
import { snapshot } from '../../../src/store/season/snapshot';
import { withGames } from '../../support/game-builder';
import { REPO, writeTempSnapshot } from '../../support/helpers';

// What would be drawn, instead of the drawing: the boxes and the words, which is what an image is known by.
vi.mock('../../../src/site/metadata/draw-image', async (original) => {
  const real = await original<typeof import('../../../src/site/metadata/draw-image')>();
  return { ...real, drawImage: (element: Parameters<typeof real.drawImage>[0]) => new Response(JSON.stringify(real.drawnTree(element))) };
});

type Params = Record<string, string>;
interface CardRoute {
  default: (props: { params: Promise<Params> }) => Promise<Response>;
  generateStaticParams?: () => Params[] | Promise<Params[]>;
}

const ROUTES = globSync('app/**/opengraph-image.tsx', { cwd: REPO }).sort();

/** The games and the days are a thousand cards of one kind each: a few of them, from the whole season, stand for the rest. */
const MANY = 200;
const SOME = 25;
const sample = (all: Params[]) => (all.length > MANY ? all.filter((_, i) => i % Math.ceil(all.length / SOME) === 0) : all);

/** The cards of the routes, by address, as a build of this snapshot draws them. */
async function cardsOf(snap: Snapshot, routes: string[] = ROUTES): Promise<{ at: string; cards: Map<string, string> }> {
  vi.stubEnv('SCVAL_SNAPSHOT', writeTempSnapshot(snap, 'cards'));
  vi.stubEnv('SCVAL_BUILD_AT', new Date(Date.parse(snap.fetchedAt) + 600_000).toISOString());
  vi.resetModules();
  const cards = new Map<string, string>();
  for (const file of routes) {
    const route = (await import(path.join(REPO, file))) as CardRoute;
    for (const params of route.generateStaticParams ? sample(await route.generateStaticParams()) : [{}]) {
      const address = path.dirname(file).replace(/\[(\w+)\]/g, (_, name: string) => params[name]);
      cards.set(address, await (await route.default({ params: Promise.resolve(params) })).text());
    }
  }
  const { getFetchedAt } = await import('../../../src/store/season/snapshot');
  return { at: getFetchedAt(), cards };
}

const differing = (a: Map<string, string>, b: Map<string, string>) => [...b.keys()].filter((k) => a.get(k) !== b.get(k)).sort();

/** The season under way, read on the morning and on the evening of one day (Pacific). */
const MORNING = '2026-10-07T14:36:00.000Z';
const EVENING = '2026-10-08T04:30:00.000Z';
const upTo = (day: string) => [...snapshot.games].filter((g) => g.dateKey <= day || g.status !== 'final');

describe('the preview images after a refresh', () => {
  afterEach(() => {
    vi.unstubAllEnvs();
    vi.resetModules();
  });

  it('are the same when it found nothing new', async () => {
    const games = upTo('2026-10-06');
    const morning = await cardsOf(withGames(snapshot, games, { fetchedAt: MORNING }));
    const evening = await cardsOf(withGames(snapshot, games, { fetchedAt: EVENING }));

    expect(evening.at).not.toBe(morning.at);
    for (const file of ROUTES.filter((f) => !f.startsWith('app/playoffs'))) {
      const family = path.dirname(file).replace(/\/?\[.*$/, '');
      expect([...morning.cards.keys()].filter((k) => k.startsWith(family)), file).not.toEqual([]);
    }
    expect([...evening.cards.keys()]).toEqual([...morning.cards.keys()]);
    expect(differing(morning.cards, evening.cards)).toEqual([]);
  }, 120_000);

  it('are new for the teams a new result is about, and give its day', async () => {
    const teams = ['app/teams/[slug]/opengraph-image.tsx'];
    const known = upTo('2026-10-06');
    const played = snapshot.games.find((g) => g.dateKey === '2026-10-07' && g.status === 'final' && g.countsFor !== null && g.home.slug && g.away.slug)!;
    const before = await cardsOf(withGames(snapshot, known, { fetchedAt: MORNING }), teams);
    const after = await cardsOf(withGames(snapshot, [...known, played], { fetchedAt: EVENING }), teams);

    const changed = differing(before.cards, after.cards);
    const { getTeams } = await import('../../../src/store/season/teams');
    const division = getTeams(played.countsFor!).map((t) => `app/teams/${t.slug}`);
    expect(changed).toEqual(expect.arrayContaining([`app/teams/${played.home.slug}`, `app/teams/${played.away.slug}`]));
    expect(changed.filter((k) => !division.includes(k))).toEqual([]);
    for (const slug of [played.home.slug, played.away.slug]) {
      expect(after.cards.get(`app/teams/${slug}`)).toContain('"Results through ","Wed Oct 7"');
      expect(before.cards.get(`app/teams/${slug}`)).not.toContain('Wed Oct 7"]');
    }
  }, 120_000);

  it('give no day for a team before any result', async () => {
    const none = snapshot.games.filter((g) => g.status !== 'final');
    const { cards } = await cardsOf(withGames(snapshot, [...none], { fetchedAt: '2026-08-20T14:36:00.000Z' }), ['app/teams/[slug]/opengraph-image.tsx']);
    expect(cards.size).toBeGreaterThan(50);
    expect([...cards.values()].filter((c) => c.includes('Results through'))).toEqual([]);
  }, 120_000);
});
