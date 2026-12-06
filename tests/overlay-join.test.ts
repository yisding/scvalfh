/**
 * Which roster row a record of data/<sport>/rosters-enrichment.json is about (lib/players/overlay-join.ts): its own
 * row while MaxPreps still has it under the record's name, else the row its person is on. And what follows from
 * that through a build: the record is still read after a coach re-enters the roster or MaxPreps corrects a
 * spelling, `pnpm build-players` rewrites its row keys, and a record whose person is on no row is drift.
 */

import { readFileSync } from 'node:fs';
import path from 'node:path';

import { describe, expect, it } from 'vitest';

import { joinOverlay, overlayPeople, type OverlayJoinRow } from '../lib/players/overlay-join';
import { buildSettledRegistry, overlayJoins, readTeamRostersInput } from '../lib/players/registry-file';
import type { PlayersFile } from '../lib/players/registry-schema';
import type { RosterEnrichment, Rosters } from '../lib/players/rosters-schema';
import { buildTeamRosters } from '../lib/players/team-rosters-build';
import type { TeamRostersFile } from '../lib/players/team-rosters-schema';
import { stampCuratedFiles } from '../scripts/build-players';
import { REPO } from './helpers';

const SCOPE = { sport: 'field-hockey', season: '26-27', team: 'mitty' };

/** A registry of the people given: each with her names, her MaxPreps careers, and the rows of SCOPE's team she is on. */
function registry(...people: Array<{ id: string; formerIds?: string[]; names: string[]; careers?: string[]; rows?: string[]; gone?: boolean }>): Pick<PlayersFile, 'players'> {
  return {
    players: people.map((p) => ({
      id: p.id,
      formerIds: p.formerIds ?? [],
      name: p.names[0],
      names: p.names,
      aliases: [],
      classOf: null,
      classOfConflicts: [],
      identifiers: [
        ...(p.careers ?? []).map((careerId) => ({ kind: 'maxpreps-career' as const, careerId, careerProfileId: null })),
        { kind: 'name' as const, sport: 'field-hockey' as const, team: SCOPE.team, name: p.names[0] },
      ],
      stints: [
        {
          sport: 'field-hockey' as const,
          season: SCOPE.season,
          team: SCOPE.team,
          level: 'varsity' as const,
          ...(p.gone ? { gone: true as const } : {}),
          observations: (p.rows ?? []).map((athleteId) => ({ src: 'maxpreps-roster' as const, name: p.names[0], athleteId })),
        },
      ],
    })) as unknown as PlayersFile['players'],
  };
}

const row = (athleteId: string | null, fullName: string, careerId: string | null = null, placeholder = false): OverlayJoinRow => ({ athleteId, careerId, fullName, placeholder });
const record = (athleteId: string, fullName: string, playerId?: string, name?: string) => ({ athleteId, fullName, ...(playerId ? { playerId } : {}), ...(name ? { name: { value: name } } : {}) });

