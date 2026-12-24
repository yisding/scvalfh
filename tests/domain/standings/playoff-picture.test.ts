import { describe, expect, it } from 'vitest';

import { pictureNotYetRule, pictureNotYetSentence, playoffPictureReady } from '../../../src/domain/standings/picture';

/**
 * src/domain/standings/picture.ts: a league's table speaks for its postseason once every team has played a league game, or
 * the median team has played two, whichever comes first (owner, 2026-12-15).
 */
describe('playoffPictureReady', () => {
  it('is closed with no teams and before any league game', () => {
    expect(playoffPictureReady([])).toBe(false);
    expect(playoffPictureReady([0, 0, 0, 0])).toBe(false);
  });

  it('opens once every team has played a league game, however few', () => {
    expect(playoffPictureReady([1, 1, 1, 1])).toBe(true);
    expect(playoffPictureReady([1, 3, 2, 1, 1])).toBe(true);
  });

  it('stays closed while a team has played none and the median team fewer than two', () => {
    // The VAL on 2026-12-15: two teams on one game, nine on none.
    expect(playoffPictureReady([1, 1, 0, 0, 0, 0, 0, 0, 0, 0, 0])).toBe(false);
    // Basketball's AAA on 2026-12-15: the median team (9th of 17) has one.
    expect(playoffPictureReady([1, 2, 2, 1, 2, 2, 3, 2, 1, 0, 1, 1, 1, 1, 2, 0, 0])).toBe(false);
    // Soccer's BVAL on 2026-12-15: one division on three games, two on none.
    expect(playoffPictureReady([...Array(16).fill(0), ...Array(10).fill(3)])).toBe(false);
  });

  it('opens once the median team has played two, a team on none notwithstanding', () => {
    // Soccer's PAL on 2026-12-15: two teams on none, the median team on three.
    expect(playoffPictureReady([2, 1, 1, 1, 1, 0, 0, 3, 4, 3, 3, 3, 3, 3, 3, 5])).toBe(true);
    expect(playoffPictureReady([0, 2, 2])).toBe(true);
  });

  it('reads the lower median of an even count: more than half the teams must have played two', () => {
    // Half on two, half on none: the 2nd of 4 has none.
    expect(playoffPictureReady([0, 0, 2, 2])).toBe(false);
    expect(playoffPictureReady([0, 2, 2, 2])).toBe(true);
  });
});

describe('the too-early words', () => {
  it('name the league and the rule', () => {
    expect(pictureNotYetSentence('VAL')).toBe(
      'Too early to project the VAL playoff picture: it appears once every VAL team has played a league game, or most have played two.',
    );
    expect(pictureNotYetRule('SCVAL')).toBe(
      'No projection until every SCVAL team has played a league game, or most have played two.',
    );
  });
});
