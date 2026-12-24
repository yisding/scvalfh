/**
 * scripts/lib/club-rosters-carry.mjs: a club-roster fetch keeps the players an earlier read listed when the source
 * stops listing them (owner decision, 2026-12-12), and the fresh read wins once it lists players again.
 */

import { describe, expect, it } from 'vitest';

import { carryForward, withCarryNote } from '../../scripts/lib/club-rosters-carry.mjs';

const P = (first: string) => ({ firstName: first, lastName: 'Made-Up', gradYear: null, position: null, playerType: null });
const team = (over: Record<string, unknown>) => ({ league: 'l1', teamId: 1, url: 'https://example.org/t/1', hidden: 0, tooYoung: 0, players: [], ...over });
const league = (id: string) => ({ id });

describe('carryForward', () => {
  it('keeps the last-read players of a team whose page now lists nobody, with the day they were last listed', () => {
    const previous = { fetchedAt: '2026-11-27T05:00:00.000Z', teams: [team({ players: [P('Ann')] })], leagues: [league('l1')] };
    const r = carryForward({ previous, teams: [team({})], leagues: [league('l1')], readLeagues: new Set(['l1']), today: '2026-12-12' });
    expect(r.emptied).toBe(1);
    expect(r.teams[0].players).toEqual([P('Ann')]);
    expect(r.teams[0].carriedForward).toEqual({ reason: 'emptied', lastListed: '2026-11-27', since: '2026-12-12' });
    expect(r.note).toMatch(/^Carried forward /);
  });

  it('keeps the first days across later empty reads, and lets a read that lists players replace the team', () => {
    const carried = team({ players: [P('Ann')], carriedForward: { reason: 'emptied', lastListed: '2026-11-27', since: '2026-12-12' } });
    const previous = { fetchedAt: '2026-12-12T05:00:00.000Z', teams: [carried], leagues: [league('l1')] };
    const again = carryForward({ previous, teams: [team({})], leagues: [league('l1')], readLeagues: new Set(['l1']), today: '2026-12-19' });
    expect(again.teams[0].carriedForward).toEqual({ reason: 'emptied', lastListed: '2026-11-27', since: '2026-12-12' });
    const back = carryForward({ previous, teams: [team({ players: [P('Bea')] })], leagues: [league('l1')], readLeagues: new Set(['l1']), today: '2026-12-19' });
    expect(back.teams).toEqual([team({ players: [P('Bea')] })]);
    expect(back.note).toBeNull();
  });

  it('keeps a team no longer in its league, with the league entry, but only for the leagues the fetch reads', () => {
    const previous = {
      fetchedAt: '2026-11-27T05:00:00.000Z',
      teams: [team({ league: 'old', players: [P('Ann')] }), team({ league: 'hand', teamId: 2, url: 'https://example.org/t/2', players: [P('Cy')] })],
      leagues: [league('old'), league('hand')],
    };
    const r = carryForward({ previous, teams: [], leagues: [], readLeagues: new Set(['old']), today: '2026-12-12' });
    expect(r.gone).toBe(1);
    expect(r.teams.map((t) => t.league)).toEqual(['old']);
    expect(r.leagues).toEqual([league('old')]);
  });

  it('finds a TM2Sign or Passport team that moved to another event by its id, so it is not carried', () => {
    const at = (event: number, players: unknown[]) =>
      team({ league: `passport-${event}`, teamId: 44137, url: `https://api.the-passport.com/api/events/${event}/teams/44137/roster`, players });
    const previous = { fetchedAt: '2026-11-29T05:00:00.000Z', teams: [at(11193, [P('Ann')])], leagues: [league('passport-11193')] };
    const r = carryForward({ previous, teams: [at(11340, [P('Ann')])], leagues: [league('passport-11340')], readLeagues: new Set(['passport-11193', 'passport-11340']), today: '2026-12-12' });
    expect(r.emptied + r.gone).toBe(0);
    expect(r.teams).toHaveLength(1);
  });

  it('finds an Athlete One team moved to another flight of its league by its id, so it is not carried twice', () => {
    const at = (flight: number, players: unknown[]) =>
      team({ league: 'ecnl', teamId: 777, url: `https://app.athleteone.com/public/event/4267/team/777?flight=${flight}`, players });
    const previous = { fetchedAt: '2026-11-24T05:00:00.000Z', teams: [at(1, [P('Ann')])], leagues: [league('ecnl')] };
    const fresh = carryForward({ previous, teams: [at(2, [P('Bea')])], leagues: [league('ecnl')], readLeagues: new Set(['ecnl']), today: '2026-12-12' });
    expect(fresh.teams).toEqual([at(2, [P('Bea')])]);
    const empty = carryForward({ previous, teams: [at(2, [])], leagues: [league('ecnl')], readLeagues: new Set(['ecnl']), today: '2026-12-12' });
    expect(empty.teams).toHaveLength(1);
    expect(empty.teams[0]).toMatchObject({ url: at(2, []).url, players: [P('Ann')], carriedForward: { reason: 'emptied' } });
  });

  it('carries a Passport team whose new event lists nobody on its old event, with that event\'s league entry', () => {
    const at = (event: number, players: unknown[]) =>
      team({ league: `passport-${event}`, teamId: 44137, url: `https://api.the-passport.com/api/events/${event}/teams/44137/roster`, players });
    const previous = { fetchedAt: '2026-11-29T05:00:00.000Z', teams: [at(11193, [P('Ann')])], leagues: [league('passport-11193')] };
    const r = carryForward({
      previous,
      teams: [at(11340, [])],
      leagues: [league('passport-11340')],
      readLeagues: new Set(['passport-11193', 'passport-11340']),
      today: '2026-12-12',
    });
    expect(r.gone).toBe(1);
    expect(r.teams.map((t) => t.league)).toEqual(['passport-11340', 'passport-11193']);
    expect(r.leagues).toEqual([league('passport-11340'), league('passport-11193')]);
  });

  it('does not treat a team with hidden or too-young players as emptied', () => {
    const previous = { fetchedAt: '2026-11-27T05:00:00.000Z', teams: [team({ players: [P('Ann')] })], leagues: [league('l1')] };
    const r = carryForward({ previous, teams: [team({ tooYoung: 3 })], leagues: [league('l1')], readLeagues: new Set(['l1']), today: '2026-12-12' });
    expect(r.emptied).toBe(0);
    expect(r.teams[0].players).toEqual([]);
  });
});

describe('withCarryNote', () => {
  it('replaces an earlier run\'s note', () => {
    expect(withCarryNote(['a', 'Carried forward (old)'], 'Carried forward (new)')).toEqual(['a', 'Carried forward (new)']);
    expect(withCarryNote(['a', 'Carried forward (old)'], null)).toEqual(['a']);
  });
});