describe('joinOverlay: the row a record is about', () => {
  it('its own row, under the row’s own name, whoever the registry says anybody is', () => {
    const r = record('a1', 'Ann Lee', 'p1');
    const joined = joinOverlay(SCOPE, [row('a1', 'Ann Lee'), row('a2', 'Bea Cho')], [r], overlayPeople(null));
    expect(joined.placed.get(r)).toEqual({ row: 0, via: 'row' });
    expect(joined.byRow.get(0)).toBe(r);
    expect(joined.unplaced).toEqual([]);
  });

  it('with no person to follow, a record whose row is gone or respelled joins nothing, and says which', () => {
    const gone = record('a9', 'Ann Lee');
    const respelled = record('a2', 'Bea Cho');
    const joined = joinOverlay(SCOPE, [row('a1', 'Ann Lee'), row('a2', 'Bea Choi')], [gone, respelled], overlayPeople(null));
    expect(joined.placed.size).toBe(0);
    expect(joined.unplaced).toEqual([
      { record: gone, what: 'athleteId a9 is not a MaxPreps row of this team' },
      { record: respelled, what: 'MaxPreps spells this player "Bea Choi"' },
    ]);
  });

  it('follows its person to the row the registry read into her: a corrected spelling, a re-entered row', () => {
    const people = overlayPeople(registry({ id: 'p1', names: ['Nora Langenfeld', 'Nora Lagenfeld'], rows: ['a1'] }, { id: 'p2', names: ['Bea Cho'], rows: ['b7'] }));
    const respelled = record('a1', 'Nora Lagenfeld', 'p1');
    const reentered = record('b1', 'Bea Cho', 'p2');
    const joined = joinOverlay(SCOPE, [row('a1', 'Nora Langenfeld'), row('b7', 'Bea Cho')], [respelled, reentered], people);
    expect(joined.placed.get(respelled)).toEqual({ row: 0, via: 'person' });
    expect(joined.placed.get(reentered)).toEqual({ row: 1, via: 'person' });
  });

  it('follows a person filed under a former id, and one of her two rows when MaxPreps lists her twice', () => {
    const people = overlayPeople(registry({ id: 'p1', formerIds: ['p0'], names: ['Ann Lee'], rows: ['a1', 'a2'] }));
    const first = record('a1', 'Ann Lee', 'p0');
    const second = record('zz', 'Ann Lee', 'p0');
    const joined = joinOverlay(SCOPE, [row('a1', 'Ann Lee'), row('a2', 'Ann  Lee')], [second, first], people);
    expect(joined.placed.get(first)).toEqual({ row: 0, via: 'row' });
    expect(joined.placed.get(second)).toEqual({ row: 1, via: 'person' });
  });

  it('while a refresh is read, to the one row nobody owns that carries her career or her name', () => {
    // The registry is the one before the refresh: it knows the old rows, not the ones the coach re-entered.
    const people = overlayPeople(registry({ id: 'p1', names: ['Ann Lee'], careers: ['c1'], rows: ['old1'] }, { id: 'p2', names: ['Bea Cho'], careers: ['c2'], rows: ['old2'] }));
    const byName = record('old1', 'Ann Lee', 'p1');
    const byCareer = record('old2', 'Bea Cho', 'p2');
    const joined = joinOverlay(SCOPE, [row('new1', 'Ann Lee', 'c9'), row('new2', 'Beatrice Cho', 'c2')], [byName, byCareer], people);
    expect(joined.placed.get(byName)).toEqual({ row: 0, via: 'person' });
    expect(joined.placed.get(byCareer)).toEqual({ row: 1, via: 'person' });
  });

  it('two unowned rows under her name: the one with her career, and neither when no career tells them apart', () => {
    const people = overlayPeople(registry({ id: 'p1', names: ['Ann Lee'], careers: ['c1'], rows: ['old1'] }));
    const r = record('old1', 'Ann Lee', 'p1');
    expect(joinOverlay(SCOPE, [row('n1', 'Ann Lee', 'c7'), row('n2', 'Ann Lee', 'c1')], [r], people).placed.get(r)).toEqual({ row: 1, via: 'person' });
    const neither = joinOverlay(SCOPE, [row('n1', 'Ann Lee', 'c7'), row('n2', 'Ann Lee', 'c8')], [r], people);
    expect(neither.placed.size).toBe(0);
    expect(neither.unplaced[0].what).toBe('athleteId old1 is not a MaxPreps row of this team');
  });

  it('never onto a row the registry holds to be somebody else’s, or one another record sits on', () => {
    // The row the record was written against is now another player's (the coach reused it): the record stays hers.
    const people = overlayPeople(registry({ id: 'p1', names: ['Max Grudin'], rows: ['a1'], gone: true }, { id: 'p2', names: ['Darian Arbabi'], careers: ['c2'], rows: ['a1'] }));
    const hers = record('a1', 'Max Grudin', 'p1');
    const reused = joinOverlay(SCOPE, [row('a1', 'Darian Arbabi', 'c2')], [hers], people);
    expect(reused.placed.size).toBe(0);
    expect(reused.unplaced).toEqual([{ record: hers, what: 'MaxPreps spells this player "Darian Arbabi"' }]);

    // A namesake's row that already has its own record is not free to follow a person to.
    const namesakes = overlayPeople(registry({ id: 'p1', names: ['Ann Lee'], rows: ['old1'] }));
    const sitting = record('n1', 'Ann Lee', 'p3');
    const stray = record('old1', 'Ann Lee', 'p1');
    const taken = joinOverlay(SCOPE, [row('n1', 'Ann Lee')], [stray, sitting], namesakes);
    expect(taken.placed.get(sitting)).toEqual({ row: 0, via: 'row' });
    expect(taken.placed.has(stray)).toBe(false);
  });

  it('a record that named a numbered stand-in follows its person only onto a stand-in, or a row MaxPreps names as it did', () => {
    const people = overlayPeople(registry({ id: 'p1', names: ['Jane Doe'], rows: ['a1'] }));
    const named = record('a1', 'Player #12', 'p1', 'Jane Doe');
    expect(joinOverlay(SCOPE, [row('a1', 'Player #12', null, true)], [named], people).placed.get(named)).toEqual({ row: 0, via: 'row' });
    expect(joinOverlay(SCOPE, [row('a1', 'Jane Doe')], [named], people).placed.get(named)).toEqual({ row: 0, via: 'person' });
    const other = joinOverlay(SCOPE, [row('a1', 'Xia Lam')], [named], people);
    expect(other.placed.size).toBe(0);
    expect(other.unplaced[0].what).toBe('MaxPreps spells this player "Xia Lam"');
  });

  it('a record with a playerId the registry never gave is held to its row keys alone', () => {
    const r = record('a1', 'Ann Lee', 'pnobody');
    expect(joinOverlay(SCOPE, [row('a1', 'Anne Lee')], [r], overlayPeople(registry({ id: 'p1', names: ['Anne Lee'], rows: ['a1'] }))).placed.size).toBe(0);
  });
});

