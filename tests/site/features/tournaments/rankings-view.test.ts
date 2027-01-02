/**
 * The rows of /rankings and the words in them (src/site/features/tournaments/rankings/rankings-view.ts and
 * rankings-notes.ts, DESIGN §78): the order of each view, the search and the state, the labels, the figures, the scale
 * under a row, an open row's sentences and "How to read it". The clubs here are made up; the page over the committed file
 * is rankings-page.test.ts.
 */

import { describe, expect, it } from 'vitest';

import type { RankingView, RankingsClub } from '../../../../src/domain/club-rating/rankings-schema';
import { clubAt, goals, rankText, span, track } from '../../../../src/site/features/tournaments/rankings/listing';
import { mapWords, tallyWords } from '../../../../src/site/features/tournaments/rankings/map-headline';
import { howToCount, howToRead, listedOnce, metaLine, notes, rankingsDescription, waitingStand } from '../../../../src/site/features/tournaments/rankings/rankings-notes';
import {
  CLUBS as KIND,
  cells,
  columns,
  order,
  pack,
  restHeading,
  sentence,
  standing,
  tags,
  unpack,
  VIEWS,
  type PageClub,
  type PageRankings,
} from '../../../../src/site/features/tournaments/rankings/rankings-view';

const { bestWaiting } = mapWords(KIND);

type Range = [number, number];
const place = (rank: number, range: Range = [rank, rank]) => ({ rank, range });
const atAge = (rank: number, range: Range = [rank, rank], rating = 1.2, events = 2) => ({ ...place(rank, range), goals: rating, events });

/** A ranked club as the page has it: without last season's places. */
type Ranked = Omit<RankingsClub, 'last'>;

function club(slug: string, over: Partial<Ranked> = {}): Ranked {
  return {
    slug,
    name: slug,
    short: slug,
    find: [],
    state: 'PA',
    place: 'Spring City, Pa.',
    at: [800, 250],
    precision: 'town',
    kinds: [],
    views: {},
    absent: {},
    notes: [],
    near: null,
    ...over,
  };
}

const box = [0, 0, 100, 100] as const;
const STATES = { PA: { name: 'Pennsylvania', box, label: [50, 50] }, CA: { name: 'California', box, label: [50, 50] } } as const;

/** Four ranked clubs in two states, and two without an overall place. */
const CLUBS: Ranked[] = [
  club('third', { name: 'Zebra', views: { overall: place(3, [2, 4]), u16: atAge(2), u19: atAge(1) }, absent: { u14: 'not-yet' } }),
  club('first', { name: 'Álamo Field Hockey', views: { overall: place(1), u14: atAge(1), u16: atAge(1), u19: atAge(3) } }),
  club('hawks', {
    name: 'SF Hawks',
    find: ['San Francisco Hawks'],
    state: 'CA',
    place: 'San Francisco, Calif.',
    views: { overall: place(2, [1, 4]), u14: atAge(2), u16: atAge(3), u19: atAge(2) },
  }),
  club('nowhere', { name: 'Moon', state: null, place: 'State not known', at: null, views: { overall: place(4), u14: atAge(3), u19: atAge(4) }, absent: { u16: 'no-games' } }),
  club('young', { name: 'Zulu', views: { u14: atAge(4) }, absent: { u16: 'no-games', u19: 'not-yet' } }),
  club('small', { name: 'Ásta', state: 'CA', place: 'San Jose, Calif.', views: { u19: atAge(5) }, absent: { u14: 'no-games', u16: 'not-yet' } }),
];
const PAGE: PageRankings = {
  clubs: CLUBS,
  counts: { overall: 4, hs: 0, u14: 4, u16: 3, u19: 5 },
  championships: false,
  states: STATES,
};
const bySlug = (slug: string) => CLUBS.find((c) => c.slug === slug)!;
const slugs = (list: readonly number[], of: readonly PageClub[] = CLUBS) => list.map((i) => of[i]!.slug);
const listed = (view: RankingView, by?: { state?: string; q?: string }) => {
  const { ranked, rest, waiting } = order(PAGE, view, by);
  expect(waiting).toEqual([]);
  return [slugs(ranked), slugs(rest)];
};

