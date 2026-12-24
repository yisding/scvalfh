/**
 * Records filed by person, keyed to the registry as it now is (src/ingest/player-registry/registry-rekey.ts).
 */

import { describe, expect, it } from 'vitest';

import type { PlayersFile } from '../../../src/ingest/player-registry/registry-schema';
import {
  mergeClubPersonRecords,
  settleClubPersonRecords,
} from '../../../src/ingest/player-registry/rekey-club-people';
import { rekeyPeople, rekeyRecords } from '../../../src/ingest/player-registry/registry-rekey';

describe('what is filed by person', () => {
  it('a record that only names a person follows her id and official name, and one that names nobody is refused', () => {
    const file = { players: [{ id: 'p00000000a1', formerIds: ['p00000000b2'], name: 'Ada Ng', names: ['Ada Ng'], stints: [] }] } as unknown as PlayersFile;
    const ruledOut = { playerId: 'p00000000b2', name: 'Ada N.', rosterName: 'Adeline Ng', url: 'https://a.test/roster', basis: 'Two people.' };
    expect(rekeyPeople([ruledOut], file, 'test')).toEqual([{ ...ruledOut, playerId: 'p00000000a1', name: 'Ada Ng' }]);
    expect(() => rekeyPeople([{ ...ruledOut, playerId: 'p00000000c3' }], file, 'test')).toThrow(/is no player of the registry/);
  });

  it('a record whose id stayed with a teammate when a wrong join was undone follows its name, and a corrected name its id', () => {
    const player = (id: string, name: string, team: string, names = [name]) => ({ id, formerIds: [], name, names, stints: [{ team }] });
    const tie = { playerId: 'p00000000a1', name: 'Ada Ng', club: 'c', sources: [{ url: 'https://a.test' }] };
    const after = (...players: ReturnType<typeof player>[]) => rekeyRecords([tie], { players } as unknown as PlayersFile, 'test', (r) => r.club).map((r) => [r.playerId, r.name]);
    // Bea was listed as Ada and joined to her; the id is Bea's now, and Ada has her own.
    expect(after(player('p00000000a1', 'Bea Ruiz', 'home'), player('p00000000b2', 'Ada Ng', 'home'))).toEqual([['p00000000b2', 'Ada Ng']]);
    // Her name was corrected, to another form or altogether: nobody else on her team has the old one.
    expect(after(player('p00000000a1', 'Adaline Ng', 'home'), player('p00000000b2', 'Ada Ng', 'home'))).toEqual([['p00000000a1', 'Adaline Ng']]);
    expect(after(player('p00000000a1', 'Ada Ruiz', 'home'), player('p00000000b2', 'Ada Ng', 'away'))).toEqual([['p00000000a1', 'Ada Ruiz']]);
    expect(after(player('p00000000a1', 'Ada Ruiz', 'home', ['Ada Ruiz', 'Ada Ng']), player('p00000000b2', 'Ada Ng', 'home'))).toEqual([['p00000000a1', 'Ada Ruiz']]);
    // Two teammates have it: no telling which, so the id stands.
    expect(after(player('p00000000a1', 'Bea Ruiz', 'home'), player('p00000000b2', 'Ada Ng', 'home'), player('p00000000c3', 'Ada Ng', 'home'))).toEqual([['p00000000a1', 'Bea Ruiz']]);
  });

  it('two commitments that become one person\'s are folded only when they agree, and otherwise both reach the check', () => {
    const file = { players: [{ id: 'p00000000a1', formerIds: ['p00000000b2'], name: 'Ada Ng', names: ['Ada Ng'], stints: [] }] } as unknown as PlayersFile;
    const commit = (playerId: string, college: string, url: string) => ({ playerId, name: 'x', college, sport: 'soccer', sources: [{ url }] });
    const key = (r: { college: string; sport: string }) => `${r.college} ${r.sport}`;
    const agree = rekeyRecords([commit('p00000000a1', 'ithaca', 'https://a.test'), commit('p00000000b2', 'ithaca', 'https://b.test')], file, 'test', key);
    expect(agree).toEqual([{ ...commit('p00000000a1', 'ithaca', 'https://a.test'), name: 'Ada Ng', sources: [{ url: 'https://a.test' }, { url: 'https://b.test' }] }]);
    const disagree = rekeyRecords([commit('p00000000a1', 'ithaca', 'https://a.test'), commit('p00000000b2', 'vassar', 'https://b.test')], file, 'test', key);
    expect(disagree.map((r) => [r.playerId, r.college])).toEqual([
      ['p00000000a1', 'ithaca'],
      ['p00000000a1', 'vassar'],
    ]);
  });

  it('two club-person records that become one person\'s keep what each says; what cannot be kept is set aside, never a failed build', () => {
    const club = [{ level: 'club' }];
    const file = {
      players: [
        { id: 'p00000000a1', formerIds: ['p00000000b2'], name: 'Ada Ng', names: ['Ada Ng'], stints: club },
        { id: 'p00000000d4', formerIds: ['p00000000e5'], name: 'Bea Ruiz', names: ['Bea Ruiz'], stints: [{ level: 'varsity' }, { level: 'club' }] },
      ],
    } as unknown as PlayersFile;
    const src = (url: string, statedSchool: string | null) => ({ url, kind: 'hudl' as const, quote: 'q', statedSchool, statedClassYear: 2028, statedClub: 'Alpha VBC' });
    const school = { name: 'Lincoln High School', city: 'San Jose', state: 'CA', team: null };
    const joinOnly = { playerId: 'p00000000a1', name: 'x', school: null, commitment: null, alsoOn: [{ url: 'https://a.test/roster', name: 'Ada Ng' }], confidence: 'high' as const, sources: [src('https://a.test', null)], basis: 'A page names both clubs.' };
    const facts = { playerId: 'p00000000b2', name: 'x', school, commitment: { college: 'UC Davis', url: 'https://b.test' }, confidence: 'high' as const, sources: [src('https://b.test', 'Lincoln High School')], basis: 'Her page names her school.' };
    // Two of one person's: one record with what each says.
    const one = settleClubPersonRecords([joinOnly, facts], [], file);
    expect(one.toMove).toEqual([]);
    expect(one.moved).toEqual([]);
    expect(one.players).toHaveLength(1);
    expect(one.players[0]).toMatchObject({ playerId: 'p00000000a1', name: 'Ada Ng', school, commitment: facts.commitment, alsoOn: joinOnly.alsoOn });
    expect(one.players[0].sources.map((x) => x.url)).toEqual(['https://a.test', 'https://b.test']);
    // Two schools: the first kept, the second set aside.
    const gunn = { ...facts, school: { ...school, name: 'Gunn High School' } };
    const two = settleClubPersonRecords([{ ...facts, playerId: 'p00000000a1' }, gunn], [], file);
    expect(two.players.map((r) => r.school?.name)).toEqual(['Lincoln High School']);
    expect(two.toMove.map((r) => [r.playerId, r.school?.name])).toEqual([['p00000000a1', 'Gunn High School']]);
    expect(two.moved.join('\n')).toMatch(/disagree/);
    // The second's joins are her identity, not a disputed fact: they stay on the kept record the next build reads.
    const joined = settleClubPersonRecords([{ ...facts, playerId: 'p00000000a1' }, { ...gunn, alsoOn: joinOnly.alsoOn }], [], file);
    expect(joined.players).toHaveLength(1);
    expect(joined.players[0]).toMatchObject({ school, alsoOn: joinOnly.alsoOn });
    expect(joined.toMove.map((r) => r.school?.name)).toEqual(['Gunn High School']);
    expect(settleClubPersonRecords(joined.players, joined.toMove, file)).toEqual({ ...joined, moved: [] });
    // A school player's now (a club tie took her rows): set aside under his id, with all it holds; kept there on the next build.
    const taken = settleClubPersonRecords([joinOnly, { ...facts, playerId: 'p00000000e5' }], [], file);
    expect(taken.players.map((r) => r.playerId)).toEqual(['p00000000a1']);
    expect(taken.toMove).toEqual([{ ...facts, playerId: 'p00000000d4', name: 'Bea Ruiz' }]);
    expect(taken.moved.join('\n')).toMatch(/school player's now.*UC Davis.*https:\/\/b\.test/);
    expect(settleClubPersonRecords(taken.players, taken.toMove, file)).toEqual({ ...taken, moved: [] });
    // The merge itself: null for two that disagree.
    expect(mergeClubPersonRecords({ ...facts, playerId: 'p00000000a1' }, gunn)).toBeNull();
  });
});
