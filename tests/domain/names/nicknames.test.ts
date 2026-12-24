/**
 * src/domain/names/nicknames.ts `sameGivenForm`: a short form matches its full forms, and two short forms of one name
 * match each other, but two different full names do not match only because they share a short form.
 */

import { describe, expect, it } from 'vitest';

import { sameGivenForm } from '../../../src/domain/names/nicknames';

describe('sameGivenForm', () => {
  it('matches a short form and its full form, both ways', () => {
    expect(sameGivenForm('kate', 'kathleen')).toBe(true);
    expect(sameGivenForm('giselle', 'gigi')).toBe(true);
    expect(sameGivenForm('gabby', 'gabrielle')).toBe(true);
  });

  it('matches two short forms of one full name', () => {
    expect(sameGivenForm('maddie', 'madi')).toBe(true);
  });

  it('does not match two full names through a short form they share', () => {
    expect(sameGivenForm('giselle', 'gabriella')).toBe(false);
    expect(sameGivenForm('kathleen', 'katherine')).toBe(false);
  });
});
