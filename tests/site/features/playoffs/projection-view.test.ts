/**
 * src/site/features/playoffs/projection-view.ts: the per-division CCS ladder projection for every CCS league (SPEC §6.1).
 *
 * Values are asserted on the all-2026-10-02 corpus snapshot (SPEC §13.6), loaded by pointing SCVAL_SNAPSHOT at it
 * before src/store/season/ is imported, so a live refresh cannot break them. On that snapshot De Anza's 3rd place is shared (Los Altos, Valley Christian),
 * El Camino's 4th straddles the play-in and at-large places, Santa Teresa's champions are level (Prospect, Westmont) and
 * Mt. Hamilton's 4th is shared: every by-law consequence of an uncomputable tiebreak shows up at once.
 */

import { renderToStaticMarkup } from 'react-dom/server';
import { afterAll, beforeAll, describe, expect, it, vi } from 'vitest';

import type { ProjectionRow } from '../../../../src/site/features/playoffs/projection-view';
import { divisionLabel } from '../../../../src/catalog/leagues/league-names';
import { listWords } from '../../../../src/core/words';
import type { PlayoffStatus } from '../../../../src/model/standings';
import { corpusSnapshotPath } from '../../../support/helpers';
import { textOf } from '../../../support/html-text';
import { importSeason, type Season } from '../../../support/season';

const VIEW = 'src/site/features/playoffs/projection-view.ts';

const priorEnv = process.env.SCVAL_SNAPSHOT;
let data: Season;
let view: typeof import('../../../../src/site/features/playoffs/projection-view');
let leagues: typeof import('../../../../src/catalog/leagues/leagues');

beforeAll(async () => {
  process.env.SCVAL_SNAPSHOT = corpusSnapshotPath('all-2026-10-02');
  vi.resetModules();
  data = await importSeason();
  view = await import('../../../../src/site/features/playoffs/projection-view');
  leagues = await import('../../../../src/catalog/leagues/leagues');
}, 600_000);

afterAll(() => {
  if (priorEnv === undefined) delete process.env.SCVAL_SNAPSHOT;
  else process.env.SCVAL_SNAPSHOT = priorEnv;
  vi.resetModules();
});

function liveRows(division: string): ProjectionRow[] {
  const league = leagues.leagueOfDivision(division).id;
  return data.getPlayoffProjection(league).byDivision[division].flatMap((row) => {
    const team = data.getTeamById(row.teamId);
    const standing = data.getStandingFor(row.teamId);
    if (!team || !standing) return [];
    return [{ team, standing, status: row.status, statuses: row.statuses, label: row.label, shared: row.shared }];
  });
}

/** The same rows with the statuses forced, which is what each by-law case turns on. */
function withStatuses(division: string, statuses: PlayoffStatus[]): ProjectionRow[] {
  return liveRows(division).map((row, i) => ({
    ...row,
    status: statuses[i] ?? 'out',
    statuses: [statuses[i] ?? 'out'],
    shared: statuses[i] !== undefined && (statuses[i] === statuses[i - 1] || statuses[i] === statuses[i + 1]),
  }));
}

/** A row that straddles a by-law boundary carries BOTH statuses. */
function withOutcomes(division: string, outcomes: PlayoffStatus[][]): ProjectionRow[] {
  return liveRows(division).map((row, i) => {
    const statuses = outcomes[i] ?? ['out'];
    return { ...row, status: statuses[0], statuses, shared: statuses.length > 1 };
  });
}

function build(division: string, rows: ProjectionRow[]) {
  return view.buildDivisionProjection(division, divisionLabel(division), rows, view.ladderFactsFor(division));
}

