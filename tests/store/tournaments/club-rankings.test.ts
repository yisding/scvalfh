/**
 * The club rankings' reader (src/store/tournaments/club-rankings.ts, DESIGN §78): the committed file in field hockey's
 * build, and nothing in another sport's. What the file holds is tests/data/club-rankings-file.test.ts.
 */

import { afterEach, describe, expect, it, vi } from 'vitest';

import { getClubRankings, readClubRankings } from '../../../src/store/tournaments/club-rankings';
import { REPO } from '../../support/helpers';

afterEach(() => vi.unstubAllEnvs());

describe('the club rankings', () => {
  it('are the committed file’s, read once', () => {
    const rankings = getClubRankings();
    expect(rankings).toEqual(readClubRankings(REPO));
    expect(getClubRankings()).toBe(rankings);
  });

  it.each(['volleyball', 'soccer'])('are none in %s’s build', (sport) => {
    vi.stubEnv('SCVAL_SPORT', sport);
    expect(getClubRankings()).toBeNull();
  });
});
