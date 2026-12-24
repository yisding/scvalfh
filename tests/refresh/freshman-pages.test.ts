/**
 * The freshman pages' view models (src/site/features/levels/freshman-view.ts, and level-game-view.ts over freshman.ts)
 * over the committed freshman file of each sport this run checks (./sport.ts): a team page's section, a day page's block, the /freshman hub,
 * /freshman/<league> and a freshman game's page. Every list is the freshman file's games, never a varsity or JV one,
 * and carries no league chip. Held for any number of games, none included; a build without the level has no freshman
 * views at all.
 */
import { afterAll, beforeAll, describe, expect, it, vi } from 'vitest';

import type { SportId } from '../../src/catalog/sports/current';
import { REFRESH_SPORTS } from './sport';

async function load(sport: SportId) {
  vi.stubEnv('SCVAL_SPORT', sport);
  vi.resetModules();
  return {
    view: await import('../../src/site/features/levels/freshman-view'),
    level: await import('../../src/site/features/levels/freshman'),
    gamePage: await import('../../src/site/features/levels/level-game-view'),
    fr: await import('../../src/store/levels/freshman'),
    leagues: await import('../../src/catalog/leagues/leagues'),
    teams: await import('../../src/catalog/teams/teams'),
  };
}

describe.each(REFRESH_SPORTS)('%s: the freshman views', (sport) => {
  let m: Awaited<ReturnType<typeof load>>;

  beforeAll(async () => {
    m = await load(sport);
  }, 120_000);

  afterAll(() => {
    vi.unstubAllEnvs();
    vi.resetModules();
  });

  it('give a team page a section only when the school has freshman games, each row linking its own page', () => {
    const { view, fr } = m;
    for (const team of fr.getFreshmanFile()?.teams ?? []) {
      const games = fr.getFreshmanGamesForTeam(team.slug);
      const section = view.buildTeamFreshmanView(team.slug);
      if (games.length === 0) {
        expect(section, team.slug).toBeNull();
        continue;
      }
      expect(section!.rows.map((r) => r.game)).toEqual(games);
      expect(section!.played + section!.toCome + section!.noScore).toBe(games.length);
      for (const row of section!.rows) {
        expect(row.chips).toBe(false);
        expect(row.href).toMatch(/^\/freshman\/game\//);
      }
      expect(section!.maxprepsUrl).toMatch(/\/freshman\/(winter\/)?schedule\/$/);
    }
  });

  it('list a day’s games once for every league and once per league, and the hub’s schools are the ones with games', () => {
    const { view, fr, leagues } = m;
    for (const date of fr.getFreshmanDates()) {
      const all = view.buildDayFreshmanView(date).rows.map((r) => r.game.contestId);
      expect(all).toEqual(fr.getFreshmanGamesOn(date).map((g) => g.contestId));
      const perLeague = new Set(leagues.LEAGUE_IDS.flatMap((l) => view.buildDayFreshmanView(date, l).rows.map((r) => r.game.contestId)));
      expect([...perLeague].sort()).toEqual([...all].sort());
    }
    // A build without the level has no /freshman routes to build a hub for.
    if (fr.getFreshmanFile() === null) return;
    const withGames = view.freshmanLeagues(leagues.LEAGUE_IDS);
    for (const league of leagues.LEAGUE_IDS) {
      const schedule = view.buildLeagueFreshmanScheduleView(league);
      expect(withGames.includes(league)).toBe(schedule.games > 0);
      expect(schedule.days.flatMap((d) => d.rows).length).toBe(schedule.games);
      for (const card of view.buildLeagueFreshmanTeams(league)) {
        expect(card.games).toBeGreaterThan(0);
        expect(card.href).toBe(`/teams/${card.team.slug}#freshman`);
      }
      const hub = view.buildLeagueFreshmanHubView(league);
      expect(hub.games).toBe(schedule.games);
      expect(hub.scheduleHref).toBe(`/freshman/${league}`);
    }
  });

  it('build every freshman game’s page, titled with the level and saying it counts in no table', () => {
    const { fr, gamePage } = m;
    const { FRESHMAN, FRESHMAN_COUNTS_NOTE } = m.level;
    const params = gamePage.levelGameParams(FRESHMAN);
    expect(params.map((p) => p.id)).toEqual(fr.getFreshmanGameSlugs());
    for (const { id } of params) {
      const model = gamePage.buildLevelGame(FRESHMAN, id)!;
      expect(model.canonical).toBe(`/freshman/game/${id}`);
      expect(model.param).toBe(id);
      expect(model.notes).toContain(FRESHMAN_COUNTS_NOTE);
      expect(model.dayHref).toMatch(/^\/scores\/\d{4}-\d{2}-\d{2}#freshman$|^\/freshman\//);
      const title = gamePage.levelGameTitle(model);
      for (const side of [model.away, model.home]) {
        if (side.team) expect(title).toContain(`${side.label} freshman`);
      }
    }
    expect(gamePage.buildLevelGame(FRESHMAN, 'not-a-game')).toBeUndefined();
  });

  it('has no freshman views at all in a build without the level', () => {
    const { view, fr, leagues, teams } = m;
    if (fr.getFreshmanFile() !== null) return;
    expect(m.gamePage.levelGameParams(m.level.FRESHMAN)).toEqual([]);
    expect(view.freshmanLeagues(leagues.LEAGUE_IDS)).toEqual([]);
    for (const t of teams.TEAMS) expect(view.buildTeamFreshmanView(t.slug), t.slug).toBeNull();
  });
});
