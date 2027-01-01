/**
 * The fixture ledger (src/domain/corrections/): this site's own record of a game, and the sources merged into it. The
 * ledger's shape rules (assertLedger), the slices each pipeline step reads (ledgerView), and every fixture checked
 * against the games the sources gave (ledgerProblems, over the snapshot as the 2026 season ended). What must hold of
 * the snapshot a refresh just wrote is tests/refresh/field-hockey-data.test.ts. The pipeline's source ledger is
 * another thing (tests/ingest/pipeline/run-ledger.test.ts).
 */

import { readFileSync } from 'node:fs';
import path from 'node:path';

import { describe, expect, it } from 'vitest';

import { LEDGER, LEDGER_VIEW, assertLedger, fixtureKey, ledgerProblems, ledgerView, rejectionOf } from '../../../src/domain/corrections/ledger';
import type { CanonicalFixture, FixtureLedger } from '../../../src/domain/corrections/shape';
import { loadSnapshot } from '../../../src/domain/snapshot/snapshot-load';
import type { Game } from '../../../src/model/game';
import { game, type GameSpec } from '../../support/game-builder';
import { corpusDir, final2026SnapshotRaw } from '../../support/helpers';

const FALLBROOK = 'fc8be1f8-e3e6-48dc-8b7a-eebc0f1f2ce0';
const TIE = '9ecb5378-55b3-4163-a0cc-7c8fc039ff47';
const base: CanonicalFixture = { dateKey: '2026-09-29', home: 'fallbrook', away: 'valley-center', sources: { maxpreps: FALLBROOK } };
/** A league fixture no feed lists, with its result from elsewhere. */
const LISTED_FIXTURE: CanonicalFixture = {
  dateKey: '2026-10-06',
  home: 'greenfield',
  away: 'santa-catalina',
  sources: { official: 'pcal:2026-10-06:santa-catalina@greenfield' },
  listing: { time: '16:00', goals: { greenfield: 1, 'santa-catalina': 2 }, forfeitBy: null, otPeriods: 0, from: 'derived', source: 'a reporter’s post', url: null },
};
const ledgerOf = (...fixtures: CanonicalFixture[]): FixtureLedger => ({ fixtures, rejected: {} });
const violation = (ledger: FixtureLedger): string => {
  try {
    assertLedger(ledger);
  } catch (err) {
    return (err as Error).message;
  }
  return '';
};

