/**
 * unbracketedChampion (src/site/features/playoffs/unbracketed-view.ts): the result line of an unbracketed league's card
 * on /playoffs (the EAL's Super Regional), read from the one game whose own row names the final ("Super regional
 * championship"). The games are the shared builder's (tests/support/game-builder.ts): two semifinals and a final,
 * tagged as src/domain/games/classify.ts tags a game between two EAL teams in the Super Regional's window.
 */
import { describe, expect, it } from 'vitest';

import { unbracketedChampion } from '../../../../src/site/features/playoffs/unbracketed-view';
import type { Game, Outcome, PostseasonTag } from '../../../../src/model/game';
import { game } from '../../../support/game-builder';

const NS = { words: '1 v 1s', inference: 'verified' as const };
const TAG: PostseasonTag = { kind: 'league-postseason', leagueId: 'eal', via: 'league-postseason-window' };
const DAY = '2026-10-31';

/** A Super Regional final between two EAL teams, its round named by MaxPreps' location field. */
function superRegional(
  home: string,
  away: string,
  hs: number,
  as: number,
  round: string | null,
  extra: { results?: { home: Outcome | null; away: Outcome | null }; ot?: number } = {},
): Game {
  const g = game({ home, away, hs, as, date: DAY, league: false, official: null, postseason: TAG, ...extra });
  return { ...g, venue: { text: round } };
}

const semifinals = [superRegional('chico', 'lassen', 3, 0, 'Semi Final'), superRegional('pleasant-valley', 'davis', 2, 1, 'Semi Final')];
/** Level after regulation, the home side marked the winner: the Northern Section's 1 v 1s. */
const final = superRegional('pleasant-valley', 'chico', 0, 0, 'Super regional championship', { results: { home: 'W', away: 'L' } });

const champion = (games: readonly Game[]) => unbracketedChampion('Super Regional', 'eal', games, NS);

describe('unbracketedChampion', () => {
  it('names the champion from the final’s own row, and says how the final was decided', () => {
    expect(champion([...semifinals, final])).toBe(
      'Pleasant Valley won the Super Regional, beating Chico on 1 v 1s after a 0–0 tie in the final on Sat Oct 31.',
    );
    const regulation = superRegional('pleasant-valley', 'chico', 1, 2, 'Championship Final');
    expect(champion([...semifinals, regulation])).toBe('Chico won the Super Regional, beating Pleasant Valley 2–1 in the final on Sat Oct 31.');
    const overtime = superRegional('pleasant-valley', 'chico', 2, 1, 'Championship Final', { ot: 1 });
    expect(champion([...semifinals, overtime])).toBe(
      'Pleasant Valley won the Super Regional, beating Chico 2–1 in overtime in the final on Sat Oct 31.',
    );
  });

  it('names no champion without a clean W/L pair, with a result conflict, or with no final', () => {
    const withFinal = (g: Game) => [...semifinals, g];
    expect(champion(withFinal({ ...final, away: { ...final.away, result: 'W' } }))).toBeNull();
    expect(champion(withFinal({ ...final, home: { ...final.home, result: null } }))).toBeNull();
    expect(champion(withFinal({ ...final, provenance: { ...final.provenance, resultConflict: 'W/W' } }))).toBeNull();
    expect(champion(semifinals)).toBeNull();
  });

  it('names none while the final is still to be played, when two rows call themselves the final, or for another league', () => {
    const toCome = { ...final, status: 'scheduled' as const };
    expect(champion([...semifinals, toCome])).toBeNull();
    expect(champion([...semifinals, final, superRegional('davis', 'lassen', 1, 0, 'Championship Final')])).toBeNull();
    expect(unbracketedChampion('MCAL tournament', 'mcal', [...semifinals, final], null)).toBeNull();
  });
});
