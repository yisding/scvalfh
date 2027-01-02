/**
 * The address of /rankings (`readAddress` and `writeAddress` in
 * src/site/features/tournaments/rankings/rankings-list.ts, DESIGN §78): what is taken from it, what is written into it,
 * and what the page leaves alone. The clubs here are made up.
 */

import { describe, expect, it } from 'vitest';

import { readAddress, writeAddress, type Choice } from '../../../../src/site/features/tournaments/rankings/rankings-list';
import { CLUBS as KIND, type PageClub } from '../../../../src/site/features/tournaments/rankings/rankings-view';
import type { RankingView } from '../../../../src/domain/club-rating/rankings-schema';

const club = (slug: string, state: string | null, over: Partial<PageClub> = {}): PageClub => ({
  slug,
  name: slug,
  short: slug,
  find: [],
  state,
  place: '',
  at: null,
  kinds: [],
  absent: {},
  views: {},
  ...over,
});
const CLUBS = [
  club('texas-pride', 'TX'),
  club('sf-hawks', 'CA'),
  club('roamers', null),
  club('golf-devils', 'MD', { members: ['golf', 'hotel'], was: { u19: 22 } }),
];
const [TEXAS, HAWKS, NOWHERE, SQUAD] = [0, 1, 2, 3];

/** What stands behind the page's path, as `location` has it. */
const where = (address: string) => {
  const { search, hash } = new URL(address, 'https://example.org/rankings');
  return { search, hash };
};
const read = (address: string) => readAddress(where(address), CLUBS, KIND);
const write = (choice: Partial<Choice<RankingView>>, address = '') => writeAddress(where(address), { view: 'overall', state: '', sel: -1, ...choice }, CLUBS, KIND);

describe('reading the address', () => {
  it('starts with the whole country, overall, and no club open', () => {
    expect(read('')).toEqual({ view: 'overall', state: '', sel: -1 });
  });

  it('takes the view, the state in either case, and the club', () => {
    expect(read('?age=u19&state=ca&club=sf-hawks')).toEqual({ view: 'u19', state: 'CA', sel: HAWKS });
    expect(read('?state=TX')).toEqual({ view: 'overall', state: 'TX', sel: -1 });
    expect(read('?age=hs').view).toBe('hs');
  });

  it('ignores what it does not know, and a state without clubs', () => {
    expect(read('?age=u15&state=zz&club=nobody')).toEqual({ view: 'overall', state: '', sel: -1 });
    expect(read('?age=U19').view).toBe('overall');
    expect(read('?state=ut').state).toBe('');
    expect(read('?state=').state).toBe('');
  });

  it('keeps the club, not the state, when the club is from elsewhere', () => {
    expect(read('?state=tx&club=sf-hawks')).toEqual({ view: 'overall', state: '', sel: HAWKS });
    expect(read('?state=ca&club=roamers')).toEqual({ view: 'overall', state: '', sel: NOWHERE });
    expect(read('?club=roamers')).toEqual({ view: 'overall', state: '', sel: NOWHERE });
  });

  it('opens the club a link to its row names, before the one in the query', () => {
    expect(read('#c-sf-hawks').sel).toBe(HAWKS);
    expect(read('?age=u16&club=texas-pride#c-sf-hawks')).toEqual({ view: 'u16', state: '', sel: HAWKS });
    expect(read('?club=texas-pride#c-nobody').sel).toBe(TEXAS);
    expect(read('#how-to-read').sel).toBe(-1);
  });

  it('opens a joint squad by its own name and by each of its clubs', () => {
    for (const address of ['?club=golf-devils', '?club=golf', '?club=hotel', '#c-golf-devils', '?state=md&club=hotel']) expect(read(address).sel).toBe(SQUAD);
    expect(read('?state=md&club=hotel').state).toBe('MD');
  });
});

describe('writing the address', () => {
  it('leaves out what the page starts with', () => {
    expect(write({})).toBe('');
    expect(write({}, '?age=overall')).toBe('');
  });

  it('says the view, the state and the club, in that order', () => {
    expect(write({ view: 'u19', state: 'CA', sel: HAWKS })).toBe('?age=u19&state=ca&club=sf-hawks');
    expect(write({ sel: TEXAS }, '?club=sf-hawks&age=u16&state=ca')).toBe('?club=texas-pride');
  });

  it('writes a joint squad by its own name', () => {
    expect(write({ sel: SQUAD }, '?club=hotel')).toBe('?club=golf-devils');
  });

  it('keeps every other parameter as it came, after its own', () => {
    expect(write({ view: 'u14' }, '?utm_source=a%20b&x&stated=1')).toBe('?age=u14&utm_source=a%20b&x&stated=1');
    expect(write({}, '?age=u14&clubs=2')).toBe('?clubs=2');
  });

  it("keeps a fragment, but not the page's own: a row's, or the way to the words below, where a shared address would open", () => {
    expect(write({ view: 'hs' }, '#main')).toBe('?age=hs#main');
    expect(write({ state: 'CA' }, '#how-to-read')).toBe('?state=ca');
    expect(write({ sel: HAWKS }, '#c-sf-hawks')).toBe('?club=sf-hawks');
  });

  it('writes what it reads', () => {
    for (const address of ['', '?age=u16', '?state=tx&club=texas-pride', '?age=hs&state=md&club=golf-devils&q=1#top']) expect(write(read(address), address)).toBe(address);
  });
});
