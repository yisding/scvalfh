/**
 * The list of /college-rankings and the words in it (src/site/features/college/college-view.ts and college-notes.ts,
 * DESIGN §83), on made-up teams.
 */
import { describe, expect, it } from 'vitest';

import { numberWord } from '../../../../src/core/words';
import { COLLEGE_PARAMS } from '../../../../src/ingest/college-rating/params';
import { CollegeRankingsSchema, type CollegeRankings, type CollegeTeam, type CollegeView } from '../../../../src/domain/college-rating/rankings-schema';
import { collegeDescription, collegeTitle, howToRead, metaLine, recordLine } from '../../../../src/site/features/college/college-notes';
import { COLLEGES, VIEWS, pack, unpack } from '../../../../src/site/features/college/college-view';
import { mapWords } from '../../../../src/site/features/tournaments/rankings/map-headline';
import { nearness, stateOption } from '../../../../src/site/features/tournaments/rankings/listing';
import { readAddress, writeAddress } from '../../../../src/site/features/tournaments/rankings/rankings-list';
import { US_STATES } from '../../../../src/site/features/tournaments/rankings/us-states';

type Place = [rank: number, low: number, high: number];
function team(slug: string, division: CollegeTeam['division'], overall: Place | null, own: Place | null, over: Partial<CollegeTeam> = {}): CollegeTeam {
  const at = ([rank, ...range]: Place) => ({ rank, range });
  return {
    slug,
    name: slug,
    short: slug,
    find: [],
    state: 'PA',
    place: 'Reading, Pa.',
    at: [800, 250],
    division,
    conference: 'Patriot League',
    record: [10, 8, 0],
    elo: 1500,
    goals: 0,
    views: { ...(overall && { overall: at(overall) }), ...(own && { [division]: at(own) }) },
    last: null,
    ...over,
  };
}

const FILE: CollegeRankings = CollegeRankingsSchema.parse({
  season: 2026,
  through: '2026-12-06',
  complete: true,
  since: 2021,
  games: { season: 40, all: 200 },
  crossovers: { season: 3, all: 20 },
  homeEdge: 0.3,
  gaps: { d1d2: 4, d2d3: 2 },
  eloPerGoal: 180,
  minGames: 5,
  counts: { overall: 4, d1: 2, d2: 1, d3: 1 },
  lastCounts: { overall: 4, d1: 2, d2: 1, d3: 1 },
  teams: [
    team('ash', 'd1', [1, 1, 2], [1, 1, 2], { elo: 2100, goals: 1.5, state: 'NC', find: ['The Ashes'], conference: 'ACC' }),
    team('birch', 'd1', [2, 1, 3], [2, 1, 2], { elo: 1800, goals: -1.5 }),
    team('oak', 'd2', [3, 2, 3], [1, 1, 1], { elo: 1400 }),
    team('pine', 'd3', [4, 4, 4], [1, 1, 1], { elo: 700, conference: null }),
    team('elm', 'd3', null, null, { record: [0, 1, 0] }),
  ],
});
const page = unpack(pack(FILE, US_STATES));
const [ASH, BIRCH, OAK, PINE, ELM] = [0, 1, 2, 3, 4];
const names = (list: readonly number[]) => list.map((i) => page.clubs[i]!.slug);
const of = (i: number) => page.clubs[i]!;

