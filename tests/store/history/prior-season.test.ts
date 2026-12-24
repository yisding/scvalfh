/**
 * Last season's results (src/domain/history/prior-season-schema.ts, data/field-hockey/prior-season.json; DESIGN §20.1): the committed
 * file's promises, the schema that holds it to them, and the normalization scripts/season/fetch-prior-season.ts
 * runs over each team's MaxPreps feed, on synthetic rows.
 */

import { describe, expect, it } from 'vitest';

import { readFileSync } from 'node:fs';
import path from 'node:path';

import { getPriorSeason } from '../../../src/store/history/prior-season';
import {
  PriorSeasonSchema,
  previousMaxprepsYear,
  seasonLabel,
  seasonWindow,
  type PriorSeason,
} from '../../../src/domain/history/prior-season-schema';
import {
  PRIOR_EXCLUDED_CONTEST_IDS,
  PRIOR_SHOOTOUTS,
  priorGamesFromFeeds,
} from '../../../src/ingest/sources/maxpreps/prior-season';
import { SEASON_YEAR } from '../../../src/catalog/sports/current-season';
import { ScheduleRowSchema, type ScheduleRow } from '../../../src/ingest/sources/maxpreps/payload';
import { SPORT, SPORT_IDS } from '../../../src/catalog/sports/current';
import { TEAMS, getTeamBySlug } from '../../../src/catalog/teams/teams';
import { sportDataDir } from '../../../src/ingest/player-registry/registry-file';
import { REPO } from '../../support/helpers';

describe('data/field-hockey/prior-season.json', () => {
  const file = getPriorSeason();

  it('is the season before this one, so the next-season bootstrap cannot forget it', () => {
    expect(file.maxprepsYear).toBe(previousMaxprepsYear(SEASON_YEAR));
    expect(file.season).toBe(seasonLabel(file.maxprepsYear));
  });

  it('holds finals between two registry teams, once each, inside its season', () => {
    const ids = new Set(TEAMS.map((t) => t.id));
    const { from, to } = seasonWindow(file.season);
    expect(new Set(file.games.map((g) => g.contestId)).size).toBe(file.games.length);
    for (const g of file.games) {
      expect(ids.has(g.homeId) && ids.has(g.awayId), g.contestId).toBe(true);
      expect(g.date >= from && g.date <= to, g.contestId).toBe(true);
    }
    // Sorted by date, then contest id, as the script writes it.
    const keys = file.games.map((g) => `${g.date} ${g.contestId}`);
    expect(keys).toEqual([...keys].sort());
  });

  it('leaves out every contest excluded by hand, and gives every registry team a final to start from', () => {
    // Every hand exclusion names a contest the file does not hold.
    const ids = new Set(file.games.map((g) => g.contestId));
    for (const id of Object.keys(PRIOR_EXCLUDED_CONTEST_IDS)) expect(ids.has(id), id).toBe(false);
    // The list is every sport's: each sport's file counts the ids its own feeds held.
    const counted = SPORT_IDS.map((sport) => (JSON.parse(readFileSync(path.join(REPO, sportDataDir(sport), 'prior-season.json'), 'utf8')) as PriorSeason).excluded.excludedByConfig);
    expect(Object.keys(PRIOR_EXCLUDED_CONTEST_IDS)).toHaveLength(counted.reduce((a, b) => a + b, 0));
    // Every registry team has at least one final, so every one starts from a prior rating.
    const played = new Set(file.games.flatMap((g) => [g.homeSlug, g.awaySlug]));
    expect(TEAMS.filter((t) => !played.has(t.slug)).map((t) => t.slug)).toEqual([]);
  });
});

describe('the shootouts MaxPreps stores as wins', () => {
  it('are each level, at the score the game was played to, in the sport’s prior-season file', () => {
    const games = (['field-hockey', 'soccer'] as const).flatMap(
      (sport) => (JSON.parse(readFileSync(path.join(REPO, sportDataDir(sport), 'prior-season.json'), 'utf8')) as PriorSeason).games,
    );
    for (const [id, { level, site, why }] of Object.entries(PRIOR_SHOOTOUTS)) {
      const found = games.filter((g) => g.contestId === id);
      expect(found, why).toMatchObject([{ homeScore: level, awayScore: level, ...(site ? { site } : {}) }]);
    }
  });
});

