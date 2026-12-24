/**
 * The bracket sheet's claims (docs/DATA-SOURCES.md §4.2): seeded from a snapshot's games and rewritten from each
 * run's published games, read back as the rows a tab the run does not read carries. The rows are the ones the
 * previous snapshot's games show (src/ingest/crosscheck/sds-sheet-results.ts sheetResultsFromGames), in that snapshot's
 * order and with the host it published, and each `cifsds:` game is a fixture of its own, which the evidence-only
 * sources' claims about it go to.
 *
 * No corpus reads the sheet, so the publication these tests start from is the SoCal corpus run on a playoff day with
 * the sheet's tabs of 2026-11-06 (tests/fixtures/sds/sheet-2026/); later runs read the tabs failed or partly
 * unreadable and carry the rest.
 */

import { beforeAll, describe, expect, it } from 'vitest';

import { ledgerEditor } from '../../../src/ingest/claims/editor';
import { claimsFromSnapshot } from '../../../src/ingest/claims/from-snapshot';
import { fixtureOfContest } from '../../../src/ingest/claims/published';
import { cifssEvidenceFrom, recordCifssClaims } from '../../../src/ingest/claims/sources/cifss-claims';
import { sheetClaimRef, storedSheetRows, writeBackSheetClaims } from '../../../src/ingest/claims/sources/sds-sheet-claims';
import { ClaimStore } from '../../../src/ingest/claims/store';
import type { ClaimsFile } from '../../../src/ingest/claims/types';
import { SDS_BRACKETS_FILE } from '../../../src/store/postseason/sds-brackets-file';
import { decideSdsSheet, sheetFixturesFromGames, sheetResultsFromGames } from '../../../src/ingest/crosscheck/sds-sheet-results';
import type { CifssCrossCheck } from '../../../src/model/run-report';
import type { Game } from '../../../src/model/game';
import type { Snapshot } from '../../../src/model/snapshot';
import { SOCAL_CORPUS } from '../../support/helpers';
import { snapshotOf, type RunCorpusOptions } from '../../pipeline/support/run-corpus';
import { PLAYOFF_DAY, STEPS, asWritten, sheetVariant } from '../../claims/support/fixtures';

const file = SDS_BRACKETS_FILE;
const NOW = '2026-11-16T15:00:00.000Z';
const SOCAL: RunCorpusOptions = { steps: STEPS, corpus: SOCAL_CORPUS, fetchedAt: PLAYOFF_DAY };
const seeded = (snapshot: Snapshot) => ClaimStore.fromFile(claimsFromSnapshot(snapshot, ledgerEditor(snapshot.fetchedAt).view));
const sheetGames = (snapshot: Snapshot) => snapshot.games.filter((g) => g.contestId.startsWith('cifsds:'));
/** A sheet game the run published with a score. */
const scored = (snapshot: Snapshot): Game => sheetGames(snapshot).find((g) => g.status === 'final') as Game;

/** The run that read every tab, as the next run reads it back: `first` is its snapshot, `written` its claims file. */
let first: Snapshot;
let written: ClaimsFile;

beforeAll(async () => {
  const { snapshot, run } = await snapshotOf({ ...SOCAL, variants: [sheetVariant()] });
  ({ previous: first, claims: written } = asWritten({ snapshot, claims: run.result!.claims }));
});

