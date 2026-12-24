/** src/site/words/status-label.ts: a playoff status label cut into its chip text and its tail. */

import { describe, expect, it } from 'vitest';

import { splitStatusLabel } from '../../../src/site/words/status-label';

describe('splitStatusLabel', () => {
  it('splits a status label into the chip head and the " — " tail', () => {
    expect(splitStatusLabel('Automatic qualifier')).toEqual({ head: 'Automatic qualifier', tail: null });
    expect(splitStatusLabel('Play-in game Oct 30 — a coin flip decides it')).toEqual({
      head: 'Play-in game Oct 30',
      tail: 'a coin flip decides it',
    });
    expect(splitStatusLabel('A — b — c')).toEqual({ head: 'A', tail: 'b — c' });
  });
});
