/**
 * The rosters file as a whole (src/ingest/player-registry/team-rosters/build-team-rosters.ts).
 */

import { describe, expect, it } from 'vitest';

import { buildTeamRosters } from '../../../../src/ingest/player-registry/team-rosters/build-team-rosters';
import { row } from '../../../support/team-roster-files';

describe('the file', () => {
  it('leaves out a file for another season, as the registry build does, and says so', () => {
    const rosters = { season: '27-28', fetchedAt: '2027-11-01T00:00:00.000Z', teams: [{ slug: 'alpha', status: 'ok' as const, rosterUrl: null, fetchedAt: null, players: [row('Ana Lima')] }] };
    const jvRosters = { ...rosters, season: '26-27' };
    const warnings: string[] = [];
    const file = buildTeamRosters({ sport: 'soccer', builtBy: 'test', registry: null, rosters, jvRosters, overlay: null, schoolJvLists: null }, { onWarning: (w) => warnings.push(w) });
    expect(warnings).toEqual(['soccer jv-rosters is for season 26-27, the rosters for 27-28: left out']);
    expect(file.teams[0].jv.record).toBeNull();
    // Without a registry a row is nobody's, and still a line.
    expect(file.teams[0].varsity.players[0]).toMatchObject({ playerId: null, name: 'Ana Lima' });
  });
});
