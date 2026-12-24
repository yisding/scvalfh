/**
 * A person's own pages (src/ingest/player-registry/build/recruiting-pages.ts): filed under her id, and never a row's.
 */

import { describe, expect, it } from 'vitest';

import { NO_IDENTITY, build, named, row } from '../../../support/registry-rows';

describe('recruiting pages', () => {
  it("a person's recruiting pages speak for her latest stint, in their own sport where she has one", () => {
    const first = build([
      row({ name: 'Ada Ng', careerIds: ['c1'], season: '25-26', obs: { grade: 10 } }),
      row({ name: 'Ada Ng', careerIds: ['c1'], sport: 'soccer', level: 'jv' }),
      row({ name: 'Ada Ng', careerIds: ['c1'] }),
    ]);
    const id = first.players[0].id;
    const again = build(
      [row({ name: 'Ada Ng', careerIds: ['c1'], season: '25-26', obs: { grade: 10 } }), row({ name: 'Ada Ng', careerIds: ['c1'], sport: 'soccer', level: 'jv' }), row({ name: 'Ada Ng', careerIds: ['c1'] })],
      {
        previous: first,
        accounts: [
          {
            playerId: id,
            accounts: [
              { platform: 'hudl', url: 'https://www.hudl.com/profile/1', sports: ['soccer'], classOf: 2028 },
              { platform: 'ncsa', url: 'https://www.ncsasports.org/x', sports: ['lacrosse'], classOf: 2029 },
            ],
          },
        ],
      },
    );
    const [p] = again.players;
    expect(p.id).toBe(id);
    const where = (url: string) => p.stints.filter((s) => s.observations.some((o) => o.url === url)).map((s) => `${s.season} ${s.sport} ${s.level}`);
    expect(where('https://www.hudl.com/profile/1')).toEqual(['26-27 soccer jv']);
    // No stint in its sport: the latest season's varsity one.
    expect(where('https://www.ncsasports.org/x')).toEqual(['26-27 field-hockey varsity']);
    expect(p.classOfConflicts.map((c) => `${c.classOf} ${c.src}`)).toEqual(['2029 profile']);
    // A page is added afresh every build, never carried twice.
    const third = build([row({ name: 'Ada Ng', careerIds: ['c1'], season: '25-26', obs: { grade: 10 } })], { previous: again, accounts: [] });
    expect(third.players[0].stints.flatMap((s) => s.observations).some((o) => o.src === 'profile')).toBe(false);
  });

  it('when a join is undone, the pages filed under the id it gave back go with that person', () => {
    const rows = [row({ name: 'Gabrielle Moll', careerIds: ['c1'], obs: { grade: 11 } }), row({ name: 'Gabby Moll', season: '25-26', observations: [{ src: 'all-league', name: 'Gabby Moll', grade: 10, award: 'firstTeam' }] })];
    const apart = build(rows);
    const gabby = named(apart, 'Gabby Moll')[0].id;
    const joined = build(rows, { previous: apart, identity: { ...NO_IDENTITY, sameAs: [{ sport: 'field-hockey', team: 'alpha', name: 'Gabby Moll', careerId: 'c1', basis: 'one' }] } });
    expect(joined.players).toHaveLength(1);
    const split = build(rows, {
      previous: joined,
      accounts: [{ playerId: gabby, accounts: [{ platform: 'ncsa', url: 'https://www.ncsasports.org/g', sports: ['field-hockey'], classOf: 2030 }] }],
    });
    expect(split.players).toHaveLength(2);
    const holder = split.players.find((p) => p.stints.some((st) => st.observations.some((o) => o.url === 'https://www.ncsasports.org/g')));
    expect(holder?.id).toBe(gabby);
  });

  it('a page is never kept on a stint no source lists any more', () => {
    const first = build([row({ name: 'Ada Ng', careerIds: ['c1'] }), row({ name: 'Bo Li', careerIds: ['c2'] })]);
    const ada = named(first, 'Ada Ng')[0].id;
    const page = { platform: 'hudl', url: 'https://www.hudl.com/profile/9', sports: ['field-hockey'], classOf: 2028 };
    const second = build([row({ name: 'Ada Ng', careerIds: ['c1'] }), row({ name: 'Bo Li', careerIds: ['c2'] })], { previous: first, accounts: [{ playerId: ada, accounts: [page] }] });
    // Ada's row leaves the roster, and her page leaves the file: nothing of it stays on her gone stint.
    const third = build([row({ name: 'Bo Li', careerIds: ['c2'] })], { previous: second, accounts: [] });
    const gone = third.players.find((p) => p.id === ada)!;
    expect(gone.stints.every((st) => st.gone)).toBe(true);
    expect(gone.stints.flatMap((st) => st.observations).some((o) => o.src === 'profile')).toBe(false);
  });

  it('pages filed under an id the registry never gave are refused', () => {
    const first = build([row({ name: 'Ada Ng', careerIds: ['c1'] })]);
    expect(() => build([row({ name: 'Ada Ng', careerIds: ['c1'] })], { previous: first, accounts: [{ playerId: 'p0000000000', accounts: [] }] })).toThrow(/no player of the registry/);
  });
});