describe('ladderFactsFor (config → the ladder facts the notes use)', () => {
  it('reads each division’s ladder from config', () => {
    expect(view.ladderFactsFor('de-anza'), VIEW).toEqual({
      aqPlaces: 3,
      playInPlace: 4,
      playInDate: 'Oct 30',
      atLargePlace: 5,
      line: { status: 'aq', label: 'Automatic-berth line' },
      unresolved: 'Article VI §7 decides it with a coin flip',
    });
    expect(view.ladderFactsFor('santa-teresa'), VIEW).toMatchObject({
      aqPlaces: 0,
      playInPlace: 1,
      playInDate: 'Oct 31',
      atLargePlace: null,
      line: { status: 'play-in', label: 'Play-in host' },
    });
    expect(view.ladderFactsFor('pcal'), VIEW).toMatchObject({
      aqPlaces: 2,
      playInPlace: null,
      playInDate: null,
      atLargePlace: null,
      line: { status: 'aq', label: 'Automatic-berth line' },
    });
  });
});

describe('buildDivisionProjection — SCVAL', () => {
  it('draws the ladder line after the LAST automatic qualifier, not after a hardcoded 3', () => {
    const clean = build('de-anza', withStatuses('de-anza', ['aq', 'aq', 'aq', 'play-in', 'at-large']));
    expect(clean.lineAfter, VIEW).toBe(3);
    expect(clean.lineLabel, VIEW).toBe('Automatic-berth line');

    // A shared 3rd place: four teams hold three berths, so the line lands after row 4.
    const sharedThird = build('de-anza', withStatuses('de-anza', ['aq', 'aq', 'aq', 'aq', 'play-in', 'at-large']));
    expect(sharedThird.lineAfter, VIEW).toBe(4);
    expect(sharedThird.autoRows, VIEW).toHaveLength(4);
    expect(sharedThird.notes.join(' '), VIEW).toContain('only three automatic berths');
  });

  it('says in words that a shared 4th leaves the Oct 30 play-in unsettled', () => {
    const p = build('de-anza', withStatuses('de-anza', ['aq', 'aq', 'aq', 'play-in', 'play-in', 'at-large']));
    expect(p.playInRows, VIEW).toHaveLength(2);
    expect(p.notes.join(' '), VIEW).toContain('are level at fourth');
    expect(p.notes.join(' '), VIEW).toContain('on Oct 30 is not settled');
  });

  it('says a shared 5th means two at-large candidates and no sixth place', () => {
    const p = build('el-camino', withStatuses('el-camino', ['aq', 'aq', 'aq', 'play-in', 'at-large', 'at-large']));
    expect(p.atLargeRows, VIEW).toHaveLength(2);
    expect(p.notes.join(' '), VIEW).toContain('no sixth place');
  });

  it('flags a division with nobody alone in fourth', () => {
    const p = build('de-anza', withStatuses('de-anza', ['aq', 'aq', 'aq', 'at-large']));
    expect(p.playInRows, VIEW).toHaveLength(0);
    expect(p.notes.join(' '), VIEW).toContain('play-in pairing is not settled');
  });

  it('counts a tie that straddles 3rd/4th in BOTH the berth and play-in groups', () => {
    const p = build('de-anza', withOutcomes('de-anza', [['aq'], ['aq'], ['aq', 'play-in'], ['aq', 'play-in'], ['at-large']]));
    expect(p.autoRows, VIEW).toHaveLength(4);
    expect(p.playInRows, VIEW).toHaveLength(2);
    expect(p.atLargeRows, VIEW).toHaveLength(1);
    expect(p.notes.join(' '), VIEW).toContain('only three automatic berths');
    expect(p.notes.join(' '), VIEW).toContain('are level across fourth');
  });

  it('projects nothing at all when no result has been reported', () => {
    const rows = liveRows('de-anza').map((row) => ({
      ...row,
      status: 'out' as PlayoffStatus,
      statuses: ['out'] as PlayoffStatus[],
      shared: false,
      standing: { ...row.standing, hasReportedResults: false },
    }));
    const p = build('de-anza', rows);
    expect(p.lineAfter, VIEW).toBe(0);
    expect(p.lineLabel, VIEW).toBeNull();
    expect(p.autoRows, VIEW).toHaveLength(0);
    expect(p.notes, VIEW).toHaveLength(1);
    expect(p.notes[0], VIEW).toContain('nothing to project');
    expect(p.notes[0], VIEW).toContain('official alignment');
  });

  it('never calls the teams of a league with no documents an "official alignment" (EAL, D23)', async () => {
    // The all-2026-10-02 corpus does not fetch the EAL, so its rows have no results.
    const rows: ProjectionRow[] = data.getTeams('eal').map((team) => ({
      team,
      standing: data.getStandingFor(team.id)!,
      status: 'out' as PlayoffStatus,
      statuses: ['out'] as PlayoffStatus[],
      label: 'Outside the top six',
      shared: false,
    }));
    expect(rows.every((r) => !r.standing.hasReportedResults), 'the EAL has no data in this corpus').toBe(true);
    const facts = { aqPlaces: 0, playInPlace: null, playInDate: null, atLargePlace: null, line: null, unresolved: '' };
    const none = view.buildDivisionProjection('eal', 'EAL', rows, facts);
    expect(none.notes, VIEW).toEqual([
      'No EAL league results have been reported yet, so there is nothing to project here. The rows below are the EAL table as MaxPreps lists it.',
    ]);

    // One team with results: the per-set footnote of the rendered table.
    const partial = rows.map((r, i) => (i === 0 ? { ...r, standing: { ...r.standing, hasReportedResults: true } } : r));
    const { PlayoffProjection } = await import('../../../../src/site/features/playoffs/PlayoffProjection');
    const text = textOf(
      renderToStaticMarkup(
        PlayoffProjection({
          projection: view.buildDivisionProjection('eal', 'EAL', partial, facts),
          heading: 'League table',
          asOfLabel: 'so far',
          standingsHref: '/standings/eal',
        }),
      ),
    );
    expect(text, 'src/site/features/playoffs/PlayoffProjection.tsx').toContain(
      `${listWords(rows.slice(1).map((r) => r.team.name))} are in the EAL table as MaxPreps lists it but have no reported results`,
    );
    expect(text, 'src/site/features/playoffs/PlayoffProjection.tsx').not.toMatch(/\bofficial\s+(EAL\s+)?alignment/i);
  });

  it('says "as MaxPreps lists it" only where MaxPreps’ table for the division lists the teams (Metro South Bay, Sunset)', async () => {
    // The corpus has no SoCal games, so every row is a no-results row. MaxPreps' table for Metro South
    // Bay is 'Grossmont' (El Capitan, Granite Hills) and leaves out Hilltop and Southwest.
    const rowsOf = (division: string) =>
      data.getTeams().filter((t) => t.division === division).map((team) => ({
        team,
        standing: data.getStandingFor(team.id)!,
        status: 'out' as PlayoffStatus,
        statuses: ['out'] as PlayoffStatus[],
        label: 'x',
        shared: false,
      }));
    const facts = { aqPlaces: 0, playInPlace: null, playInDate: null, atLargePlace: null, line: null, unresolved: '' };
    const msb = view.buildDivisionProjection('metro-south-bay', 'Metro South Bay', rowsOf('metro-south-bay'), facts);
    expect(msb.notes[0], VIEW).toBe(
      'No Metro South Bay league results have been reported yet, so there is nothing to project here. The rows below are the Metro South Bay teams (the CIF-SDS 2026-27 League Alignment).',
    );
    const sunsetRows = rowsOf('sunset');
    const partial = sunsetRows.map((r) =>
      r.team.slug === 'great-oak' ? { ...r, standing: { ...r.standing, hasReportedResults: true } } : r,
    );
    const { PlayoffProjection } = await import('../../../../src/site/features/playoffs/PlayoffProjection');
    const text = textOf(
      renderToStaticMarkup(
        PlayoffProjection({
          projection: view.buildDivisionProjection('sunset', 'Sunset', partial, facts),
          heading: 'League table',
          asOfLabel: 'so far',
          standingsHref: '/standings/sunset',
        }),
      ),
    );
    expect(text, 'src/site/features/playoffs/PlayoffProjection.tsx').not.toContain('as MaxPreps lists it');
    expect(text).toContain('are Sunset teams (MaxPreps’ 2024-25 and 2025-26 Sunset tables) but have no reported results');
  });

  it('reproduces the corpus table: De Anza’s shared 3rd holds three berths among four teams', () => {
    const da = build('de-anza', liveRows('de-anza'));
    expect(da.autoRows.map((r) => r.team.slug), VIEW).toEqual(['saint-francis', 'st-ignatius', 'los-altos', 'valley-christian']);
    expect(da.lineAfter, VIEW).toBe(4);
    expect(da.notes.join(' '), VIEW).toContain(
      'Los Altos and Valley Christian share the last of the top three places, and De Anza has only three automatic berths — Article VI §7 decides it with a coin flip',
    );
    expect(da.notes.join(' '), VIEW).toContain('are level across fourth');

    const ec = build('el-camino', liveRows('el-camino'));
    expect(ec.autoRows, VIEW).toHaveLength(3);
    expect(ec.lineAfter, VIEW).toBe(3);
    expect(ec.playInRows.map((r) => r.team.slug), VIEW).toEqual(['presentation', 'santa-clara']);
    expect(ec.notes.join(' '), VIEW).toContain('are level across fifth');
  });
});

