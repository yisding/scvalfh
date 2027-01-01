/**
 * Upgrade "recorded results" (src/domain/snapshot/migrations/recorded-results.ts): a level postseason final, and a day,
 * a start and a league fixture the corrections ledger states after the file was written, and a stored host note's ending.
 */

import { describe, expect, it } from 'vitest';

import { LEDGER_VIEW } from '../../../../src/domain/corrections/ledger';
import { byDateThenId } from '../../../../src/domain/games/game-order';
import { sideOutcome } from '../../../../src/domain/games/score';
import { isUnsettledLevelFinal, settleLevelFinal } from '../../../../src/domain/postseason/tied-final';
import { needsRecordedResults } from '../../../../src/domain/snapshot/migrations/recorded-results';
import { loadSnapshot } from '../../../../src/domain/snapshot/snapshot-load';
import { stableStringify } from '../../../../src/core/stable-json';
import type { Game } from '../../../../src/model/game';
import type { Snapshot } from '../../../../src/model/snapshot';
import { final2026SnapshotRaw } from '../../../support/helpers';

// ---------------------------------------------------------------- "rules changed" (DESIGN §24.11)

/**
 * The finished 2026 season as its last refresh wrote it (tests/support/helpers.ts FINAL_2026_SNAPSHOT): a frozen copy,
 * so no refresh of data/field-hockey/snapshot.json can change what these tests read.
 */
const COMMITTED = final2026SnapshotRaw() as Snapshot;

describe('the "recorded results" upgrade: a level postseason final marked W and L is the marked side’s win (2026-11-13)', () => {
  // Saint Francis 1, Archbishop Mitty 1, the CCS Division 1 semifinal of Nov 11, 2026 (contest 7d6e0426), as the
  // snapshot of 2026-11-13 held it: a regulation tie with a result conflict, MaxPreps marking Saint Francis W.
  const template = COMMITTED.games.find((g) => g.postseason?.kind === 'ccs' && g.status === 'final' && g.home.slug !== null && g.away.slug !== null)!;
  const staleGame: Game = {
    ...template,
    home: { ...template.home, score: 1, result: 'W' },
    away: { ...template.away, score: 1, result: 'L' },
    decider: 'REG',
    otPeriods: 0,
    isOt: false,
    provenance: {
      ...template.provenance,
      resultConflict: `MaxPreps marks ${template.home.name} W and ${template.away.name} L on a 1-1 score.`,
    },
  };
  const base = loadSnapshot(COMMITTED);
  const STALE = {
    ...base,
    games: base.games.map((g) => (g.contestId === staleGame.contestId ? staleGame : g)),
    playoffs: { ...base.playoffs!, games: base.playoffs!.games.map((g) => (g.contestId === staleGame.contestId ? staleGame : g)) },
  };

  it('settles the game, in games and in playoffs.games, and drops the flag contradiction', () => {
    expect(needsRecordedResults(STALE)).toBe(true);
    const loaded = loadSnapshot(STALE);
    const game = loaded.games.find((g) => g.contestId === staleGame.contestId)!;
    expect(game.decider).toBe('SO');
    expect(game.provenance.resultConflict).toBeUndefined();
    expect(game.result).toMatchObject({ winner: 'home', ending: 'unstated', certainty: 'reported' });
    expect([game.home.score, game.away.score]).toEqual([1, 1]);
    expect(sideOutcome(game, 'home')).toBe('W');
    expect(sideOutcome(game, 'away')).toBe('L');
    expect(loaded.playoffs!.games.find((g) => g.contestId === staleGame.contestId)?.decider).toBe('SO');
    expect(needsRecordedResults(loaded)).toBe(false);
  });

  it('recomputes the two teams’ overall records and leaves every other division’s rows byte-identical', () => {
    const loaded = loadSnapshot(STALE);
    const row = (s: typeof loaded, slug: string | null) => s.standings.find((r) => r.slug === slug)!;
    const homeRow = row(loaded, staleGame.home.slug);
    const awayRow = row(loaded, staleGame.away.slug);
    // The settled game is a win and a loss, never a tie, in the rows the engine rebuilt.
    const counted = (slug: string | null) =>
      loaded.games.filter((g) => g.status === 'final' && (g.home.slug === slug || g.away.slug === slug)).length;
    expect(homeRow.overall.w + homeRow.overall.l + homeRow.overall.t).toBe(counted(staleGame.home.slug));
    expect(homeRow.overall.last5.at(-1)).toBe('W');
    expect(awayRow.overall.last5.at(-1)).toBe('L');
    const touched = new Set([homeRow.division, awayRow.division]);
    expect(stableStringify(loaded.standings.filter((r) => !touched.has(r.division)))).toBe(
      stableStringify(STALE.standings.filter((r) => !touched.has(r.division))),
    );
  });

  it('leaves a level regular-season final marked W and L, and a level postseason final with no winner marked, as ties', () => {
    const regular: Game = { ...staleGame, postseason: null, contestTypes: { home: 1, away: 1 } };
    const unmarked: Game = { ...staleGame, home: { ...staleGame.home, result: 'T' }, away: { ...staleGame.away, result: 'T' } };
    const forfeit: Game = { ...staleGame, isForfeit: true, forfeitBy: 'away', decider: 'FORFEIT' };
    for (const g of [regular, unmarked, forfeit]) expect(isUnsettledLevelFinal(g), g.contestId).toBe(false);
    expect(settleLevelFinal(regular)).toBe(regular);
    expect(sideOutcome(regular, 'home')).toBe('T');
  });
});

