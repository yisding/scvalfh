/**
 * A season being rebuilt does not forget who was in it (src/ingest/player-registry/build/remember-gone.ts), and one that is not
 * is carried forward (previous-registry.ts).
 */

import { describe, expect, it } from 'vitest';

import { buildRegistry } from '../../../../src/ingest/player-registry/build/build-registry';
import type { Sighting } from '../../../../src/ingest/player-registry/build/sightings';
import type { Observation, PlayersFile } from '../../../../src/ingest/player-registry/registry-schema';
import { NO_IDENTITY, build, named, row, stat } from '../../../support/registry-rows';

describe('players and stints no source lists now', () => {
  it('a season the build does not read is carried forward as it was', () => {
    const lastYear = build([
      row({ name: 'Tess Ward', careerIds: ['c1'], season: '25-26', obs: { grade: 10, jersey: '8', athleteId: 'old' } }),
      row({ name: 'Uma Hale', careerIds: ['c2'], season: '25-26', obs: { grade: 12 } }),
    ]);
    const thisYear = build([row({ name: 'Tess Ward', careerIds: ['c1'], obs: { grade: 11, jersey: '2', athleteId: 'new' } })], { previous: lastYear });
    expect(thisYear.players).toHaveLength(2);
    const tess = named(thisYear, 'Tess Ward')[0];
    expect(tess.id).toBe(named(lastYear, 'Tess Ward')[0].id);
    expect(tess.stints.map((s) => `${s.season} ${s.jersey}`)).toEqual(['25-26 8', '26-27 2']);
    expect(tess.stints[0]).toEqual(named(lastYear, 'Tess Ward')[0].stints[0]);
    // A graduate no current file lists is still here.
    expect(named(thisYear, 'Uma Hale')[0].stints.map((s) => s.season)).toEqual(['25-26']);
    expect(thisYear.counts.multiSeason).toBe(1);
  });

  it('a season seen live is only topped up from its later files', () => {
    const live = build([row({ name: 'Vera Oh', careerIds: ['c1'], season: '25-26', obs: { grade: 11, jersey: '5' } })]);
    const later = buildRegistry({
      previous: live,
      identity: NO_IDENTITY,
      builtBy: 'test',
      built: [{ sport: 'field-hockey', season: '25-26', sources: ['all-league'] }],
      sightings: [row({ name: 'Vera Oh', season: '25-26', observations: [{ src: 'all-league', name: 'Vera Oh', grade: 11, award: 'firstTeam' }] })],
    });
    expect(later.players).toHaveLength(1);
    expect(later.players[0].stints[0].observations.map((o) => o.src)).toEqual(['maxpreps-roster', 'all-league']);
    // Topping up twice changes nothing.
    const again = buildRegistry({
      previous: later,
      identity: NO_IDENTITY,
      builtBy: 'test',
      built: [{ sport: 'field-hockey', season: '25-26', sources: ['all-league'] }],
      sightings: [row({ name: 'Vera Oh', season: '25-26', observations: [{ src: 'all-league', name: 'Vera Oh', grade: 11, award: 'firstTeam' }] })],
    });
    expect(again).toEqual(later);
    expect(() =>
      buildRegistry({
        previous: live,
        identity: NO_IDENTITY,
        builtBy: 'test',
        built: [{ sport: 'field-hockey', season: '25-26', sources: ['all-league'] }],
        sightings: [row({ name: 'Vera Oh', season: '25-26' })],
      }),
    ).toThrow(/only topped up/);
  });

  it('a player known by name on two teams is carried forward as one, short names and all', () => {
    const rows = [
      row({ name: 'Ann Lee', careerIds: ['c1'] }),
      row({ name: 'Liz Smyth', careerIds: ['c1'], season: '25-26' }),
      row({ name: 'Liz Smyth', careerIds: ['c1'], season: '25-26', team: 'beta' }),
      row({ name: 'Kim Park', careerIds: ['c3'] }),
      row({ name: 'Ann Lee', careerIds: ['c3'], level: 'jv' }),
      stat('A. Lee', 'c3', { team: 'beta' }),
      stat('Nicolas Finuliar', 'c5', { team: 'beta' }),
      row({ name: 'Andrew Duong', careerIds: ['c5'] }),
    ];
    const first = build(rows);
    const carriedOn = buildRegistry({ previous: first, identity: NO_IDENTITY, built: [], sightings: [], builtBy: 'test' });
    expect(carriedOn.players).toEqual(first.players);
    expect(named(first, 'Liz Smyth')).toHaveLength(1);
    expect(named(first, 'Nicolas Finuliar')[0].identifiers).toEqual([{ kind: 'name', sport: 'field-hockey', team: 'beta', name: 'nicolasfinuliar' }]);
  });

  it('a season being rebuilt does not forget a player or a stint no source lists any more', () => {
    const september = build([
      row({ name: 'Ada Stone', careerIds: ['c1'], obs: { grade: 11, jersey: '9' } }),
      row({ name: 'Ada Stone', careerIds: ['c1'], level: 'jv', obs: { grade: 11 } }),
      row({ name: 'Quit Early', careerIds: ['c2'], obs: { grade: 10, jersey: '4' } }),
    ]);
    const november = build([row({ name: 'Ada Stone', careerIds: ['c1'], obs: { grade: 11, jersey: '9' } })], { previous: september });
    expect(november.players).toHaveLength(2);
    expect(named(november, 'Ada Stone')[0].stints.map((s) => `${s.level} ${s.gone ?? false}`)).toEqual(['varsity false', 'jv true']);
    const quit = named(november, 'Quit Early')[0];
    expect(quit).toMatchObject({ id: named(september, 'Quit Early')[0].id, classOf: 2029 });
    expect(quit.stints).toEqual([{ ...named(september, 'Quit Early')[0].stints[0], gone: true }]);
    // Built again, nothing moves; and a row that comes back is read afresh.
    expect(build([row({ name: 'Ada Stone', careerIds: ['c1'], obs: { grade: 11, jersey: '9' } })], { previous: november })).toEqual(november);
    const back = build([row({ name: 'Quit Early', careerIds: ['c2'], obs: { grade: 10, jersey: '14' } })], { previous: november });
    expect(named(back, 'Quit Early')[0].stints.map((s) => `${s.jersey} ${s.gone ?? false}`)).toEqual(['14 false']);
  });

  it('a "Player #N" stand-in a previous build made a player of is not remembered once no source lists it', () => {
    // Gilroy volleyball, 2026-10: two stand-ins once made one registry player, "null Player #12".
    const before = build([
      row({ name: 'Ada Stone', careerIds: ['c1'], obs: { jersey: '9' } }),
      row({ name: 'null Player #12', careerIds: ['c12'], obs: { jersey: '12' } }),
    ]);
    expect(before.players).toHaveLength(2);
    const after = build([row({ name: 'Ada Stone', careerIds: ['c1'], obs: { jersey: '9' } })], { previous: before });
    expect(after.players.map((p) => p.name)).toEqual(['Ada Stone']);
  });

  it('a player whose career id passes to somebody else between builds is kept, under her name', () => {
    const before = build([row({ name: 'Ada Stone', careerIds: ['c1'], obs: { grade: 11, jersey: '9' } })]);
    const after = build([row({ name: 'Bob Jones', careerIds: ['c1'], obs: { grade: 10 } })], { previous: before });
    expect(after.players).toHaveLength(2);
    expect(named(after, 'Ada Stone')[0]).toMatchObject({ id: before.players[0].id, identifiers: [{ kind: 'name', sport: 'field-hockey', team: 'alpha', name: 'adastone' }] });
    expect(named(after, 'Ada Stone')[0].stints).toEqual([{ ...before.players[0].stints[0], gone: true }]);
    expect(named(after, 'Bob Jones')[0].id).not.toBe(before.players[0].id);
    expect(build([row({ name: 'Bob Jones', careerIds: ['c1'], obs: { grade: 10 } })], { previous: after })).toEqual(after);
  });

  it('a player is not still listed because a teammate has the same overlay statement', () => {
    // One page of a school's site gives a whole class its grade: word for word the same statement about each of them.
    const page: Observation = { src: 'enrichment', kind: 'school-site', url: 'https://school.example/roster', grade: 11 };
    const withPage = (name: string, careerId: string) => row({ name, careerIds: [careerId], observations: [{ src: 'maxpreps-roster', name, athleteId: `a-${careerId}` }, page] });
    const before = build([withPage('Ada Stone', 'c1'), withPage('Uma Hale', 'c2')]);
    const [ada] = named(before, 'Ada Stone');
    // Her recruiting pages are filed under her id, which a build must still know.
    const accounts = [{ playerId: ada.id, accounts: [{ platform: 'hudl', url: 'https://www.hudl.com/profile/1', sports: ['field-hockey'], classOf: 2028 }] }];
    const after = build([withPage('Uma Hale', 'c2')], { previous: before, accounts });
    expect(named(after, 'Ada Stone').map((p) => [p.id, p.stints.map((s) => s.gone ?? false)])).toEqual([[ada.id, [true]]]);
    expect(named(after, 'Uma Hale')[0].id).toBe(named(before, 'Uma Hale')[0].id);
    expect(build([withPage('Uma Hale', 'c2')], { previous: after, accounts })).toEqual(after);
  });

  describe('a player only a stat sheet still lists, by her initial', () => {
    const rosterRow = row({ name: 'Ada Stone', careerIds: ['c1'], obs: { grade: 12, jersey: '9' } });
    const statLine = stat('A. Stone', 'c1', {}, { jersey: '9' });
    const allLeague = (over: Partial<Sighting> = {}) => row({ name: 'Ada Stone', season: '25-26', observations: [{ src: 'all-league', name: 'Ada Stone', award: 'firstTeam' }], ...over });
    const seasonsOf = (file: PlayersFile) => file.players.map((p) => [p.name, p.stints.map((s) => `${s.sport} ${s.season}`)]);

    it('is the player of the rows that have only her name, as she was', () => {
      const before = build([rosterRow, statLine, allLeague()]);
      const rows = [statLine, allLeague()];
      const after = build(rows, { previous: before });
      expect(seasonsOf(after)).toEqual([['Ada Stone', ['field-hockey 25-26', 'field-hockey 26-27']]]);
      expect(after.players[0].id).toBe(before.players[0].id);
      expect(build(rows, { previous: after })).toEqual(after);
    });

    it('is that player though another sport still names the career', () => {
      const soccer = { sport: 'soccer' as const };
      const rows = [rosterRow, { ...statLine, ...soccer }, allLeague(soccer)];
      const after = build(rows, { previous: build([...rows, { ...rosterRow, ...soccer }]) });
      expect(seasonsOf(after)).toEqual([['Ada Stone', ['soccer 25-26', 'field-hockey 26-27', 'soccer 26-27']]]);
      expect(build(rows, { previous: after })).toEqual(after);
    });

    it('is not the player her career was last season', () => {
      // A coach typed her over last year's row, so last year's sheet has another name under the career.
      const lastYear = stat('Bea Reed', 'c1', { season: '25-26' }, { grade: 11 });
      const before = build([lastYear, rosterRow, statLine]);
      const after = build([lastYear, statLine], { previous: before });
      expect(after.players.map((p) => [p.id, p.name, p.stints.map((s) => s.season)])).toEqual(before.players.map((p) => [p.id, p.name, p.stints.map((s) => s.season)]));
      expect(build([lastYear, statLine], { previous: after })).toEqual(after);
    });

    it('stays the player a person said she is by that name', () => {
      const volleyball = row({ name: 'Ada Stowe', careerIds: ['c2'], sport: 'volleyball' });
      const identity = { ...NO_IDENTITY, sameAs: [{ sport: 'field-hockey' as const, team: 'alpha', name: 'Ada Stone', careerId: 'c2', basis: 'one player in two sports' }] };
      const before = build([rosterRow, statLine, volleyball], { identity });
      const after = build([statLine, volleyball], { identity, previous: before });
      expect(after.players.map((p) => [p.id, p.names])).toEqual(before.players.map((p) => [p.id, p.names]));
      expect(after.players).toHaveLength(1);
      expect(build([statLine, volleyball], { identity, previous: after })).toEqual(after);
    });

    it('is not the player the career was, when the sheet gives another name', () => {
      const rows = [stat('B. Reed', 'c1'), allLeague()];
      const after = build(rows, { previous: build([rosterRow, allLeague()]) });
      expect(seasonsOf(after)).toEqual(expect.arrayContaining([['B. Reed', ['field-hockey 26-27']], ['Ada Stone', ['field-hockey 25-26']]]));
      expect(after.players).toHaveLength(2);
    });

    it('is never joined to a teammate of the same name', () => {
      const namesake = row({ name: 'Ada Stone', careerIds: ['c2'], obs: { grade: 9, jersey: '4' } });
      const rows = [statLine, namesake];
      const careers = (file: PlayersFile) => file.players.map((p) => [p.name, p.identifiers.map((i) => (i.kind === 'maxpreps-career' ? i.careerId : i.kind))]);
      for (const before of [build([rosterRow, statLine, namesake]), build([rosterRow, statLine])]) {
        const after = build(rows, { previous: before });
        expect(careers(after)).toEqual([['Ada Stone', ['c1']], ['Ada Stone', ['c2']]]);
        expect(after.players[0].id).toBe(before.players[0].id);
        expect(build(rows, { previous: after })).toEqual(after);
      }
    });
  });

  it('a dropped player whom only a name still lists keeps her career, and is found by it at her next school', () => {
    const allLeague = row({ name: 'Ada Stone', season: '25-26', observations: [{ src: 'all-league', name: 'Ada Stone', award: 'firstTeam' }] });
    const at = (team: string) => row({ name: 'Ada Stone', careerIds: ['c1'], team, obs: { grade: 11, athleteId: `a-${team}` } });
    const before = build([at('alpha'), allLeague]);
    const { id, identifiers } = before.players[0];
    // Another row keeps the season being read; nobody lists her on it.
    const teammate = row({ name: 'Uma Hale', careerIds: ['c2'] });
    const dropped = build([teammate, allLeague], { previous: before });
    expect(named(dropped, 'Ada Stone').map((p) => [p.id, p.identifiers])).toEqual([[id, identifiers]]);
    expect(build([teammate, allLeague], { previous: dropped })).toEqual(dropped);
    const moved = build([teammate, allLeague, at('beta')], { previous: dropped });
    const her = named(moved, 'Ada Stone').find((p) => p.id === id);
    expect(her?.stints.map((s) => `${s.season} ${s.team} ${s.gone ?? false}`)).toEqual(['26-27 alpha true', '26-27 beta false']);
  });

  it('a dropped player is not still listed because a teammate under the same career has her stat line', () => {
    // MaxPreps files two players of one team under one career id, and the stat sheet's line gives an initial alone.
    const ada = row({ name: 'Ada Stone', careerIds: ['c1'], obs: { grade: 12, athleteId: 'a1' } });
    const rows = [row({ name: 'Bea Reed', careerIds: ['c1'], obs: { grade: 10, athleteId: 'a2' } }), stat('A. Stone', 'c1')];
    const before = build([ada, ...rows]);
    const [{ id }] = named(before, 'Ada Stone');
    const after = build(rows, { previous: before });
    expect(named(after, 'Ada Stone').map((p) => [p.id, p.stints.map((s) => s.gone ?? false)])).toEqual([[id, [true]]]);
    expect(named(after, 'Bea Reed')[0].id).toBe(named(before, 'Bea Reed')[0].id);
    expect(build(rows, { previous: after })).toEqual(after);
  });

  it('a gone stint is still gone once its season is only carried forward', () => {
    const september = build([row({ name: 'Ada Stone', careerIds: ['c1'] }), row({ name: 'Quit Early', careerIds: ['c2'] })]);
    const november = build([row({ name: 'Ada Stone', careerIds: ['c1'] })], { previous: september });
    const nextYear = build([row({ name: 'Ada Stone', careerIds: ['c1'], season: '27-28' })], { previous: november });
    expect(named(nextYear, 'Quit Early')[0].stints.map((s) => `${s.season} ${s.gone ?? false}`)).toEqual(['26-27 true']);
    expect(named(nextYear, 'Ada Stone')[0].stints.map((s) => `${s.season} ${s.gone ?? false}`)).toEqual(['26-27 false', '27-28 false']);
  });

  it('sameAs reaches a player whose old school has dropped her row: her record goes to the career at the new school', () => {
    // Soledad's roster listed him; then the row was gone, and a namesake of the same class was on Salinas' JV.
    const listed = build([row({ name: 'Bran Medra', careerIds: ['c1'], team: 'beta', obs: { grade: 9, jersey: '20' } })]);
    const moved = [row({ name: 'Bran Medra', careerIds: ['c2'], level: 'jv', obs: { grade: 10, jersey: '10' } })];
    const apart = build(moved, { previous: listed });
    expect(named(apart, 'Bran Medra').map((p) => p.stints.map((s) => `${s.team} ${s.gone ?? false}`))).toEqual([['beta true'], ['alpha false']]);

    const identity = { ...NO_IDENTITY, sameAs: [{ sport: 'field-hockey' as const, team: 'beta', name: 'Bran Medra', careerId: 'c2', basis: 'changed schools' }] };
    const joined = build(moved, { previous: apart, identity });
    const [one, ...rest] = named(joined, 'Bran Medra');
    expect(rest).toEqual([]);
    expect(one.stints.map((s) => `${s.team} ${s.level} ${s.gone ?? false}`)).toEqual(['alpha jv false', 'beta varsity true']);
    // Both earlier ids are his: one stays, the other is a former id, so what was filed under either still finds him.
    expect([one.id, ...one.formerIds].sort()).toEqual(apart.players.map((p) => p.id).sort());
    expect(build(moved, { previous: joined, identity })).toEqual(joined);
    // The join made before the row was dropped ends the same way, and a namesake elsewhere is nobody's heir.
    const other = row({ name: 'Bran Medra', careerIds: ['c9'], team: 'gamma', obs: { grade: 12 } });
    const withOther = build([...moved, other], { previous: build([...moved, other], { previous: build([row({ name: 'Bran Medra', careerIds: ['c1'], team: 'beta', obs: { grade: 9 } }), other]) }), identity });
    expect(named(withOther, 'Bran Medra').map((p) => p.stints.map((s) => s.team).sort())).toEqual(expect.arrayContaining([['alpha', 'beta'], ['gamma']]));
    expect(named(withOther, 'Bran Medra')).toHaveLength(2);
  });
});
