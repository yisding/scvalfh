/**
 * The Valley Athletic League's middle school girls soccer build (SCVAL_SPORT=val-soccer; docs/sports/val-soccer.md):
 * the first build whose primary source is not MaxPreps but the league's own TeamSideline site
 * (src/ingest/pipeline/primary.ts). Its sport switch, its league, its registry and its level words. This file sets the
 * switch before importing anything that reads it, and vitest runs each test file in its own module graph. Its pipeline,
 * run offline from the recorded corpus, is tests/ingest/pipeline/val-soccer.test.ts; what its committed files must hold
 * is tests/refresh/live-data.test.ts's.
 */
import { createElement } from 'react';
import { renderToStaticMarkup } from 'react-dom/server';
import { beforeAll, describe, expect, it, vi } from 'vitest';

import { textOf } from '../../support/html-text';

type Modules = {
  current: typeof import('../../../src/catalog/sports/current');
  features: typeof import('../../../src/catalog/sports/features');
  season: typeof import('../../../src/catalog/sports/current-season');
  leagues: typeof import('../../../src/catalog/leagues/leagues');
  teams: typeof import('../../../src/catalog/teams/teams');
  sections: typeof import('../../../src/catalog/leagues/config/sections');
  levels: typeof import('../../../src/site/words/level-words');
};

let m: Modules;
const SLUGS = ['blach', 'columbia', 'crittenden', 'cupertino-ms', 'egan', 'graham', 'hyde', 'kennedy', 'lawson', 'miller', 'sunnyvale-ms'];

beforeAll(async () => {
  vi.stubEnv('SCVAL_SPORT', 'val-soccer');
  vi.resetModules();
  m = {
    current: await import('../../../src/catalog/sports/current'),
    features: await import('../../../src/catalog/sports/features'),
    season: await import('../../../src/catalog/sports/current-season'),
    leagues: await import('../../../src/catalog/leagues/leagues'),
    teams: await import('../../../src/catalog/teams/teams'),
    sections: await import('../../../src/catalog/leagues/config/sections'),
    levels: await import('../../../src/site/words/level-words'),
  };
});

describe('the val-soccer switch', () => {
  it('is the VAL’s 7th/8th grade girls soccer, winter 2026-27, read from the league’s own site', () => {
    const c = m.current;
    expect(c.SPORT_ID).toBe('val-soccer');
    expect(c.SPORT.id).toBe('soccer');
    expect(c.PRIMARY_SOURCE).toBe('teamsideline');
    expect(c.HAS_MAXPREPS).toBe(false);
    expect(c.MAXPREPS_SPORT_SEASON).toBeNull();
    expect(m.features.LISTS_PLAYERS).toBe(false);
    expect(m.features.HAS_RECRUITING).toBe(false);
    expect(c.DATA_DIR).toBe('data/val-soccer');
    expect(c.SPORT_AUDIENCE).toBe('7th/8th grade girls soccer');
    expect(m.season.SEASON_DISPLAY).toBe('Winter 2026-27');
    // No MaxPreps id is read in this build: the MaxPreps constants are empty, and no MaxPreps step runs.
    expect([m.season.SPORT_SEASON_ID, m.season.ALL_SEASON_ID, m.season.JV_SPORT_SEASON_ID, m.season.BOOTSTRAP_URL]).toEqual(['', '', '', '']);
  });

  it('reads overtime as soccer’s one stage, whatever count of periods a game holds', async () => {
    const { game } = await import('../../support/game-builder');
    const { describeGame } = await import('../../../src/site/shared/games/describe-game');
    const inTwoPeriods = game({ home: 'blach', away: 'egan', hs: 2, as: 1, ot: 2, date: '2026-12-15' });
    expect(inTwoPeriods.decider).toBe('2OT');
    expect(describeGame(inTwoPeriods).deciderTag).toBe('OT');
  });

  it('names the levels by grade, as the league’s pages do', () => {
    const season = m.current.SPORT_SEASON;
    if (season.primary !== 'teamsideline') throw new Error('not a TeamSideline season');
    expect(m.levels.LEVELS_ARE_GRADES).toBe(true);
    expect(`${m.levels.MAIN_LEVEL.short} Grade`).toBe(season.pages.main.subtitle);
    expect(`${m.levels.SECOND_LEVEL.short} Grade`).toBe(season.pages.second.subtitle);
    expect(m.levels.SECOND_LEVEL.long).toBe(season.pages.second.subtitle.toLowerCase());
  });
});