describe('the ledger: one fixture per game', () => {
  it('states a game once: no contest is two fixtures’, and a fixture’s contest is found under its own id', () => {
    const ids = LEDGER.fixtures.flatMap((f) => (f.sources.maxpreps ? [f.sources.maxpreps] : []));
    expect(new Set(ids).size).toBe(ids.length);
    for (const f of LEDGER.fixtures) {
      if (f.sources.maxpreps) expect(LEDGER_VIEW.byContest.get(f.sources.maxpreps), fixtureKey(f)).toBe(f);
    }
  });

  it('files a second MaxPreps row under the game it repeats, and a row that is no game under none', () => {
    // Both are dropped on sight (LEDGER_VIEW.rejected), and neither is any fixture's contest.
    const duplicates = LEDGER.fixtures.flatMap((f) => Object.keys(f.sources.maxprepsDuplicates ?? {}));
    for (const id of [...duplicates, ...Object.keys(LEDGER.rejected)]) {
      expect(LEDGER_VIEW.rejected[id], id).toBeTruthy();
      expect(LEDGER_VIEW.byContest.has(id), id).toBe(false);
    }
    expect(Object.keys(LEDGER_VIEW.rejected).sort()).toEqual([...duplicates, ...Object.keys(LEDGER.rejected)].sort());
    // Each second row leads to the contest its fixture keeps.
    expect(Object.keys(LEDGER_VIEW.duplicates).sort()).toEqual(duplicates.sort());
    for (const [id, kept] of Object.entries(LEDGER_VIEW.duplicates)) {
      expect(Object.keys(LEDGER_VIEW.byContest.get(kept)!.sources.maxprepsDuplicates!), id).toContain(id);
    }
  });

  it('drops a second row only while the contest it repeats is listed', () => {
    const [second, kept] = Object.entries(LEDGER_VIEW.duplicates)[0];
    const row = game({ home: 'fallbrook', away: 'valley-center', date: '2026-09-29', status: 'scheduled', contestId: second });
    expect(rejectionOf(row, new Set([second, kept]))).toBe(LEDGER_VIEW.rejected[second]);
    expect(rejectionOf(row, new Set([second]))).toBeUndefined();
  });

  it('files San Pasqual’s Bonita Vista row under its draw with Bonita of La Verne, half an hour apart as captured', () => {
    const [kept, second] = ['abebe6cd-c3d3-4909-9b40-6f236232f306', 'e421585f-3ac7-4d82-bb2b-d7d32fda699c'];
    expect(LEDGER_VIEW.duplicates[second]).toBe(kept);
    type Row = { contest: { contestId: string; date: string; createdOn: string; teams: Array<{ name: string; score: number | null }> } };
    const rows = (JSON.parse(readFileSync(path.join(corpusDir('socal-2026-10-06'), 'maxpreps/schedule/san-pasqual.json'), 'utf8')) as { data: Row[] }).data;
    const [a, b] = [kept, second].map((id) => rows.find((r) => r.contest.contestId === id)!.contest);
    expect([a.date, b.date]).toEqual(['2026-08-22T15:00:00', '2026-08-22T14:30:00']);
    expect([a, b].map((c) => c.teams.map((t) => `${t.name} ${t.score}`).sort())).toEqual([['Bonita 0', 'San Pasqual 0'], ['Bonita Vista 0', 'San Pasqual 0']]);
    expect(b.createdOn > a.createdOn).toBe(true);
  });

  it('reads as the slices the pipeline’s steps work on', () => {
    const view = ledgerView(
      ledgerOf(
        { ...base, date: { source: 'the Section lists it on 09/29' } },
        { dateKey: '2026-10-30', home: 'redwood', away: 'tamalpais', sources: { maxpreps: TIE }, host: { source: 'Moved to Redwood', url: null } },
        { dateKey: '2026-10-13', home: 'homestead', away: 'cupertino', sources: { official: 'de-anza:2026-09-09:homestead@cupertino' }, date: { source: 'si.com has it on Oct 13' } },
        { dateKey: '2026-10-30', home: 'poway', away: 'valley-center', sources: {}, listing: { time: '18:00', goals: null, forfeitBy: null, from: 'cifss', otPeriods: 0, source: 'the Section’s listing', url: null } },
      ),
    );
    expect(view.dates).toEqual({ [FALLBROOK]: { dateKey: '2026-09-29', source: 'the Section lists it on 09/29' } });
    expect(ledgerView(ledgerOf({ ...base, date: { time: '17:25', source: 'the Section has it at 5:25' } })).dates).toEqual({
      [FALLBROOK]: { dateKey: '2026-09-29', time: '17:25', source: 'the Section has it at 5:25' },
    });
    expect(view.hosts).toEqual({ [TIE]: { home: 'redwood', source: 'Moved to Redwood', url: null } });
    expect(ledgerView(ledgerOf({ ...base, neutral: { source: 'Played at Poway', url: null } })).hosts).toEqual({
      [FALLBROOK]: { home: 'fallbrook', neutral: true, source: 'Played at Poway', url: null },
    });
    expect(view.moves).toEqual({ 'de-anza:2026-09-09:homestead@cupertino': { dateKey: '2026-10-13', home: 'homestead', source: 'si.com has it on Oct 13' } });
    expect(view.listed).toEqual([
      { dateKey: '2026-10-30', home: 'poway', away: 'valley-center', time: '18:00', goals: null, forfeitBy: null, from: 'cifss', otPeriods: 0, source: 'the Section’s listing', url: null },
    ]);
    expect(view.results).toEqual({});
  });

  it('gives a listed game the league fixture it names', () => {
    const { listed } = ledgerView(ledgerOf(LISTED_FIXTURE));
    expect(listed).toEqual([{ dateKey: '2026-10-06', home: 'greenfield', away: 'santa-catalina', ...LISTED_FIXTURE.listing, official: LISTED_FIXTURE.sources.official }]);
  });
});

