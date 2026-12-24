/**
 * What the Circuit Stats roster fetcher (scripts/by-hand/fetch-club-rosters-circuitstats.mjs) reads off a page: a circuit's team
 * list, a team's players, and the classes a grade-based age group admits.
 */

import { describe, expect, it } from 'vitest';

import { circuitClassYears, isPlaceholder, parseTeamList, parseTeamPage, splitName } from '../../scripts/by-hand/fetch-club-rosters-circuitstats.mjs';

describe('the Circuit Stats roster fetcher', () => {
  it('reads a grade-based circuit age group as its class and the one below it (2026 17U: 2027 and 2028)', () => {
    expect(circuitClassYears(17, 2026)).toEqual([2027, 2028]);
    expect(circuitClassYears(16, 2026)).toEqual([2028, 2029]);
    expect(circuitClassYears(15, 2026)).toEqual([2029, 2030]);
  });

  it('reads Circuit Stats\' team lists and team pages', () => {
    const list =
      '<a class="t-card" href="/eybl/u15/team/oakland-soldiers"><div class="t-rank">#8 &nbsp;14W–5L</div><div class="t-name">Oakland Soldiers</div><div class="t-meta">8 players</div></a>' +
      '<a class="t-card" href="/eybl/u15/team/st-marys"><div class="t-rank">#9</div><div class="t-name">St. Mary&#8217;s</div><div class="t-meta">1 players</div></a>';
    expect(parseTeamList(list)).toEqual([
      { path: '/eybl/u15/team/oakland-soldiers', slug: 'oakland-soldiers', name: 'Oakland Soldiers' },
      { path: '/eybl/u15/team/st-marys', slug: 'st-marys', name: 'St. Mary’s' },
    ]);
    expect(() => parseTeamList('<html><body>Something went wrong</body></html>')).toThrow();
    expect(() => parseTeamPage('<html><body>Something went wrong</body></html>')).toThrow();
    expect(parseTeamPage('<table class="box-table"><tbody><tr><td>Team Avg</td></tr></tbody></table>')).toEqual([]);
    const page =
      '<table class="box-table"><tbody><tr><td class="sc"><a class="player-link" href="/player/judah-van-ewijk-eybl-u15">Judah Van Ewijk</a></td><td>13</td></tr>' +
      '<tr><td class="sc"><a class="player-link" href="/player/place-place-eybl-u16">place place</a></td></tr><tr><td>Team Avg</td></tr></tbody>';
    expect(parseTeamPage(page)).toEqual(['Judah Van Ewijk', 'place place']);
    expect(parseTeamPage(page).filter((n) => !isPlaceholder(n))).toEqual(['Judah Van Ewijk']);
    expect(splitName('Judah Van Ewijk')).toEqual({ firstName: 'Judah', lastName: 'Van Ewijk' });
  });
});
