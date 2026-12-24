/** The name a JV box-score line is shown under (src/domain/levels/jv-box-names.ts), over built squads. */
import { describe, expect, it } from 'vitest';

import { jvLineNamer } from '../../../src/domain/levels/jv-box-names';

const p = (fullName: string, jersey: string | null, listedAs: string | null = null) => ({ fullName, jersey, listedAs });
const jv = [p('Ana Lima', '4', 'Anna Lima'), p('Bea Ortiz', '5'), p('Cy Park', '6'), p('Cora Park', '16')];
const varsity = [p('Dee Quay', '7'), p('Bea Ortiz-Ruiz', '15', 'Bea Ortiz')];
const nameOf = jvLineNamer([jv, varsity]);

describe('jvLineNamer', () => {
  it('names a line by the roster’s name, from either spelling it lists the player under', () => {
    expect(nameOf({ name: 'Anna Lima', jersey: '4' })).toBe('Ana Lima');
    expect(nameOf({ name: 'Ana Lima', jersey: '44' })).toBe('Ana Lima');
  });

  it('names a short form by the player whose name and number it fits, the JV first and then the varsity', () => {
    expect(nameOf({ name: 'A. Lima', jersey: '4' })).toBe('Ana Lima');
    expect(nameOf({ name: 'C. Park', jersey: '16' })).toBe('Cora Park');
    expect(nameOf({ name: 'D. Quay', jersey: null })).toBe('Dee Quay');
    // The JV squad's player, though a varsity row is listed under the same spelling.
    expect(nameOf({ name: 'Bea Ortiz', jersey: '15' })).toBe('Bea Ortiz');
  });

  it('keeps the name of a line two players answer to, or none', () => {
    expect(nameOf({ name: 'C. Park', jersey: null })).toBe('C. Park');
    expect(nameOf({ name: 'A. Lima', jersey: '40' })).toBe('A. Lima');
    expect(nameOf({ name: 'Eve Roe', jersey: '1' })).toBe('Eve Roe');
    const twins = jvLineNamer([[p('Ana Lima', '4', 'A Lima'), p('Ada Lima', '5', 'A Lima')], [p('Amy Lima', '6', 'A Lima')]]);
    expect(twins({ name: 'A Lima', jersey: '4' })).toBe('A Lima');
  });

  it('never names a line of MaxPreps’ form text, though a row is listed under it, and does name a numbered stand-in a source named', () => {
    const named = jvLineNamer([[p('Ana Lima', '4', 'Player Name'), p('Bea Ortiz', '11', 'Player #11')]]);
    expect(named({ name: 'Player Name', jersey: '4' })).toBe('Player Name');
    expect(named({ name: 'Player #11', jersey: '11' })).toBe('Bea Ortiz');
  });
});
