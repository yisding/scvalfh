/**
 * ccsField (src/site/features/playoffs/ccs-field.ts): the field CCS seeded, over built brackets of two games each. It
 * is no field at all until the seeding meeting's day and until every division of the tournament page is read, since a
 * team out of it is told its season is over.
 */
import { describe, expect, it } from 'vitest';

import type { CcsConfig } from '../../../../src/catalog/leagues/config/shape';
import { getTeamBySlug } from '../../../../src/catalog/teams/teams';
import type { CcsSeeds } from '../../../../src/domain/postseason/ccs-bracket-schema';
import type { Game } from '../../../../src/model/game';
import type { TournamentBracket, TournamentBracketMatchup, TournamentBracketSide } from '../../../../src/model/postseason';
import { ccsField } from '../../../../src/site/features/playoffs/ccs-field';
import { game } from '../../../support/game-builder';

const SEEDED = '2026-10-29';
const TOURNAMENT: CcsConfig['tournament'] = {
  id: 't', division1BracketId: 'd1', division2BracketId: 'd2', otherBrackets: [{ name: 'Open Division - Pool Play', id: 'open' }],
};

const side = (slug: string | null, from: string | null = null): TournamentBracketSide => ({
  teamId: slug === null ? null : (getTeamBySlug(slug)?.id ?? slug), name: slug, seed: null, score: null, from,
});
const matchup = (id: string, sides: [TournamentBracketSide, TournamentBracketSide], extra: Partial<TournamentBracketMatchup> = {}): TournamentBracketMatchup => ({
  id, round: 'Semi Finals', roundDate: '2026-11-04', next: null, contestId: null, dateLocal: null, bye: false, winner: null, site: null, sides, ...extra,
});
/** A bracket of three teams: one with a bye into the final, two who play for the other place. */
const bracket = (bracketId: string, [a, b, c]: readonly [string, string, string], event: TournamentBracket['event'] = 'ccs'): TournamentBracket => ({
  event, tournament: 'T', bracketId, name: bracketId, url: 'https://www.maxpreps.com/x.htm',
  matchups: [
    matchup(`${bracketId}-bye`, [side(a), side(null)], { bye: true, next: `${bracketId}-final` }),
    matchup(`${bracketId}-semi`, [side(b), side(c)], { next: `${bracketId}-final` }),
    matchup(`${bracketId}-final`, [side(a, `${bracketId}-bye`), side(null, `${bracketId}-semi`)], { round: 'Finals' }),
  ],
});
const pool = (home: string, away: string): Game => ({
  ...game({ home, away, date: '2026-10-31', league: false, official: null, postseason: null }),
  bracket: { published: true, name: 'Open Division - Pool Play', bracketId: 'open' } as Game['bracket'],
});

const d1 = bracket('d1', ['leigh', 'los-altos', 'homestead']);
const d2 = bracket('d2', ['palo-alto', 'prospect', 'a-school-outside-the-registry']);
const open = pool('mitty', 'st-ignatius');
const field = (over: Partial<Parameters<typeof ccsField>[0]> = {}) =>
  ccsField({ seeds: null, playoffs: { brackets: [d1, d2], games: [open] }, tournament: TOURNAMENT, seededOn: SEEDED, today: '2026-10-29', ...over });

describe('ccsField', () => {
  it('is every team of the published brackets and of a round robin’s games, ours by slug and all of them counted', () => {
    expect(field()?.size).toBe(8);
    expect([...field()!.slugs].sort()).toEqual(['homestead', 'leigh', 'los-altos', 'mitty', 'palo-alto', 'prospect', 'st-ignatius']);
  });

  it('is unknown before the seeding meeting’s day, and where MaxPreps has no tournament', () => {
    expect(field({ today: '2026-10-28' })).toBeNull();
    expect(field({ tournament: null })).toBeNull();
  });

  it('is unknown while a division is missing, a CIF State bracket never standing in for one', () => {
    expect(field({ playoffs: { brackets: [d1], games: [open] } })).toBeNull();
    expect(field({ playoffs: { brackets: [d1, { ...d2, event: 'cif' }], games: [open] } })).toBeNull();
    expect(field({ playoffs: { brackets: [d1, d2], games: [] } })).toBeNull();
    expect(field({ playoffs: { games: [open] } })).toBeNull();
  });

  it('is unknown while an opening game waits for a team; a bye and a later round do not wait', () => {
    const waiting = structuredClone(d2);
    waiting.matchups[1].sides[1] = side(null);
    expect(field({ playoffs: { brackets: [d1, waiting], games: [open] } })).toBeNull();
  });

  it('is the owner’s seed file where one is filled', () => {
    const seeds = { divisions: [{ name: 'Division 1', seeds: [{ seed: 1, slug: 'leigh' }, { seed: 2, slug: 'palo-alto' }] }] } as unknown as CcsSeeds;
    expect(field({ seeds, playoffs: { games: [] }, tournament: null })).toEqual({ size: 2, slugs: new Set(['leigh', 'palo-alto']) });
    expect(field({ seeds, today: '2026-10-28' })).toBeNull();
  });
});
