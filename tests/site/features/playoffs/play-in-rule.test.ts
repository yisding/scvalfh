/**
 * What a team's playoff picture says of the play-in or league tournament its place leads to, in the leagues whose
 * play-in is no pairing of the CCS crossover days (src/site/features/playoffs/play-in-rule.ts, from the ladder's legends
 * in config), and the line of a team on such a place (team-postseason-line.ts), over the basketball fixture snapshot
 * with a round of SCCAL games set by the test.
 */
import { readFileSync } from 'node:fs';
import path from 'node:path';

import { afterEach, describe, expect, it, vi } from 'vitest';

import type { Snapshot } from '../../../../src/model/snapshot';

afterEach(() => {
  vi.unstubAllEnvs();
  vi.resetModules();
});

/** Each division with a play-in rung and no pairing for it, with its sentence, in a build of `sport`. */
async function sentences(sport: string): Promise<Record<string, string>> {
  vi.stubEnv('SCVAL_SPORT', sport);
  vi.resetModules();
  const { LEAGUES } = await import('../../../../src/catalog/leagues/leagues');
  const { ladderFor } = await import('../../../../src/catalog/leagues/league-rules');
  const { playInRuleSentence } = await import('../../../../src/site/features/playoffs/play-in-rule');
  const out: Record<string, string> = {};
  for (const league of LEAGUES) {
    if (league.postseason.kind !== 'ccs-ladder' || league.postseason.pairings.length > 0) continue;
    for (const d of league.divisions) {
      if (ladderFor(d.id).some((r) => r.status === 'play-in')) out[d.id] = playInRuleSentence(d.id);
    }
  }
  return out;
}

describe('the play-in rung’s rule, as a sentence', () => {
  it('basketball', async () => {
    expect(await sentences('basketball')).toEqual({
      sccal: 'The SCCAL tournament (week of February 8) decides the league’s #2 CCS seed; if the champion wins it, the 2nd-place team takes the berth.',
    });
  });

  it('soccer: the place is the subject where the rule is what its team does', async () => {
    expect(await sentences('soccer')).toEqual({
      foothill: '4th place plays at the Skyline winner in a one-game playoff for the WBAL’s 4th berth (no date is published).',
      skyline: 'The division winner hosts Foothill’s 4th-place team in a one-game playoff for the WBAL’s 4th berth (no date is published).',
      mission: '2nd place plays at the Santa Lucia champion on Tue Feb 16 for the PCAL’s 7th berth.',
      'santa-lucia': 'The division champion hosts the Mission’s 2nd-place team on Tue Feb 16 for the PCAL’s 7th berth.',
      'psal-bay': '2nd place hosts the Central champion in a play-in game for the PSAL’s 2nd berth.',
      'psal-central': 'The division champion plays at the Bay’s 2nd-place team in a play-in game for the PSAL’s 2nd berth.',
    });
  });

  it('volleyball', async () => {
    const firstRound = 'The PSAL tournament (first round October 26, final day October 28) decides the league’s 3rd and 4th CCS berths.';
    expect(await sentences('volleyball')).toEqual({
      sccal: 'The SCCAL tournament (October 26-28) decides the league’s 2nd CCS berth; if the champion wins it, the 2nd-place team takes the berth.',
      'psal-bay': 'The PSAL tournament (October 28) decides the league’s 3rd and 4th CCS berths.',
      'psal-coastal': firstRound,
      'psal-north': firstRound,
      'psal-south': firstRound,
    });
  });
});

describe('the team line in a league whose tournament decides a berth (basketball SCCAL)', () => {
  it('tells 2nd place and below of the tournament, and only the champion that its berth goes by final place', async () => {
    vi.stubEnv('SCVAL_SPORT', 'basketball');
    vi.resetModules();
    const { game, withGames } = await import('../../../support/game-builder');
    const { REPO, writeTempSnapshot } = await import('../../../support/helpers');
    const { computeStandings } = await import('../../../../src/domain/standings/engine');
    // A round robin each school wins against every one after it here, so its place is its place in this list.
    const order = ['aptos', 'harbor', 'san-lorenzo-valley', 'santa-cruz', 'scotts-valley', 'soquel'];
    const round = order.flatMap((home, i) =>
      order.slice(i + 1).map((away, j) => game({ home, away, hs: 60, as: 50, date: `2027-01-${String(10 + i + j).padStart(2, '0')}` })),
    );
    const base = JSON.parse(readFileSync(path.join(REPO, 'tests/fixtures/basketball/snapshot.json'), 'utf8')) as Snapshot;
    const all = [...base.games, ...round];
    const staged = withGames(base, all, { standings: computeStandings(all), fetchedAt: '2027-01-20T20:00:00.000Z' });
    vi.stubEnv('SCVAL_SNAPSHOT', writeTempSnapshot(staged, 'sccal-play-in'));
    vi.resetModules();
    const { getTeamPostseasonLine } = await import('../../../../src/site/features/playoffs/team-postseason-line');

    const caveat = 'Projected from the table today; nothing here is official.';
    const link = { href: '/playoffs#sccal', linkText: 'CCS playoffs', caveat };
    expect(getTeamPostseasonLine('aptos')).toEqual({
      label: 'League’s #1 CCS seed',
      sentence: 'This automatic CCS berth goes by final place; CCS seeds the field on Wed Feb 17.',
      ...link,
    });
    for (const slug of order.slice(1)) {
      expect(getTeamPostseasonLine(slug), slug).toEqual({
        label: 'SCCAL tournament',
        sentence:
          'The SCCAL tournament (week of February 8) decides the league’s #2 CCS seed; if the champion wins it, the 2nd-place team takes the berth. CCS seeds the field on Wed Feb 17.',
        ...link,
      });
    }
  });
});
