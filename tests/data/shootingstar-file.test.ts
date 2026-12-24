/**
 * data/field-hockey/shootingstar.json (DESIGN §37, DATA-SOURCES §1.16a): Shooting Star Thanksgiving 2026's file
 * validates and every join holds; src/store/tournaments/live-event-files.ts serves it for the `shootingstar` event; and the shapes
 * the festival never had (two complexes, crossover games, a skipped showcase division, divisions named without a
 * format) hold, and a bad one is refused.
 *
 * The refresh job (.github/workflows/update-data-shootingstar.yml) runs this file before it commits a new read, so
 * nothing here may depend on how far the event has got, nor on how the organizer runs it (Sunday finals, a forfeit's
 * points, a repeat pairing): those facts, which the page copy relies on, are held in tests/site/features/tournaments/shootingstar-pages.test.ts,
 * which ci runs and the refresh does not.
 */

import { readFileSync } from 'node:fs';
import path from 'node:path';

import { describe, expect, it } from 'vitest';

import {
  festivalDivisionSlugs,
  festivalTeamSlugs,
  getFestival,
} from '../../src/store/tournaments/live-event-files';
import { FESTIVAL_EVENTS } from '../../src/domain/tournaments/live-events';
import { festivalSlots } from '../../src/domain/tournaments/event-slots';
import {
  FestivalFileSchema,
  type FestivalFile,
  loadFestival,
} from '../../src/domain/tournaments/event-file-schema';
import { stableStringify } from '../../src/core/stable-json';
import { REPO } from '../support/helpers';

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

  it('is the tournament of src/domain/tournaments/live-events.ts, Nov 27–29, at two complexes, on Eastern Standard Time', () => {
    // Structure only: the organizer can rename the event or a complex mid-weekend, and that must not stop the refresh
    // (the names as the pages print them are held in tests/site/features/tournaments/shootingstar-pages.test.ts, which ci runs).
    const t = raw.tournament;
    expect([t.id, t.startDate, t.endDate, t.timeZone, t.utcOffset]).toEqual([EVENT.tournamentId, '2026-11-27', '2026-11-29', 'America/New_York', '-05:00']);
    expect(t.venues?.length).toBe(2);
    expect(t.venue).toEqual(t.venues![0]);
    expect(t.infoUrl).toBe(EVENT.infoUrl);
  });

  it('names every field’s site, one per complex, with the field numbers unique across them', () => {
    const sites = new Set(raw.fields.map((f) => f.site));
    expect(sites.size).toBe(2);
    for (const f of raw.fields) expect(f.site, f.name).toBeTruthy();
    expect(new Set(raw.fields.map((f) => f.number)).size).toBe(raw.fields.length);
  });

  it('leaves the goalie and shooter showcase out', () => {
    expect(raw.divisions.some((d) => /showcase/i.test(d.name))).toBe(false);
    expect(raw.teams.some((t) => /showcase/i.test(t.name))).toBe(false);
  });

  it('plays every crossover game between two pools of one division', () => {
    for (const g of raw.games.filter((x) => x.kind === 'crossover')) {
      const [a, b] = g.sides.map((s) => teams.get(s.teamId!)!);
      expect(a.divisionKey).toBe(g.divisionKey);
      expect(b.divisionKey).toBe(g.divisionKey);
      expect(a.poolId).not.toBe(b.poolId);
      expect(g.poolId).toBeNull();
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