describe('buildDivisionProjection — BVAL and PCAL ladders', () => {
  it('Santa Teresa: no automatic places; the play-in host line after the co-champions', () => {
    const st = build('santa-teresa', liveRows('santa-teresa'));
    expect(st.autoRows, VIEW).toHaveLength(0);
    expect(st.playInRows.map((r) => r.team.slug), VIEW).toEqual(['prospect', 'westmont']);
    expect(st.lineAfter, VIEW).toBe(2);
    expect(st.lineLabel, VIEW).toBe('Play-in host');
    expect(st.notes.join(' '), VIEW).toContain('Prospect and Westmont are level across first');
    expect(st.notes.join(' '), VIEW).toContain('BVAL By-Laws §6f decides it with a coin flip');
    expect(st.notes.join(' '), VIEW).not.toMatch(/automatic berths/);
  });

  it('PCAL: two automatic places, no play-in note, the automatic-berth line after 2nd', () => {
    const p = build('pcal', liveRows('pcal'));
    expect(p.autoRows.map((r) => r.team.slug), VIEW).toEqual(['stevenson', 'hollister']);
    expect(p.lineAfter, VIEW).toBe(2);
    expect(p.lineLabel, VIEW).toBe('Automatic-berth line');
    expect(p.playInRows, VIEW).toHaveLength(0);
    expect(p.notes.join(' '), VIEW).not.toMatch(/play-in/);
    expect(p.rows.slice(2).every((r) => r.label === 'No automatic berth'), VIEW).toBe(true);
  });

  it('PCAL: a level 2nd past two berths says PCAL has only two', () => {
    const p = build('pcal', withStatuses('pcal', ['aq', 'aq', 'aq', 'no-aq-route']));
    expect(p.notes.join(' '), VIEW).toContain('PCAL has only two automatic berths — PCAL By-laws §23.3 ends in a coin flip or blind draw by the Commissioner');
  });
});

describe('row copy', () => {
  it('never invents a record for a team with nothing reported', () => {
    const fremont = data.getStandingFor('fremont');
    expect(fremont).toBeTruthy();
    const unreported = { ...fremont!, hasReportedResults: false };
    expect(view.recordLine(unreported), VIEW).toBe('—');
    expect(view.recordLine(unreported), VIEW).not.toContain('0-0-0');
  });

  it('reads the row link’s record in words and never says "1 points"', () => {
    const standing = data.getStandingFor('fremont')!;
    const team = data.getTeamById(standing.teamId)!;
    const row = {
      team,
      standing: { ...standing, hasReportedResults: true, computed: { ...standing.computed, w: 0, l: 6, t: 1, pts: 1 } },
      shared: false,
    } as unknown as ProjectionRow;
    const label = view.projectionRowLabel(row, 'De Anza');
    expect(label, VIEW).toContain('0 wins, 6 losses, 1 tie, 1 point');
    expect(label, VIEW).not.toMatch(/\b1 points\b|\d-\d-\d/);
  });
});
