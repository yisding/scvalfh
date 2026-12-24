/**
 * The build as a whole (src/ingest/player-registry/build/build-registry.ts), on made-up rows. The committed data/players.json is held
 * to its sources in tests/ingest/player-registry/players-registry.test.ts.
 */

import { describe, expect, it } from 'vitest';

import { buildRegistry } from '../../../../src/ingest/player-registry/build/build-registry';
import { NO_IDENTITY, build, jv, row, shuffles } from '../../../support/registry-rows';

describe('the build', () => {
  it('the result does not depend on the order the rows arrive in', () => {
    const rows = [
      row({ name: 'Sam Kim', careerIds: ['a'], obs: { grade: 12, jersey: '9' } }),
      row({ name: 'Sam Kim', careerIds: ['b'], obs: { grade: 11, jersey: '19' } }),
      row({ name: 'Sam Kim', careerIds: ['c'], obs: { grade: 10 } }),
      row({ name: 'Sam Kim', careerIds: ['a'], obs: { grade: 12, jersey: '19' } }),
      jv('Sam Kim', { grade: 11 }),
      jv('Sam Kim', { grade: 10 }),
      row({ name: 'Zed Young', careerIds: ['d'], level: 'jv' }),
      row({ name: 'Amy Young', careerIds: ['d'], level: 'jv' }),
      row({ name: 'Bob Marsh', careerIds: ['d'], team: 'beta', level: 'jv' }),
    ];
    const [first, ...others] = shuffles(rows).map((r) => build(r));
    for (const other of others) expect(other).toEqual(first);
    // Three careers a year apart each are not one player spanning three classes.
    expect(first.players.filter((p) => p.names.includes('Sam Kim')).length).toBeGreaterThan(1);
  });

  it('refuses a sighting for a pair it was not told it is building', () => {
    expect(() => buildRegistry({ previous: null, identity: NO_IDENTITY, built: [], sightings: [row({ name: 'Wyn Poe', careerIds: ['c1'] })], builtBy: 'test' })).toThrow(
      /not one of the pairs being built/,
    );
  });
});
