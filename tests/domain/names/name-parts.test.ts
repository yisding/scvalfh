/**
 * The site's own name for each player, part by part (the owner's words, 2026-12-14): "we are supposed to have our own
 * authoritative name for each player independent from any source. Ideally we break it down into each part of the name
 * including any nicknames"; "Use the format First MiddleIfAny (Nickname) Last", then "use quotes not parentheses
 * across the board for nicknames"; "If there are multiple nicknames for someone display the one that is used by the
 * most sources"; "unify the logic across the board so that names show up consistently everywhere"; "don't show
 * misspellings in the roster but make sure they're tracked".
 *
 *   - src/domain/names/name-parts.ts reads first, middle, last and nickname off the official spelling: the last name a
 *     source gives apart, a nickname in parentheses or quotes taken out, the nickname the most sources use, never a
 *     misspelling; a person's parts win;
 *   - src/domain/names/nickname-quotes.ts writes a nickname a name no registry row stands behind carries in quotes;
 *   - the registry, the committed rosters, the team page and the player-name lookup every other page uses
 *     (shownNameOf) agree on the name.
 */

import { readFileSync } from 'node:fs';
import { join } from 'node:path';

import { describe, expect, it } from 'vitest';

import { buildRosterView } from '../../../src/site/features/teams/roster-view';
import { nicknameInQuotes } from '../../../src/domain/names/nickname-quotes';
import { namesWithParts, nicknameIn, plainName, settleNameParts, shownName, type PartsSpelling } from '../../../src/domain/names/name-parts';
import { getEnrichedTeamRoster, shownNameOf } from '../../../src/store/players/rosters';
import { shownByName } from '../../../src/domain/players/roster-row';
import { PlayersFileSchema } from '../../../src/ingest/player-registry/registry-schema';

const seen = (name: string, ...srcs: string[]): PartsSpelling[] => srcs.map((src) => ({ name, src, season: '26-27' }));

describe('nicknameInQuotes', () => {
  it('writes a nickname in parentheses or curly quotes in straight quotes', () => {
    expect(nicknameInQuotes('Elizabeth (Ellie) Suarez')).toBe('Elizabeth "Ellie" Suarez');
    expect(nicknameInQuotes('Sophie (Mai Lam) Vu')).toBe('Sophie "Mai Lam" Vu');
    expect(nicknameInQuotes('Yufei(Fiona) Wu')).toBe('Yufei "Fiona" Wu');
    expect(nicknameInQuotes('Amelia “Mimi” Scatena')).toBe('Amelia "Mimi" Scatena');
    expect(nicknameInQuotes('Katherine "Kate" Barsily')).toBe('Katherine "Kate" Barsily');
    expect(nicknameInQuotes('YuEn   (Aries)  Ng')).toBe('YuEn "Aries" Ng');
  });

  it('leaves parentheses that hold no nickname as typed', () => {
    expect(nicknameInQuotes('Ava Bella (ah-Va) Spencer')).toBe('Ava Bella (ah-Va) Spencer');
    expect(nicknameInQuotes('Audrey Pin (Gamecho)')).toBe('Audrey Pin (Gamecho)');
    expect(nicknameInQuotes('Erika Toledano (GK)')).toBe('Erika Toledano (GK)');
  });
});

