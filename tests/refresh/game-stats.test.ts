/**
 * What a field hockey refresh must leave true of the game pages' Game stats sections
 * (src/site/features/game/game-stats-view.ts), built from the box scores and game notes it just fetched
 * (data/field-hockey/player-stats.json) joined to the snapshot's games:
 *
 *  - a game gets a section only with a table in it, and no scoring row of zeros;
 *  - a team whose latest read failed is never said to have entered nothing;
 *  - what a game note adds on the team page is on that game's page too, on the same player's marked row.
 *
 * Each holds whatever the coaches entered, and of a file with no box scores at all. The view's own rules, over
 * synthetic box scores, are tests/site/features/game/game-stats-view.test.ts.
 */
import { beforeAll, describe, expect, it } from 'vitest';

import type { Game } from '../../src/model/game';
import type { TeamSlug } from '../../src/model/ids';
import { buildIs } from './sport';
import { importSeason, type Season } from '../support/season';

type StatsView = typeof import('../../src/site/features/game/game-stats-view');
type GameView = typeof import('../../src/site/features/game/game-view');
type Data = Season;
type PlayerStats = typeof import('../../src/store/players/player-stats');
type Rosters = typeof import('../../src/store/players/rosters');

// The loaders read the build SCVAL_SPORT picks (field hockey when unset); the rules below are field hockey's tables.
describe.skipIf(!buildIs('field-hockey'))('field-hockey: the committed box scores on the game pages', () => {
  let view: StatsView;
  let games: GameView;
  let data: Data;
  let stats: PlayerStats;
  let rosters: Rosters;

  beforeAll(async () => {
    data = await importSeason();
    stats = await import('../../src/store/players/player-stats');
    rosters = await import('../../src/store/players/rosters');
    games = await import('../../src/site/features/game/game-view');
    view = await import('../../src/site/features/game/game-stats-view');
  }, 600_000);

  it('gives a game a section only with a table in it, and no scoring row of zeros', () => {
    const byId = new Map(data.getSnapshot().games.map((g) => [g.contestId, g]));
    const finals = [...new Set(stats.getPlayerStats().teams.flatMap((t) => (t.games ?? []).map((b) => b.contestId)))]
      .map((id) => byId.get(id))
      .filter((g): g is Game => g?.status === 'final');
    for (const game of finals) {
      const section = view.buildGameStatsView(games.buildGameViewOf(game.contestId)!);
      if (!section) continue;
      expect(section.sides.some((s) => s.scoring || s.goalies), game.contestId).toBe(true);
      for (const side of section.sides) {
        expect(Boolean(side.empty), `${game.contestId} ${side.key}`).toBe(!side.scoring && !side.goalies);
        for (const row of side.scoring?.rows ?? []) expect(row.values.some((v) => (v ?? 0) > 0), row.name).toBe(true);
      }
    }
  });

  it('never says a team whose latest read failed entered nothing', () => {
    for (const t of stats.getPlayerStats().teams) {
      if (t.status === 'ok' || t.status === 'none') continue;
      for (const g of data.getSnapshot().games) {
        if (g.home.slug !== t.slug && g.away.slug !== t.slug) continue;
        const entry = stats.getGameStatsEntry(g.contestId, t.slug as TeamSlug);
        if (!entry.box) expect(entry.unread, `${t.slug} ${g.contestId}`).toBe(true);
      }
    }
  });

  it("adds on each game page exactly what the team page adds from that game's note", () => {
    for (const team of stats.getAllPlayerStatsWithNotes()) {
      for (const c of team.noteCredits) {
        const where = `${team.slug} ${c.contestId} ${c.fullName}`;
        const section = view.buildGameStatsView(games.buildGameViewOf(c.contestId)!)!;
        expect(section, where).not.toBeNull();
        expect(section.notedFrom).toBe(c.note);
        const side = section.sides.find((s) => s.key === team.slug)!;
        // Each credited stat is on the player's marked row, at the credited count: a noted stat is
        // added only where the coach entered none of it for the game, so the cell is the note's alone.
        const cell = (table: typeof side.scoring, label: string) => {
          const at = table?.columns.findIndex((col) => col.label === label) ?? -1;
          const row = table?.rows.find((r) => r.name === rosters.shownNameOf(c.fullName, team.slug) || (c.jersey !== null && r.jersey === c.jersey));
          expect(row?.noted, `${where}: ${label} row marked`).toBe(true);
          return at >= 0 ? row?.values[at] : undefined;
        };
        if (c.goals) expect(cell(side.scoring, 'G'), `${where}: goals`).toBe(c.goals);
        if (c.assists) expect(cell(side.scoring, 'A'), `${where}: assists`).toBe(c.assists);
        if (c.saves) expect(cell(side.goalies, 'Sv'), `${where}: saves`).toBe(c.saves);
      }
    }
  });
});