describe('the order of a view', () => {
  it('is the clubs with a place, best first, then the rest by name', () => {
    expect(listed('overall')).toEqual([['first', 'hawks', 'third', 'nowhere'], ['small', 'young']]);
    expect(listed('u19')).toEqual([['third', 'hawks', 'first', 'nowhere', 'small'], ['young']]);
    expect(listed('hs')).toEqual([[], ['first', 'small', 'nowhere', 'hawks', 'third', 'young']]);
  });

  it('keeps to one state, whose clubs keep their national places', () => {
    expect(listed('overall', { state: 'CA' })).toEqual([['hawks'], ['small']]);
    expect(listed('overall', { state: 'PA' })).toEqual([['first', 'third'], ['young']]);
  });

  it('finds a club by the start of a word of its name, another of its names, its town or its state, accents or not', () => {
    expect(listed('overall', { q: 'zeb' })).toEqual([['third'], []]);
    expect(listed('overall', { q: 'alamo' })).toEqual([['first'], []]);
    expect(listed('overall', { q: 'francisco hawks' })).toEqual([['hawks'], []]);
    expect(listed('overall', { q: 'san' })).toEqual([['hawks'], ['small']]);
    expect(listed('overall', { q: 'california' })).toEqual([['hawks'], ['small']]);
    expect(listed('overall', { q: 'ebra' })).toEqual([[], []]);
    expect(listed('overall', { q: 'san', state: 'PA' })).toEqual([[], []]);
  });
});

describe('a row', () => {
  it('has the ranks of the view’s age groups, or an age group’s goals', () => {
    expect(VIEWS.map(columns)).toEqual([['U-14', 'U-16', 'U-19'], ['U-16', 'U-19'], ['Goals vs. average'], ['Goals vs. average'], ['Goals vs. average']]);
    const third = bySlug('third');
    expect(cells(third, 'overall')).toEqual([null, '2', '1']);
    expect(cells(third, 'u19')).toEqual(['+1.2']);
    expect(cells(third, 'u14')).toEqual([null]);
    expect([rankText(third, 'overall'), rankText(third, 'u14')]).toEqual(['3', '']);
  });

  it('prints goals with their sign, rounded first', () => {
    expect([3.46, -0.4, -0.04, 0.04, 0].map(goals)).toEqual(['+3.5', '−0.4', '0.0', '0.0', '0.0']);
  });

  it('prints a likely range as a span, or one number', () => {
    expect([span([33, 72]), span([1, 1])]).toEqual(['33–72', '1']);
  });

  it('sets the range and the place on a scale from first, 0, to last, 100', () => {
    expect(track(place(1, [1, 3]), 5)).toEqual([0, 50, 0]);
    expect(track(place(5, [4, 5]), 5)).toEqual([75, 100, 100]);
    expect(track(place(2), 4)).toEqual([33.3, 33.3, 33.3]);
    expect(track(place(1), 1)).toEqual([0, 0, 0]);
  });

  it('has at most two labels: indoors first, then the ages it has no rank at', () => {
    expect(tags(bySlug('first'), 'overall')).toEqual([]);
    expect(tags(bySlug('third'), 'overall')).toEqual(['No U-14 rank yet']);
    expect(tags(bySlug('nowhere'), 'overall')).toEqual(['No U-16 games']);
    expect(tags(bySlug('young'), 'overall')).toEqual(['One age group']);
    // High school ages are U-16 and U-19 alone.
    expect(tags(bySlug('third'), 'hs')).toEqual([]);
    expect(tags(bySlug('small'), 'hs')).toEqual(['One age group']);
    // An age group's list: only a club not ranked in it.
    expect(tags(bySlug('young'), 'u14')).toEqual([]);
    expect(tags(bySlug('young'), 'u16')).toEqual(['No U-16 games']);
    expect(tags(bySlug('young'), 'u19')).toEqual(['No U-19 rank yet']);
    const indoors = club('x', { kinds: ['indoor-only'], views: { u16: atAge(1) }, absent: { u14: 'no-games', u19: 'not-yet' } });
    expect(tags(indoors, 'overall')).toEqual(['Indoor only lately', 'One age group']);
    expect(tags({ ...indoors, kinds: ['indoor-so-far'], views: { u16: atAge(1), u19: atAge(1) }, absent: { u14: 'no-games' } }, 'overall')).toEqual(['Indoor so far', 'No U-14 games']);
  });

  it('is read out as a sentence', () => {
    expect(sentence(bySlug('third'), 'overall')).toBe('Likely 2nd to 4th. U-14 not ranked, U-16 2nd, U-19 1st.');
    expect(sentence(bySlug('young'), 'overall')).toBe('No place yet. U-14 4th, U-16 not ranked, U-19 not ranked.');
    expect(sentence(bySlug('third'), 'u16')).toBe('Likely 2nd, plus 1.2 goals.');
    expect(sentence(club('x', { views: { u16: atAge(9, [8, 11], -0.44) } }), 'u16')).toBe('Likely 8th to 11th, minus 0.4 goals.');
    expect(sentence(club('x', { views: { u16: atAge(9, [8, 11], -0.04) } }), 'u16')).toBe('Likely 8th to 11th, 0.0 goals.');
    expect(sentence(bySlug('young'), 'u16')).toBe('Not ranked.');
  });
});

