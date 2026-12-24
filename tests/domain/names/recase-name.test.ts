/**
 * src/domain/names/confirmed-spellings.ts: an all-caps or all-lowercase name is recased, a cased name is kept apart
 * from a lowercase letter after a hyphen, "O'", "D'" or "Mc", and no committed roster or stats sheet still carries a
 * name to recase.
 */

import { existsSync, readFileSync } from 'node:fs';
import path from 'node:path';

import { describe, expect, it } from 'vitest';

import { NAME_SPELLINGS } from '../../../src/domain/names/confirmed-spellings';
import { recaseName, recaseNameParts } from '../../../src/domain/names/recase-name';
import { REPO } from '../../support/helpers';

describe('recaseName', () => {
  it.each([
    ['PAIGE PIERSON', 'Paige Pierson'],
    ['McKAELA DANZE', 'McKaela Danze'],
    ['P. PIERSON', 'P. Pierson'],
    ['MCDONALD', 'McDonald'],
    ["O'BRIEN-SMITH", "O'Brien-Smith"],
    ["D'ANGELO", "D'Angelo"],
    ['JOSÉ ÑUÑEZ', 'José Ñuñez'],
    ['JOHN SMITH III', 'John Smith III'],
    ['addie dawson', 'Addie Dawson'],
    ['A. dawson', 'A. Dawson'],
    ["mary o'brien-mcdonald", "Mary O'Brien-McDonald"],
    ['Allison Wright-lopez', 'Allison Wright-Lopez'],
    ['Dylan-marie Nicholas', 'Dylan-Marie Nicholas'],
    ['Verenice Villa-de Jesus', 'Verenice Villa-De Jesus'],
    ['L. Oneil-dunne', 'L. Oneil-Dunne'],
    ["Valentina D'angelo", "Valentina D'Angelo"],
    ["Sean O’brien", "Sean O’Brien"],
    ['Lydia Mcdonald', 'Lydia McDonald'],
    ['Mckenna Matson', 'McKenna Matson'],
    ['Harmony Cooks-mcdonald', 'Harmony Cooks-McDonald'],
    ['KATHERINE VU', 'Katherine Vu'],
    ['Jessy DE CASTRO', 'Jessy De Castro'],
    ['MARY JO SMITH', 'Mary Jo Smith'],
    ['AJ SMITH', 'AJ Smith'],
    ['JOHN SMITH II', 'John Smith II'],
  ])('%s → %s', (name, cased) => {
    expect(recaseName(name)).toBe(cased);
  });

  it.each([
    'AJ Smith',
    'TJ',
    'Lillian LE',
    'Olivia Van de Braak',
    'McKenna Lee',
    'Anna van der Berg',
    'Harmony Cooks-Macdonald',
    'Amelia Macias',
    'Mackenzie Nitti',
    'Mc',
    'A.',
    'Q',
  ])(
    'keeps %s',
    (name) => {
      expect(recaseName(name)).toBe(name);
    },
  );
});