describe('assertLedger: what a fixture has to say', () => {
  it('accepts this sport’s ledger', () => {
    expect(violation(LEDGER)).toBe('');
  });

  it('a fixture is two registry teams on a day of a season, tied to a source’s row or a listing', () => {
    expect(violation(ledgerOf({ ...base, away: 'nowhere-high' }))).toMatch(/nowhere-high is not a team of the registry/);
    expect(violation(ledgerOf({ ...base, dateKey: '2026-09-31' }))).toMatch(/dateKey 2026-09-31 is not a valid YYYY-MM-DD date/);
    expect(violation(ledgerOf({ ...base, dateKey: '2027-03-01' }))).toMatch(/2027-03-01 is outside every section's season window/);
    expect(violation(ledgerOf({ ...base, sources: {} }))).toMatch(/names no source's row and has no listing/);
    expect(violation(ledgerOf({ ...base, sources: { maxpreps: 'fc8be1f8' } }))).toMatch(/fc8be1f8 is not a contest GUID/);
  });

  it.each(['neutral', 'host'] as const)('a cited site (%s) may name one school outside the registry, as the game’s slug names it', (kind) => {
    const site = { [kind]: { source: 'Played at Poway', url: null } };
    expect(violation(ledgerOf({ ...base, away: 'nowhere-high', ...site }))).toBe('');
    expect(violation(ledgerOf({ ...base, home: 'nowhere-high', ...site }))).toBe('');
    expect(violation(ledgerOf({ ...base, home: 'elsewhere', away: 'nowhere-high', ...site }))).toMatch(/nowhere-high is not a team of the registry/);
    expect(violation(ledgerOf({ ...base, away: 'Nowhere High', ...site }))).toMatch(/Nowhere High is not a slug/);
  });

  it('a contest, and a pair on a day, is in the ledger once', () => {
    expect(violation(ledgerOf(base, { ...base, dateKey: '2026-10-01' }))).toMatch(/contest fc8be1f8-e3e6-48dc-8b7a-eebc0f1f2ce0 is named twice/);
    expect(violation({ fixtures: [base], rejected: { [FALLBROOK]: 'a stray row' } })).toMatch(/named twice/);
    expect(violation(ledgerOf(base, { ...base, home: 'valley-center', away: 'fallbrook', sources: { maxpreps: TIE } }))).toMatch(/the pair has two fixtures on 2026-09-29/);
  });

  it('every fact is cited, and a result names the fixture’s own two teams', () => {
    expect(violation(ledgerOf({ ...base, date: { source: ' ' } }))).toMatch(/the date needs a source/);
    expect(violation(ledgerOf({ ...base, date: { time: '17:25', source: 'the Section has it at 5:25' } }))).toBe('');
    expect(violation(ledgerOf({ ...base, date: { time: '5:25 PM', source: 'the Section has it at 5:25' } }))).toMatch(/the start 5:25 PM is not HH:MM/);
    expect(violation(ledgerOf({ ...base, host: { source: 'Moved.', url: null } }))).toMatch(/the host needs a source, one sentence without a final period/);
    expect(violation(ledgerOf({ ...base, neutral: { source: 'Played at Poway.', url: null } }))).toMatch(/the neutral site needs a source, one sentence without a final period/);
    expect(violation(ledgerOf({ ...base, neutral: { source: 'Played at Poway', url: null }, host: { source: 'Moved', url: null } }))).toMatch(/a game at a neutral site has no host to cite/);
    const result = { goals: { fallbrook: 1, poway: 1 }, otPeriods: 0, shootout: null, source: 'a report', url: null };
    expect(violation(ledgerOf({ ...base, result }))).toMatch(/the result's goals name the fixture's two teams by slug/);
    expect(violation(ledgerOf({ ...base, result: { ...result, goals: { fallbrook: 1, 'valley-center': 0 }, shootout: { fallbrook: 3, 'valley-center': 2 } } }))).toMatch(/a shootout follows a level score/);
    expect(violation(ledgerOf({ ...base, result: { ...result, goals: null } }))).toMatch(/a result with no goals names the winner/);
    expect(violation(ledgerOf({ ...base, result: { ...result, goals: null, winner: 'poway' } }))).toMatch(/the winner poway is neither side/);
  });

  it('a forfeit is by one of the two teams, which loses, and ends with no overtime or tiebreak', () => {
    const result = { goals: { fallbrook: 1, 'valley-center': 0 }, forfeitBy: 'valley-center', otPeriods: 0, shootout: null, source: 'the league’s schedule', url: null };
    expect(violation(ledgerOf({ ...base, result }))).toBe('');
    expect(violation(ledgerOf({ ...base, result: { ...result, forfeitBy: 'poway' } }))).toMatch(/poway is neither side of the fixture/);
    expect(violation(ledgerOf({ ...base, result: { ...result, forfeitBy: 'fallbrook' } }))).toMatch(/the team that forfeits loses/);
    expect(violation(ledgerOf({ ...base, result: { ...result, otPeriods: 1 } }))).toMatch(/a forfeit has no overtime or tiebreak/);
    expect(violation(ledgerOf({ ...base, result: { ...result, goals: null, winner: 'fallbrook' } }))).toMatch(/a forfeit is recorded with its nominal score/);
  });

  it('a linked league fixture is one of a configured division, played on another day, between the same two schools', () => {
    const linked: CanonicalFixture = { dateKey: '2026-10-13', home: 'homestead', away: 'cupertino', sources: { official: 'de-anza:2026-09-09:homestead@cupertino' }, date: { source: 'si.com has it on Oct 13' } };
    expect(violation(ledgerOf(linked))).toBe('');
    expect(violation(ledgerOf({ ...linked, sources: { official: 'de-anz:2026-09-09:homestead@cupertino' } }))).toMatch(/is not an official fixture id of a configured division/);
    expect(violation(ledgerOf({ ...linked, dateKey: '2026-09-09' }))).toMatch(/dateKey is the official date/);
    expect(violation(ledgerOf({ ...linked, home: 'los-altos' }))).toMatch(/its sides are not the two of/);
    expect(violation(ledgerOf({ ...linked, date: undefined }))).toMatch(/a league fixture played on another day needs a source/);
    // With a listing, the league's own day is said by the fixture, and any other still needs a source.
    expect(violation(ledgerOf(LISTED_FIXTURE))).toBe('');
    expect(violation(ledgerOf({ ...LISTED_FIXTURE, date: { source: 'the calendar' } }))).toMatch(/dateKey is the official date/);
    expect(violation(ledgerOf({ ...LISTED_FIXTURE, dateKey: '2026-10-08' }))).toMatch(/a league fixture played on another day needs a source/);
    expect(violation(ledgerOf({ ...LISTED_FIXTURE, listing: { ...LISTED_FIXTURE.listing!, nonLeague: true } }))).toMatch(/a non-league game is no league fixture/);
  });
});

describe('ledgerProblems: the ledger against what the sources gave', () => {
  const view = ledgerView(ledgerOf(base));
  const listed = (over: Partial<GameSpec> = {}): Game => ({
    ...game({ home: 'fallbrook', away: 'valley-center', hs: 11, as: 0, date: '2026-09-29', status: 'final', ...over }),
    contestId: FALLBROOK,
  });

  it('says nothing of a contest that is the game its fixture states, or of a game with no fixture', () => {
    expect(ledgerProblems([listed()], view)).toEqual([]);
    expect(ledgerProblems([{ ...listed(), contestId: 'another' }], view)).toEqual([]);
  });

  it('reports a fixture whose contest is another pair, another day or the other host', () => {
    expect(ledgerProblems([listed({ away: 'poway' })], view)).toEqual([`fixture 2026-09-29-valley-center-at-fallbrook: contest ${FALLBROOK} is Poway at Fallbrook`]);
    expect(ledgerProblems([listed({ date: '2026-09-25' })], view)[0]).toMatch(/is dated 2026-09-25, and the fixture cites no source for its own day/);
    expect(ledgerProblems([listed({ home: 'valley-center', away: 'fallbrook' })], view)[0]).toMatch(/is at Valley Center, and the fixture cites no source for its own host/);
  });

  it('reports a neutral fixture whose contest is still at a host, and reads a side outside the registry by its name', () => {
    const neutralView = ledgerView(ledgerOf({ ...base, neutral: { source: 'Played at Poway', url: null } }));
    expect(ledgerProblems([listed()], neutralView)[0]).toMatch(/is at Fallbrook, and the fixture cites a neutral site/);
    expect(ledgerProblems([{ ...listed(), site: 'neutral' }], neutralView)).toEqual([]);
    const outside = ledgerView(ledgerOf({ ...base, away: 'nowhere-high', neutral: { source: 'Played at Poway', url: null } }));
    const g = listed();
    expect(ledgerProblems([{ ...g, site: 'neutral', away: { ...g.away, slug: null, name: 'Nowhere High' } }], outside)).toEqual([]);
    const hostedOutside = ledgerView(ledgerOf({ ...base, home: 'nowhere-high', away: 'fallbrook', host: { source: 'Played there', url: null } }));
    const nowhere = { ...g.away, slug: null, name: 'Nowhere High' };
    expect(ledgerProblems([{ ...g, home: nowhere, away: g.home }], hostedOutside)).toEqual([]);
    expect(ledgerProblems([{ ...g, away: nowhere }], hostedOutside)[0]).toMatch(/is at Fallbrook/);
  });

  it('finds every 2026 fixture’s contest in the season’s final snapshot as the game the fixture states', () => {
    // tests/fixtures/field-hockey-2026-final. A fixture of a later season is not in it, and says nothing here.
    // Read as the site reads it: a day cited since the file was written is applied as it loads.
    const raw = loadSnapshot(final2026SnapshotRaw());
    expect(ledgerProblems(raw.games)).toEqual([]);
    const stored = new Set(raw.games.map((g) => g.contestId));
    const lastDay = raw.games.reduce((max, g) => (g.dateKey > max ? g.dateKey : max), '');
    for (const [id, f] of LEDGER_VIEW.byContest) {
      if (f.dateKey <= lastDay) expect(stored.has(id), id).toBe(true);
    }
    // And no rejected or duplicate row is among the stored games.
    for (const id of Object.keys(LEDGER_VIEW.rejected)) expect(stored.has(id), id).toBe(false);
  });
});
