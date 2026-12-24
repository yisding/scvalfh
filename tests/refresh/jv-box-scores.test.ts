/**
 * The JV box scores of each sport's committed jv.json this run checks (./sport.ts): the JV lookup (src/store/levels/jv.ts
 * getJvGameStatsEntry) serves each to its side of its game under the names the rosters show, and the JV game page's Game
 * stats section renders over them, a game whose score is withheld as part of the game's included. Held for any number of box scores, none included.
 */
import { createElement } from 'react';
import { renderToStaticMarkup } from 'react-dom/server';
import { afterAll, beforeAll, describe, expect, it, vi } from 'vitest';

import type { SportId } from '../../src/catalog/sports/current';
import { REFRESH_SPORTS } from './sport';

async function load(sport: SportId) {
  vi.stubEnv('SCVAL_SPORT', sport);
  vi.resetModules();
  return {
    jv: await import('../../src/store/levels/jv'),
    statsView: await import('../../src/site/features/game/game-stats-view'),
    sections: await import('../../src/site/features/levels/JvGameSections'),
    gameView: await import('../../src/site/features/levels/jv-game-view'),
  };
}

describe.each(REFRESH_SPORTS)('%s: the JV file’s box scores', (sport) => {
  let m: Awaited<ReturnType<typeof load>>;

  beforeAll(async () => {
    m = await load(sport);
  }, 120_000);

  afterAll(() => {
    vi.unstubAllEnvs();
    vi.resetModules();
  });

  it('serves every stored box score to its side of the game, and calls a school with no stats read unread', () => {
    for (const t of m.jv.getJvFile().teams) {
      for (const b of t.boxScores ?? []) {
        const box = m.jv.getJvGameStatsEntry(b.contestId, t.slug).box!;
        expect({ ...box, players: box.players.map((l, i) => ({ ...l, name: b.players[i].name })) }).toEqual(b);
        expect(m.jv.getJvGameStatsEntry(b.contestId, t.slug).credits).toEqual([]);
      }
      if (t.stats?.status !== 'ok') expect(m.jv.getJvGameStatsEntry('no-such-contest', t.slug)).toMatchObject({ box: undefined, unread: true });
      else expect(m.jv.getJvGameStatsEntry('no-such-contest', t.slug).unread).toBe(false);
    }
  });

  it('shows a Game stats section on the JV game page of every listed final a side has a table for', () => {
    const listed = new Map(m.jv.getJvGames().map((g) => [g.contestId, g]));
    for (const t of m.jv.getJvFile().teams) {
      for (const b of t.boxScores ?? []) {
        const game = listed.get(b.contestId);
        const slug = m.jv.getJvGameSlug(b.contestId);
        if (!game || !slug || game.status !== 'final') continue;
        if (game.home.slug !== t.slug && game.away.slug !== t.slug) continue;
        const model = m.gameView.buildJvGameView(slug)!;
        const view = m.statsView.buildGameStatsView(model, m.jv.getJvGameStatsEntry);
        const html = renderToStaticMarkup(createElement(m.sections.JvGameStats, { model }));
        if (model.statsWithheld || !view) {
          if (model.statsWithheld) expect(html).toBe('');
          continue;
        }
        expect(view.sides.map((s) => s.key)).toContain(t.slug);
        expect(html).toContain('Game stats');
        // A side's strip links the school's JV games, never its varsity season stats.
        expect(html).toContain(`/teams/${t.slug}#jv`);
        expect(html).not.toContain('#player-stats');
      }
    }
  });

  it('says why a score of part of the game is not the game’s, and shows its box score all the same', () => {
    for (const { game, source } of m.jv.getJvCorrections().withheld) {
      const shown = m.jv.getJvGames().find((g) => g.contestId === game.contestId)!;
      const model = m.gameView.buildJvGameView(m.jv.getJvGameSlug(game.contestId)!)!;
      expect(m.jv.getJvPartScoreNote(shown)).toMatch(/[^.]\.$/);
      expect(model.notes.some((n) => n.startsWith(source))).toBe(true);
      expect([model.scoreWithheld, model.statsWithheld]).toEqual([shown.status !== 'final', false]);
    }
  });
});
