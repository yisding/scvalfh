/**
 * The committed snapshot of this run's sport (data/<sport>/snapshot.json: SCVAL_SPORT's, field hockey's when unset),
 * as it stands on disk, read the way the site reads it: through `loadSnapshot`.
 *
 * Every other suite builds its own snapshot, so nothing else looks at the file the site renders and the cron
 * commits. A refresh fetches, runs this, then commits.
 *
 * `loadSnapshot` already holds the file to its schema and to the config (src/domain/snapshot/snapshot-invariants.ts): a
 * test here that repeated one of those rules could not fail. What is here is what the loader does not check: the
 * meta file beside the snapshot, the counts it does not recount, and that each cross-check report agrees with the
 * games it reports on. Structural only: no name, count or date of a season, and a file from before the first game
 * (no finals, no playoff games, no cross-check yet) passes.
 */

import { existsSync, readFileSync, statSync } from 'node:fs';
import path from 'node:path';

import { beforeAll, describe, expect, it } from 'vitest';

import { LEAGUES } from '../../src/catalog/leagues/leagues';
import { SNAPSHOT_MAX_BYTES, SOURCES_MAX, budgetLabel } from '../../src/ingest/pipeline/steps/assemble-step';
import { snapshotContentHash } from '../../src/domain/snapshot/content-hash';
import { loadSnapshot } from '../../src/domain/snapshot/snapshot-load';
import { DATA_DIR } from '../../src/catalog/sports/current';
import type { Game } from '../../src/model/game';
import type { Snapshot } from '../../src/model/snapshot';
import { REPO } from '../support/helpers';
import { buildIs } from './sport';

const SNAPSHOT_PATH = path.join(REPO, DATA_DIR, 'snapshot.json');
const META_PATH = path.join(REPO, DATA_DIR, 'snapshot.meta.json');