describe('through a build: a record follows its person across a roster refresh', () => {
  const BY = 'tests/overlay-join.test.ts';
  const read = <T>(name: string): T => JSON.parse(readFileSync(path.join(REPO, 'data', 'field-hockey', name), 'utf8')) as T;
  const rosters = read<Rosters>('rosters.json');
  const overlay = read<RosterEnrichment>('rosters-enrichment.json');
  const committed = read<TeamRostersFile>('team-rosters.json');

  // A record that fills a grade and a position (so the page shows it is read), on a row with a MaxPreps career, of
  // a person MaxPreps lists once.
  const found = (() => {
    for (const team of overlay.teams) {
      const rows = rosters.teams.find((t) => t.slug === team.slug)!.players;
      const squad = committed.teams.find((t) => t.slug === team.slug)!.varsity.players;
      for (const r of team.players) {
        const at = rows.find((p) => p.athleteId === r.athleteId);
        const line = squad.find((l) => l.playerId === r.playerId);
        if (at && at.careerId && r.grade && r.positions && line && line.maxpreps?.athleteIds.length === 1 && at.fullName === r.fullName) return { slug: team.slug, record: r, row: at, line };
      }
    }
    throw new Error('no such record in the committed overlay');
  })();
  const { slug, line } = found;
  const playerId = found.record.playerId as string;

  /** The committed capture with the record's row changed. */
  const withRow = (change: (row: Rosters['teams'][number]['players'][number]) => Rosters['teams'][number]['players'][number] | null): Rosters => ({
    ...rosters,
    teams: rosters.teams.map((t) => (t.slug !== slug ? t : { ...t, players: t.players.flatMap((p) => (p.athleteId !== found.row.athleteId ? [p] : ((c) => (c ? [c] : []))(change(p)))) })),
  });

  /** One run of `pnpm build-players` over the changed capture: the rosters it publishes and what it would stamp. */
  const run = (capture: Rosters) => {
    const overrides = { 'data/field-hockey/rosters.json': capture };
    const { registry } = buildSettledRegistry(REPO, BY, overrides);
    const published = buildTeamRosters(readTeamRostersInput(REPO, 'field-hockey', registry, BY, overrides)!);
    const stamped = stampCuratedFiles(REPO, 'field-hockey', registry, overrides).changed.get('data/field-hockey/rosters-enrichment.json');
    const after = stamped ? (JSON.parse(stamped) as RosterEnrichment).teams.find((t) => t.slug === slug)!.players.find((r) => r.playerId === playerId || r.athleteId === found.record.athleteId) : found.record;
    return { registry, overrides, published, squad: published.teams.find((t) => t.slug === slug)!.varsity.players, drift: published.unplaced.filter((u) => u.teamSlug === slug), after };
  };
  const shown = (l: TeamRostersFile['teams'][number]['varsity']['players'][number] | undefined) => l && { name: l.name, grade: l.grade, positions: l.positions, from: { grade: l.from.grade, positions: l.from.positions } };

  it('the coach re-entered her row under a new athleteId: the record is still read, and a build rewrites its row key', { timeout: 60_000 }, () => {
    const out = run(withRow((p) => ({ ...p, athleteId: '00000000-0000-4000-8000-00000000abcd' })));
    expect(out.drift).toEqual([]);
    const now = out.squad.find((l) => l.playerId === playerId);
    expect(shown(now)).toEqual(shown(line));
    expect(now!.maxpreps!.athleteIds).toEqual(['00000000-0000-4000-8000-00000000abcd']);
    expect(out.after).toMatchObject({ athleteId: '00000000-0000-4000-8000-00000000abcd', playerId, fullName: found.record.fullName });
    // One run settles it: building again on its result reads the overlay the same way.
    expect(overlayJoins(REPO, out.registry, out.overrides)).toBe(overlayJoins(REPO, buildSettledRegistry(REPO, BY, out.overrides).registry, out.overrides));
  });

  it('MaxPreps corrected the spelling of her name: the record is still read, and a build rewrites its fullName', { timeout: 60_000 }, () => {
    const lastName = `${found.row.lastName}e`;
    const fullName = `${found.row.firstName} ${lastName}`;
    const out = run(withRow((p) => ({ ...p, lastName, fullName })));
    expect(out.drift).toEqual([]);
    const now = out.squad.find((l) => l.playerId === playerId);
    expect(shown(now)).toEqual({ ...shown(line), name: fullName });
    expect(out.after).toMatchObject({ athleteId: found.record.athleteId, playerId, fullName });
  });

  it('the row is another player’s now, or gone: the record is drift, none of it is read, and it stays filed under her', { timeout: 90_000 }, () => {
    const reused = run(withRow((p) => ({ ...p, firstName: 'Zzyzx', lastName: 'Quillfeather', fullName: 'Zzyzx Quillfeather', careerId: 'zz00zz00zz00z', careerProfileId: null, careerUrl: null })));
    expect(reused.drift).toEqual([{ teamSlug: slug, name: found.record.fullName, key: found.record.athleteId, what: 'MaxPreps spells this player "Zzyzx Quillfeather"' }]);
    const stranger = reused.squad.find((l) => l.name === 'Zzyzx Quillfeather')!;
    expect(stranger.playerId).not.toBe(playerId);
    expect(stranger.from.grade?.src).not.toBe('enrichment');
    expect(reused.after).toEqual(found.record);

    const dropped = run(withRow(() => null));
    expect(dropped.drift).toEqual([{ teamSlug: slug, name: found.record.fullName, key: found.record.athleteId, what: `athleteId ${found.record.athleteId} is not a MaxPreps row of this team` }]);
    expect(dropped.squad.some((l) => l.playerId === playerId)).toBe(false);
    expect(dropped.after).toEqual(found.record);
  });
});