describe('PriorSeasonSchema', () => {
  const fremont = getTeamBySlug('fremont')!;
  const saratoga = getTeamBySlug('saratoga')!;
  const base: PriorSeason = {
    season: '2025-26',
    maxprepsYear: '25-26',
    sportSeasonId: 'x',
    source: 'maxpreps-api',
    fetchedAt: '2025-12-01T00:00:00.000Z',
    excluded: { deleted: 0, notFinal: 0, outsideRegistry: 0, forfeit: 0, unscored: 0, excludedByConfig: 0 },
    games: [
      {
        contestId: 'c1',
        date: '2025-09-10',
        homeId: fremont.id,
        homeSlug: 'fremont',
        awayId: saratoga.id,
        awaySlug: 'saratoga',
        homeScore: 2,
        awayScore: 1,
        site: 'home',
      },
    ],
  };
  const issues = (file: unknown) => {
    const r = PriorSeasonSchema.safeParse(file);
    return r.success ? [] : r.error.issues.map((i) => i.message);
  };

  it('accepts a well-formed file', () => {
    expect(issues(base)).toEqual([]);
  });

  it('accepts a final between two EAL teams and one between an EAL and an MCAL team', () => {
    const [chico, davis, pv, redwood] = ['chico', 'davis', 'pleasant-valley', 'redwood'].map((s) => getTeamBySlug(s)!);
    const game = (contestId: string, home: typeof chico, away: typeof chico) => ({
      contestId,
      date: '2025-10-15',
      homeId: home.id,
      homeSlug: home.slug,
      awayId: away.id,
      awaySlug: away.slug,
      homeScore: 1,
      awayScore: 0,
      site: 'home' as const,
    });
    expect(chico.league).toBe('eal');
    expect(redwood.league).toBe('mcal');
    expect(issues({ ...base, games: [game('eal-eal', chico, davis)] })).toEqual([]);
    expect(issues({ ...base, games: [game('eal-mcal', pv, redwood)] })).toEqual([]);
  });

  it('rejects a contest listed twice, a team playing itself, a wrong slug and a date out of season', () => {
    const g = base.games[0];
    expect(issues({ ...base, games: [g, g] })).toContain('contest c1 is listed twice');
    expect(issues({ ...base, games: [{ ...g, awayId: g.homeId, awaySlug: g.homeSlug }] })).toContain('a team plays itself');
    expect(issues({ ...base, games: [{ ...g, homeSlug: 'saratoga' }] }).join()).toMatch(/is not that registry team/);
    expect(issues({ ...base, games: [{ ...g, date: '2024-09-10' }] })).toContain('2024-09-10 is outside the 2025-26 season');
    expect(issues({ ...base, maxprepsYear: '24-25' })).toContain('24-25 does not name 2025-26');
  });
});

describe('season helpers', () => {
  it('names the season before, and its window', () => {
    expect(previousMaxprepsYear('26-27')).toBe('25-26');
    expect(previousMaxprepsYear('00-01')).toBe('99-00');
    expect(seasonLabel('25-26')).toBe('2025-26');
    expect(seasonWindow('2025-26')).toEqual({ from: '2025-07-01', to: '2026-01-31' });
  });
});

// ---------------------------------------------------------------- the normalization

interface Side {
  slug?: string;
  /** A school outside the registry. */
  outsider?: string;
  score: number | null;
  /** 0 home, 1 away, 2 neutral. */
  at: 0 | 1 | 2;
  forfeit?: boolean;
  /** MaxPreps' shootout column. */
  b7?: number | null;
}

