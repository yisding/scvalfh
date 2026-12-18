/**
 * data/field-hockey/nitq.json (DESIGN §49, DATA-SOURCES §1.16d): the National Indoor Tournament Qualifier's file
 * validates and every join holds; lib/festival/festival.ts serves it for the `nitq` event; and the shapes its HTML
 * pages source gives (one venue with no coordinates, indoor divisions, crossovers fed from pool places with a bracket
 * layout) hold, and a bad one is refused.
 *
 * The refresh job (.github/workflows/update-data-nitq.yml) runs this file before it commits a new read, so nothing
 * here may depend on how far the event has got, nor on the organizer's names: those facts, which the page copy relies
 * on, are held in tests/ui/nitq-pages.test.ts, which ci runs and the refresh does not.
 */

import { readFileSync } from 'node:fs';
import path from 'node:path';

import { describe, expect, it } from 'vitest';

import { FESTIVAL_EVENTS, festivalDivisionSlugs, festivalSlots, festivalTeamSlugs, getFestival, loadFestival } from '../lib/festival/festival';
import { FestivalFileSchema, type FestivalFile } from '../lib/festival/festival-schema';
import { stableStringify } from '../lib/stable-json';
import { REPO } from './helpers';

const FILE = path.join(REPO, 'data', 'field-hockey', 'nitq.json');
const text = readFileSync(FILE, 'utf8');
const raw = JSON.parse(text) as FestivalFile;
const EVENT = FESTIVAL_EVENTS.nitq;

function bad(edit: (f: FestivalFile) => void): () => FestivalFile {
  const copy = structuredClone(raw);
  edit(copy);
  return () => loadFestival(copy);
}

describe('data/field-hockey/nitq.json', () => {
  it('validates, is committed in canonical form, and is what the loader serves for the event', () => {
    expect(FestivalFileSchema.safeParse(raw).success).toBe(true);
    expect(stableStringify(raw)).toBe(text);
    expect(getFestival('nitq')).toEqual(raw);
    expect(festivalDivisionSlugs('nitq')).toEqual(raw.divisions.map((d) => d.slug));
    expect(festivalTeamSlugs('nitq')).toEqual(raw.teams.map((t) => t.slug));
  });

  it('is the tournament of lib/festival/events.ts, Dec 19–20, at the event’s venue, on Eastern Standard Time', () => {
    const t = raw.tournament;
    expect([t.id, t.startDate, t.endDate, t.timeZone, t.utcOffset]).toEqual([EVENT.tournamentId, '2026-12-19', '2026-12-20', 'America/New_York', '-05:00']);
    expect(t.venue).toEqual(EVENT.venue);
    expect(t.venues).toBeUndefined();
    expect(t.infoUrl).toBe(EVENT.infoUrl);
  });

  it('plays indoors in every division', () => {
    expect(raw.divisions.length).toBeGreaterThan(0);
    for (const d of raw.divisions) expect(d.format, d.name).toBe('Indoor');
  });

  it('feeds every crossover from pool places of its own division, and draws each in the bracket', () => {
    const pools = new Map(raw.divisions.flatMap((d) => d.pools.map((p) => [p.id, { ...p, divisionKey: d.key }])));
    const placement = raw.games.filter((g) => g.kind === 'placement');
    expect(placement.length).toBeGreaterThan(0);
    for (const g of placement) {
      expect(g.layout, g.number).not.toBeNull();
      for (const s of g.sides) {
        expect(pools.get(s.source!.poolId)?.divisionKey, g.number).toBe(g.divisionKey);
      }
    }
  });

  it('groups the games into time slots of the event’s schedule length', () => {
    for (const slot of festivalSlots(raw, EVENT.scheduleGameMinutes)) {
      expect(Date.parse(slot.endUtc) - Date.parse(slot.startUtc)).toBe(EVENT.scheduleGameMinutes * 60_000);
    }
  });
});

describe('a bad NITQ file is refused', () => {
  const placement = raw.games.findIndex((g) => g.kind === 'placement');

  it('refuses a crossover with no layout, or fed from a place its pool does not have', () => {
    expect(placement).toBeGreaterThanOrEqual(0);
    expect(bad((f) => void (f.games[placement].layout = null))).toThrow('a placement game has a bracket layout');
    expect(bad((f) => void (f.games[placement].sides[0].source!.place = 99))).toThrow(/has no place 99/);
  });

  it('refuses a format the schema does not know', () => {
    expect(bad((f) => void ((f.divisions[0] as { format: string }).format = 'Beach'))).toThrow();
  });
});
