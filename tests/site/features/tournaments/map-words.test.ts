/**
 * What the map on /rankings says (map-headline.ts and map-words.ts in src/site/features/tournaments/rankings/, DESIGN
 * §78): the headline and the line under it for the whole country, for a state and for an open club, in the singular and
 * the plural.
 */

import { describe, expect, it } from 'vitest';

import { likely, mapWords, noneIn, type Country as CountryOf } from '../../../../src/site/features/tournaments/rankings/map-headline';
import { LABEL, at } from '../../../../src/site/features/tournaments/rankings/map-words';
import { CLUBS } from '../../../../src/site/features/tournaments/rankings/rankings-view';
import type { RankingView } from '../../../../src/domain/club-rating/rankings-schema';

type Country = CountryOf<RankingView>;
const { clubWords, nationalWords, stateLine } = mapWords(CLUBS);

/** `n` clubs of each state, in turn. */
const states = (counts: Record<string, number>) => Object.entries(counts).flatMap(([s, n]) => Array.from({ length: n }, () => s));
const country = (over: Partial<Country>): Country => ({ view: 'overall', seen: [], provinces: new Set(['Alberta', 'British Columbia', 'Ontario']), all: 103, moved: true, wide: true, rest: 0, ...over });

describe('the view in words', () => {
  it('names each view after its places', () => {
    expect((['overall', 'hs', 'u14', 'u16', 'u19'] as const).map(at)).toEqual([
      'overall',
      'at high school ages',
      'at U-14',
      'at U-16',
      'at U-19',
    ]);
    expect(Object.values(LABEL)).toEqual(['Overall', 'HS ages', 'U-14', 'U-16', 'U-19']);
  });

  it('says a likely range, and one place where its ends are the same', () => {
    expect(likely([33, 72])).toBe('likely 33rd to 72nd');
    expect(likely([11, 13])).toBe('likely 11th to 13th');
    expect(likely([101, 112])).toBe('likely 101st to 112th');
    expect(likely([1, 1])).toBe('likely 1st');
  });
});