// A fresh clone before the first `pnpm fetch-data` has no snapshot; that is not a failure.
describe.skipIf(!existsSync(SNAPSHOT_PATH))(`the committed ${DATA_DIR}/snapshot.json`, () => {
  let raw: unknown;
  let snapshot: Snapshot;
  let gameOf: (contestId: string) => Game | undefined;
  beforeAll(() => {
    raw = JSON.parse(readFileSync(SNAPSHOT_PATH, 'utf8')) as unknown;
    // The schema and the config's invariants: a file that fails one fails here, with the loader's own message.
    snapshot = loadSnapshot(raw);
    const byId = new Map(snapshot.games.map((g) => [g.contestId, g]));
    gameOf = (contestId) => byId.get(contestId);
  });

  /** MaxPreps' score as a cross-check saw it: the published one, unless the recorded result is another (src/domain/results/result.ts), and then the game keeps MaxPreps' version beside it. */
  const maxprepsScoreOf = (game: Game | undefined) => {
    const p = game?.provenance;
    const mp = p?.adjudicated?.maxpreps ?? p?.resultCorrection?.maxpreps ?? { home: game?.home.score, away: game?.away.score };
    return { home: mp.home, away: mp.away };
  };

  it('loads through loadSnapshot', () => {
    // The load in beforeAll is the check: it throws on a file the schema or the config refuses.
    expect(Array.isArray(snapshot.games)).toBe(true);
  });

  // Field hockey's file is bundled into the Worker, and a build over the budget fails (scripts/checks/assert-budgets.ts):
  // a refresh must not commit one.
  it.skipIf(!buildIs('field-hockey'))(`stays within the ${budgetLabel(SNAPSHOT_MAX_BYTES)} and ${SOURCES_MAX}-source-row budgets`, () => {
    expect(statSync(SNAPSHOT_PATH).size).toBeLessThanOrEqual(SNAPSHOT_MAX_BYTES);
    expect(snapshot.sources.length).toBeLessThanOrEqual(SOURCES_MAX);
  });

  /**
   * The cron's "commit only if the content changed" gate compares the fresh run's hash against the committed
   * snapshot.meta.json's `contentHash` (the update-data workflows). A committed figure that does not describe the
   * committed snapshot therefore guarantees one no-change commit and one pointless hosting rebuild. The hash is
   * over the file as written, not over what the loader makes of it.
   */
  it('publishes a meta contentHash that still describes this file', () => {
    if (!existsSync(META_PATH)) return;
    const meta = JSON.parse(readFileSync(META_PATH, 'utf8')) as { contentHash?: string };
    expect(meta.contentHash).toBe(snapshotContentHash(raw as Snapshot));
  });

  it('keeps the counts the loader does not recount in step with the games', () => {
    expect(snapshot.counts.finals).toBe(snapshot.games.filter((g) => g.status === 'final').length);
    expect(snapshot.counts.leagueGames).toBe(snapshot.games.filter((g) => g.countsFor !== null).length);
    // stableStringify sorts keys on disk, so compare as a set rather than in config order.
    expect([...Object.keys(snapshot.counts.byLeague)].sort()).toEqual(LEAGUES.map((l) => l.id).sort());
  });

  it('says why for every source row that is not ok', () => {
    for (const s of snapshot.sources) {
      expect(s.url.length, s.label).toBeGreaterThan(0);
      // /about prints the reason.
      if (s.status === 'error' || s.status === 'stale' || s.status === 'skipped') expect(s.error, `${s.label} has no error text`).toBeTruthy();
    }
  });

  describe('cifsshome.org score cross-check', () => {
    it('reports without changing a score: every conflict shows the published MaxPreps score', () => {
      const x = snapshot.cifssCrossCheck;
      if (!x) return;
      expect(x.compared).toBe(x.agreements + x.conflicts.length);
      for (const row of x.conflicts) {
        const game = gameOf(row.contestId);
        expect(game, row.contestId).toBeDefined();
        expect(maxprepsScoreOf(game)).toEqual(row.maxpreps);
        expect(row.maxpreps).not.toEqual(row.cifss);
      }
      for (const row of x.cifssOnlyScored) {
        const game = gameOf(row.contestId);
        expect(game, row.contestId).toBeDefined();
        // Unscored on MaxPreps: it stays unscored here unless a cited correction scores it (the fixture ledger’s result, src/domain/corrections/).
        if (!game?.provenance.resultCorrection) expect(game?.home.score ?? game?.away.score ?? null, row.contestId).toBeNull();
        else expect(game.provenance.resultCorrection.maxpreps, row.contestId).toBeNull();
      }
      for (const row of x.notOnMaxPreps) expect(row.contestId).toMatch(/^cifss:\d+$/);
    });
  });

  describe('si.com score cross-check (owner decision D2)', () => {
    it('never lets a plain disagreement overwrite MaxPreps (rule 5)', () => {
      const x = snapshot.sbliveCrossCheck;
      if (!x) return;
      expect(x.compared).toBeGreaterThanOrEqual(x.agreements + x.conflicts.length);
      for (const row of x.conflicts) {
        const game = gameOf(row.contestId);
        expect(game, row.contestId).toBeDefined();
        expect(maxprepsScoreOf(game)).toEqual(row.maxpreps);
        expect(game?.provenance.scores).not.toBe('sblive');
        expect(row.maxpreps).not.toEqual(row.sblive);
      }
    });

    it('publishes a si.com score exactly where the backfill report says it did (rules 2-4)', () => {
      const x = snapshot.sbliveCrossCheck;
      if (!x) return;
      for (const row of x.backfilled) {
        const game = gameOf(row.contestId);
        expect(game, row.contestId).toBeDefined();
        expect(game?.status).toBe('final');
        expect(game?.provenance.scores).toBe('sblive');
        expect(game?.provenance.backfill?.rule).toBe(row.rule);
        expect({ home: game?.home.score, away: game?.away.score }).toEqual(row.sblive);
      }
      const reported = new Set(x.backfilled.map((r) => r.contestId));
      for (const g of snapshot.games) {
        if (g.provenance.scores === 'sblive') expect(reported.has(g.contestId), g.contestId).toBe(true);
      }
    });

    it('a si.com-only score D2 did not publish is not on the game', () => {
      const x = snapshot.sbliveCrossCheck;
      if (!x) return;
      for (const row of x.sbliveOnlyScored) {
        const game = gameOf(row.contestId);
        if (!game) continue;
        expect(game.provenance.scores, row.contestId).not.toBe('sblive');
        if (game.status !== 'final') {
          expect(game.home.score).toBeNull();
          expect(game.away.score).toBeNull();
        }
      }
    });

    it('puts a scoreConflict on a game only when the cross-check reported one', () => {
      const x = snapshot.sbliveCrossCheck;
      if (!x) return;
      const reported = new Set([
        ...x.conflicts.map((c) => c.contestId),
        ...x.sbliveOnlyScored.map((c) => c.contestId),
        ...x.backfilled.map((c) => c.contestId),
      ]);
      for (const g of snapshot.games) {
        if (g.provenance.scoreConflict) expect(reported.has(g.contestId), g.contestId).toBe(true);
      }
    });
  });

  describe('official fixtures', () => {
    /**
     * SCVAL's legacy matcher matches a rescheduled leg by PAIR, so an unmatched SCVAL fixture is
     * one whose teams never meet in the snapshot at all. This is exactly how a too-narrow reschedule
     * window escaped this gate once: the Sep 9 grid slot for ST. IGNATIUS @ LOS ALTOS was published
     * as unplayed while the site listed the contest on Oct 8. (The two-phase matcher of the other
     * leagues matches legs one by one, so this property is SCVAL's.)
     *
     * "Meet" means a game not already matched to another fixture: the two legs of a round robin are
     * two fixtures, and a pair whose second leg was played on its grid date (matched, `official` set)
     * while the first leg is postponed with no make-up date yet does meet in the snapshot — once — and
     * still leaves the first fixture unmatched honestly (Homestead and Cupertino on 2026-10-05, the
     * Sep 9 leg unplayed). Only a game with NO official stamp could have matched the fixture by pair.
     */
    it('marks every unmatched SCVAL fixture as one whose TEAMS never meet in the snapshot', () => {
      const fixtures = (snapshot.officialFixtures ?? []).filter((f) => f.league === 'scval');
      const pairs = new Map<string, string[]>();
      for (const g of snapshot.games) {
        if (g.official) continue;
        const key = [g.home.slug, g.away.slug].sort().join('~');
        const list = pairs.get(key);
        const row = `${g.dateKey} ${g.away.name} @ ${g.home.name}`;
        if (list) list.push(row);
        else pairs.set(key, [row]);
      }
      for (const f of fixtures) {
        const key = [f.homeSlug, f.awaySlug].sort().join('~');
        expect(
          pairs.get(key) ?? [],
          `${f.dateKey} ${f.awayName} @ ${f.homeName} is listed as unmatched, but these teams do ` +
            `meet in the snapshot: ${(pairs.get(key) ?? []).join('; ')}`,
        ).toEqual([]);
      }
    });
  });

  describe('CCS playoffs', () => {
    it('does not claim a published bracket without a division that is published', () => {
      // `divisionsPublished`, when the file carries it, is the per-division answer behind `bracketPublished`.
      const playoffs = snapshot.playoffs;
      if (!playoffs?.divisionsPublished) return;
      expect(Object.values(playoffs.divisionsPublished).some(Boolean)).toBe(playoffs.bracketPublished);
    });
  });
});
