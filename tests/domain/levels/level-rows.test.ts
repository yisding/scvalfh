/**
 * src/domain/levels/level-rows.ts: the rows of a level below varsity that are not listed as they stand, over built
 * games between the first schools of the build's registry.
 */
import { describe, expect, it } from 'vitest';

import { NON_JV_OPPONENT_ID } from '../../../src/domain/games/cross-level';
import {
  EARLIEST_START,
  LATEST_START,
  UNSET_OPPONENT_IDS,
  withholdImplausibleStarts,
  copySlugs,
  withoutPlaceholderCopies,
  withoutUnsetGames,
} from '../../../src/domain/levels/level-rows';
import { TEAMS } from '../../../src/catalog/teams/teams';
import type { Game } from '../../../src/model/game';
import { game } from '../../support/game-builder';

const [HOME, AWAY, OTHER] = TEAMS.map((t) => t.slug);

/** A game with a start, from a school's side: the other is a registry school, or a placeholder by its id. */
function at(dateLocal: string, opponent: { teamId: string; name: string } | null = null, score?: [number, number]): Game {
  const g = game({ home: HOME, away: AWAY, date: dateLocal.slice(0, 10), official: null, ...(score ? { hs: score[0], as: score[1] } : {}) });
  return { ...g, dateLocal, isTimeTba: false, away: opponent ? { ...g.away, slug: null, ...opponent } : g.away };
}

const NON_JV = { teamId: NON_JV_OPPONENT_ID, name: 'Non JV Opponent' };

describe('withoutUnsetGames', () => {
  it('leaves out a game whose opponent or date is not set, with the reason, and lists every other', () => {
    const listed = at('2026-09-10T16:00:00');
    const crossLevel = at('2026-09-11T16:00:00', NON_JV);
    const placeholders = Object.keys(UNSET_OPPONENT_IDS).map((teamId) => at('2026-09-12T16:00:00', { teamId, name: 'Not set' }));
    const undated: Game = { ...at('1901-01-01T00:00:00'), isTimeTba: true, isDateTba: true };
    const out = withoutUnsetGames([listed, crossLevel, ...placeholders, undated]);
    expect(out.listed).toEqual([listed, crossLevel]);
    expect(out.dropped.map((d) => d.game)).toEqual([...placeholders, undated]);
    expect(out.dropped.map((d) => d.reason)).toEqual([...Object.values(UNSET_OPPONENT_IDS), 'MaxPreps has no date for this game yet']);
  });
});

describe('withholdImplausibleStarts', () => {
  it('marks a start outside the hours games are played not known, and keeps the day and what MaxPreps has', () => {
    const early = at('2026-09-10T01:45:00');
    const late = at('2026-09-10T23:30:00');
    const out = withholdImplausibleStarts([early, late]);
    expect(out.games).toEqual([{ ...early, isTimeTba: true }, { ...late, isTimeTba: true }]);
    expect([...out.withheld]).toEqual([[early.contestId, '01:45'], [late.contestId, '23:30']]);
  });

  it('leaves the first and the last start of the day, and a start already not known, as they are', () => {
    const games = [at(`2026-09-10T${EARLIEST_START}:00`), at(`2026-09-10T${LATEST_START}:00`), { ...at('2026-09-10T00:00:00'), isTimeTba: true }];
    const out = withholdImplausibleStarts(games);
    expect(out.games).toEqual(games);
    expect(out.withheld.size).toBe(0);
  });
});

describe('withoutPlaceholderCopies', () => {
  const START = '2026-09-10T17:00:00';

  it('leaves out the placeholder row of a game listed against its opponent at the same start', () => {
    const named = at(START, null, [3, 1]);
    for (const copy of [at(START, NON_JV), at(START, NON_JV, [3, 1])]) {
      const out = withoutPlaceholderCopies([copy, named]);
      expect(out.listed).toEqual([named]);
      expect(out.dropped).toMatchObject([{ game: copy, copyOf: named.contestId }]);
    }
  });

  it('keeps both when the scores differ, or when only the placeholder row has one', () => {
    for (const [copy, named] of [
      [at(START, NON_JV, [3, 1]), at(START, null, [1, 3])],
      [at(START, NON_JV, [3, 1]), at(START)],
    ]) {
      expect(withoutPlaceholderCopies([copy, named])).toEqual({ listed: [copy, named], dropped: [] });
    }
  });

  it('keeps a placeholder row at another start, at a start not known, or of another school', () => {
    const named = at(START);
    const later = at('2026-09-10T18:30:00', NON_JV);
    const unknown = { ...at(START, NON_JV), isTimeTba: true };
    const elsewhere = { ...at(START, NON_JV), home: game({ home: OTHER, away: AWAY, official: null }).home };
    expect(withoutPlaceholderCopies([named, later, unknown, elsewhere]).dropped).toEqual([]);
    // Two placeholder rows at one start name no opponent between them.
    const pair = [at(START, NON_JV), at(START, NON_JV)];
    expect(withoutPlaceholderCopies(pair).listed).toEqual(pair);
  });
});

describe('copySlugs', () => {
  const START = '2026-09-10T17:00:00';
  const named = at(START);
  const { dropped } = withoutPlaceholderCopies([at(START, NON_JV), named]);

  it('leads the address of a second copy to the game it repeats', () => {
    expect(copySlugs(dropped, (id) => (id === named.contestId ? 'the-game' : undefined))).toEqual({ [`2026-09-10-non-jv-team-at-${HOME}`]: 'the-game' });
  });

  it('gives none to a copy whose game has no page', () => {
    expect(copySlugs(dropped, () => undefined)).toEqual({});
  });
});