describe('the lists', () => {
  it('have every team overall, and in a division its own alone', () => {
    const all = COLLEGES.order(page, 'overall');
    expect([names(all.ranked), names(all.rest), all.waiting]).toEqual([['ash', 'birch', 'oak', 'pine'], ['elm'], []]);
    const d3 = COLLEGES.order(page, 'd3');
    expect([names(d3.ranked), names(d3.rest)]).toEqual([['pine'], ['elm']]);
    expect(names(COLLEGES.order(page, 'd1', { state: 'NC' }).ranked)).toEqual(['ash']);
  });

  it('are as long for a state as the select says, in every view', () => {
    expect([stateOption(page, 'overall', 'PA'), stateOption(page, 'd3', 'PA')]).toEqual(['Pennsylvania (4)', 'Pennsylvania (2)']);
    for (const view of VIEWS) {
      const { ranked, rest } = COLLEGES.order(page, view, { state: 'PA' });
      expect(stateOption(page, view, 'PA'), view).toBe(`Pennsylvania (${ranked.length + rest.length})`);
    }
  });

  it('are searched through every division, by another name, a conference or a state', () => {
    const found = COLLEGES.order(page, 'd3', { q: 'ash' });
    expect([names(found.ranked), names(found.rest)]).toEqual([[], ['ash']]);
    expect(names(COLLEGES.order(page, 'overall', { q: 'patriot' }).ranked)).toEqual(['birch', 'oak']);
    expect(names(COLLEGES.order(page, 'overall', { q: 'north carolina' }).ranked)).toEqual(['ash']);
  });

  it('are searched without the words a short name leaves out, when nothing has them all', () => {
    for (const q of ['University of Birch', 'birch college', 'The Birch Uni']) expect(names(COLLEGES.order(page, 'overall', { q }).ranked), q).toEqual(['birch']);
    // Those words alone are no search for everything.
    expect(COLLEGES.order(page, 'overall', { q: 'university' })).toMatchObject({ ranked: [], rest: [], found: [] });
  });

  it('have the nearest first in a search: the name, a part of it, then a town or a state', () => {
    const clubs = [['Reading Oaks', 1], ['Birch', 2], ['Oak', 3], ['Ash', 0]].map(([name, rank], i) => ({ ...of(i), name: String(name), short: String(name), find: [], place: 'Oak Hill, Pa.', views: rank ? { overall: { rank: Number(rank), range: [1, 3] as const } } : {} }));
    const list = (q: string) => COLLEGES.order({ ...page, clubs }, 'overall', { q });
    expect(list('oak')).toMatchObject({ ranked: [2, 0, 1], rest: [3], found: [2, 0, 1, 3] });
    // One without a place in the view comes first by its own name all the same.
    expect(COLLEGES.order({ ...page, clubs: clubs.map((c, i) => (i === 2 ? { ...c, views: {} } : c)) }, 'overall', { q: 'oak' })).toMatchObject({ ranked: [0, 1], rest: [2, 3], found: [2, 0, 1, 3] });
    expect([nearness(clubs[0]!, 'READING  oaks'), nearness(clubs[0]!, 'read'), nearness(clubs[0]!, 'hill')]).toEqual([0, 1, 2]);
  });
});

