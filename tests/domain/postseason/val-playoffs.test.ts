/**
 * src/domain/postseason/league-tournament.ts for the Valley Athletic League: its rules can leave two teams level on a
 * seed (VAL Soccer Rules T1-T3 name nothing after goal differential), and its schedule page then says who plays where.
 * This file sets the switch before importing anything that reads it, and vitest runs each test file in its own module
 * graph. The MCAL's tournament is league-tournament.test.ts beside it.
 */
import { beforeAll, describe, expect, it, vi } from 'vitest';

import type { LeagueConfig } from '../../../src/catalog/leagues/config/shape';
import type { Game } from '../../../src/model/game';
import type { Standing } from '../../../src/model/standings';

let t: typeof import('../../../src/domain/postseason/league-tournament');
let VAL: LeagueConfig;

beforeAll(async () => {
  vi.stubEnv('SCVAL_SPORT', 'val-soccer');
  vi.resetModules();
  t = await import('../../../src/domain/postseason/league-tournament');
  VAL = (await import('../../../src/catalog/leagues/leagues')).getLeague('val');
});

function row(slug: string, place: number, tiedWith: string[] = []): Standing {
  return {
    teamId: `val-${slug}`, slug, division: 'val', hasReportedResults: true, computed: { place },
    tiebreak: { tiedWith: tiedWith.map((s) => `val-${s}`) },
  } as unknown as Standing;
}

/** The page's playoff game G<n>, won by `winner`; not played yet when that is left out. */
function playoff(n: number, date: string, home: string, away: string, winner?: string): Game {
  const side = (slug: string) => ({
    teamId: `val-${slug}`, slug, name: slug,
    score: winner ? (slug === winner ? 2 : 0) : null,
    result: winner ? (slug === winner ? 'W' : 'L') : null,
  });
  return {
    contestId: `teamsideline:731407-g${n}`, dateKey: date, dateLocal: `${date}T16:00:00`, home: side(home), away: side(away),
    status: winner ? 'final' : 'scheduled', decider: winner ? 'REG' : null, countsFor: null,
    postseason: { kind: 'mcal-tournament', leagueId: 'val', via: 'league-postseason-window' },
  } as unknown as Game;
}

/** Blach and Kennedy are level in 3rd, and nothing in the rules parts them. */
const LEVEL = () => [
  row('crittenden', 1), row('cupertino-ms', 2), row('blach', 3, ['kennedy']), row('kennedy', 3, ['blach']),
  row('egan', 5), row('hyde', 6), row('graham', 7),
];
const ALL = (): Game[] => [
  playoff(1, '2027-02-01', 'blach', 'egan', 'blach'),
  playoff(2, '2027-02-01', 'kennedy', 'hyde', 'hyde'),
  playoff(3, '2027-02-02', 'crittenden', 'blach', 'blach'),
  playoff(4, '2027-02-02', 'cupertino-ms', 'hyde', 'cupertino-ms'),
  playoff(5, '2027-02-04', 'cupertino-ms', 'blach', 'blach'),
];

const build = (rows: Standing[], games: Game[], asOf: string) => t.buildLeagueTournament(VAL, rows, games, 'tournament', asOf);
const seats = (p: ReturnType<typeof build>) => p.seeds.map((s) => s.seat.map((x) => x.slug).join('/'));
const words = (p: ReturnType<typeof build>, slug: string) =>
  t.tournamentOutcomeCopy(t.tournamentOutcome(p, slug), slug, VAL, { label: 'ladder', sentence: 'the table’s words' }).sentence;

describe('two teams level on a seed', () => {
  it('claims no game for either until the league’s page has one', () => {
    const p = build(LEVEL(), [], '2027-02-01');
    expect(seats(p)).toEqual(['crittenden', 'cupertino-ms', 'blach/kennedy', 'blach/kennedy', 'egan', 'hyde']);
    expect(words(p, 'blach')).toBe('the table’s words');
    expect(words(p, 'kennedy')).toBe('the table’s words');
    expect(words(p, 'egan')).toBe('Egan plays Blach or Kennedy in the VAL playoffs quarterfinal, Mon Feb 1, 4 PM PT.');
    expect(words(p, 'crittenden')).toBe('Crittenden plays the winner of 4 v 5 in the VAL playoffs semifinal, Tue Feb 2, 4 PM PT at home.');
  });

  it('takes the seats from the published games, one game settling both', () => {
    const p = build(LEVEL(), [playoff(1, '2027-02-01', 'blach', 'egan')], '2027-02-01');
    expect(seats(p)).toEqual(['crittenden', 'cupertino-ms', 'kennedy', 'blach', 'egan', 'hyde']);
    expect(words(p, 'kennedy')).toBe('Kennedy plays Hyde in the VAL playoffs quarterfinal, Mon Feb 1, 4 PM PT at home.');
  });

  it('reads every result through to the champion', () => {
    const p = build(LEVEL(), ALL(), '2027-02-05');
    expect(p.games.map((g) => g.game?.contestId)).toEqual([1, 2, 3, 4, 5].map((n) => `teamsideline:731407-g${n}`));
    expect(p.status).toBe('complete');
    expect(p.champion).toMatchObject({ slug: 'blach', seed: 4 });
    expect(words(p, 'kennedy')).toBe('Kennedy lost its VAL playoffs quarterfinal to Hyde, 2–0, on Mon Feb 1.');
  });
});

it('follows the league where it seeded in another order than the table, a 7th-place team included', () => {
  const rows = [
    row('cupertino-ms', 1), row('crittenden', 2), row('egan', 3), row('kennedy', 4), row('blach', 5), row('graham', 6), row('hyde', 7),
  ];
  const p = build(rows, ALL(), '2027-02-05');
  expect(seats(p)).toEqual(['crittenden', 'cupertino-ms', 'kennedy', 'blach', 'egan', 'hyde']);
  expect(p.champion).toMatchObject({ slug: 'blach', seed: 4 });
  expect(t.tournamentOutcome(p, 'graham')).toEqual({ kind: 'below-line', over: true });
  expect(words(p, 'graham')).toBe('The six-team VAL playoffs were played without Graham; its season ended with its last league game.');
});
