/**
 * The freshman pages' view models (components/freshman/freshman-view.ts) over the committed girls soccer and boys
 * basketball files: a team page's section, a day page's block, the /freshman hub, /freshman/<league> and a freshman
 * game's page. Every list is the freshman file's games, never a varsity or JV one, and carries no league chip.
 */
import { mkdtempSync, readFileSync, rmSync, writeFileSync } from 'node:fs';
import { tmpdir } from 'node:os';
import path from 'node:path';

import { createElement } from 'react';
import { renderToStaticMarkup } from 'react-dom/server';
import { afterEach, describe, expect, it, vi } from 'vitest';

type View = typeof import('../components/freshman/freshman-view');
type Freshman = typeof import('../lib/freshman/freshman');

async function load(sport: string): Promise<{ view: View; fr: Freshman; leagues: typeof import('../lib/leagues') }> {
  vi.stubEnv('SCVAL_SPORT', sport);
  vi.resetModules();
  return {
    view: await import('../components/freshman/freshman-view'),
    fr: await import('../lib/freshman/freshman'),
    leagues: await import('../lib/leagues'),
  };
}

afterEach(() => {
  vi.unstubAllEnvs();
  vi.resetModules();
});

describe.each(['soccer', 'basketball'])('the %s freshman views', (sport) => {
  it('give a team page a section only when the school has freshman games, each row linking its own page', async () => {
    const { view, fr } = await load(sport);
    const file = fr.getFreshmanFile()!;
    for (const team of file.teams) {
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

  it('list a day’s games once for every league and once per league, and the hub’s schools are the ones with games', async () => {
    const { view, fr, leagues } = await load(sport);
    for (const date of fr.getFreshmanDates()) {
      const all = view.buildDayFreshmanView(date).rows.map((r) => r.game.contestId);
      expect(all).toEqual(fr.getFreshmanGamesOn(date).map((g) => g.contestId));
      const perLeague = new Set(leagues.LEAGUE_IDS.flatMap((l) => view.buildDayFreshmanView(date, l).rows.map((r) => r.game.contestId)));
      expect([...perLeague].sort()).toEqual([...all].sort());
    }
    const withGames = view.freshmanLeagues(leagues.LEAGUE_IDS);
    expect(withGames.length).toBeGreaterThan(0);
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

  it('build every freshman game’s page, titled with the level and saying it counts in no table', async () => {
    const { view, fr } = await load(sport);
    const params = view.freshmanGameStaticParams();
    expect(params.map((p) => p.id)).toEqual(fr.getFreshmanGameSlugs());
    for (const { id } of params) {
      const model = view.buildFreshmanGameView(id)!;
      expect(model.canonical).toBe(`/freshman/game/${id}`);
      expect(model.param).toBe(id);
      expect(model.notes).toContain(view.FRESHMAN_COUNTS_NOTE);
      expect(model.dayHref).toMatch(/^\/scores\/\d{4}-\d{2}-\d{2}#freshman$|^\/freshman\//);
      const title = view.freshmanGameTitle(model);
      for (const side of [model.away, model.home]) {
        if (side.team) expect(title).toContain(`${side.label} freshman`);
      }
    }
    expect(view.buildFreshmanGameView('not-a-game')).toBeUndefined();
  });
});

describe('a build without the freshman level', () => {
  it('has no freshman views at all', async () => {
    const { view, leagues } = await load('field-hockey');
    expect(view.freshmanGameStaticParams()).toEqual([]);
    expect(view.freshmanLeagues(leagues.LEAGUE_IDS)).toEqual([]);
    expect(view.buildTeamFreshmanView('saint-francis')).toBeNull();
  });
});

describe('the cross-level placeholder on a freshman game page', () => {
  it('explains St. Ignatius’ game against a side MaxPreps does not name', async () => {
    const { view, fr } = await load('soccer');
    const game = fr.getFreshmanGamesForTeam('st-ignatius').find((g) => g.dateKey === '2026-11-19')!;
    const model = view.buildFreshmanGameView(fr.getFreshmanGameSlug(game.contestId)!)!;
    expect(model.notes[0]).toMatch(/^MaxPreps lists the opponent only as “Non Freshman Opponent”: St\. Ignatius/);
    expect(model.series).toHaveLength(1);
  });
});

describe('a freshman final MaxPreps lists level in a sport with no ties (basketball)', () => {
  const NOTE = /^MaxPreps lists this game as a 40-40 final, which a basketball game cannot be, and no other source has a score/;

  /** The committed basketball file with one of its finals between two of our schools rewritten level, and that game. */
  function levelFinalFile(dir: string): { file: string; contestId: string; slug: string } {
    type Side = { slug: string | null; score: number | null; result: string | null };
    type Row = { contestId: string; status: string; isForfeit: boolean; decider: string | null; home: Side; away: Side };
    const raw = JSON.parse(readFileSync(path.join(import.meta.dirname, '..', 'data', 'basketball', 'freshman.json'), 'utf8')) as { games: Row[] };
    const row = raw.games.find((g) => g.status === 'final' && !g.isForfeit && g.decider === 'REG' && g.home.slug !== null)!;
    row.home = { ...row.home, score: 40, result: 'T' };
    row.away = { ...row.away, score: 40, result: 'T' };
    const file = path.join(dir, 'freshman.json');
    writeFileSync(file, JSON.stringify(raw));
    return { file, contestId: row.contestId, slug: row.home.slug as string };
  }

  it('is withheld with its sentence on the game page and under the team page’s row, and no status line contradicts it', async () => {
    const dir = mkdtempSync(path.join(tmpdir(), 'freshman-level-'));
    try {
      const { file, contestId, slug } = levelFinalFile(dir);
      vi.stubEnv('SCVAL_FRESHMAN', file);
      const { view, fr } = await load('basketball');
      const game = fr.getFreshmanGames().find((g) => g.contestId === contestId)!;
      expect(game.status).toBe('score-pending');
      expect(game.home.score).toBeNull();

      // The game's page: the sentence among its notes, and the flag that drops "No source has published the score."
      const model = view.buildFreshmanGameView(fr.getFreshmanGameSlug(contestId)!)!;
      expect(model.scoreWithheld).toBe(true);
      expect(model.notes.filter((n) => NOTE.test(n))).toHaveLength(1);

      // Every other game keeps its status line.
      const others = view.freshmanGameStaticParams().map((p) => view.buildFreshmanGameView(p.id)!).filter((m) => m.game.contestId !== contestId);
      expect(others.length).toBeGreaterThan(0);
      expect(others.some((m) => m.scoreWithheld)).toBe(false);

      // The team page's section: the row carries the sentence, and the list prints it under the row.
      const section = view.buildTeamFreshmanView(slug)!;
      const row = section.rows.find((r) => r.game.contestId === contestId)!;
      expect(row.differsNote).toMatch(NOTE);
      expect(section.noScore).toBeGreaterThan(0);
      const { TeamFreshmanGames } = await import('../components/freshman/FreshmanGames');
      const html = renderToStaticMarkup(createElement(TeamFreshmanGames, { view: section, slug }));
      expect(html).toContain('MaxPreps lists this game as a 40-40 final');
      expect(html.match(/MaxPreps lists this game as a/g)).toHaveLength(1);
    } finally {
      rmSync(dir, { recursive: true, force: true });
    }
  });

  it('no row of the committed files carries the sentence, so the team list prints none', async () => {
    for (const sport of ['soccer', 'basketball']) {
      const { view, fr } = await load(sport);
      const { TeamFreshmanGames } = await import('../components/freshman/FreshmanGames');
      for (const team of fr.getFreshmanFile()!.teams) {
        const section = view.buildTeamFreshmanView(team.slug);
        if (!section) continue;
        expect(section.rows.every((r) => r.differsNote === null), `${sport} ${team.slug}`).toBe(true);
        expect(renderToStaticMarkup(createElement(TeamFreshmanGames, { view: section, slug: team.slug }))).not.toContain('MaxPreps lists this game');
      }
      expect(view.freshmanGameStaticParams().every((p) => view.buildFreshmanGameView(p.id)!.scoreWithheld === false)).toBe(true);
    }
  });
});
