/**
 * The JV pages' view models (src/site/features/levels/jv-view.ts, jv-standings-view.ts) over the committed JV file of each
 * sport this run checks (./sport.ts): what /jv and /jv/<league> print must add up to the games src/store/levels/jv.ts serves,
 * whatever day the file was read.
 */
import { afterAll, beforeAll, describe, expect, it, vi } from 'vitest';

import type { SportId } from '../../src/catalog/sports/current';
import { REFRESH_SPORTS } from './sport';
import { importWords } from '../support/words';

async function load(sport: SportId) {
  vi.stubEnv('SCVAL_SPORT', sport);
  vi.resetModules();
  return {
    format: await importWords(),
    leagues: await import('../../src/catalog/leagues/leagues'),
    teams: await import('../../src/catalog/teams/teams'),
    jv: await import('../../src/store/levels/jv'),
    view: await import('../../src/site/features/levels/jv-view'),
    lists: await import('../../src/site/features/levels/level-list-view'),
    tables: await import('../../src/site/features/levels/jv-standings-view'),
  };
}

describe.each(REFRESH_SPORTS)('%s: the JV pages of every league', (sport) => {
  let m: Awaited<ReturnType<typeof load>>;
  let today: string;

  beforeAll(async () => {
    m = await load(sport);
    today = m.format.localDateKey(m.jv.getJvFetchedAt());
  }, 120_000);

  afterAll(() => {
    vi.unstubAllEnvs();
    vi.resetModules();
  });

  /** The JV games either of whose schools is in `league`. */
  const gamesOf = (league: string) => {
    const leagueOf = (slug: string | null) => (slug ? m.teams.getTeamBySlug(slug)?.league : undefined);
    return m.jv.getJvGames().filter((g) => leagueOf(g.home.slug) === league || leagueOf(g.away.slug) === league);
  };

  it('lists every JV game of a league once on its calendar, by date, and its counts add up', () => {
    for (const league of m.leagues.LEAGUE_IDS) {
      const all = gamesOf(league);
      const view = m.view.buildLeagueJvScheduleView(league);
      const ids = view.days.flatMap((d) => d.rows.map((r) => r.game.contestId));
      expect([...ids].sort(), league).toEqual(all.map((g) => g.contestId).sort());
      expect(view.days.map((d) => d.dateKey), league).toEqual([...new Set(all.map((g) => g.dateKey))].sort());
      for (const day of view.days) expect(day.rows.every((r) => r.game.dateKey === day.dateKey), league).toBe(true);
      expect(view.games, league).toBe(all.length);
      expect(view.finals + view.noScore + view.toCome, league).toBe(view.games);
      expect(view.nextDateKey === null || view.nextDateKey >= today, league).toBe(true);
    }
  });

  it('shows only finals as latest results and only games still to come as next games, in whole days', () => {
    for (const league of m.leagues.LEAGUE_IDS) {
      const all = gamesOf(league);
      const hub = m.view.buildLeagueJvHubView(league);
      const latest = hub.latest.flatMap((d) => d.rows.map((r) => r.game));
      const next = hub.next.flatMap((d) => d.rows.map((r) => r.game));
      expect(latest.every((g) => g.status === 'final'), league).toBe(true);
      expect(next.every((g) => g.status !== 'final' && g.dateKey >= today), league).toBe(true);
      // Newest day first, soonest day first.
      expect(hub.latest.map((d) => d.dateKey), league).toEqual(hub.latest.map((d) => d.dateKey).sort().reverse());
      expect(hub.next.map((d) => d.dateKey), league).toEqual(hub.next.map((d) => d.dateKey).sort());
      // The cap cuts between days, never inside one, and always leaves the first day whole.
      for (const days of [hub.latest, hub.next]) {
        const rows = days.reduce((n, d) => n + d.rows.length, 0);
        expect(days.length <= 1 || rows <= m.lists.HUB_MAX_ROWS, league).toBe(true);
        for (const day of days) {
          expect(day.rows, `${league} ${day.dateKey}`).toHaveLength(
            all.filter((g) => g.dateKey === day.dateKey && (days === hub.latest ? g.status === 'final' : g.status !== 'final' && g.status !== 'postponed')).length,
          );
        }
      }
      expect(hub.games, league).toBe(all.length);
      expect(hub.finals, league).toBe(all.filter((g) => g.status === 'final').length);
      expect(hub.scheduleHref).toBe(`/jv/${league}`);
      // A league with finals shows some; a league with games to come shows some.
      expect(hub.latest.length > 0, league).toBe(hub.finals > 0);
      expect(hub.next.length > 0, league).toBe(all.some((g) => g.status !== 'final' && g.status !== 'postponed' && g.dateKey >= today));
    }
  });

  it('gives every school of a league a JV card that agrees with its team page', () => {
    for (const league of m.leagues.LEAGUE_IDS) {
      const cards = m.view.buildLeagueJvTeams(league);
      expect(cards.map((c) => c.team.slug), league).toEqual(m.teams.teamsInLeague(league).map((t) => t.slug));
      for (const card of cards) {
        const view = m.view.buildTeamJvView(card.team.slug)!;
        expect(card.href).toBe(`/teams/${card.team.slug}#jv`);
        expect(card.games, card.team.slug).toBe(view.rows.length);
        expect(card.finals, card.team.slug).toBe(view.played);
        expect(card.record, card.team.slug).toBe(view.record);
        // A record exists exactly when the team has a final, and its numbers are that many games.
        expect(view.record !== null, card.team.slug).toBe(view.played > 0);
        if (view.record) {
          expect(view.record.split('-').reduce((n, x) => n + Number(x), 0), card.team.slug).toBe(view.played);
        }
        expect(view.played + view.toCome + view.noScore, card.team.slug).toBe(view.rows.length);
        // Its games are listed oldest first, and the scores it credits to si.com are the rows si.com scored.
        expect(view.rows.map((r) => r.game.dateLocal), card.team.slug).toEqual(view.rows.map((r) => r.game.dateLocal).sort());
        expect(view.sbliveScores, card.team.slug).toBe(view.rows.filter((r) => r.game.provenance.scores === 'sblive').length);
      }
    }
  });

  it('heads each JV table the league’s and the sport’s way, and lists its teams before the first league game', () => {
    for (const league of m.leagues.LEAGUE_IDS) {
      const tables = m.jv.getJvTables(league);
      const views = m.tables.buildJvTablesView(league);
      expect(views, league).toHaveLength(tables.length);
      views.forEach((view, i) => {
        const table = tables[i];
        expect(view.preseason, league).toBe(table.status === 'none-played' && table.rows.length > 0);
        expect(view.scheduleNote !== null, league).toBe(table.fromSchedule > 0);
        expect(view.rows.map((r) => r.row.teamId), league).toEqual(table.rows.map((r) => r.teamId));
        expect(view.heads.gpTitle.includes('each team plays'), league).toBe(table.gamesPerTeam !== null);
        // No order cell is ever empty or a bare NaN: points as an integer, or a percentage like '.750'.
        for (const r of view.rows) expect(r.orderText, league).toMatch(/^(\d+|1?\.\d{3})$/);
      });
    }
  });
});