describe('NAME_SPELLINGS', () => {
  it('every entry respells the name as MaxPreps has it, and leaves the corrected name alone', () => {
    // The table is the record of each spelling and what it rests on; here only that every entry takes effect and
    // is a fixed point, so a refetch of a respelled row changes nothing.
    expect(NAME_SPELLINGS.length).toBeGreaterThan(0);
    for (const { maxpreps, spelled } of NAME_SPELLINGS) {
      expect(recaseName(maxpreps), maxpreps).toBe(spelled);
      expect(recaseName(spelled), spelled).toBe(spelled);
    }
  });

  it.each([
    ['Olivia Van De Braak', 'Olivia Van de Braak'],
    ['O. Van De Braak', 'O. Van de Braak'],
    ['olivia van de braak', 'Olivia Van de Braak'],
    ['Van De Braak', 'Van de Braak'],
    ['OLIVIA VAN DE BRAAK', 'Olivia Van de Braak'],
  ])('a surname\'s entry respells every form of the name: %s → %s', (name, spelled) => {
    expect(recaseName(name)).toBe(spelled);
  });

  it('respells whole words only', () => {
    expect(recaseName('Ava Van De Braaker')).toBe('Ava Van De Braaker');
    expect(recaseName('Ava Smith-Van De Braak')).toBe('Ava Smith-Van De Braak');
  });

  it('leaves the same first name alone on anyone else', () => {
    expect(recaseName('Gretta Smith')).toBe('Gretta Smith');
    expect(recaseNameParts({ firstName: 'Gretta', lastName: 'Smith', fullName: 'Gretta Smith' })).toEqual({
      firstName: 'Gretta',
      lastName: 'Smith',
      fullName: 'Gretta Smith',
    });
  });

  it('respells the first name of a roster row whose full name matches', () => {
    // An entry whose two sides differ in word count respells a part only when the part is the whole run.
    expect(recaseNameParts({ firstName: 'Ann Katrin', lastName: 'SaynWittgenstein', fullName: 'Ann Katrin SaynWittgenstein' })).toEqual({
      firstName: 'Ann-Katrin',
      lastName: 'Sayn-Wittgenstein',
      fullName: 'Ann-Katrin Sayn-Wittgenstein',
    });
    expect(recaseNameParts({ firstName: 'Gretta', lastName: 'Jungjohann', fullName: 'Gretta Jungjohann' })).toEqual({
      firstName: 'Greta',
      lastName: 'Jungjohann',
      fullName: 'Greta Jungjohann',
    });
    expect(recaseNameParts({ firstName: 'OLIVIA', lastName: 'VAN DE BRAAK', fullName: 'OLIVIA VAN DE BRAAK' })).toEqual({
      firstName: 'Olivia',
      lastName: 'Van de Braak',
      fullName: 'Olivia Van de Braak',
    });
  });

  it('respells a part an entry names, where the two sides differ in word count, on that row only', () => {
    expect(recaseName('Mary Ann Nguyen')).toBe('Mary-An Nguyen');
    expect(recaseName('Mary An Nguyen')).toBe('Mary-An Nguyen');
    expect(recaseNameParts({ firstName: 'Mary Ann', lastName: 'Nguyen', fullName: 'Mary Ann Nguyen' })).toEqual({
      firstName: 'Mary-An',
      lastName: 'Nguyen',
      fullName: 'Mary-An Nguyen',
    });
    // Another Mary Ann keeps her name, and so does a longer name that holds this one.
    expect(recaseNameParts({ firstName: 'Mary Ann', lastName: 'Smith', fullName: 'Mary Ann Smith' })).toEqual({
      firstName: 'Mary Ann',
      lastName: 'Smith',
      fullName: 'Mary Ann Smith',
    });
    expect(recaseName('Mary Ann Nguyen-Tran')).toBe('Mary Ann Nguyen-Tran');
    expect(recaseName('Mary-An Nguyen')).toBe('Mary-An Nguyen');
  });

  it('swaps a first and last name MaxPreps has the other way round, on that row only', () => {
    expect(recaseName('Decker Alina')).toBe('Alina Decker');
    expect(recaseNameParts({ firstName: 'Decker', lastName: 'Alina', fullName: 'Decker Alina' })).toEqual({
      firstName: 'Alina',
      lastName: 'Decker',
      fullName: 'Alina Decker',
    });
    // Anyone else named Decker or Alina keeps her name.
    expect(recaseNameParts({ firstName: 'Alina', lastName: 'Buckelew', fullName: 'Alina Buckelew' })).toEqual({
      firstName: 'Alina',
      lastName: 'Buckelew',
      fullName: 'Alina Buckelew',
    });
    expect(recaseName('Israel Decker')).toBe('Israel Decker');
    // A fixed point: a refetch of the respelled row changes nothing.
    expect(recaseNameParts({ firstName: 'Alina', lastName: 'Decker', fullName: 'Alina Decker' })).toEqual({
      firstName: 'Alina',
      lastName: 'Decker',
      fullName: 'Alina Decker',
    });
  });

  it('respells a last name on one row, keyed to the whole name', () => {
    expect(recaseNameParts({ firstName: 'Victoria', lastName: 'Tuipolotu', fullName: 'Victoria Tuipolotu' })).toEqual({
      firstName: 'Victoria',
      lastName: 'Tuipulotu',
      fullName: 'Victoria Tuipulotu',
    });
    expect(recaseName('Victoria Tuipulotu')).toBe('Victoria Tuipulotu');
    // Anyone else of either spelling keeps hers.
    expect(recaseName('Leinata Tuipolotu')).toBe('Leinata Tuipolotu');
  });

  it('gives a last name MaxPreps has only the initial of, on that row only', () => {
    expect(recaseNameParts({ firstName: 'Jarett', lastName: 'P', fullName: 'Jarett P' })).toEqual({
      firstName: 'Jarrett',
      lastName: 'Poon',
      fullName: 'Jarrett Poon',
    });
    // Another Jarett, or another player with the initial P, keeps his.
    expect(recaseNameParts({ firstName: 'Jarett', lastName: 'Smith', fullName: 'Jarett Smith' }).firstName).toBe('Jarett');
    expect(recaseNameParts({ firstName: 'Sam', lastName: 'P', fullName: 'Sam P' }).lastName).toBe('P');
    // Only the whole name: a longer name that holds it is someone else's.
    expect(recaseNameParts({ firstName: 'Jarett', lastName: 'P Smith', fullName: 'Jarett P Smith' })).toEqual({
      firstName: 'Jarett',
      lastName: 'P Smith',
      fullName: 'Jarett P Smith',
    });
    expect(recaseName('Jarett P Smith')).toBe('Jarett P Smith');
    expect(recaseName('Jarett P')).toBe('Jarrett Poon');
  });

  it('respells a parenthesized middle name on a roster row', () => {
    expect(
      recaseNameParts({ firstName: 'Sophie (mai Lam)', lastName: 'Vu', fullName: 'Sophie (mai Lam) Vu' }),
    ).toEqual({ firstName: 'Sophie (Mai Lam)', lastName: 'Vu', fullName: 'Sophie (Mai Lam) Vu' });
  });

  it('respells a roster row on all three fields', () => {
    expect(recaseNameParts({ firstName: 'Olivia', lastName: 'Van De Braak', fullName: 'Olivia Van De Braak' })).toEqual({
      firstName: 'Olivia',
      lastName: 'Van de Braak',
      fullName: 'Olivia Van de Braak',
    });
  });
});

