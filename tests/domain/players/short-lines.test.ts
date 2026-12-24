/**
 * src/domain/players/short-lines.ts rosterPlayerOf: which roster player a stats sheet's short form ("A. Smith") names,
 * so a box-score or season line the stats run could not join shows the roster's name.
 */
import { describe, expect, it } from 'vitest';

import { rosterPlayerOf } from '../../../src/domain/players/short-lines';

const p = (fullName: string, jersey: string | null, listedAs: string | null = null) => ({ fullName, jersey, listedAs });
const name = (line: string, jersey: string | null, roster: ReturnType<typeof p>[]) => rosterPlayerOf({ name: line, jersey }, roster)?.fullName ?? null;

describe('rosterPlayerOf', () => {
  const roster = [p('Maryjane Meza', '2', 'MJ Meza'), p('Mikah Tillmon', '5'), p('Mesihas Julian-Tillmon', '3'), p('Michael Pereira Jr.', '13'), p('Ava Kinslee', '8'), p('Sophia Li', null)];

  it('the one player with that initial and last name, on the same number', () => {
    expect(name('M. Meza', '2', roster)).toBe('Maryjane Meza');
    expect(name('M. Tillmon', '5', roster)).toBe('Mikah Tillmon');
    expect(name('M. Julian-Tillmon', '3', roster)).toBe('Mesihas Julian-Tillmon');
    expect(name('M. Pereira Jr.', '13', roster)).toBe('Michael Pereira Jr.');
    // A number on one side only does not rule the player out.
    expect(name('S. Li', '18', roster)).toBe('Sophia Li');
    expect(name('M. Meza', null, roster)).toBe('Maryjane Meza');
  });

  it('nobody, when the number, the initial or the whole last name differs, or the line is not a short form', () => {
    expect(name('M. Meza', '7', roster)).toBeNull();
    expect(name('K. Meza', '2', roster)).toBeNull();
    expect(name('A. Lee', '8', roster)).toBeNull();
    expect(name('Maryjane Meza', '2', roster)).toBeNull();
  });

  it('the one player on its number, when the last name is a letter from theirs and the initial is theirs', () => {
    const squad = [p('Nora Whitfield', '4'), p('Nina Whitfeld-Ray', '6'), p('Tess Lunde', '9'), p('Olga Lunde', '9'), p('Ida Moss', '12')];
    expect(name('N. Whitfeld', '4', squad)).toBe('Nora Whitfield');
    expect(name('N. Whitfields', '4', squad)).toBe('Nora Whitfield');
    expect(name('N. Whitfeld', null, squad), 'no number').toBeNull();
    expect(name('N. Whitfeld', '7', squad), 'nobody’s number').toBeNull();
    expect(name('K. Whitfeld', '4', squad), 'another initial').toBeNull();
    expect(name('N. Whitfelds', '4', squad), 'two letters').toBeNull();
    expect(name('T. Lundy', '9', squad), 'two players on the number').toBeNull();
    expect(name('I. Mossi', '12', squad), 'a short name a letter from many').toBeNull();
  });

  it('nobody, when two players answer to it', () => {
    expect(name('S. Li', null, [p('Sophia Li', null), p('Sara Li', null)])).toBeNull();
    expect(name('S. Li', '4', [p('Sophia Li', '4'), p('Sara Li', '9')])).toBe('Sophia Li');
  });
});
