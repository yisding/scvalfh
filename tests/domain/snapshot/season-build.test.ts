/**
 * The season's window and each league's (src/domain/snapshot/season-build.ts): the first and last games that have a
 * day. MaxPreps stores a row whose date is not set at Jan 1, 1900, with `isDateTba`, and such a row sets no window.
 */

import { describe, expect, it } from 'vitest';

import { leagueWindowOf, seasonWindowOf } from '../../../src/domain/snapshot/season-build';
import type { Game } from '../../../src/model/game';
import { game } from '../../support/game-builder';

describe('the season’s windows', () => {
  const first = game({ home: 'cupertino', away: 'los-gatos', date: '2026-09-01', league: false });
  const last = game({ home: 'los-gatos', away: 'cupertino', date: '2026-10-20' });
  /** A row MaxPreps has no date for, stored at a stand-in one. */
  const undated = (at: string): Game => ({ ...game({ home: 'cupertino', away: 'los-gatos' }), dateLocal: `${at}T16:30:00`, dateKey: at, isDateTba: true });

  it('run over the games that have a day, never one whose date is not set', () => {
    const dated = [first, last];
    const windows = (games: Game[]) => [seasonWindowOf(games), leagueWindowOf(games, 'scval')];
    expect(windows(dated)[0]).toEqual({ firstGame: first.dateLocal, lastGame: last.dateLocal, lastLeagueGame: last.dateLocal });
    expect(windows([undated('1900-01-01'), ...dated, undated('2100-01-01')])).toEqual(windows(dated));
    expect(seasonWindowOf([undated('1900-01-01')])).toEqual({ firstGame: null, lastGame: null, lastLeagueGame: null });
  });
});