describe('recaseNameParts', () => {
  it('takes one decision from the full name', () => {
    const parts = (firstName: string, lastName: string) => ({ firstName, lastName, fullName: `${firstName} ${lastName}` });
    expect(recaseNameParts(parts('Anna', 'de la cruz'))).toEqual(parts('Anna', 'de la cruz'));
    expect(recaseNameParts(parts('addie', 'dawson'))).toEqual(parts('Addie', 'Dawson'));
    expect(recaseNameParts(parts('McKAELA', 'DANZE'))).toEqual(parts('McKaela', 'Danze'));
    expect(recaseNameParts(parts('Brooke', 'Pearce-percy'))).toEqual(parts('Brooke', 'Pearce-Percy'));
    // A two-letter word typed in capitals beside a shouted one: the last name's, never the first name's first.
    expect(recaseNameParts(parts('KATHERINE', 'VU'))).toEqual(parts('Katherine', 'Vu'));
    expect(recaseNameParts(parts('Jessy', 'DE CASTRO'))).toEqual(parts('Jessy', 'De Castro'));
    expect(recaseNameParts(parts('AJ', 'SMITH'))).toEqual(parts('AJ', 'Smith'));
    expect(recaseNameParts(parts('Lillian', 'LE'))).toEqual(parts('Lillian', 'LE'));
    // One word with no capital beside a cased name was never cased; several are taken for particles and kept.
    expect(recaseNameParts(parts('abigail', 'Johnson'))).toEqual(parts('Abigail', 'Johnson'));
    expect(recaseNameParts(parts('Addie', 'sanford'))).toEqual(parts('Addie', 'Sanford'));
    expect(recaseNameParts(parts('Olivia', "o'brien"))).toEqual(parts('Olivia', "O'Brien"));
    expect(recaseNameParts(parts('Giada', 'De ranieri'))).toEqual(parts('Giada', 'De ranieri'));
    expect(recaseNameParts({ firstName: null, lastName: null, fullName: 'MIA VEGA' })).toEqual({
      firstName: null,
      lastName: null,
      fullName: 'Mia Vega',
    });
  });
});

