/**
 * The college rankings' reader (src/store/college/rankings.ts): the committed file in field hockey's build, and nothing in
 * another sport's. What the file holds is tests/data/college-rankings-file.test.ts.
 */

import { afterEach, describe, expect, it, vi } from 'vitest';

import { getCollegeRankings, readCollegeRankings } from '../../../src/store/college/rankings';
import { REPO } from '../../support/helpers';

afterEach(() => vi.unstubAllEnvs());

describe('the college rankings', () => {
  it('are the committed file’s, read once', () => {
    const rankings = getCollegeRankings();
    expect(rankings).toEqual(readCollegeRankings(REPO));
    expect(getCollegeRankings()).toBe(rankings);
  });

  it.each(['volleyball', 'soccer'])('are none in %s’s build', (sport) => {
    vi.stubEnv('SCVAL_SPORT', sport);
    expect(getCollegeRankings()).toBeNull();
  });
});