describe('an open row', () => {
  it('says where the club stands in the country, then in its state', () => {
    expect(standing(bySlug('first'), 'overall', PAGE)).toEqual(['1st of 4 overall so far, most likely 1st.', '1st of 2 in Pennsylvania.']);
    expect(standing(bySlug('third'), 'overall', PAGE)).toEqual(['3rd of 4 overall so far, most likely 2nd to 4th.', '2nd of 2 in Pennsylvania.']);
    expect(standing(bySlug('hawks'), 'overall', PAGE)[1]).toBe('The only one ranked in California.');
    expect(standing(bySlug('hawks'), 'u19', PAGE)).toEqual(['2nd of 5 at U-19 so far, most likely 2nd.', '1st of 2 in California.']);
    expect(standing(bySlug('nowhere'), 'overall', PAGE)).toEqual(['4th of 4 overall so far, most likely 4th.', '']);
  });

  it('no longer says "so far" once a championship has been played', () => {
    expect(standing(bySlug('first'), 'overall', { ...PAGE, championships: true })[0]).toBe('1st of 4 overall, most likely 1st.');
  });

  it('says why a club has no place', () => {
    expect(standing(bySlug('young'), 'overall', PAGE)).toEqual(['No overall place yet.', 'It takes a rank at two age groups.']);
    expect(standing(bySlug('young'), 'hs', PAGE)).toEqual(['No place at high school ages yet.', 'It takes a rank at both U-16 and U-19.']);
    expect(standing(bySlug('young'), 'u16', PAGE)).toEqual(['Not ranked at U-16.', 'No U-16 games counted this season or last.']);
    expect(standing(bySlug('young'), 'u19', PAGE)).toEqual(['Not ranked at U-19.', '']);
  });

  it('tells a club with indoor games alone that it needs an outdoor one, at high school ages with both of them too', () => {
    const indoors = club('x', { kinds: ['indoor-only'], views: { u16: atAge(1), u19: atAge(1) }, absent: { u14: 'not-yet' } });
    // The label is of two seasons: the club may have played outdoors before them.
    const why = 'All its games this season and last were indoors, and a place needs one outdoors.';
    expect(standing(indoors, 'overall', PAGE)).toEqual(['No overall place yet.', why]);
    expect(standing(indoors, 'hs', PAGE)).toEqual(['No place at high school ages yet.', why]);
  });

  it('notes only what applies to the club', () => {
    const now = { championships: false };
    expect(notes(bySlug('first'), now)).toEqual([]);
    const all = club('x', {
      kinds: ['indoor-so-far'],
      views: { u14: atAge(1, [1, 1], 1, 1), u19: atAge(1, [1, 1], 1, 1) },
      absent: { u16: 'no-games' },
      notes: ['west', '7v7-u14'],
    });
    expect(notes(all, now)).toEqual([
      'No U-16 games at the events counted here, this season or last.',
      'All of its games so far this season were indoors.',
      'One event so far at U-14 and U-19.',
      'Its U-14 rank rests mostly on 7v7 games.',
      'Few games tie the West to the rest of the country, so its ranks are less sure.',
    ]);
    expect(notes(club('x', { views: { u14: atAge(1, [1, 1], 1, 1) }, absent: { u16: 'no-games', u19: 'no-games' } }), { championships: true })).toEqual([
      'No U-16 or U-19 games at the events counted here, this season or last.',
      'One event this season at U-14.',
    ]);
    expect(notes(club('x', { state: 'BC', notes: ['canada'] }), now)).toEqual(['Only its games at US events count here, not those at home in Canada.']);
    expect(notes(club('x', { notes: ['7v7-u14', '7v7-u16'] }), now)).toEqual(['Its U-14 and U-16 ranks rest mostly on 7v7 games.']);
  });
});

