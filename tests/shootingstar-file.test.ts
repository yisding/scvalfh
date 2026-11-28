/**
 * data/field-hockey/shootingstar.json (DESIGN §37, DATA-SOURCES §1.16a): Shooting Star Thanksgiving 2026's file
 * validates and every join holds; lib/festival/festival.ts serves it for the `shootingstar` event; and the shapes
 * the festival never had (two complexes, crossover games, a skipped showcase division, divisions named without a
 * format) hold, and a bad one is refused.
 *
 * The refresh job (.github/workflows/update-data-shootingstar.yml) runs this file before it commits a new read, so
 * nothing here may depend on how far the event has got.
 */

import { readFileSync } from 'node:fs';
import path from 'node:path';

import { describe, expect, it } from 'vitest';

import { FESTIVAL_EVENTS, festivalDivisionSlugs, festivalSlots, festivalTeamSlugs, getFestival, loadFestival } from '../lib/festival/festival';
import { FestivalFileSchema, type FestivalFile } from '../lib/festival/festival-schema';
import { stableStringify } from '../lib/stable-json';
import { REPO } from './helpers';

const FILE = path.join(REPO, 'data', 'field-hockey', 'shootingstar.json');
const text = readFileSync(FILE, 'utf8');
const raw = JSON.parse(text) as FestivalFile;
const EVENT = FESTIVAL_EVENTS.shootingstar;

function bad(edit: (f: FestivalFile) => void): () => FestivalFile {
  const copy = structuredClone(raw);
  edit(copy);
  return () => loadFestival(copy);
}

const teams = new Map(raw.teams.map((t) => [t.id, t]));

describe('data/field-hockey/shootingstar.json', () => {
  it('validates, is committed in canonical form, and is what the loader serves for the event', () => {
    expect(FestivalFileSchema.safeParse(raw).success).toBe(true);
    expect(stableStringify(raw)).toBe(text);
    expect(getFestival('shootingstar')).toEqual(raw);
    expect(festivalDivisionSlugs('shootingstar')).toEqual(raw.divisions.map((d) => d.slug));
    expect(festivalTeamSlugs('shootingstar')).toEqual(raw.teams.map((t) => t.slug));
  });

  it('is Shooting Star Thanksgiving 2026, Nov 27–29, at Glover Park and River City, on Eastern Standard Time', () => {
    const t = raw.tournament;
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
    expect(raw.divisions.map((d) => [d.slug, d.short, d.format])).toEqual([
      ['u12', 'U12', '7v7'],
      ['u14-coed', 'U14 Co-Ed', '7v7'],
      ['u14-7v7', 'U14 7v7', '7v7'],
      ['u14-11v11', 'U14 11v11', '11v11'],
      ['u16', 'U16', '11v11'],
      ['u19', 'U19', '11v11'],
    ]);
    expect(raw.divisions.map((d) => d.name)).not.toContain('GK/Shooter Showcase');
    expect(raw.teams.some((t) => /showcase/i.test(t.name))).toBe(false);
  });

  it('names every field’s site, one of the two, with the field numbers unique across them', () => {
    const sites = new Set(Object.values(EVENT.siteNames));
    for (const f of raw.fields) expect(sites.has(f.site!), f.name).toBe(true);
    expect(new Set(raw.fields.map((f) => f.number)).size).toBe(raw.fields.length);
  });

  it('plays every pool game inside a pool and every crossover game between two pools of one division', () => {
    expect(raw.games.every((g) => g.kind !== 'placement')).toBe(true);
    for (const g of raw.games.filter((x) => x.kind === 'crossover')) {
      const [a, b] = g.sides.map((s) => teams.get(s.teamId!)!);
      expect(a.divisionKey).toBe(g.divisionKey);
      expect(b.divisionKey).toBe(g.divisionKey);
      expect(a.poolId).not.toBe(b.poolId);
      expect(g.poolId).toBeNull();
    }
  });

  it('counts crossover games in no pool record: a team has played no more pool games than its pool gives it', () => {
    const size = new Map(raw.divisions.flatMap((d) => d.pools.map((p) => [p.id, p.teamIds.length] as const)));
    for (const t of raw.teams) {
      const r = t.record;
      expect(r.w + r.l + r.t, t.name).toBeLessThanOrEqual(size.get(t.poolId)! - 1);
      expect(r.pts, t.name).toBe(3 * r.w + r.t);
    }
  });

  it('groups the games into time slots of the event’s schedule length', () => {
    for (const slot of festivalSlots(raw, EVENT.scheduleGameMinutes)) {
      expect(Date.parse(slot.endUtc) - Date.parse(slot.startUtc)).toBe(EVENT.scheduleGameMinutes * 60_000);
    }
  });
});

describe('a bad Shooting Star file is refused', () => {
  const crossover = raw.games.findIndex((g) => g.kind === 'crossover');

  it('refuses a crossover game between two teams of one pool', () => {
    expect(crossover).toBeGreaterThanOrEqual(0);
    expect(
      bad((f) => {
        const g = f.games[crossover];
        const pool = teams.get(g.sides[0].teamId!)!.poolId;
        g.sides[1].teamId = f.teams.find((t) => t.poolId === pool && t.id !== g.sides[0].teamId)!.id;
      }),
    ).toThrow('a crossover game is between two pools');
  });

  it('refuses a crossover game with a pool, or a side with a source', () => {
    expect(bad((f) => void (f.games[crossover].poolId = f.divisions[0].pools[0].id))).toThrow('a crossover game has no pool');
    expect(bad((f) => void (f.games[crossover].sides[0].source = { poolId: f.divisions[0].pools[0].id, place: 1 }))).toThrow(
      'a crossover game side has no source',
    );
  });

  it('refuses a venues list of one', () => {
    expect(bad((f) => void (f.tournament.venues = [f.tournament.venue]))).toThrow();
  });
});
