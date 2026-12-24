/**
 * Upgrade "bracket games" (src/domain/snapshot/migrations/playoff-games.ts), on the finished 2026 season
 * (tests/support/helpers.ts FINAL_2026_SNAPSHOT).
 */

import { describe, expect, it } from 'vitest';

import { ccsBracketGames } from '../../../../src/domain/postseason/ccs-bracket-games';
import { requireCcs } from '../../../../src/catalog/leagues/config/sections';
import { buildSeason } from '../../../../src/domain/snapshot/season-build';
import { countsOf } from '../../../../src/domain/snapshot/counts';
import { needsPlayoffGames, rebuildPlayoffGames } from '../../../../src/domain/snapshot/migrations/playoff-games';
import { needsRecordedResults } from '../../../../src/domain/snapshot/migrations/recorded-results';
import { loadSnapshot } from '../../../../src/domain/snapshot/snapshot-load';
import { stableStringify } from '../../../../src/core/stable-json';
import type { Game } from '../../../../src/model/game';
import type { Snapshot } from '../../../../src/model/snapshot';
import { game } from '../../../support/game-builder';
import { final2026SnapshotRaw } from '../../../support/helpers';

/** A file with its `schemaVersion` taken off: none of the upgrades is for one (the SCVAL-only site wrote those). */
function unversioned(file: object): Record<string, unknown> {
  const out: Record<string, unknown> = { ...file };
  delete out.schemaVersion;
  return out;
}

// ---------------------------------------------------------------- "rules changed" (DESIGN §24.11)

/**
 * The finished 2026 season as its last refresh wrote it (tests/support/helpers.ts FINAL_2026_SNAPSHOT): a frozen copy,
 * so no refresh of data/field-hockey/snapshot.json can change what these tests read.
 */
const COMMITTED = final2026SnapshotRaw() as Snapshot;

describe('the "bracket games" upgrade (playoffs.games derived from the tags, 2026-10-29)', () => {
  /**
   * The committed file with every CCS game it carries taken out, so `playoffs.games` derives to nothing: the daily
   * refresh runs this suite against the snapshot it has just fetched, and from CCS seeding (Mon Nov 2) on that file
   * lists the real bracket games, which must not move the counts these cases read.
   */
  const UNBRACKETED: Snapshot = (() => {
    const games = COMMITTED.games.filter((g) => g.postseason?.kind !== 'ccs');
    // A superseded id that now points at a CCS game would point at nothing: keep only the mappings still in `games`.
    const kept = new Set(games.map((g) => g.contestId));
    const supersededGames = Object.fromEntries(Object.entries(COMMITTED.supersededGames).filter(([, to]) => kept.has(to)));
    return {
      ...COMMITTED,
      games,
      supersededGames,
      season: buildSeason(games),
      playoffs: { ...COMMITTED.playoffs!, games: [] },
      counts: countsOf(games, COMMITTED.standings),
    };
  })();

  /**
   * That file with one Saint Francis (SCVAL) v Leigh (BVAL) quarterfinal added to `games` and nothing in
   * `playoffs.games`.
   */
  function withQuarterfinal(): { stale: Snapshot; extra: Game } {
    const extra = game({ home: 'leigh', away: 'saint-francis', date: '2026-11-07', league: false, contestTypes: { home: 1, away: 1 } });
    expect(extra.postseason).toEqual({ kind: 'ccs', leagueId: null, via: 'ccs-window' });
    const games = [...UNBRACKETED.games, extra];
    const stale: Snapshot = {
      ...UNBRACKETED,
      games,
      season: buildSeason(games),
      counts: countsOf(games, UNBRACKETED.standings),
    };
    return { stale, extra };
  }

  it('recognises a file whose playoffs.games is not the derivation, and nothing else', () => {
    const { stale } = withQuarterfinal();
    expect(needsPlayoffGames(stale)).toBe(true);
    expect(needsPlayoffGames(COMMITTED)).toBe(false);
    expect(needsPlayoffGames(unversioned(stale))).toBe(false);
    expect(needsPlayoffGames(null)).toBe(false);
    expect(needsPlayoffGames({ ...COMMITTED, playoffs: 'nope' })).toBe(false);
    expect(() => rebuildPlayoffGames(COMMITTED)).toThrow(/need rebuilding/);
  });

  it('rebuilds playoffs.games on load with the SAME game object, and moves nothing else', () => {
    const { stale, extra } = withQuarterfinal();
    const before = JSON.stringify(stale);
    const rebuilt = rebuildPlayoffGames(stale) as Snapshot;
    expect(JSON.stringify(stale)).toBe(before);
    expect(rebuilt.playoffs!.games).toHaveLength(1);
    expect(rebuilt.playoffs!.games[0]).toBe(rebuilt.games[rebuilt.games.length - 1]);
    expect(rebuilt.playoffs!.games[0].contestId).toBe(extra.contestId);
    expect(stableStringify({ ...rebuilt, playoffs: { ...rebuilt.playoffs!, games: [] } })).toBe(stableStringify(stale));
    const loaded = loadSnapshot(stale);
    expect(loaded.playoffs!.games.map((g) => g.contestId)).toEqual([extra.contestId]);
    expect(ccsBracketGames(loaded.games, requireCcs().keyDates).map((g) => g.contestId)).toEqual([extra.contestId]);
  });

  it('leaves a file with no bracket game alone, and the committed file too: loadSnapshot is a round trip', () => {
    expect(UNBRACKETED.playoffs!.games).toEqual([]);
    expect(needsPlayoffGames(UNBRACKETED)).toBe(false);
    // Loading records each final's result once and is a fixed point after that; no bracket game appears.
    const unbracketed = loadSnapshot(UNBRACKETED);
    expect(unbracketed.playoffs!.games).toEqual([]);
    expect(stableStringify(loadSnapshot(unbracketed))).toBe(stableStringify(unbracketed));
    // The committed file's playoffs.games is already the derivation, whatever bracket games it lists. Loading
    // it is a fixed point, and every final comes out with its recorded result (the "recorded results" upgrade).
    const loaded = loadSnapshot(COMMITTED);
    expect(stableStringify(loadSnapshot(loaded))).toBe(stableStringify(loaded));
    expect(needsRecordedResults(loaded)).toBe(false);
    for (const g of loaded.games) expect(g.result !== undefined, g.contestId).toBe(g.status === 'final');
    // No game's score moves on load except one a cited correction names, one whose si.com fill was undone, or one
    // whose sides a cited host correction swapped (the same two scores, mirrored).
    const byId = new Map(COMMITTED.games.map((g) => [g.contestId, g]));
    for (const g of loaded.games) {
      const was = byId.get(g.contestId);
      // A game an official source has and no feed lists (the fixture ledger’s listings, src/domain/corrections/) is not
      // in the stored file.
      if (!was) {
        expect(g.contestId, g.contestId).toMatch(/^official:/);
        continue;
      }
      if (was.home.score === g.home.score && was.away.score === g.away.score) continue;
      if (g.provenance.hostCorrection && was.home.score === g.away.score && was.away.score === g.home.score) continue;
      expect(g.provenance.resultCorrection !== undefined || was.provenance.backfill !== undefined, g.contestId).toBe(true);
    }
  });
});
