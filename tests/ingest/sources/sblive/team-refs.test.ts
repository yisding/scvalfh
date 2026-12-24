/**
 * src/ingest/sources/sblive/team-refs.ts: team ids and page addresses read off si.com's pages, never guessed.
 */

import { describe, expect, it } from 'vitest';

import { harvestTeamWebPaths, parseStandingsTeamRefs } from '../../../../src/ingest/sources/sblive/team-refs';
import { page, teamGamesProps, teamNode } from './page-builder';

describe('sblive: slug harvesting (never guessing)', () => {
  it('reads team web paths off a standings page and ignores its records', () => {
    const props = {
      query: {
        organization: {
          fullName: 'Santa Clara Valley De Anza',
          teamStandings: [
            {
              team: { id: 464806, name: 'Archbishop Mitty', webPath: '/california/field-hockey/teams/464806-archbishop-mitty-monarchs' },
              // Deliberately present and deliberately unread: SBLive's league buckets are wrong.
              standing: { leagueRecord: '1-0', overallRecord: '7-0' },
            },
            {
              team: { id: 458802, name: 'Los Gatos', webPath: '/california/field-hockey/teams/458802-los-gatos-wildcats' },
              standing: { leagueRecord: '0-1', overallRecord: '5-1' },
            },
          ],
        },
      },
      variables: { id: 4242 },
      application: {},
    };
    const refs = parseStandingsTeamRefs(page('organizations/Standings', props));
    expect(refs.map((r) => [r.slug, r.sbliveTeamId])).toEqual([
      ['mitty', '464806'],
      ['los-gatos', '458802'],
    ]);
  });

  it('harvests every distinct web path a team page mentions', () => {
    const nodes = [
      teamNode(),
      teamNode({
        id: '2',
        opponent: { scoreText: null, isHome: false, team: { name: 'Santa Clara', webPath: '/california/field-hockey/teams/496839-santa-clara-bruins' } },
      }),
      teamNode({ id: '3' }),
    ];
    const refs = harvestTeamWebPaths(page('teams/Games', teamGamesProps(nodes)));
    expect(refs.map((r) => r.sbliveTeamId).sort()).toEqual(['458665', '458850', '496839']);
    expect(refs.find((r) => r.sbliveTeamId === '496839')?.slug).toBe('santa-clara');
  });
});