describe('a club ranked last season and not yet in this one', () => {
  const waits = (slug: string, was: PageClub['was'], over: Partial<PageClub> = {}): PageClub => ({
    ...club(slug, { state: 'CA', place: 'Encinitas, Calif.' }),
    was,
    ...over,
  });
  const SQUAD = waits(
    'devils',
    { overall: 29, hs: 34, u16: 39, u19: 22 },
    { name: 'Golf Devils', find: ['Hotel', 'Hotel County Red Devils'], also: [{ name: 'Hotel', at: [76, 355] }], members: ['golf', 'hotel'] },
  );
  const clubs: PageClub[] = [
    ...CLUBS,
    waits('late', { u14: 52 }, { name: 'Hayward' }),
    SQUAD,
    waits('mid', { overall: 97, hs: 94, u14: 97, u16: 70, u19: 127 }, { state: 'PA' }),
  ];
  const page: PageRankings = { ...PAGE, clubs };
  const waiting = (view: RankingView, by?: Parameters<typeof order>[2]) => slugs(order(page, view, by).waiting, clubs);

  it('is listed after the others, by last season’s place in the view, where the view has one of its age groups', () => {
    expect(waiting('overall')).toEqual(['devils', 'mid', 'late']);
    expect(waiting('hs')).toEqual(['devils', 'mid']);
    expect(waiting('u14')).toEqual(['late', 'mid']);
    expect(waiting('u19')).toEqual(['devils', 'mid']);
    expect(waiting('overall', { state: 'CA' })).toEqual(['devils', 'late']);
    for (const view of VIEWS) {
      const { ranked, rest } = order(page, view);
      expect([ranked, rest]).toEqual([order(PAGE, view).ranked, order(PAGE, view).rest]);
    }
  });

  it('is listed with its state in every view, so that no state of the select is empty in one', () => {
    for (const view of VIEWS) expect(waiting(view, { state: 'CA' }).sort(), view).toEqual(['devils', 'late']);
    expect(waiting('u14', { state: 'CA' })).toEqual(['late', 'devils']);
  });

  it('is found in every view, by the names of a joint squad’s clubs too, and stays listed while it is open', () => {
    for (const q of ['golf', 'hotel', 'county', 'red devils', 'Golf Devils']) expect(waiting('u14', { q }), q).toEqual(['devils']);
    expect(waiting('u19', { sel: clubs.findIndex((c) => c.slug === 'late') })).toEqual(['devils', 'mid', 'late']);
  });

  it('is what an address with a joint squad’s own slug or a member’s names', () => {
    const at = clubs.indexOf(SQUAD);
    expect(['devils', 'golf', 'hotel', 'nobody', null].map((slug) => clubAt(clubs, slug))).toEqual([at, at, at, -1, -1]);
    // A member that is a club of the list itself is that club.
    expect(clubAt([...clubs, club('golf')], 'golf')).toBe(clubs.length);
  });

  it('has last season’s place in words, and no number of this season’s', () => {
    const late = clubs[CLUBS.length]!;
    expect(VIEWS.map((v) => cells(SQUAD, v))).toEqual([
      ['29th last season'],
      ['34th last season'],
      ['Not ranked at U-14\nlast season'],
      ['39th last season'],
      ['22nd last season'],
    ]);
    // The line breaks before "last season", never inside "U-14".
    expect(cells(late, 'overall')).toEqual(['52nd at U-14\nlast season']);
    for (const view of VIEWS) {
      expect(rankText(SQUAD, view)).toBe('');
      expect(tags(SQUAD, view)).toEqual([]);
    }
    const file = { lastCounts: { overall: 154, hs: 140, u14: 149, u16: 155, u19: 164 }, minGames: 4 };
    const stand = (over: Partial<Parameters<typeof waitingStand>[0]>) => waitingStand({ last: SQUAD.was!, games: 0, ...over }, file);
    expect(stand({})).toEqual(['Not ranked yet this season: no games yet at the events counted here.', 'Last season 22nd of 164 at U-19 and 39th of 155 at U-16.']);
    expect(stand({ last: late.was!, games: 3 })).toEqual(['Not ranked yet this season: too few games so far, 3 of the 4 it needs at one age group.', 'Last season 52nd of 149 at U-14.']);
    // The Winter Escape's one division is open: its games rank nobody (§68.2).
    expect(stand({ uncounted: true })[0]).toBe('Not ranked yet this season: only open-division or co-ed games so far, which do not count toward the 4 it needs at one age group.');
    expect(sentence(SQUAD, 'overall')).toBe('29th last season, not ranked yet this season.');
    // The others' figures are a cell a column.
    expect(cells(bySlug('third'), 'overall')).toEqual([null, '2', '1']);
  });

  it('is named with its state when last season it stood above every club ranked there now', () => {
    const now = (rank: number): PageRankings => ({
      ...page,
      clubs: [club('hawks', { state: 'CA', views: { overall: place(67), u16: atAge(79), u19: atAge(rank) }, absent: { u14: 'not-yet' } }), SQUAD],
    });
    expect(bestWaiting(now(54), 'overall', 'CA')).toBe('Golf Devils, 22nd at U-19 last season, are not ranked yet.');
    expect(bestWaiting(now(54), 'u16', 'CA')).toBe('Golf Devils, 39th at U-16 last season, are not ranked yet.');
    expect(bestWaiting(now(54), 'hs', 'CA')).toBe('Golf Devils, 34th at high school ages last season, are not ranked yet.');
    // Not ranked there last season, below a club ranked now, and in another state.
    expect(bestWaiting(now(54), 'u14', 'CA')).toBe('');
    expect(bestWaiting(now(20), 'u19', 'CA')).toBe('');
    expect(bestWaiting(now(20), 'overall', 'CA')).toBe('');
    expect(bestWaiting(now(54), 'overall', 'PA')).toBe('');
    // A state with no club ranked in the view.
    expect(bestWaiting({ ...page, clubs: [waits('few', { u14: 60 }, { name: 'Few' })] }, 'overall', 'CA')).toBe('Few, 60th at U-14 last season, are not ranked yet.');
  });

  it('reaches the browser whole', () => {
    const got = unpack(JSON.parse(JSON.stringify(pack(page))) as ReturnType<typeof pack>);
    expect(got.clubs[clubs.indexOf(SQUAD)]).toMatchObject({ was: SQUAD.was, also: SQUAD.also, members: SQUAD.members, views: {} });
    for (const view of VIEWS) expect(order(got, view)).toEqual(order(page, view));
    expect(got.clubs[0]!.was).toBeUndefined();
  });
});

