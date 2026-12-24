/** What sources mean by a position (src/ingest/player-registry/positions.ts). */

import { describe, expect, it } from 'vitest';

import { positionCodes } from '../../../src/ingest/player-registry/positions';

describe('positionCodes', () => {
  it('reads words and codes as the same thing', () => {
    expect([...positionCodes(['Midfield/Defense'])].sort()).toEqual(['D', 'M']);
    expect([...positionCodes(['F', 'M'])].sort()).toEqual(['F', 'M']);
    expect([...positionCodes(['Goalkeeper'])]).toEqual(['G']);
    expect([...positionCodes(['Center Mid', 'CAM', 'Point Guard', 'Right Wing', 'Left Back', 'MF', 'LW'])].sort()).toEqual(['D', 'F', 'G', 'M']);
  });
});
