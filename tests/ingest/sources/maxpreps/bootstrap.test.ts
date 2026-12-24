/**
 * src/ingest/sources/maxpreps/bootstrap.ts: the league page's script tag and the ids read from it.
 */

import { describe, expect, it } from 'vitest';

import { NEXT_DATA_RE, parseBootstrap } from '../../../../src/ingest/sources/maxpreps/bootstrap';
import { SPORT_SEASON_ID } from '../../../../src/catalog/sports/current-season';

describe('maxpreps: the __NEXT_DATA__ crossorigin trap (DATA-SOURCES §1.1h)', () => {
  it('matches the tag even with crossorigin between id and type', () => {
    const html =
      '<html><script id="__NEXT_DATA__" crossorigin="anonymous" type="application/json">' +
      JSON.stringify({
        query: { ssid: SPORT_SEASON_ID, allSeasonId: 'ALL', gendersport: 'girls,fieldhockey' },
      }) +
      '</script></html>';
    expect(NEXT_DATA_RE.test(html)).toBe(true);
    const boot = parseBootstrap(html);
    expect(boot.sportSeasonId).toBe(SPORT_SEASON_ID);
    expect(boot.allSeasonId).toBe('ALL');
  });

  it('falls back to navBarProps.genderSportData for allSeasonId', () => {
    const html =
      '<script id="__NEXT_DATA__" type="application/json">' +
      JSON.stringify({
        query: {},
        props: { pageProps: { navBarProps: { genderSportData: { allSeasonId: 'ALL2' } } } },
      }) +
      '</script>';
    expect(parseBootstrap(html).allSeasonId).toBe('ALL2');
  });

  it('throws when the tag is absent rather than returning nothing', () => {
    expect(() => parseBootstrap('<html></html>')).toThrow(/__NEXT_DATA__/);
  });
});
