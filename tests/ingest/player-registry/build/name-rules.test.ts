/**
 * What two spellings may be read as (src/ingest/player-registry/build/name-rules.ts): one name, one person, or nothing.
 */

import { describe, expect, it } from 'vitest';

import { isShortFor, isShortName, namesCompatible } from '../../../../src/ingest/player-registry/build/name-rules';
import { nameKey } from '../../../../src/domain/names/name-compare';

describe('name rules', () => {
  it('nameKey folds case, accents, spaces and punctuation', () => {
    expect(nameKey("Zoë  O'Brien-Smith")).toBe('zoeobriensmith');
    expect(nameKey('OLIVIA VAN DE BRAAK')).toBe(nameKey('Olivia Van de Braak'));
    expect(nameKey('Téa Hunnius')).toBe(nameKey('Tea Hunnius'));
  });

  it('a stat sheet short name is not a name', () => {
    expect(isShortName('S. Lewis')).toBe(true);
    expect(isShortName('Storey Lewis')).toBe(false);
    expect(isShortName('AJ Lewis')).toBe(false);
    for (const initials of ['A.J. Lewis', 'A. J. Lewis', 'A.J Lewis']) expect(isShortName(initials), initials).toBe(false);
  });

  it('a short name could be a full one of the same initial and last name', () => {
    const hers = [['S. Lewis', 'Storey Lewis'], ['S.Lewis', 'Storey Lewis'], ['S. Lewis', 'Storey Ann Lewis'], ['S. Lewis-Reed', 'Storey Lewis'], ['S. Lewis', 'Storey Lewis Reed'], ['S. Lewes', 'Storey Lewis'], ['S. L', 'Storey Lewis'], ['É. Lewis', 'Eva Lewis'], ['A. Lewis', 'A.J. Lewis']];
    const other = [['R. Lewis', 'Storey Lewis'], ['S. Reed', 'Storey Lewis'], ['S. Storey', 'Storey Lewis'], ['S. Lewis', 'S. Lewis'], ['S. Lee', 'Storey Liu']];
    for (const [short, full] of hers) expect(isShortFor(short, full), `${short} / ${full}`).toBe(true);
    for (const [short, full] of other) expect(isShortFor(short, full), `${short} / ${full}`).toBe(false);
  });

  it('namesCompatible tells a respelling from another person', () => {
    const same = [['Cammie Pearce', 'Cameron Pearce'], ['Kate Keenan', 'Kate Kennan 12'], ['Sienna Steele', 'Sienna Steele (GK) 10'], ['Téa Hunnius', 'Tea Hunnius'], ['Savannah Wiedeck', 'Savannah Weideck'], ['Izzy Adams', 'Isabelle Adams'], ['Lupita Cervantes', '𝐿𝓊𝓅𝒾𝓉𝒶 Cervantes']];
    same.push(['Piper M', 'Piper MacMahon'], ['Colby K.', 'Colby Kim'], ['Alissa B', 'Alissa Bohling Lizarraga'], ['Ana Maria L', 'Ana Maria Lopez']);
    same.push(['Nora Huyhn', 'Nora Huynh']);
    const other = [['Nora Hyunh', 'Nora Hnuyh'], ['Andrew Duong', 'Nicolas Finuliar'], ['Ayelet Ron', 'Annika Mody'], ['Lupita Cervantes', 'Zoe Blue'], ['Piper M', 'Piper Smith'], ['Piper M', 'Paula MacMahon'], ['Piper M', 'Mia Piper']];
    other.push(['Ana Maria L', 'Ana Lopez'], ['Ana L', 'Ana Maria Lopez']);
    for (const [a, b] of same) expect(namesCompatible(a, b), `${a} / ${b}`).toBe(true);
    for (const [a, b] of other) expect(namesCompatible(a, b), `${a} / ${b}`).toBe(false);
  });

  it('namesCompatible is not fooled by short last names or a last name that is the other\'s first', () => {
    const other = [['Emma Lee', 'Emma Liu'], ['Andrew Do', 'Andrew Ha'], ['James Taylor', 'Taylor Swift'], ['Olivia Van de Braak', 'Kim De'], ['李明', '王芳']];
    const same = [['Katie Keenan', 'Kate Kennan'], ['Olivia Van De Braak', 'Olivia Braak'], ['李明', '李明']];
    for (const [a, b] of other) expect(namesCompatible(a, b), `${a} / ${b}`).toBe(false);
    for (const [a, b] of same) expect(namesCompatible(a, b), `${a} / ${b}`).toBe(true);
    expect(isShortName('S.Lewis')).toBe(true);
  });
});