describe('a name field that holds no name', () => {
  const row = (firstName: string | null, lastName: string | null) => ({
    firstName,
    lastName,
    fullName: [firstName, lastName].filter(Boolean).join(' '),
  });

  it.each([
    // A student id number uploaded as the first name.
    [row('00000000', 'Smith'), row(null, 'Smith')],
    [row('00000000', 'Mary Smith'), row(null, 'Mary Smith')],
    [row('Greta', 'n/a'), row('Greta', null)],
    [row('Elias', '.'), row('Elias', null)],
  ])('is taken out of the row: %o', (typed, kept) => {
    expect(recaseNameParts(typed)).toEqual(kept);
    // A fixed point: a refetch of the row changes nothing.
    expect(recaseNameParts(kept)).toEqual(kept);
  });

  it.each([
    [row(null, 'Player #11')],
    [row('Player', '#4')],
    [row('Jo', '3')],
    [row('A.', 'Smith')],
  ])('keeps %o', (typed) => {
    expect(recaseNameParts(typed)).toEqual(typed);
  });

  it('no committed roster shows a number for a first name', () => {
    const files = ['field-hockey', 'soccer', 'basketball', 'volleyball'].flatMap((sport) =>
      ['rosters.json', 'jv-rosters.json', 'freshman-rosters.json'].map((f) => path.join(REPO, 'data', sport, f)).filter((f) => existsSync(f)),
    );
    expect(files.length).toBeGreaterThan(8);
    const left = files.flatMap((f) =>
      (JSON.parse(readFileSync(f, 'utf8')) as { teams: { slug: string; players?: { fullName: string }[] }[] }).teams.flatMap((t) =>
        (t.players ?? []).filter((p) => /^\d{4,}\b/.test(p.fullName)).map((p) => `${path.relative(REPO, f)} ${t.slug} (${p.fullName.length})`),
      ),
    );
    expect(left).toEqual([]);
  });
});

describe('committed names', () => {
  it.each(['rosters.json', 'player-stats.json', 'rosters-enrichment.json'])('%s has no name left to recase', (file) => {
    const raw = JSON.parse(readFileSync(path.join(REPO, 'data', 'field-hockey', file), 'utf8')) as {
      teams: { slug: string; players: Record<string, unknown>[] }[];
    };
    const str = (v: unknown) => (typeof v === 'string' ? v : null);
    const shouted = raw.teams.flatMap((t) =>
      t.players.flatMap((p) => {
        const parts = { firstName: str(p.firstName), lastName: str(p.lastName), fullName: str(p.fullName) ?? '' };
        const shortName = str(p.shortName);
        return [
          ...(JSON.stringify(recaseNameParts(parts)) === JSON.stringify(parts) ? [] : [`${t.slug}: ${parts.fullName}`]),
          ...(shortName !== null && recaseName(shortName) !== shortName ? [`${t.slug}: ${shortName}`] : []),
        ];
      }),
    );
    expect(shouted).toEqual([]);
  });

  it('the kept NCVA league rosters have no name left to recase (DESIGN §43.7)', () => {
    const raw = JSON.parse(readFileSync(path.join(REPO, 'data', 'volleyball', 'club-rosters.json'), 'utf8')) as {
      teams: { teamName: string; players: { firstName: string; lastName: string }[] }[];
    };
    const left = raw.teams.flatMap((t) =>
      t.players.flatMap((p) => {
        const cased = recaseNameParts({ firstName: p.firstName, lastName: p.lastName, fullName: `${p.firstName} ${p.lastName}`.trim() });
        return cased.firstName === p.firstName && cased.lastName === p.lastName ? [] : [`${t.teamName}: ${p.firstName} ${p.lastName}`];
      }),
    );
    expect(left).toEqual([]);
    // The copy did hold such names: the rule reached it.
    const names = new Set(raw.teams.flatMap((t) => t.players.map((p) => `${p.firstName} ${p.lastName}`)));
    for (const name of ['Muriel Harris', 'Hannah Wu', 'Katherine Vu']) expect(names.has(name), name).toBe(true);
  });
});