describe('a row', () => {
  it('has the division and Elo overall, and goals and Elo in a division', () => {
    expect([COLLEGES.columns('overall'), COLLEGES.cells(of(ASH), 'overall')]).toEqual([['Division', 'Elo'], ['D-I', '2100']]);
    expect([COLLEGES.columns('d1'), COLLEGES.cells(of(BIRCH), 'd1')]).toEqual([['Goals vs. average', 'Elo'], ['−1.5', '1800']]);
    expect(COLLEGES.cells(of(ELM), 'overall')).toEqual(['D-III', null]);
  });

  it('has as many figures as the list has columns, in every view', () => {
    for (const view of VIEWS) for (const t of page.clubs) expect(COLLEGES.cells(t, view)).toHaveLength(COLLEGES.columns(view).length);
  });

  it('is labelled with the conference, and with the division where a search found it from another’s list', () => {
    expect(COLLEGES.tags(of(ASH), 'overall')).toEqual(['ACC']);
    expect(COLLEGES.tags(of(ASH), 'd3')).toEqual(['D-I', 'ACC']);
    expect(COLLEGES.tags(of(PINE), 'd3')).toEqual([]);
  });

  it('is read out as a sentence', () => {
    expect(COLLEGES.sentence(of(ASH), 'overall')).toBe('Likely 1st to 2nd. D-I, Elo 2100.');
    expect(COLLEGES.sentence(of(BIRCH), 'd1')).toBe('Likely 1st to 2nd. minus 1.5 goals, Elo 1800.');
    expect(COLLEGES.sentence(of(ELM), 'd3')).toBe('D-III, not ranked.');
    // A few are below zero.
    expect(COLLEGES.sentence({ ...of(BIRCH), elo: -40 }, 'd1')).toBe('Likely 1st to 2nd. minus 1.5 goals, Elo minus 40.');
    expect(COLLEGES.cells({ ...of(BIRCH), elo: -40 }, 'd1')).toEqual(['−1.5', '−40']);
  });

  it('opens on where the team stands, or why it has no place', () => {
    expect(COLLEGES.standing(of(BIRCH), 'overall', page)).toEqual(['2nd of 4 overall, most likely 1st to 3rd.', '1st of 3 in Pennsylvania.']);
    expect(COLLEGES.standing(of(ASH), 'd1', { ...page, complete: false })).toEqual(['1st of 2 in D-I so far, most likely 1st to 2nd.', 'The only one ranked in North Carolina.']);
    expect(COLLEGES.standing(of(ELM), 'overall', page)).toEqual(['Not ranked overall.', 'It takes 5 games in a season.']);
    expect(COLLEGES.standing(of(ASH), 'd3', page)).toEqual(['Not ranked in D-III.', '']);
  });

  it('says its record and rating', () => {
    expect(recordLine(FILE.teams[ASH]!, FILE)).toBe('Won 10, lost 8 in 2026. Elo 2100, 1.5 goals a game better than the average D-I team.');
    expect(recordLine({ ...FILE.teams[BIRCH]!, record: [1, 2, 3] }, { season: 2026, complete: false })).toBe('Won 1, lost 2, tied 3 so far in 2026. Elo 1800, 1.5 goals a game worse than the average D-I team.');
    expect(recordLine(FILE.teams[OAK]!, FILE)).toContain('Elo 1400, level with the average D-II team.');
    expect(recordLine(FILE.teams[ELM]!, FILE)).toBe('Won 0, lost 1 in 2026.');
  });
});

describe('the address', () => {
  const where = (address: string) => {
    const { search, hash } = new URL(address, 'https://example.org/college-rankings');
    return { search, hash };
  };
  const read = (address: string) => readAddress<CollegeView>(where(address), page.clubs, COLLEGES);

  it('names a division and a team', () => {
    expect(read('?division=d2&team=oak')).toEqual({ view: 'd2', state: '', sel: OAK });
    expect(writeAddress(where('?age=u19'), { view: 'd2', state: 'PA', sel: OAK }, page.clubs, COLLEGES)).toBe('?division=d2&state=pa&team=oak&age=u19');
  });

  it('opens a team of another division overall', () => {
    expect(read('?division=d3&team=oak')).toEqual({ view: 'overall', state: '', sel: OAK });
  });
});

describe('the words', () => {
  it('over the map are of teams', () => {
    const { nationalWords, stateLine } = mapWords(COLLEGES);
    const country = { view: 'd3' as const, seen: [], provinces: new Set<string>(), all: 164, moved: false, wide: true, rest: 1 };
    expect(nationalWords(country)).toEqual(['164 teams are ranked in D-III', '1 more has no rank there']);
    expect(stateLine('overall', 2, 0, 1)).toBe('2 teams ranked overall, best 1st');
    expect(stateLine('d3', 0, 0, 0)).toBe('No team in D-III');
  });

  it('under the title say the season, whether it is over, and whose ratings these are', () => {
    expect(metaLine(FILE).join(' ')).toBe('The 2026 season, through Dec 6. This site’s own ratings, not the NCAA’s or the coaches’.');
    expect(metaLine({ ...FILE, complete: false })[0]).toBe('The 2026 season so far, through');
    expect(collegeTitle(FILE)).toBe('College field hockey rankings 2026');
    expect(collegeDescription(FILE)).toContain('Where 5 NCAA field hockey teams stand in 2026, D-I, D-II and D-III on one list');
  });

  it('on how to read it have the file’s own numbers', () => {
    const words = howToRead(FILE).join('\n');
    expect(words).toContain(`as much as ${numberWord(COLLEGE_PARAMS.carryWeight)} games`);
    for (const said of ['180 points are one goal', '20 games between divisions since 2021, 3 of them in 2026', 'played 5 games', 'The one that did not is at the end']) expect(words).toContain(said);
  });
});
