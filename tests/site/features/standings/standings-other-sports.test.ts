/**
 * What a standings page says in the sports whose tables are ordered on the league record (LeagueRules.orderBy 'win-pct':
 * basketball and volleyball): the uneven-games footnote (page-footnotes.ts), the rank rule and the legend
 * (rule-words.ts), from config alone; and the preseason notice (standings-page-view.ts buildNotice), over the basketball
 * fixture snapshot with the league's first games set by the test.
 */
import { readFileSync } from 'node:fs';
import path from 'node:path';

import { afterAll, beforeAll, describe, expect, it, vi } from 'vitest';

import type { Game } from '../../../../src/model/game';
import type { Snapshot } from '../../../../src/model/snapshot';

async function loadSport(sport: string) {
  vi.stubEnv('SCVAL_SPORT', sport);
  vi.resetModules();
  return {
    leagues: await import('../../../../src/catalog/leagues/leagues'),
    order: await import('../../../../src/domain/standings/order'),
    footnotes: await import('../../../../src/site/features/standings/page-footnotes'),
    words: await import('../../../../src/site/features/standings/rule-words'),
  };
}

afterAll(() => {
  vi.unstubAllEnvs();
  vi.resetModules();
});

describe.each(['basketball', 'volleyball'])('a table ordered on the league record (%s)', (sport) => {
  let m: Awaited<ReturnType<typeof loadSport>>;
  beforeAll(async () => {
    m = await loadSport(sport);
  });

  it('is never said to be ordered on points, or to favour the team that has played more', () => {
    for (const league of m.leagues.LEAGUES) {
      expect(m.order.ordersByRecord(league.rules), league.id).toBe(true);
      const sentences = [
        ...league.divisions.map((d) => m.footnotes.unevenGpFootnote(league.id, { min: 1, max: 4, scheduled: d.gamesPerTeam })),
        m.words.rankRuleText(league),
      ];
      for (const s of sentences) expect(s, league.id).not.toMatch(/\bpoints?\b/);
    }
  });

  it('says the independents’ order is this site’s, by the share of games won', () => {
    const league = m.leagues.getLeague('independents');
    expect(m.footnotes.unevenGpFootnote('independents', { min: 0, max: 6, scheduled: null })).toBe(
      'Teams have played between 0 and 6 games against other Independents teams, and there is no fixed league schedule, so some records rest on more games than others. ' +
        'The order is this site’s own, by the share of games won; no Independents rule orders the table.',
    );
    expect(m.words.rankRuleText(league)).toBe(
      'The order is this site’s own, by the share of games won; no Independents rule orders the table.',
    );
  });

  it('says a league’s own rules order it, and how many games its schedule has', () => {
    const order = 'The order is the share of league games won, as AAA rules require.';
    // Basketball's 13: twice against the others of the team's group, once against the other group's.
    const scheduled = m.leagues.getDivision('aaa-d1').gamesPerTeam;
    expect(scheduled).toBe(sport === 'basketball' ? 13 : 12);
    expect(m.footnotes.unevenGpFootnote('aaa', { min: 0, max: 3, scheduled })).toBe(
      `Teams have played between 0 and 3 of ${scheduled} league games, so some records rest on more games than others. ${order}`,
    );
  });
});

describe('the preseason notice', () => {
  /** The heading of the league's notice on a snapshot read on `day`, with `games` beside the fixture's. */
  async function heading(
    day: string,
    games: (game: typeof import('../../../support/game-builder')['game']) => Game[],
    league = 'independents',
  ): Promise<string | undefined> {
    vi.stubEnv('SCVAL_SPORT', 'basketball');
    vi.resetModules();
    const { game, withGames } = await import('../../../support/game-builder');
    const { REPO, writeTempSnapshot } = await import('../../../support/helpers');
    const { computeStandings } = await import('../../../../src/domain/standings/engine');
    const base = JSON.parse(readFileSync(path.join(REPO, 'tests/fixtures/basketball/snapshot.json'), 'utf8')) as Snapshot;
    const all = [...base.games, ...games(game)];
    const staged = withGames(base, all, { standings: computeStandings(all), fetchedAt: `${day}T20:00:00.000Z` });
    vi.stubEnv('SCVAL_SNAPSHOT', writeTempSnapshot(staged, 'independents-notice'));
    vi.resetModules();
    const { buildNotice } = await import('../../../../src/site/features/standings/standings-page-view');
    return buildNotice(league, [])?.heading;
  }

  it('dates league play from the schedule’s first day, or an earlier one a league game was moved up to', async () => {
    expect(await heading('2026-12-28', () => [], 'scval')).toBe('SCVAL league play starts Sat Jan 2.');
    const moved = (date: string) => heading('2026-12-28', (game) => [game({ home: 'mountain-view', away: 'gunn', date })], 'scval');
    expect(await moved('2026-12-30')).toBe('SCVAL league play starts Wed Dec 30.');
    expect(await moved('2027-01-25')).toBe('SCVAL league play starts Sat Jan 2.');
  });

  it('dates the independents’ first listed game that the table can count, not the day its window opens', async () => {
    const games = (game: typeof import('../../../support/game-builder')['game']) => [
      // A tournament game never counts, and a postponed game has no day.
      game({ home: 'granada-islamic', away: 'apostles-lutheran', date: '2026-12-04', hs: 50, as: 40, contestTypes: { home: 2, away: 2 } }),
      game({ home: 'hillbrook', away: 'chesterton-st-james', date: '2027-01-07', status: 'postponed' }),
      game({ home: 'hillbrook', away: 'khan-lab', date: '2027-01-12' }),
      game({ home: 'granada-islamic', away: 'apostles-lutheran', date: '2027-01-08' }),
    ];
    expect(await heading('2026-12-28', games)).toBe('The first counted game between two of the CCS independents is Fri Jan 8.');
    // Its score is not in the next day, so the notice still stands.
    expect(await heading('2027-01-09', games)).toBe('The first counted game between two of the CCS independents was Fri Jan 8.');
  });

  it('says from when the independents’ games count where none is listed', async () => {
    expect(await heading('2026-11-10', () => [])).toBe('Games between two of the CCS independents count from Mon Nov 23.');
  });
});
