/**
 * The words for a kind of game (src/site/shared/games/game-kind.ts): the tag of an unbracketed league's postseason, and
 * the noun of a sentence about a game. Over built games, in every sport's build with such a league.
 */
import { afterAll, beforeAll, describe, expect, it, vi } from 'vitest';

import type { LeagueConfig } from '../../../../src/catalog/leagues/config/shape';
import type { Game } from '../../../../src/model/game';

afterAll(() => {
  vi.unstubAllEnvs();
  vi.resetModules();
});

describe.each([
  ['field-hockey', { eal: 'EAL Super Regional' }],
  ['volleyball', { aaa: 'AAA/CIF San Francisco City Section playoffs' }],
  ['soccer', { aaa: 'AAA/CIF San Francisco City Section playoffs' }],
  ['basketball', { aaa: 'AAA/CIF San Francisco City Section playoffs' }],
] as const)('an unbracketed league’s postseason (%s)', (sport, expected) => {
  let unbracketed: LeagueConfig[];
  let kind: typeof import('../../../../src/site/shared/games/game-kind');
  let postseason: typeof import('../../../../src/site/features/game/game-postseason');
  let played: (league: LeagueConfig) => Game;

  beforeAll(async () => {
    vi.stubEnv('SCVAL_SPORT', sport);
    vi.resetModules();
    const { LEAGUES } = await import('../../../../src/catalog/leagues/leagues');
    const { teamsInLeague } = await import('../../../../src/catalog/teams/teams');
    const { game } = await import('../../../support/game-builder');
    kind = await import('../../../../src/site/shared/games/game-kind');
    postseason = await import('../../../../src/site/features/game/game-postseason');
    unbracketed = LEAGUES.filter((l) => l.postseason.kind === 'unbracketed-tournament');
    played = (league) => {
      const [home, away] = teamsInLeague(league.id);
      return game({
        home: home.slug, away: away.slug, hs: 3, as: 1, league: false, official: null,
        postseason: { kind: 'league-postseason', leagueId: league.id, via: 'league-postseason-window' },
      });
    };
  });

  it('is named by its league and its event, the league once, on the chip and on the game’s page', () => {
    expect(Object.fromEntries(unbracketed.map((l) => [l.id, kind.postseasonTagOf(played(l))]))).toEqual(expected);
    expect(Object.fromEntries(unbracketed.map((l) => [l.id, postseason.postseasonView(played(l), l)?.contextLabel]))).toEqual(expected);
  });
});

describe('gameContextNoun', () => {
  it('ends in one "game", also after a round that is itself a game', async () => {
    vi.stubEnv('SCVAL_SPORT', 'field-hockey');
    vi.resetModules();
    const { gameContextNoun } = await import('../../../../src/site/shared/games/game-kind');
    const { withLocationRound } = await import('../../../../src/domain/postseason/round-from-venue');
    const { game } = await import('../../../support/game-builder');
    const played = game({
      home: 'davis', away: 'bella-vista', hs: 3, as: 1, league: false, official: null,
      postseason: { kind: 'league-postseason', leagueId: 'eal', via: 'league-postseason-window' },
    });
    const noun = (location: string | null) => gameContextNoun(played, withLocationRound('EAL Super Regional', location));
    expect(noun('Consolation')).toBe('EAL Super Regional third-place game');
    expect(noun('Semi Final')).toBe('EAL Super Regional semifinal game');
    expect(noun(null)).toBe('EAL Super Regional game');
  });
});
