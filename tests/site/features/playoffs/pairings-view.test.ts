/**
 * src/site/features/playoffs/pairings-view.ts: the league pairings (SCVAL's crossover, BVAL's play-in) as cards.
 *
 * Values are asserted on the all-2026-10-02 corpus snapshot (SPEC §13.6), loaded by pointing SCVAL_SNAPSHOT at it
 * before src/store/season/ is imported, so a live refresh cannot break them. On that snapshot Santa Teresa's champions are level (Prospect, Westmont) and
 * Mt. Hamilton's 4th is shared, so both seats of BVAL's play-in are unsettled.
 */


import { afterAll, beforeAll, describe, expect, it, vi } from 'vitest';

import { corpusSnapshotPath } from '../../../support/helpers';
import { importSeason, type Season } from '../../../support/season';

const VIEW = 'src/site/features/playoffs/pairings-view.ts';

const priorEnv = process.env.SCVAL_SNAPSHOT;
let data: Season;
let view: typeof import('../../../../src/site/features/playoffs/pairings-view');

beforeAll(async () => {
  process.env.SCVAL_SNAPSHOT = corpusSnapshotPath('all-2026-10-02');
  vi.resetModules();
  data = await importSeason();
  view = await import('../../../../src/site/features/playoffs/pairings-view');
}, 600_000);

afterAll(() => {
  if (priorEnv === undefined) delete process.env.SCVAL_SNAPSHOT;
  else process.env.SCVAL_SNAPSHOT = priorEnv;
  vi.resetModules();
});

describe('buildPairingView — the BVAL play-in card', () => {
  it('marks the Santa Teresa #1 seat as host and names both co-champions with the by-law that decides', () => {
    const [pairing] = data.getLeaguePairings('bval');
    const resolve = (id: string) => {
      const team = data.getTeamById(id);
      return team ? { team, standing: data.getStandingFor(id) } : undefined;
    };
    const v = view.buildPairingView(pairing, resolve, view.pairingNotesFor(pairing));
    expect(v.title, VIEW).toBe('Play-in');
    expect(v.dateLabel, VIEW).toBe('Sat Oct 31');
    expect(v.timeLabel, VIEW).toBe('11 AM PT');
    expect(v.connector, VIEW).toBe('at');
    expect(v.seats.map((s) => s.label), VIEW).toEqual(['Santa Teresa #1', 'Mt. Hamilton #4']);
    expect(v.seats.map((s) => s.host), VIEW).toEqual([true, false]);
    expect(v.seats[0].contenders.map((c) => c.team.slug), VIEW).toEqual(['prospect', 'westmont']);
    expect(v.seats[1].contenders.map((c) => c.team.slug), VIEW).toEqual(['branham', 'willow-glen']);
    expect(v.unsettled, VIEW).toBe(true);
    expect(v.notes[0], VIEW).toBe('Santa Teresa co-champions: BVAL By-Laws §6b-f decide who hosts.');
    expect(view.pairingSentence(v), VIEW).toBe(
      'Play-in, Sat Oct 31, 11 AM PT: Branham or Willow Glen (Mt. Hamilton #4) at Prospect or Westmont (Santa Teresa #1, host).',
    );
  });

  it('states the by-law once when only the host seat is level (F95)', () => {
    const [pairing] = data.getLeaguePairings('bval');
    // Willow Glen unresolved: Mt. Hamilton #4 is Branham alone, so only the host seat is level.
    const v = view.buildPairingView(
      pairing,
      (id) => {
        const team = data.getTeamById(id);
        return team && team.slug !== 'willow-glen' ? { team, standing: data.getStandingFor(id) } : undefined;
      },
      view.pairingNotesFor(pairing),
    );
    expect(v.notes, VIEW).toEqual([
      'Santa Teresa co-champions: BVAL By-Laws §6b-f decide who hosts.',
      'Not settled yet: the pairing follows the table, so it moves with every result.',
    ]);
  });

  it('SCVAL crossover: seat labels from config, no host, the play-in last', () => {
    const views = data.getLeaguePairings('scval').map((p) =>
      view.buildPairingView(p, (id) => {
        const team = data.getTeamById(id);
        return team ? { team, standing: data.getStandingFor(id) } : undefined;
      }, view.pairingNotesFor(p)),
    );
    expect(views.map((v) => v.title), VIEW).toEqual(['Crossover · #1 v #1', 'Crossover · #2 v #2', 'Crossover · #3 v #3', 'Play-in']);
    expect(views.every((v) => v.connector === 'vs' && v.seats.every((s) => !s.host)), VIEW).toBe(true);
    expect(views[3].seats.map((s) => s.label), VIEW).toEqual(['De Anza #4', 'El Camino #4']);
    expect(views[3].unsettled, VIEW).toBe(true);
    expect(views[3].notes, VIEW).toEqual([
      'Not settled yet: teams are level across a seat, and Article VI §7 decides it with a coin flip. The pairing follows the table, so it moves with every result.',
    ]);
  });
});
