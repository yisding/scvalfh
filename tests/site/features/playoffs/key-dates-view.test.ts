/**
 * src/site/features/playoffs/key-dates-view.ts: the CCS key dates and each league's own, in the calendar's words.
 *
 * Values are asserted on the all-2026-10-02 corpus snapshot, loaded by pointing SCVAL_SNAPSHOT at it
 * before src/store/season/ is imported, so a live refresh cannot break them.
 */

import { afterAll, beforeAll, describe, expect, it, vi } from 'vitest';

import { corpusSnapshotPath } from '../../../support/helpers';
import { importSeason, type Season } from '../../../support/season';

const VIEW = 'src/site/features/playoffs/key-dates-view.ts';

const priorEnv = process.env.SCVAL_SNAPSHOT;
let data: Season;
let view: typeof import('../../../../src/site/features/playoffs/key-dates-view');

beforeAll(async () => {
  process.env.SCVAL_SNAPSHOT = corpusSnapshotPath('all-2026-10-02');
  vi.resetModules();
  data = await importSeason();
  view = await import('../../../../src/site/features/playoffs/key-dates-view');
}, 600_000);

afterAll(() => {
  if (priorEnv === undefined) delete process.env.SCVAL_SNAPSHOT;
  else process.env.SCVAL_SNAPSHOT = priorEnv;
  vi.resetModules();
});

describe('keyDateRows', () => {
  it('says where each round is played, from config, in the calendar’s own words, and promises no evening', () => {
    const rows = view.keyDateRows(data.getPlayoffs().keyDates);
    const detail = (key: string) => rows.find((r) => r.key === key)?.detail ?? '';
    expect(detail('quarterfinals'), VIEW).toBe('At the higher seed’s home site (CCS calendar: “at Home Sites”).');
    expect(detail('semifinals'), VIEW).toBe('At neutral sites set by CCS (CCS calendar: “at Neutral Sites”); each game’s site appears here once MaxPreps lists it.');
    expect(detail('finals'), VIEW).toBe('At a neutral site set by CCS (CCS calendar: “at Neutral Site”); each game’s site appears here once MaxPreps lists it.');
    expect(detail('seeding'), VIEW).toBe('The committee seeds both CCS divisions; the games appear here as MaxPreps lists them, after the next update.');
    // Once the page draws a bracket, the meeting is over.
    const seededRows = view.keyDateRows(data.getPlayoffs().keyDates, [], undefined, true);
    expect(seededRows.find((r) => r.key === 'seeding')?.detail, VIEW).toBe(
      'The committee seeded both CCS divisions; the bracket above is drawn from the games MaxPreps lists.',
    );
    expect(rows.map((r) => r.detail).join(' '), VIEW).not.toMatch(/that evening|Higher seed hosts\./);
    // The footer sentence follows the same config value.
    expect(view.ccsHostingSentence(), VIEW).toBe(
      'The quarterfinals are at the higher seed’s home site; the semifinals and the final are at neutral sites set by CCS (the CIF-CCS field hockey calendar).',
    );
    expect(view.ccsHostingSentence('semifinals'), VIEW).toBe(
      'The quarterfinals and the semifinals are at the higher seed’s home site; the final is at neutral sites set by CCS (the CIF-CCS field hockey calendar).',
    );
    expect(view.keyDateRows(data.getPlayoffs().keyDates, [], 'semifinals').find((r) => r.key === 'semifinals')?.detail, VIEW)
      .toBe('At the higher seed’s home site (CCS calendar: “at Home Sites”).');
  });

  it('says “both” only of field hockey’s two CCS divisions: soccer has five', async () => {
    vi.resetModules();
    vi.stubEnv('SCVAL_SPORT', 'soccer');
    const soccer = await import('../../../../src/site/features/playoffs/key-dates-view');
    vi.unstubAllEnvs();
    expect(soccer.SEEDING_AHEAD_DETAIL, VIEW).toContain('The committee seeds every CCS division;');
  });

  it('promises a game’s site only while the round is ahead', () => {
    const { keyDates } = data.getPlayoffs();
    const promised = (today: string) =>
      view.keyDateRows(keyDates, [], undefined, true, today).filter((r) => r.detail.includes('once MaxPreps lists')).map((r) => r.key);
    expect(promised(keyDates.semifinals), VIEW).toEqual(['semifinals', 'finals']);
    expect(promised('2026-11-12'), VIEW).toEqual(['finals']);
    expect(promised('2026-11-15'), VIEW).toEqual([]);
  });

  it('lists the CCS dates and each league’s own date, labelled with its league, in date order', () => {
    const rows = view.keyDateRows(data.getPlayoffs().keyDates, [
      { id: 'bval', leagueShort: 'BVAL', date: '2026-10-31', time: '11:00', label: 'BVAL play-in', detail: 'x' },
      { id: 'scval', leagueShort: 'SCVAL', date: '2026-10-30', time: null, label: 'SCVAL crossover and 4th-place play-in', detail: 'y' },
    ]);
    expect(rows.map((r) => `${r.dateLabel}|${r.leagueShort ?? ''}|${r.label}|${r.time ?? ''}`), VIEW).toEqual([
      'Fri Oct 30|SCVAL|SCVAL crossover and 4th-place play-in|',
      'Sat Oct 31||CCS end of league season|',
      'Sat Oct 31|BVAL|BVAL play-in|11 AM PT',
      'Mon Nov 2||CCS entries due|12:00 PM PT',
      'Mon Nov 2||CCS seeding meeting|1:00 PM PT',
      'Sat Nov 7||Quarterfinals|',
      'Wed Nov 11||Semifinals|',
      'Sat Nov 14||Finals|',
      'Thu Nov 19||CCS evaluation meeting|4:00 PM PT',
    ]);
  });
});
