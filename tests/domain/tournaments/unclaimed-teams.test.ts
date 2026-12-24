/**
 * src/domain/tournaments/national-club-registry.ts unclaimedTeams (DESIGN §74.1): the lines a tournament's refresh
 * prints for a team no club of the event claims while another registry club would by its name. It names, and never ties.
 */
import { describe, expect, it } from 'vitest';

import { tieTeam, unclaimedTeams } from '../../../src/domain/tournaments/national-club-registry';
import type { NationalClubsFile } from '../../../src/domain/tournaments/national-clubs-schema';

const FILE = {
  checkedOn: '2026-12-01',
  clubs: [
    { slug: 'gateway', name: 'Gateway', match: ['gateway'] },
    { slug: 'charlotte-ambush', name: 'Charlotte Ambush', match: ['charlotte ambush', 'ambush'] },
  ],
  teams: [],
  events: {
    festival: { checkedOn: '2026-12-01', sources: [], clubs: ['gateway'], teams: [{ name: 'Ambush Blue', club: null }] },
  },
} as unknown as NationalClubsFile;

describe('unclaimedTeams', () => {
  it('names a team no club of the event claims, with the club whose teams’ names start so', () => {
    expect(unclaimedTeams(FILE, 'festival', ['U16 Ambush Red', 'U16 Ambush Red'])).toEqual([{ team: 'U16 Ambush Red', club: 'charlotte-ambush' }]);
    expect(tieTeam(FILE, 'U16 Ambush Red', 'festival').club).toBeNull();
  });

  it('leaves out a team the event ties, one said to be no club’s, and one no registry club would claim', () => {
    expect(unclaimedTeams(FILE, 'festival', ['Gateway Red', 'Ambush Blue', 'Stars'])).toEqual([]);
  });
});
