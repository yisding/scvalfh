/**
 * The games between pool winners at a qualifier (src/site/features/tournaments/event/model/crossover-results.ts, DESIGN
 * §71.4): who won, by how much, and nobody where the shoot-out is not posted.
 */
import { describe, expect, it } from 'vitest';

import { buildEventModel, eventModel } from '../../../../src/site/features/tournaments/event/model/build-model';
import { SHOOTOUT_UNPOSTED, poolWinnerGames } from '../../../../src/site/features/tournaments/event/model/crossover-results';
import { qualifiedByDivision } from '../../../../src/site/features/tournaments/event/qualify-view';
import { festivalInfo, getFestival } from '../../../../src/store/tournaments/live-event-files';
import type { FestivalFile } from '../../../../src/domain/tournaments/event-file-schema';

const KEY = 'nitq/brighton' as const;
const m = eventModel(KEY);
const U16 = m.divisionBySlug.get('u16')!.key;

function modelWith(edit: (file: FestivalFile) => void) {
  const file = structuredClone(getFestival(KEY));
  edit(file);
  return buildEventModel(file, { clubs: m.clubs, clubOfTeam: m.clubOfTeam }, festivalInfo(KEY));
}
const names = (games: ReturnType<typeof poolWinnerGames>) => games.map((g) => `${g.sides[0].name} ${g.score ?? 'v'} ${g.sides[1].name}`);

describe('poolWinnerGames', () => {
  it('prints the winner first with its goals first', () => {
    expect(names(poolWinnerGames(m, U16))).toEqual(['Pinnacle Sky 5–3 Texas Pride Red', 'FHL Red 5–3 Texas Pride White', 'IFHCK Spirit 3–2 Windy City Frost']);
  });

  it('names no winner of a level one, whose shoot-out is not posted', () => {
    const level = modelWith((f) => {
      f.games.find((g) => g.divisionKey === U16 && g.number === 'B1')!.score = [2, 2];
    });
    const [game] = poolWinnerGames(level, U16);
    expect(game).toMatchObject({ score: '2–2', note: SHOOTOUT_UNPOSTED });
    expect(game!.sides.map((s) => s.result)).toEqual([null, null]);
  });

  it('says when a game still to be played is on, in the feed’s order', () => {
    const before = modelWith((f) => {
      const g = f.games.find((x) => x.divisionKey === U16 && x.number === 'B1')!;
      g.status = 'scheduled';
      g.score = null;
    });
    const game = poolWinnerGames(before, U16).find((g) => g.sides[0].name === 'Texas Pride Red')!;
    expect(game).toMatchObject({ score: null, note: null });
    expect(game.when).toMatch(/ ET$/);
  });
});

describe('a division’s qualified teams', () => {
  it('are the pool winners’ games and the crossover winners, each team once', () => {
    for (const d of qualifiedByDivision(m)) {
      const met = d.winners.flatMap((g) => g.sides.map((s) => s.team!.id));
      expect([...met, ...d.others.map((t) => t.team.id)].sort()).toEqual(d.teams.map((t) => t.team.id).sort());
      expect(d.winners).toHaveLength(3);
      for (const t of d.others) expect(t.game!.sides[0].team!.id).toBe(t.team.id);
    }
  });
});