describe('the whole country', () => {
  it('counts the states of the clubs on the screen before the first scroll, and says what scrolling does', () => {
    const three = ['Pennsylvania', 'Texas', 'Pennsylvania'];
    expect(nationalWords(country({ seen: three, moved: false, wide: false }))).toEqual([
      'The top 3 come from 2 states',
      'Scroll the list and the map fills in',
    ]);
    expect(nationalWords(country({ seen: three, moved: false }))[1]).toBe('Scroll the list and the map fills in. Press a state to go there.');
    expect(nationalWords(country({ view: 'hs', seen: three, moved: false }))[1]).toBe('U-16 and U-19 only, counted the same');
    expect(nationalWords(country({ seen: ['Pennsylvania'], moved: false }))[0]).toBe('No. 1 is in Pennsylvania');
  });

  it('names the three states with most clubs once the list is scrolled, two on a phone', () => {
    const seen = states({ Texas: 1, Pennsylvania: 8, 'New Jersey': 6, Maryland: 7, Ohio: 1 });
    expect(nationalWords(country({ seen }))).toEqual(['The top 23 come from 5 states', 'Pennsylvania 8, Maryland 7, New Jersey 6']);
    expect(nationalWords(country({ seen, wide: false }))).toEqual(['The top 23 come from 5 states', 'Pennsylvania 8, Maryland 7']);
    expect(nationalWords(country({ seen: states({ Texas: 2 }) }))).toEqual(['The top 2 come from 1 state', 'Texas 2']);
    expect(nationalWords(country({ seen: ['Texas'] }))).toEqual(['No. 1 is in Texas', '']);
    // A state with one club is no more than the others with one, which the line would leave out.
    expect(nationalWords(country({ seen: states({ Texas: 1, Pennsylvania: 3, Ohio: 1 }) }))).toEqual(['The top 5 come from 3 states', 'Pennsylvania 3']);
    expect(nationalWords(country({ seen: states({ Texas: 1, Ohio: 1 }) }))).toEqual(['The top 2 come from 2 states', '']);
  });

  it('says "at least" when a club of them has no known state', () => {
    const seen = [...states({ Texas: 2, Ohio: 1 }), ''];
    expect(nationalWords(country({ seen }))).toEqual(['The top 4 come from at least 2 states', 'Texas 2']);
    expect(nationalWords(country({ seen, all: 4 }))[0]).toBe('All 4 come from at least 2 states');
    // On one line of a phone.
    expect(nationalWords(country({ seen, wide: false }))[0]).toBe('The top 4: at least 2 states');
  });

  it('counts the provinces of Canada apart from the states (§79)', () => {
    const seen = states({ Texas: 2, 'British Columbia': 3 });
    expect(nationalWords(country({ seen }))).toEqual(['The top 5 come from 1 state and 1 province', 'British Columbia 3, Texas 2']);
    expect(nationalWords(country({ seen: [...seen, 'Alberta', 'Ohio'], all: 7 }))[0]).toBe('All 7 come from 2 states and 2 provinces');
    expect(nationalWords(country({ seen: states({ Ontario: 2 }) }))[0]).toBe('The top 2 come from 1 province');
    expect(nationalWords(country({ seen: ['Ontario'] }))[0]).toBe('No. 1 is in Ontario');
  });

  it('says "all" at the last ranked row', () => {
    const seen = states({ Texas: 2, Ohio: 1 });
    expect(nationalWords(country({ seen, all: 3 }))[0]).toBe('All 3 come from 2 states');
  });

  it('counts the clubs with and without a place when only those without are on the screen', () => {
    expect(nationalWords(country({ rest: 39 }))).toEqual(['103 clubs have a place overall', '39 more have none yet']);
    expect(nationalWords(country({ view: 'hs', all: 88, rest: 54 }))).toEqual(['88 clubs have a place at high school ages', '54 more have none yet']);
    expect(nationalWords(country({ view: 'u14', all: 94, rest: 48 }))).toEqual(['94 clubs are ranked at U-14', '48 more have no rank there']);
    expect(nationalWords(country({ all: 1, rest: 1 }))).toEqual(['1 club has a place overall', '1 more has none yet']);
    expect(nationalWords(country({ view: 'u14', all: 1, rest: 1 }))).toEqual(['1 club is ranked at U-14', '1 more has no rank there']);
  });
});

describe('a state', () => {
  it('counts its clubs and gives the best place', () => {
    expect(stateLine('u19', 20, 5, 6)).toBe('20 clubs ranked at U-19, best 6th');
    expect(stateLine('overall', 1, 2, 67)).toBe('1 club ranked overall, 67th');
    expect(stateLine('hs', 2, 0, 11)).toBe('2 clubs ranked at high school ages, best 11th');
  });

  it('says so when none of its clubs is ranked, or it has none', () => {
    expect(stateLine('u14', 0, 2, 0)).toBe('2 clubs, none ranked at U-14');
    expect(stateLine('u14', 0, 1, 0)).toBe('1 club, not ranked at U-14');
    expect(noneIn('Utah', 'club')).toBe('No ranked club in Utah');
  });
});

describe('an open club', () => {
  const standing = { rank: 54, range: [33, 72] as const };

  it('gives its place and its likely range', () => {
    expect(clubWords('u19', 'SF Hawks', standing, null)).toEqual(['SF Hawks', '54th at U-19, likely 33rd to 72nd']);
  });

  it('says how the map draws the others of that range', () => {
    expect(clubWords('u19', 'SF Hawks', standing, 'dots')[1]).toBe('54th at U-19, likely 33rd to 72nd. Others in that range are solid dots.');
    expect(clubWords('overall', 'WC Eagles', { rank: 1, range: [1, 2] }, 'numbers')[1]).toBe(
      '1st overall, likely 1st to 2nd. Others in that range are numbered.',
    );
  });

  it('says when it has no rank', () => {
    expect(clubWords('u14', 'SF Hawks', null, null)).toEqual(['SF Hawks', 'Not ranked at U-14']);
  });
});