describe('the words around the list', () => {
  const season = {
    asOf: '2026-12-20',
    championships: false,
    season: '2026-27',
    counts: { overall: 103, hs: 88, u14: 94, u16: 104, u19: 119 },
    lastCounts: { overall: 154, hs: 140, u14: 149, u16: 155, u19: 164 },
    minGames: 4,
  };

  it('heads the clubs without a place, one or more', () => {
    expect(VIEWS.map((v) => restHeading(v, 39))).toEqual([
      '39 clubs with no overall place yet',
      '39 clubs with no place at high school ages yet',
      '39 clubs with no rank at U-14',
      '39 clubs with no rank at U-16',
      '39 clubs with no rank at U-19',
    ]);
    expect(restHeading('overall', 1)).toBe('1 club with no overall place yet');
    expect([0, 1, 19].map((n) => tallyWords(n, 'club'))).toEqual([', no club ranked', ', 1 club ranked', ', 19 clubs ranked']);
  });

  it('is provisional until a championship has been played', () => {
    expect(metaLine(season).join(' ')).toBe('Girls’ club field hockey, games through Dec 20. Provisional: no championship has been played yet.');
    expect(metaLine({ ...season, championships: true })[2]).toBe('');
    expect(rankingsDescription(season, 142)).toMatch(/^Where 142 girls’ field hockey clubs stand so far this season, .* Unofficial\.$/);
    expect(rankingsDescription({ ...season, championships: true }, 142)).toContain('stand in 2026–27, overall');
  });

  it('says who is ranked, and counts the clubs still without a number from the file', () => {
    const ranked = (waiting: number, over: Partial<typeof season> = {}) => howToRead({ ...season, ...over }, waiting, [])[4];
    const rule = 'A club is ranked once it has played 4 games at one age group this season.';
    const longer = 'Last season’s places were among more clubs: 164 at U-19, against 119 so far.';
    expect(ranked(52)).toBe(`${rule} The 52 ranked last season and not yet in this one are at the end of the list, without a number. ${longer}`);
    expect(ranked(1)).toContain(' The one ranked last season and not yet in this one is at the end of the list, ');
    expect(ranked(0)).toBe(rule);
    // Once the two seasons are alike, the second needs no comparing.
    expect(ranked(9, { championships: true, counts: { ...season.counts, u19: 160 } })).toBe(`${rule} The 9 ranked last season and not yet in this one are at the end of the list, without a number.`);
    expect(ranked(9, { championships: true })).toContain(longer);
    expect(listedOnce(season)).toBe('A club is listed once it has played 4 games at one age group, this season or last.');
  });

  it('says what Canada’s clubs are ranked on while there is one of them (§79)', () => {
    const rule = (...clubs: Parameters<typeof howToRead>[2][number][]) => howToRead(season, 0, clubs)[4];
    const at = [1, 1] as const;
    expect(rule({ at, state: 'PA' })).not.toContain('Canad');
    expect(rule({ at, state: 'PA' }, { at, state: 'AB' })).toContain('Canadian clubs are ranked on their games at US events alone.');
  });

  it('explains the marks on the map: a square, a waiting club’s ring, a squad’s second and a club on none, only while there is one', () => {
    const town = { at: [1, 2] as const, state: 'PA' };
    const squad = { ...town, also: [{ name: 'Other', at: [3, 4] as const }] };
    const waits = { ...town, was: { u14: 1 } };
    const [square, nowhere] = [{ at: null, state: 'PA' }, { at: null, state: null }];
    const key = (...clubs: Parameters<typeof howToRead>[2][number][]) => howToRead(season, 0, clubs).at(-1)!;
    const dot = 'On the map a dot is a club’s town, or the middle of the area it names. An empty ring is a club without a number: further down the list,';
    expect(key(town)).toBe(`${dot} or with no place in it.`);
    expect(key(town, waits)).toBe(`${dot} with no place in it, or ranked last season and not yet in this one.`);
    expect(key(town, squad)).toBe(`${dot} or with no place in it. A joint squad has one in its second town too.`);
    expect(key(town, square)).toContain(' A square is a club whose town is not known, set in the middle of its state. ');
    expect(key(square)).not.toContain('on the list alone');
    expect(key(town, nowhere)).toMatch(/ 1 club is on the list alone: no page says where it is from\.$/);
    expect(key(nowhere, nowhere)).toMatch(/ 2 clubs are on the list alone: no page says where they are from\.$/);
    expect(key(nowhere)).not.toContain('A square');
  });

  it('says what a range is of, and what an age group’s figure is, by the name the column has', () => {
    const words = howToRead(season, 0, []).join(' ');
    expect(words).toContain('its likely places today');
    expect(words).toContain('The bar does not say where a club will finish.');
    expect(words).toContain(`${columns('u14')[0]} is how many goals a game`);
  });

  it('explains the count beside a state by its own clubs', () => {
    expect(howToCount('Pennsylvania', 19)).toBe('“6/19” beside Pennsylvania means the map shows 6 of its 19 ranked clubs solid or numbered.');
    expect(howToCount('Pennsylvania', 1)).toContain('“1/1”');
  });
});

describe('what the browser gets', () => {
  it('is the same clubs, and orders and reads as they do', () => {
    const got = unpack(JSON.parse(JSON.stringify(pack(PAGE))) as ReturnType<typeof pack>);
    expect(got.clubs).toHaveLength(CLUBS.length);
    for (const view of VIEWS) {
      expect(order(got, view)).toEqual(order(PAGE, view));
      got.clubs.forEach((c, i) => {
        expect(standing(c, view, got)).toEqual(standing(CLUBS[i]!, view, PAGE));
        expect(sentence(c, view)).toBe(sentence(CLUBS[i]!, view));
        expect(tags(c, view)).toEqual(tags(CLUBS[i]!, view));
        expect(cells(c, view)).toEqual(cells(CLUBS[i]!, view));
      });
    }
    expect(got.clubs.map((c) => [c.slug, c.name, c.short, c.state, c.place, c.at])).toEqual(CLUBS.map((c) => [c.slug, c.name, c.short, c.state, c.place, c.at]));
  });
});
