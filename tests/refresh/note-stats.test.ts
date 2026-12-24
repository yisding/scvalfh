/**
 * The game-note credits (src/domain/players/note-stats.ts) over each sport's committed snapshot, rosters and player stats
 * this run checks (./sport.ts): what the site adds to MaxPreps' numbers from a coach's note is read at request time,
 * so every refresh has to leave the three files in a state the guards hold on. Held for any number of credits, none
 * included; the rules themselves are tested on synthetic games in tests/domain/players/note-stats.test.ts.
 */
import { afterAll, beforeAll, describe, expect, it, vi } from 'vitest';

import type { SportId } from '../../src/catalog/sports/current';
import type { TeamSlug } from '../../src/model/ids';
import { REFRESH_SPORTS } from './sport';
import { importSeason } from '../support/season';

async function load(sport: SportId) {
  vi.stubEnv('SCVAL_SPORT', sport);
  vi.resetModules();
  return {
    data: await importSeason(),
    notes: await import('../../src/domain/players/note-stats'),
    stats: await import('../../src/store/players/player-stats'),
    rosters: await import('../../src/store/players/rosters'),
    statsView: await import('../../src/site/features/teams/player-stats-view'),
  };
}

describe.each(REFRESH_SPORTS)('%s: the game-note credits over the committed files', (sport) => {
  let m: Awaited<ReturnType<typeof load>>;

  beforeAll(async () => {
    m = await load(sport);
  }, 120_000);

  afterAll(() => {
    vi.unstubAllEnvs();
    vi.resetModules();
  });

  it('credits only finals of the team, each to one of its roster players, within every guard', () => {
    const games = m.data.getSnapshot().games;
    const committed = { games, roster: (slug: TeamSlug) => m.rosters.getEnrichedTeamRoster(slug)?.players };
    for (const team of m.stats.getAllPlayerStatsWithNotes()) {
      const slug = team.slug as TeamSlug;
      const roster = m.rosters.getEnrichedTeamRoster(slug)?.players ?? [];
      const perGame = new Map<string, number>();
      for (const c of team.noteCredits) {
        const g = games.find((x) => x.contestId === c.contestId)!;
        const side = g.home.slug === team.slug ? g.home : g.away;
        expect(g.status, c.contestId).toBe('final');
        expect(side.slug).toBe(team.slug);
        expect(roster.some((p) => p.athleteId === c.athleteId && p.fullName === c.fullName), c.fullName).toBe(true);
        perGame.set(c.contestId, (perGame.get(c.contestId) ?? 0) + c.goals);
        expect(perGame.get(c.contestId)!, c.contestId).toBeLessThanOrEqual(side.score!);
        // Never a stat the coach also entered for that game.
        const entered = team.gameTotals?.find((r) => r.contestId === c.contestId);
        for (const k of ['goals', 'assists', 'saves'] as const) if (entered && c[k] > 0) expect(entered[k], `${c.contestId} ${k}`).toBe(0);
      }
      // A team without notes keeps the footnote on goalkeeping figures as entered.
      if (team.noteCredits.length === 0) {
        const view = m.statsView.buildPlayerStatsView(slug, [], team)!;
        expect(view.goalkeepingEntered, team.slug).toBe(view.goalies.length > 0);
      }
      // MaxPreps' goals plus the noted ones never pass the goals the team has scored.
      if (team.noteCredits.some((c) => c.goals > 0)) {
        expect(team.totals.field.goals!, team.slug).toBeLessThanOrEqual(m.notes.noteStatsFor(slug, committed).goalsFor);
      }
    }
  });
});
