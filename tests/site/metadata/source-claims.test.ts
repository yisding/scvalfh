/**
 * What a build says of where its scores come from, in the descriptions and on the cards of its games
 * (src/site/metadata/site.ts MAIN_SOURCE, SCORE_SOURCES), against the rule that reads every built page
 * (scripts/checks/lib/copy/source-claims.ts). A card is an image, which that rule cannot read, so its words are read here.
 * Each build is its own module graph, so each is imported fresh under its SCVAL_SPORT.
 */
import { afterEach, describe, expect, it, vi } from 'vitest';

import { SPORT_IDS } from '../../../src/catalog/sports/current';

vi.mock('../../../src/site/metadata/draw-image', async (original) => {
  const real = await original<typeof import('../../../src/site/metadata/draw-image')>();
  return { ...real, drawImage: (element: Parameters<typeof real.drawImage>[0]) => new Response(JSON.stringify(real.drawnTree(element))) };
});

const DATE = '2026-12-15';

/** The words of a drawn card, in order. */
function wordsOf(tree: unknown): string {
  if (typeof tree === 'string' || typeof tree === 'number') return String(tree);
  if (Array.isArray(tree)) return tree.map(wordsOf).join('');
  return tree !== null && typeof tree === 'object' ? Object.values(tree).map(wordsOf).join('') : '';
}

/** A final and a game to come between two of the build's own teams, and what the build says of them. */
async function load(sport: string) {
  vi.stubEnv('SCVAL_SPORT', sport);
  vi.stubEnv('SCVAL_SNAPSHOT', '');
  vi.resetModules();
  const { game, withGames } = await import('../../support/game-builder');
  const { writeTempSnapshot } = await import('../../support/helpers');
  const { TEAMS } = await import('../../../src/catalog/teams/teams');
  const { snapshot } = await import('../../../src/store/season/snapshot');
  const [home, away] = TEAMS.map((t) => t.slug);
  const final = game({ home, away, hs: 3, as: 1, date: DATE });
  const toCome = game({ home: away, away: home, status: 'scheduled', date: '2026-12-22' });
  vi.stubEnv('SCVAL_SNAPSHOT', writeTempSnapshot(withGames(snapshot, [final, toCome], { fetchedAt: '2026-12-16T20:00:00.000Z' }), 'source-claims'));
  vi.resetModules();

  const { buildGameViewOf, gameStaticParams } = await import('../../../src/site/features/game/game-view');
  const { gameDescription } = await import('../../../src/site/features/game/game-sentences');
  const { jvGameStaticParams } = await import('../../../src/site/features/levels/jv-game-view');
  const { READS_SBLIVE } = await import('../../../src/catalog/leagues/leagues');
  const { SITE_DESCRIPTION } = await import('../../../src/site/metadata/site');
  const { SCORES_METADATA } = await import('../../../src/site/features/home/home-metadata');
  const gameCard = (await import('../../../src/site/features/game/game-og-card')).default;
  const dayCard = (await import('../../../src/site/features/schedule/day-og-card')).default;
  const jvCard = (await import('../../../src/site/features/levels/jv-game-og-card')).default;
  const view = buildGameViewOf(final.contestId)!;
  const readFrom = (scores: 'cifsds-sheet' | 'sblive') => gameDescription({ ...view, game: { ...view.game, provenance: { ...view.game.provenance, scores } } });
  const drawn = async (card: Promise<Response>) => wordsOf(await (await card).json());

  return {
    site: SITE_DESCRIPTION,
    home: SCORES_METADATA.description!,
    final: gameDescription(view),
    fromSection: readFrom('cifsds-sheet'),
    ...(READS_SBLIVE ? { fromSblive: readFrom('sblive') } : {}),
    toCome: gameDescription(buildGameViewOf(toCome.contestId)!),
    gameCard: await drawn(gameCard({ params: Promise.resolve(gameStaticParams()[0]) })),
    dayCard: await drawn(dayCard({ params: Promise.resolve({ date: DATE }) })),
    // Of the committed file: a JV game's card names where that game was read.
    jvCard: (await Promise.all(jvGameStaticParams().slice(0, 1).map((params) => drawn(jvCard({ params: Promise.resolve(params) }))))).join(),
  };
}

/** What the rule finds wrong with a sentence on a page of `sport`'s build. */
async function problems(sport: string, text: string): Promise<string[]> {
  vi.stubEnv('SCVAL_SPORT', sport);
  vi.resetModules();
  const { SOURCE_CLAIMS } = await import('../../../scripts/checks/lib/copy/source-claims');
  return SOURCE_CLAIMS.filter(({ pattern }) => pattern.test(text)).map(({ what }) => what);
}

afterEach(() => {
  vi.unstubAllEnvs();
  vi.resetModules();
});

describe('where a build says its scores come from', () => {
  it.each(SPORT_IDS)('%s names no source it does not read, and no cadence', async (sport) => {
    for (const [where, text] of Object.entries(await load(sport))) expect(await problems(sport, text), `${where}: ${text}`).toEqual([]);
  }, 60_000);

  it('is the league’s own site on the VAL’s', async () => {
    const said = await load('val-soccer');
    expect(said.site).toMatch(/ Built from the league’s own site; unofficial\.$/);
    expect(said.final).toMatch(/ — unofficial, built from the league’s own site\.$/);
    expect(said.toCome).toMatch(/ Scores and standings built from the league’s own site\. Unofficial\.$/);
    expect(said.gameCard).toMatch(/data from the league’s own site$/);
    expect(said.dayCard).toMatch(/data from the league’s own site$/);
  }, 60_000);

  it('is MaxPreps, and si.com where the build reads it', async () => {
    const soccer = await load('soccer');
    expect(soccer.final).toMatch(/ — unofficial, built from MaxPreps\.$/);
    expect(soccer.dayCard).toMatch(/data from MaxPreps and si\.com$/);
    expect((await load('volleyball')).dayCard).toMatch(/data from MaxPreps$/);
  }, 60_000);
});

describe('a score that is not the main source’s', () => {
  it('is credited to whoever published it', async () => {
    const said = await load('field-hockey');
    expect(said.fromSection).toMatch(/ — score via the CIF San Diego Section; unofficial\.$/);
    expect(said.fromSblive).toMatch(/ — score via High School on SI \(si\.com\); unofficial\.$/);
  }, 60_000);
});

describe('the rule over every built page', () => {
  it('finds a source the build does not read, and a cadence', async () => {
    expect(await problems('val-soccer', 'unofficial, built from MaxPreps.')).toHaveLength(1);
    expect(await problems('val-soccer', 'data from MaxPreps and si.com')).toHaveLength(2);
    expect(await problems('volleyball', 'data from MaxPreps and si.com')).toHaveLength(1);
    expect(await problems('volleyball', 'Score via High School on SI (si.com).')).toHaveLength(1);
    expect(await problems('field-hockey', 'Unofficial, updated twice daily.')).toHaveLength(1);
    expect(await problems('field-hockey', 'results update twice a day.')).toHaveLength(1);
  });

  it('leaves what is true alone', async () => {
    expect(await problems('field-hockey', 'data from MaxPreps and si.com')).toHaveLength(0);
    expect(await problems('field-hockey', 'republishes the site twice a day in season')).toHaveLength(0);
    expect(await problems('val-soccer', 'The site reads nothing else: MaxPreps and si.com carry none of these schools.')).toHaveLength(0);
  });
});