describe('settleNameParts', () => {
  it('reads first, middle and last off the official spelling', () => {
    expect(settleNameParts('Ranvijay Abhimanyu Sinha', [], [])).toEqual({ first: 'Ranvijay', middle: 'Abhimanyu', last: 'Sinha', nickname: null });
    expect(settleNameParts('Kai', [], [])).toEqual({ first: 'Kai', middle: null, last: null, nickname: null });
  });

  it('takes a last name of two words from a source that gives it apart, else the particles before the last word', () => {
    const mejia = [{ name: 'Ximena Mejia Palacios', src: 'maxpreps-roster', season: '26-27', lastName: 'Mejia Palacios' }];
    expect(settleNameParts('Ximena Mejia Palacios', mejia, [])).toMatchObject({ first: 'Ximena', middle: null, last: 'Mejia Palacios' });
    expect(settleNameParts('Ximena Mejia Palacios', [], [])).toMatchObject({ middle: 'Mejia', last: 'Palacios' });
    expect(settleNameParts('Eliana De La Rosa', [], [])).toMatchObject({ first: 'Eliana', middle: null, last: 'De La Rosa' });
  });

  it('takes a nickname the spelling carries out of the name, and leaves out an aside that is no nickname', () => {
    expect(settleNameParts('Elizabeth (Ellie) Suarez', [], [])).toEqual({ first: 'Elizabeth', middle: null, last: 'Suarez', nickname: 'Ellie' });
    expect(settleNameParts('Katherine "Kate" Barsily', [], [])).toMatchObject({ first: 'Katherine', last: 'Barsily', nickname: 'Kate' });
    expect(settleNameParts('Ava Bella (ah-Va) Spencer', [], [])).toEqual({ first: 'Ava', middle: 'Bella', last: 'Spencer', nickname: null });
  });

  it('takes the nickname a nickname spelling adds', () => {
    const sam = settleNameParts('Samantha Alvarado-Castillo', seen('Sam Alvarado-Castillo', 'maxpreps-roster'), [{ name: 'Sam Alvarado-Castillo', kind: 'nickname' }]);
    expect(sam).toEqual({ first: 'Samantha', middle: null, last: 'Alvarado-Castillo', nickname: 'Sam' });
    expect(shownName(sam)).toBe('Samantha "Sam" Alvarado-Castillo');
    expect(plainName(sam)).toBe('Samantha Alvarado-Castillo');
    const ranvi = settleNameParts('Ranvijay Abhimanyu Sinha', [], [{ name: 'Ranvi Sinha', kind: 'nickname' }]);
    expect(shownName(ranvi)).toBe('Ranvijay Abhimanyu "Ranvi" Sinha');
    expect(nicknameIn(['Giuliana'], ['Borello'], 'Giuliana GiGi Borello')).toBe('GiGi');
    expect(nicknameIn(['Seraphima'], ['Jenssen'], 'Seraphima (Phima) Jenssen')).toBe('Phima');
  });

  it('shows the nickname the most sources use; on a tie, the first', () => {
    const aliases = [
      { name: 'Maggie Brown', kind: 'nickname' },
      { name: 'Maisy Brown', kind: 'nickname' },
    ];
    const more = [...seen('Maggie Brown', 'school-site'), ...seen('Maisy Brown', 'maxpreps-roster', 'school-roster')];
    expect(settleNameParts('Margaret Brown', more, aliases).nickname).toBe('Maisy');
    const tie = [...seen('Maggie Brown', 'school-site'), ...seen('Maisy Brown', 'maxpreps-roster')];
    expect(settleNameParts('Margaret Brown', tie, aliases).nickname).toBe('Maggie');
    // MaxPreps' roster and its stats are one source, as the official name's rule counts them: still a tie.
    const maxpreps = [...seen('Maggie Brown', 'school-site'), ...seen('Maisy Brown', 'maxpreps-roster', 'maxpreps-stats')];
    expect(settleNameParts('Margaret Brown', maxpreps, aliases).nickname).toBe('Maggie');
  });

  it('never takes a misspelling, a short form or a note for a nickname', () => {
    expect(settleNameParts('Catherine Lee', [], [{ name: 'Cathrine Lee', kind: 'spelling' }]).nickname).toBeNull();
    expect(settleNameParts('Catherine Lee', [], [{ name: 'Cat Lee', kind: 'short-form' }]).nickname).toBeNull();
    expect(nicknameIn(['Maddie'], ['Miner'], 'Maddy Miner')).toBeNull();
    // An extra given name beside a short-form first name is a nickname still: only a form of the first name is not.
    expect(nicknameIn(['Cali'], ['Smith'], 'Cali Jane Smith')).toBe('Jane');
    expect(nicknameIn(['Izzy'], ['Adams'], 'Izzy Adams (slug isabelle_adams3)')).toBeNull();
    expect(nicknameIn(['Samantha'], ['Lowry'], 'Sam Jones')).toBeNull();
  });

  it("takes a person's parts whole", () => {
    expect(settleNameParts('Mary Kate Smith', [], [], { first: 'Mary Kate', last: 'Smith', nickname: 'MK' })).toEqual({
      first: 'Mary Kate',
      middle: null,
      last: 'Smith',
      nickname: 'MK',
    });
  });
});