describe('the "recorded results" upgrade: a day and a league fixture the ledger states after the file was written (2026-12-22)', () => {
  // Santa Catalina's 2026 season in the frozen file: Salinas' visit dated Oct 29 with no score (played Oct 22), and
  // the league's Oct 6 game at Greenfield among the fixtures no source lists.
  const REMATCH = 'ee1b713f-7a4a-4601-90a2-f7e5e608ffd4';
  const raw = final2026SnapshotRaw() as Snapshot;
  const loaded = loadSnapshot(raw);
  const pcal = (s: Snapshot) => s.leagueHealth.flatMap((h) => h.divisions).find((d) => d.divisionId === 'pcal')!;

  it('moves the game to its day, with its result, in the file’s order, at the URL it was published at', () => {
    const before = raw.games.find((g) => g.contestId === REMATCH)!;
    const after = loaded.games.find((g) => g.contestId === REMATCH)!;
    expect([before.dateKey, before.status]).toEqual(['2026-10-29', 'score-pending']);
    expect([after.dateKey, after.isTimeTba, after.status, after.home.score, after.away.score]).toEqual(['2026-10-22', true, 'final', 1, 0]);
    expect(after.provenance.dateCorrection).toMatchObject({ maxprepsDateLocal: before.dateLocal, maxprepsTimeTba: before.isTimeTba });
    expect(after.official).toEqual({ ...before.official, pass: 'rescheduled' });
    expect(after.slug).toBe(before.slug);
    expect(loaded.games).toEqual([...loaded.games].sort(byDateThenId));
    expect(needsRecordedResults(loaded)).toBe(false);
  });

  it('counts the listed game as the league’s fixture: none is unmatched, none is missing', () => {
    expect(raw.officialFixtures!.map((f) => f.id)).toEqual(['pcal:2026-10-06:santa-catalina@greenfield']);
    expect(loaded.officialFixtures).toEqual([]);
    expect([pcal(raw).countedFinals, pcal(raw).official!.matched, pcal(raw).official!.missingPast]).toEqual([40, 41, 2]);
    expect([pcal(loaded).countedFinals, pcal(loaded).official!.matched, pcal(loaded).official!.missingPast]).toEqual([42, 42, 0]);
    const row = (slug: string) => loaded.standings.find((r) => r.division === 'pcal' && r.slug === slug)!.computed;
    expect(row('santa-catalina')).toMatchObject({ w: 3, l: 8, t: 1, pts: 10, place: 5 });
    expect(row('salinas')).toMatchObject({ w: 2, l: 9, t: 1, pts: 7, place: 6 });
  });
});

describe('the "recorded results" upgrade: a start the ledger states after the file was written', () => {
  // Scripps Ranch at Torrey Pines, Aug 22, 2026: MaxPreps has 7:00 PM, the Section's listing 5:25.
  const EARLIER = 'd9df1def-27a4-4598-abd8-a27ea0fda855';

  it('gives the game its start and its place in the file’s order, and moves no record', () => {
    const raw = final2026SnapshotRaw() as Snapshot;
    const loaded = loadSnapshot(raw);
    const before = raw.games.find((g) => g.contestId === EARLIER)!;
    const after = loaded.games.find((g) => g.contestId === EARLIER)!;
    expect([before.dateLocal, after.dateLocal, after.isTimeTba]).toEqual(['2026-08-22T19:00:00', '2026-08-22T17:25:00', false]);
    expect(after.provenance.dateCorrection).toMatchObject({ maxprepsDateLocal: before.dateLocal, maxprepsTimeTba: false });
    expect([after.slug, after.home.score, after.away.score]).toEqual([before.slug, before.home.score, before.away.score]);
    expect(loaded.games).toEqual([...loaded.games].sort(byDateThenId));
    expect(needsRecordedResults(loaded)).toBe(false);
  });
});

describe('the "recorded results" upgrade: a second MaxPreps row the ledger names', () => {
  const [second, kept] = Object.entries(LEDGER_VIEW.duplicates).find(([, id]) => COMMITTED.games.some((g) => g.contestId === id))!;
  const row: Game = { ...COMMITTED.games.find((g) => g.contestId === kept)!, contestId: second, slug: '2026-08-01-a-at-b', aliases: [second] };
  const idsOf = (s: Snapshot) => s.games.map((g) => g.contestId).filter((id) => id === kept || id === second);

  it('leaves a file that has the game itself, and stays in one that does not', () => {
    const both = { ...COMMITTED, games: [...COMMITTED.games, row].sort(byDateThenId) };
    expect(idsOf(loadSnapshot(both))).toEqual([kept]);
    const alone = { ...COMMITTED, games: COMMITTED.games.map((g) => (g.contestId === kept ? row : g)).sort(byDateThenId) };
    expect(idsOf(loadSnapshot(alone))).toEqual([second]);
  });
});

describe('the "recorded results" upgrade: a stored note that the league’s schedule has the other school as host', () => {
  const raw = final2026SnapshotRaw() as Snapshot;
  const old = raw.games.find((g) => g.provenance.hostConflict?.endsWith('that states home and away.') && !LEDGER_VIEW.hosts[g.contestId])!;

  it('ends as the matcher ends it, and is final', () => {
    const loaded = loadSnapshot(raw);
    const note = loaded.games.find((g) => g.contestId === old.contestId)!.provenance.hostConflict!;
    expect(note).toMatch(/ hosting; MaxPreps has .+, and this site follows MaxPreps\.$/);
    expect(note.split(', and ')[0]).toBe(old.provenance.hostConflict!.split(', and ')[0]);
    expect(loaded.games.some((g) => g.provenance.hostConflict?.includes('only source'))).toBe(false);
    expect(needsRecordedResults(loaded)).toBe(false);
  });
});
