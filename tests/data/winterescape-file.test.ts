/**
 * data/field-hockey/winterescape.json (DESIGN §54, DATA-SOURCES §1.16i): the NFHCA Winter Escape Showcase's file
 * validates and every join holds; src/store/tournaments/live-event-files.ts serves it for the `winterescape` event; and the shapes its
 * pages give (one venue with no coordinates, an Open division after the aged ones, placement sides fed from a pool
 * place, from another placement game or named by words alone) hold, and a bad one is refused.
 *
 * The refresh job (.github/workflows/update-data-winterescape.yml) runs this file before it commits a new read, so
 * nothing here may depend on how far the event has got, nor on the organizer's names or pairings: those facts, which
 * the page copy relies on, are held in tests/site/features/tournaments/winterescape-pages.test.ts, which ci runs and the refresh does not.
 */

import { readFileSync } from 'node:fs';
import path from 'node:path';

import { describe, expect, it } from 'vitest';

import {
  festivalClubs,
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

const FILE = path.join(REPO, 'data', 'field-hockey', 'winterescape.json');
const text = readFileSync(FILE, 'utf8');
const raw = JSON.parse(text) as FestivalFile;
const EVENT = FESTIVAL_EVENTS.winterescape;

function bad(edit: (f: FestivalFile) => void): () => FestivalFile {
  const copy = structuredClone(raw);
  edit(copy);
  return () => loadFestival(copy);
}

describe('data/field-hockey/winterescape.json', () => {
  it('validates, is committed in canonical form, and is what the loader serves for the event', () => {
    expect(FestivalFileSchema.safeParse(raw).success).toBe(true);
    expect(stableStringify(raw)).toBe(text);
    expect(getFestival('winterescape')).toEqual(raw);
    expect(festivalDivisionSlugs('winterescape')).toEqual(raw.divisions.map((d) => d.slug));
    expect(festivalTeamSlugs('winterescape')).toEqual(raw.teams.map((t) => t.slug));
  });

  it('is the tournament of src/domain/tournaments/live-events.ts, Jan 15–17, at the event’s venue, on Eastern Standard Time', () => {
    const t = raw.tournament;
    expect([t.id, t.startDate, t.endDate, t.timeZone, t.utcOffset]).toEqual([EVENT.tournamentId, '2027-01-15', '2027-01-17', 'America/New_York', '-05:00']);
    expect(t.venue).toEqual(EVENT.venue);
    expect(t.venues).toBeUndefined();
    expect(t.infoUrl).toBe(EVENT.infoUrl);
  });

  it('shows no showcase division', () => {
    expect(raw.divisions.length).toBeGreaterThan(0);
    for (const d of raw.divisions) expect(EVENT.skipDivisions.some((re) => re.test(d.name)), d.name).toBe(false);
  });

  it('gives every placement side one origin in its own division: a pool place, another placement game, or words alone', () => {
    const pools = new Map(raw.divisions.flatMap((d) => d.pools.map((p) => [p.id, d.key])));
    for (const g of raw.games.filter((x) => x.kind === 'placement')) {
      expect(g.layout, g.number).not.toBeNull();
      for (const s of g.sides) {
        expect([s.source !== null, s.from !== undefined, s.labelOnly === true].filter(Boolean).length, `${g.number} ${s.label}`).toBe(1);
        if (s.source) expect(pools.get(s.source.poolId), g.number).toBe(g.divisionKey);
        if (s.from) {
          const feeder = raw.games.find((o) => o.divisionKey === g.divisionKey && o.number === s.from!.game);
          expect(feeder?.kind, `${g.number} ← ${s.from.game}`).toBe('placement');
        }
      }
    }
  });

  it('groups the games into time slots of the event’s schedule length', () => {
    for (const slot of festivalSlots(raw, EVENT.scheduleGameMinutes)) {
      expect(Date.parse(slot.endUtc) - Date.parse(slot.startUtc)).toBe(EVENT.scheduleGameMinutes * 60_000);
    }
  });

  it('puts every team under a club', () => {
    const clubbed = new Set(festivalClubs('winterescape').flatMap((c) => c.teamIds));
    for (const t of raw.teams) expect(clubbed.has(t.id), t.name).toBe(true);
  });
});

describe('a bad Winter Escape file is refused', () => {
  const fedBy = (kind: 'source' | 'from' | 'labelOnly') =>
    raw.games.findIndex((g) => g.kind === 'placement' && (kind === 'source' ? g.sides[0].source !== null : kind === 'from' ? g.sides[0].from !== undefined : g.sides.some((s) => s.labelOnly)));

  it('refuses a placement game with no layout, or fed from a place its pool does not have', () => {
    const i = fedBy('source');
    expect(i).toBeGreaterThanOrEqual(0);
    expect(bad((f) => void (f.games[i].layout = null))).toThrow('a placement game has a bracket layout');
    expect(bad((f) => void (f.games[i].sides[0].source!.place = 99))).toThrow(/has no place 99/);
  });

  it('refuses a placement side with no origin, and one with two', () => {
    const i = fedBy('source');
    expect(bad((f) => void (f.games[i].sides[0].source = null))).toThrow('a placement game side has a source');
    expect(bad((f) => void (f.games[i].sides[0].from = { game: 'B1', outcome: 'winner' }))).toThrow();
    expect(bad((f) => void (f.games[i].sides[0].labelOnly = true))).toThrow();
  });

  it('refuses a side fed by a game its division does not have, or by its own game', () => {
    const i = fedBy('from');
    // Skipped, not failed, once the staff have named every fed side and the committed file holds none.
    if (i < 0) return;
    expect(bad((f) => void (f.games[i].sides[0].from!.game = 'B99'))).toThrow();
    expect(bad((f) => void (f.games[i].sides[0].from!.game = f.games[i].number))).toThrow();
  });

  it('refuses a pool game side that is fed from a game or named by words alone', () => {
    const i = raw.games.findIndex((g) => g.kind === 'pool');
    expect(bad((f) => void (f.games[i].sides[0].from = { game: 'B1', outcome: 'winner' }))).toThrow();
    expect(bad((f) => void (f.games[i].sides[0].labelOnly = true))).toThrow();
  });
});