describe('/about', () => {
  it('compares no divisions or leagues: the VAL is one table', async () => {
    const { default: LeagueSiteAbout } = await import('../../../src/site/features/about/LeagueSiteAbout');
    const text = textOf(renderToStaticMarkup(createElement(LeagueSiteAbout)));
    expect(text).toContain('Elo');
    expect(text).not.toMatch(/on one scale across|VAL’s divisions/);
  });

  it('counts what the browser stores, the region with the rest', async () => {
    const { default: LeagueSiteAbout } = await import('../../../src/site/features/about/LeagueSiteAbout');
    expect(textOf(renderToStaticMarkup(createElement(LeagueSiteAbout)))).toContain(
      'It stores exactly four things, all only in your browser: a theme choice, a pinned team, the league you chose to see on the home page and the region you chose',
    );
  });
});

describe('the link-preview card', () => {
  it('counts one league', async () => {
    const { rootCardProps } = await import('../../../src/site/features/standings/og-region-card');
    expect(rootCardProps().footer).toMatch(/^1 league · 11 teams · /);
  });
});

describe('what a search result says', () => {
  it('a day to come names the league’s own site as the source of its scores', async () => {
    const { game } = await import('../../support/game-builder');
    const { daySummary } = await import('../../../src/site/features/schedule/day-summary');
    const toCome = game({ home: 'blach', away: 'egan', status: 'scheduled', date: '2027-01-05' });
    expect(daySummary([toCome], 'Tuesday, January 5, 2027').sentence).toBe(
      '1 7th/8th grade girls soccer game on Tuesday, January 5, 2027. Scores appear here once the league’s own site posts them.',
    );
  });

  it('the leaders page promises schools, and no player', async () => {
    const { leadersMetadata } = await import('../../../src/site/features/leaders/pages/LeadersPage');
    expect(leadersMetadata().description).toMatch(/: the schools with the best records, .* and the highest Elo ratings\.$/);
  });
});

describe('the league and its registry', () => {
  it('is one league of eleven middle schools, a single round robin, in no CIF section', () => {
    expect(m.leagues.LEAGUE_IDS).toEqual(['val']);
    const val = m.leagues.getLeague('val');
    expect(val.sectionId).toBe('none');
    expect(val.divisions).toHaveLength(1);
    expect(val.divisions[0]).toMatchObject({ expectedTeams: 11, gamesPerTeam: 10, meetings: 1, maxprepsLeagueId: null });
    expect(val.rules.points).toEqual({ win: 3, tie: 1, loss: 0 });
    expect(m.teams.TEAMS.map((t) => t.slug)).toEqual(SLUGS);
    // Ids of our own, never MaxPreps GUIDs: MaxPreps carries none of these schools.
    for (const t of m.teams.TEAMS) expect(t.id).toBe(`val-${t.slug}`);
    expect(m.sections.CCS).toBeNull();
    expect(() => m.sections.requireCcs()).toThrow(/no CCS block/);
  });

  it('plays a six-team bracket with byes for 1st and 2nd and fixed semifinals', () => {
    const ps = m.leagues.getLeague('val').postseason;
    if (ps.kind !== 'league-tournament') throw new Error('VAL has a league tournament');
    expect(ps).toMatchObject({ qualifiers: 6, byes: [1, 2], semifinals: 'fixed', lastSpot: null, finalSite: null });
    expect(ps.rounds.map((r) => [r.id, r.date])).toEqual([
      ['qf-1', '2027-02-01'], ['qf-2', '2027-02-01'], ['sf-1', '2027-02-02'], ['sf-2', '2027-02-02'], ['final', '2027-02-04'],
    ]);
  });
});