describe('namesWithParts', () => {
  it('keeps the spelling the source typed as an alias where the name is not it', () => {
    const parts = settleNameParts('Elizabeth (Ellie) Suarez', [], []);
    expect(namesWithParts('Elizabeth (Ellie) Suarez', [{ name: 'Elizabeth Suarez', kind: 'short-form' }], parts)).toEqual({
      name: 'Elizabeth Suarez',
      names: ['Elizabeth Suarez', 'Elizabeth (Ellie) Suarez'],
      aliases: [{ name: 'Elizabeth (Ellie) Suarez', kind: 'nickname' }],
    });
    const plain = settleNameParts('Grace Turner', [], []);
    expect(namesWithParts('Grace Turner', [{ name: 'Grace Tuner', kind: 'spelling' }], plain).names).toEqual(['Grace Turner', 'Grace Tuner']);
  });
});

describe('the committed registry and rosters', () => {
  const registry = PlayersFileSchema.parse(JSON.parse(readFileSync(join(__dirname, '..', '..', '..', 'data', 'players.json'), 'utf8')));

  it('give every player her name in parts, her name the parts without the nickname, and keep the spelling typed', () => {
    for (const p of registry.players) {
      expect(plainName(p.nameParts), p.id).toBe(p.name);
      expect(p.name, p.id).not.toMatch(/[()"“”]/);
    }
    // The spelling a source typed her nickname into is still one of her names.
    const ellie = registry.players.find((p) => p.name === 'Elizabeth Suarez' && p.nameParts.nickname === 'Ellie');
    expect(ellie?.aliases).toContainEqual({ name: 'Elizabeth (Ellie) Suarez', kind: 'nickname' });
  });

  it('show a nickname the same on the roster and through shownNameOf, in quotes', () => {
    const team = getEnrichedTeamRoster('valley-christian');
    const gigi = team?.players.find((p) => p.fullName === 'Giuliana Borello');
    expect(gigi?.shownName).toBe('Giuliana "GiGi" Borello');
    expect(shownNameOf('Giuliana Borello', 'valley-christian')).toBe('Giuliana "GiGi" Borello');
    const view = buildRosterView('valley-christian');
    expect(view?.rows.map((r) => r.name)).toContain('Giuliana "GiGi" Borello');
    expect(view?.rows.map((r) => r.name)).not.toContain('Giuliana Borello');
  });

  it('name a player whose source typed her nickname in by her parts', () => {
    expect(shownNameOf('Nobody Atall', 'valley-christian')).toBe('Nobody Atall');
    // An award's spelling is one a source listed her row under (listedAs): her shown name, on her team.
    expect(shownNameOf('Gigi Colant', 'st-ignatius')).toBe('Gabriella "Gigi" Colant');
    // A spelling two players' rows answer to names neither, even where both rows show one name; one player's two rows are one.
    const S = 'Samantha "Sam" Lee';
    expect([...shownByName([{ name: 'Sam Lee', row: 'p1', shown: S }, { name: 'Sam Lee', row: 'p2', shown: S }])]).toEqual([]);
    expect([...shownByName([{ name: 'Sam Lee', row: 'p1', shown: S }, { name: 'Sam Lee', row: 'p1', shown: S }])]).toEqual([['Sam Lee', S]]);
    expect([...shownByName([{ name: 'Sam Lee', row: 'p1', shown: S }, { name: 'Sam Lee', row: 'p2', shown: 'Sam Lee' }])]).toEqual([]);
    const ellie = getEnrichedTeamRoster('chaminade')?.players.find((p) => p.fullName === 'Elizabeth Suarez');
    expect(ellie?.shownName).toBe('Elizabeth "Ellie" Suarez');
    expect(ellie?.lastName).toBe('Suarez');
  });
});
