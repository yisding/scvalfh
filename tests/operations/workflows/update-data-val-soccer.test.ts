/** The VAL middle school soccer refresh (update-data-val-soccer.yml): one league's site, and no player anywhere. */
import { describe, expect, it } from 'vitest';

import { readWorkflow, uncommented } from '../../support/workflow';

describe('the VAL middle school soccer refresh', () => {
  it('reads no player: no roster, no player stats, no registry', () => {
    expect(uncommented(readWorkflow('update-data-val-soccer.yml'))).not.toMatch(/fetch-rosters|fetch-player-stats|refresh-player-registry/);
  });
});
