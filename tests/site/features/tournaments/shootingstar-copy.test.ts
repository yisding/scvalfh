/**
 * What Shooting Star's pages say of the event, held to its data: a Sunday final, a forfeit's points or a name the organizer
 * corrects mid-weekend must not stop the scores, so the refresh only warns of a failure here, and ci fails on it.
 */
import { describe, expect, it } from 'vitest';

import { FESTIVAL_EVENTS } from '../../../../src/domain/tournaments/live-events';
import { getFestival } from '../../../../src/store/tournaments/live-event-files';

const FILE = getFestival('shootingstar');
const EVENT = FESTIVAL_EVENTS.shootingstar;

describe('the event as the copy describes it', () => {
  it('has no placement game: "every game is a pool game"', () => {
    expect(FILE.games.every((g) => g.kind !== 'placement')).toBe(true);
  });

  it('counts crossover games in no pool record: a team has played no more pool games than its pool gives it', () => {
    const size = new Map(FILE.divisions.flatMap((d) => d.pools.map((p) => [p.id, p.teamIds.length] as const)));
    for (const t of FILE.teams) {
      const r = t.record;
      expect(r.w + r.l + r.t, t.name).toBeLessThanOrEqual(size.get(t.poolId)! - 1);
      expect(r.pts, t.name).toBe(3 * r.w + r.t);
    }
  });
});

describe('the event’s names as published on 2026-11-28', () => {
  it('is Shooting Star Thanksgiving 2026, Nov 27–29, at Glover Park and River City, on Eastern Standard Time', () => {
    const t = FILE.tournament;
    expect([t.id, t.name, t.startDate, t.endDate, t.timeZone, t.utcOffset]).toEqual([
      EVENT.tournamentId,
      'Shooting Star Thanksgiving 2026',
      '2026-11-27',
      '2026-11-29',
      'America/New_York',
      '-05:00',
    ]);
    expect(t.venues?.map((v) => [v.name, v.city, v.state])).toEqual([
      ['Glover Park', 'Glen Allen', 'VA'],
      ['Rivercity Sports Complex', 'Midlothian', 'VA'],
    ]);
    expect(t.venue).toEqual(t.venues![0]);
    expect(t.infoUrl).toBe(EVENT.infoUrl);
    expect(t.resultsUrl).toBe(`https://tourneymachine.com/Public/Results/Tournament.aspx?IDTournament=${EVENT.tournamentId}`);
  });

  it('has the six team divisions in display order, and not the goalie and shooter showcase', () => {
    expect(FILE.divisions.map((d) => [d.slug, d.short, d.format])).toEqual([
      ['u12', 'U12', '7v7'],
      ['u14-coed', 'U14 Co-Ed', '7v7'],
      ['u14-7v7', 'U14 7v7', '7v7'],
      ['u14-11v11', 'U14 11v11', '11v11'],
      ['u16', 'U16', '11v11'],
      ['u19', 'U19', '11v11'],
    ]);
    expect(FILE.divisions.map((d) => d.name)).not.toContain('GK/Shooter Showcase');
    expect(FILE.teams.some((t) => /showcase/i.test(t.name))).toBe(false);
  });

  it('names every field’s site, one of the two, with the field numbers unique across them', () => {
    const sites = new Set(Object.values(EVENT.siteNames));
    for (const f of FILE.fields) expect(sites.has(f.site!), f.name).toBe(true);
    expect(new Set(FILE.fields.map((f) => f.number)).size).toBe(FILE.fields.length);
  });
});