describe('the bracket sheet’s claims', () => {
  it('the run that read every tab published sheet games, scored and not', () => {
    expect(sheetGames(first).length).toBeGreaterThan(0);
    expect(scored(first)).toBeDefined();
    expect(sheetGames(first).some((g) => g.status !== 'final')).toBe(true);
  });

  it('a carried tab from the claims is the tab carried from the snapshot: the same rows, hosts and order', () => {
    const stored = storedSheetRows(seeded(first));
    expect(stored.results).toEqual(sheetResultsFromGames(first.games, file));
    expect(stored.fixtures).toEqual(sheetFixturesFromGames(first.games, file));
  });

  it('each sheet game is a fixture of its own, holding its row and published host', () => {
    const store = seeded(first);
    for (const g of sheetGames(first)) {
      const id = fixtureOfContest(store, g.contestId);
      expect(id, g.contestId).toBeDefined();
      const f = store.get(id as string)!;
      expect(f.claims.maxpreps).toBeUndefined();
      expect(f.claims.sdsSheet).toMatchObject({ host: g.home.slug, published: { contestId: g.contestId, dateLocal: g.dateLocal } });
    }
  });

  it('the host survives a carry: a game the sheet hosts away from the better place keeps its home side', () => {
    const g = scored(first);
    // Each side keeps its own score and result; only which school hosts changes.
    const swapped: Game = { ...g, contestId: `cifsds:${g.home.slug}-at-${g.away.slug}`, home: { ...g.away }, away: { ...g.home } };
    const snapshot = { ...first, games: [swapped] };
    const { results } = storedSheetRows(seeded(snapshot));
    expect(results.map((r) => r.host)).toEqual([swapped.home.slug]);
    const decided = decideSdsSheet({ games: [], results, file, windowFirst: '2026-11-02', sheetUrl: 'u', fetchedAt: NOW });
    expect(decided.added.map((a) => [a.contestId, a.home.slug])).toEqual([[swapped.contestId, swapped.home.slug]]);
  });

  it('is rewritten from the published games: a row gone loses its claim, and an unread tab’s row keeps its seenAt', () => {
    const store = seeded(first);
    const g = scored(first);
    const ref = sheetClaimRef(sheetResultsFromGames([g], file)[0]);
    const id = store.fixtureOf('sdsSheet', ref) as string;
    writeBackSheetClaims(store, first.games, file, () => false, NOW);
    expect(store.get(id)?.claims.sdsSheet?.seenAt).toBe(first.fetchedAt);
    writeBackSheetClaims(store, first.games, file, () => true, NOW);
    expect(store.get(id)?.claims.sdsSheet?.seenAt).toBe(NOW);
    writeBackSheetClaims(store, first.games.filter((x) => x !== g), file, () => true, NOW);
    expect(store.fixtureOf('sdsSheet', ref)).toBeUndefined();
    store.gc();
    expect(store.get(id)).toBeUndefined();
  });

  it('a cifsshome.org row about a sheet game goes to the game’s fixture and is read back from it', () => {
    const store = seeded(first);
    const g = scored(first);
    const report = { cifssFetchedAt: NOW, conflicts: [{ contestId: g.contestId, cifss: { home: 1, away: 0 }, cifssUrl: 'u' }] } as unknown as CifssCrossCheck;
    recordCifssClaims(store, report);
    expect(store.get(fixtureOfContest(store, g.contestId) as string)?.claims.cifss?.map((c) => c.ref)).toEqual([`contest:${g.contestId}`]);
    // No report given: the evidence comes from the claim alone.
    expect(cifssEvidenceFrom(store, undefined)(g.contestId)).toEqual({ cifss: { home: 1, away: 0 }, cifssUrl: 'u' });
  });
});

describe('the bracket sheet over runs', () => {
  const published = (snapshot: Snapshot) => sheetGames(snapshot).map((g) => `${g.contestId} ${g.home.slug} ${g.home.score}-${g.away.score}`);
  const sheetFixtureIds = (claims: ClaimsFile) =>
    claims.fixtures.filter((f) => f.claims.sdsSheet?.published.contestId.startsWith('cifsds:')).map((f) => f.id);
  const tabs = (snapshot: Snapshot) => snapshot.sources.filter((s) => s.kind === 'sds-bracket-sheet').map((s) => s.status);

  it('the run that reads the sheet creates each sheet game on a fixture of its own, with no MaxPreps claim', () => {
    for (const g of sheetGames(first)) {
      const held = written.fixtures.find((f) => f.claims.sdsSheet?.published.contestId === g.contestId);
      expect(held?.claims.maxpreps, g.contestId).toBeUndefined();
      expect(held?.claims.sdsSheet?.host, g.contestId).toBe(g.home.slug);
    }
  });

  it('every tab failed: each sheet game comes back from the claims, on its fixture and with the host first published', async () => {
    const failed = sheetVariant({ open: 503, 'division-1': 503, 'division-2': 503 });
    const carried = await snapshotOf({ ...SOCAL, variants: [failed], previous: first, claims: written });
    expect(tabs(carried.snapshot)).toEqual(['stale', 'stale', 'stale']);
    expect(published(carried.snapshot)).toEqual(published(first));
    expect(sheetFixtureIds(carried.run.result!.claims)).toEqual(sheetFixtureIds(written));
  });

  it('one tab failed and one row unreadable: the rest is carried, the same from the claims file as from claims seeded from the snapshot', async () => {
    // Division I fails; Division II's first score cannot be read, so that pair keeps the previous result.
    const partly = () => sheetVariant({ 'division-1': 503, 'division-2': (csv) => csv.replace(/\b(\d)-(\d)\b/, '$1-x') });
    const fromFile = await snapshotOf({ ...SOCAL, variants: [partly()], previous: first, claims: written });
    const fromSnapshot = await snapshotOf({ ...SOCAL, variants: [partly()], previous: first });
    expect(tabs(fromFile.snapshot)).toEqual(['ok', 'stale', 'ok']);
    expect(published(fromFile.snapshot)).toEqual(published(first));
    expect(fromSnapshot.snapshot.games).toEqual(fromFile.snapshot.games);
    // With no previous run there is nothing to carry: the failed tab's games are not published.
    const alone = await snapshotOf({ ...SOCAL, variants: [partly()] });
    expect(sheetGames(alone.snapshot).length).toBeLessThan(sheetGames(first).length);
  });
});