/** One schedule row as MaxPreps' schedule-calculated/v1 returns it, parsed by the client's schema. */
function row(contestId: string, sides: [Side, Side], opts: { state?: number; date?: string } = {}): ScheduleRow {
  const teams = sides.map((s) => {
    const team = s.slug ? getTeamBySlug(s.slug)! : null;
    return {
      teamId: team ? team.id : `outsider-${s.outsider}`,
      name: team ? team.name : s.outsider!,
      score: s.score,
      result: null,
      homeAwayType: s.at,
      contestType: 1,
      isForfeit: s.forfeit ?? false,
      isTeamTBA: false,
      isDeleted: false,
      ...(s.b7 === undefined ? {} : { b7: s.b7 }),
    };
  });
  return ScheduleRowSchema.parse({
    contest: { contestId, date: `${opts.date ?? '2025-09-10'}T16:00:00`, teams },
    calculatedFields: {
      contestId,
      contestState: opts.state ?? 4,
      canonicalUrl: null,
      isDateTba: false,
      isTimeTba: false,
      contestDateInGMT: `${opts.date ?? '2025-09-10'}T23:00:00`,
      teamsCalculated: [],
    },
  });
}

describe('priorGamesFromFeeds', () => {
  it('keeps one game per contest from both teams’ feeds, host first', () => {
    // Saratoga's feed lists the home side second; Fremont's lists it first.
    const fromFremont = row('c1', [{ slug: 'fremont', score: 3, at: 0 }, { slug: 'saratoga', score: 1, at: 1 }]);
    const fromSaratoga = row('c1', [{ slug: 'saratoga', score: 1, at: 1 }, { slug: 'fremont', score: 3, at: 0 }]);
    const r = priorGamesFromFeeds(new Map([['fremont', [fromFremont]], ['saratoga', [fromSaratoga]]]));
    expect(r.conflicts).toEqual([]);
    expect(r.games).toHaveLength(1);
    expect(r.games[0]).toMatchObject({ homeSlug: 'fremont', awaySlug: 'saratoga', homeScore: 3, awayScore: 1, site: 'home' });
  });

  it('marks a game neutral when either side is, and puts the host second when MaxPreps does', () => {
    const neutral = row('c2', [{ slug: 'fremont', score: 0, at: 2 }, { slug: 'saratoga', score: 0, at: 2 }]);
    const hostSecond = row('c3', [{ slug: 'fremont', score: 1, at: 1 }, { slug: 'saratoga', score: 2, at: 0 }]);
    const r = priorGamesFromFeeds(new Map([['fremont', [neutral, hostSecond]]]));
    expect(r.games.map((g) => [g.contestId, g.site, g.homeSlug, g.homeScore])).toEqual([
      ['c2', 'neutral', 'fremont', 0],
      ['c3', 'home', 'saratoga', 2],
    ]);
  });

  it('leaves out deleted, unfinished, outside, forfeited and unscored contests, counting each once', () => {
    const feeds = new Map([
      [
        'fremont',
        [
          row('d', [{ slug: 'fremont', score: 1, at: 0 }, { slug: 'saratoga', score: 0, at: 1 }], { state: 1 }),
          row('p', [{ slug: 'fremont', score: null, at: 0 }, { slug: 'saratoga', score: null, at: 1 }], { state: 2 }),
          row('o', [{ slug: 'fremont', score: 5, at: 0 }, { outsider: 'Gunn', score: 0, at: 1 }]),
          row('f', [{ slug: 'fremont', score: 1, at: 0, forfeit: true }, { slug: 'saratoga', score: 0, at: 1 }]),
          row('u', [{ slug: 'fremont', score: null, at: 0 }, { slug: 'saratoga', score: 2, at: 1 }]),
        ],
      ],
      [
        'saratoga',
        [
          row('d', [{ slug: 'fremont', score: 1, at: 0 }, { slug: 'saratoga', score: 0, at: 1 }], { state: 1 }),
          row('f', [{ slug: 'fremont', score: 1, at: 0, forfeit: true }, { slug: 'saratoga', score: 0, at: 1 }]),
        ],
      ],
    ]);
    const r = priorGamesFromFeeds(feeds);
    expect(r.games).toEqual([]);
    expect(r.excluded).toEqual({ deleted: 1, notFinal: 1, outsideRegistry: 1, forfeit: 1, unscored: 1, excludedByConfig: 0 });
    // The forfeit is named once, so no other source's score of it is added.
    expect(r.forfeits).toEqual([{ date: '2025-09-10', homeSlug: 'fremont', awaySlug: 'saratoga' }]);
  });

  it('sets a listed shootout to the score it was played to, and names one that is not listed', () => {
    const shootout = (id: string) => row(id, [{ slug: 'fremont', score: 4, at: 0, b7: 4 }, { slug: 'saratoga', score: 3, at: 1, b7: 3 }]);
    const level = row('level', [{ slug: 'fremont', score: 1, at: 0, b7: 5 }, { slug: 'saratoga', score: 1, at: 1, b7: 4 }]);
    // Zeros or nothing in the column are no tally.
    const inPlay = row('play', [{ slug: 'fremont', score: 2, at: 0, b7: 0 }, { slug: 'saratoga', score: 1, at: 1, b7: 0 }]);
    const none = row('none', [{ slug: 'fremont', score: 2, at: 0, b7: null }, { slug: 'saratoga', score: 1, at: 1 }]);
    const feeds = new Map([['fremont', [shootout('known'), shootout('new'), level, inPlay, none]]]);
    const r = priorGamesFromFeeds(feeds, undefined, {}, { known: { level: 0, site: 'neutral', why: 'a report' } });
    expect(Object.fromEntries(r.games.map((g) => [g.contestId, [g.homeScore, g.awayScore, g.site]]))).toEqual({
      known: [0, 0, 'neutral'],
      new: [4, 3, 'home'],
      level: [1, 1, 'home'],
      play: [2, 1, 'home'],
      none: [2, 1, 'home'],
    });
    // Where a game cannot end level, the column is an overtime period (basketball), and is not read.
    expect(r.unsettledShootouts).toEqual(
      SPORT.scoring.allowsTies ? ['contest new (2025-09-10, fremont 4-3 saratoga): shootout column 4-3'] : [],
    );
  });

  it('leaves out a contest named as a duplicate, counting it once across both feeds', () => {
    const dup = row('x', [{ slug: 'fremont', score: 3, at: 0 }, { slug: 'saratoga', score: 0, at: 1 }]);
    const kept = row('k', [{ slug: 'fremont', score: 3, at: 0 }, { slug: 'saratoga', score: 0, at: 1 }]);
    const r = priorGamesFromFeeds(new Map([['fremont', [dup, kept]], ['saratoga', [dup]]]), undefined, { x: 'a duplicate of k' });
    expect(r.games.map((g) => g.contestId)).toEqual(['k']);
    expect(r.excluded.excludedByConfig).toBe(1);
  });

  it('reports a contest whose two feeds disagree, and leaves it out', () => {
    const a = row('c4', [{ slug: 'fremont', score: 2, at: 0 }, { slug: 'saratoga', score: 1, at: 1 }]);
    const b = row('c4', [{ slug: 'fremont', score: 2, at: 0 }, { slug: 'saratoga', score: 2, at: 1 }]);
    const r = priorGamesFromFeeds(new Map([['fremont', [a]], ['saratoga', [b]]]));
    expect(r.games).toEqual([]);
    expect(r.conflicts).toHaveLength(1);
    expect(r.conflicts[0]).toMatch(/^contest c4 \(2025-09-10, fremont v saratoga\): the two feeds disagree/);
  });

  it('reports a contest one feed hosts and the other calls neutral, whichever feed comes first', () => {
    // Same score, same side listed first: only the site differs, and it decides the home edge.
    const hosted = row('c5', [{ slug: 'fremont', score: 2, at: 0 }, { slug: 'saratoga', score: 1, at: 1 }]);
    const neutral = row('c5', [{ slug: 'fremont', score: 2, at: 2 }, { slug: 'saratoga', score: 1, at: 2 }]);
    for (const [first, second] of [[hosted, neutral], [neutral, hosted]]) {
      const r = priorGamesFromFeeds(new Map([['fremont', [first]], ['saratoga', [second]]]));
      expect(r.games).toEqual([]);
      expect(r.conflicts).toHaveLength(1);
    }
  });
});
