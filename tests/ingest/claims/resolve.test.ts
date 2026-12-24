/**
 * The pure-resolve property (docs/DATA-SOURCES.md §4.2): the claims file a run wrote, read back as any later run
 * reads it, plus the run's decisions and view order (src/ingest/claims/view.ts), resolve (src/ingest/claims/resolve.ts resolveView)
 * to exactly the games the run's snapshot published, before assembly gave them their URLs and content dates. So the
 * published games are a function of the stored claims and the decisions alone: no stage keeps a game the claims and
 * the decisions do not account for.
 *
 * Runs with the real official and si.com steps over the corpora fresh, with a previous run (claims read from its
 * file, and seeded from its snapshot), with a feed down (contests carried), with a league frozen from the previous
 * snapshot, on a day the editor's listings are published, and on a playoff day reading the San Diego bracket sheet
 * (fresh, and with the 2026 season's last snapshot as the previous run).
 */

import { describe, expect, it } from 'vitest';

import { claimsFileText, parseClaimsText } from '../../../src/ingest/claims/file';
import { resolveFixture, resolveView } from '../../../src/ingest/claims/resolve';
import { ClaimStore } from '../../../src/ingest/claims/store';
import type { ClaimsFile } from '../../../src/ingest/claims/types';
import { byDateThenId } from '../../../src/domain/games/game-order';
import { loadSnapshot } from '../../../src/domain/snapshot/snapshot-load';
import type { Game } from '../../../src/model/game';
import type { Snapshot } from '../../../src/model/snapshot';
import { SOCAL_CORPUS, final2026SnapshotRaw, type CorpusName } from '../../support/helpers';
import { snapshotOf, type RunCorpusOptions } from '../../pipeline/support/run-corpus';
import { PLAYOFF_DAY, STEPS, asWritten, sansHistory, sheetVariant } from '../../claims/support/fixtures';

/** A published game without what assembly adds (src/ingest/pipeline/steps/assemble-step.ts: slug, aliases, provenance.contentChangedAt), as JSON stores it. */
const unassembled = (g: Game): Game => JSON.parse(JSON.stringify(sansHistory(g))) as Game;

/** Runs `opts`, then resolves the claims file it wrote with its decisions and checks the snapshot's games. */
async function expectPureResolve(label: string, opts: RunCorpusOptions): Promise<{ snapshot: Snapshot; claims: ClaimsFile }> {
  const { snapshot, run } = await snapshotOf({ steps: STEPS, ...opts });
  const claims = run.result!.claims;
  const store = ClaimStore.fromFile(parseClaimsText(claimsFileText(claims)));
  const view = run.ctx.view;
  const resolved = resolveView(view.ids(), store, view.decisions(), view.runFacts(), run.ctx.editor, 'results');
  expect(resolved.length, `${label}: one game per fixture of the view`).toBe(snapshot.games.length);
  expect([...resolved].sort(byDateThenId).map(unassembled), label).toEqual(snapshot.games.map(unassembled));
  return { snapshot, claims };
}

describe('resolving the written claims file with the run’s decisions gives the snapshot’s games', () => {
  it.each<CorpusName>(['all-2026-10-02', 'eal-2026-10-04', 'socal-2026-10-06'])('%s, fresh and after a run of its own', async (corpus) => {
    const first = await expectPureResolve(`${corpus} fresh`, { corpus });
    await expectPureResolve(`${corpus} from file`, { corpus, ...asWritten(first) });
    await expectPureResolve(`${corpus} seeded`, { corpus, previous: asWritten(first).previous });
  });

  it('a feed down: its contests carried as last published', async () => {
    const first = await expectPureResolve('fresh', {});
    await expectPureResolve('leland-feed-503 from file', { variants: ['leland-feed-503'], ...asWritten(first) });
    await expectPureResolve('--leagues scval from file', { extraArgs: ['--leagues', 'scval'], ...asWritten(first) });
  });

  it('a league frozen from the previous snapshot: its games as last published', async () => {
    const first = await expectPureResolve('fresh', {});
    const { snapshot } = await expectPureResolve('bval frozen', { variants: ['bval-meta-wrong-season'], ...asWritten(first) });
    expect(snapshot.leagueHealth.find((h) => h.leagueId === 'bval')?.state).toBe('frozen');
  });

  it('on a day the editor’s listings are published', async () => {
    const { snapshot } = await expectPureResolve('listings', { fetchedAt: PLAYOFF_DAY });
    expect(snapshot.games.some((g) => g.contestId.startsWith('official:'))).toBe(true);
  });

  it('on a playoff day reading the San Diego bracket sheet, and again after a finished season’s snapshot', async () => {
    const socal = { corpus: SOCAL_CORPUS, fetchedAt: PLAYOFF_DAY, variants: [sheetVariant()] };
    const { snapshot } = await expectPureResolve('sheet read', socal);
    expect(snapshot.games.some((g) => g.contestId.startsWith('cifsds:'))).toBe(true);
    // The 2026 season's last snapshot (frozen) as the previous run, its claims seeded from it: every league regresses to the corpus's day.
    const previous = loadSnapshot(final2026SnapshotRaw());
    const accepted = previous.leagueHealth.map((h) => h.leagueId).join(',');
    await expectPureResolve('after a finished season', { ...socal, previous, extraArgs: ['--accept-regression', accepted] });
  });

  it('resolveFixture folds a fixture through the stages it is in, and none before', async () => {
    const { run } = await snapshotOf({ steps: STEPS, fetchedAt: PLAYOFF_DAY });
    const view = run.ctx.view;
    const listed = view.ids().find((id) => view.decisions().get(id)?.from === 'results');
    expect(listed).toBeDefined();
    const f = run.ctx.claims.get(listed!) ?? { id: listed!, claims: {} };
    const d = view.decisions().get(listed!)!;
    expect(resolveFixture(f, d, view.runFacts(), run.ctx.editor, 'guards')).toBeNull();
    expect(resolveFixture(f, d, view.runFacts(), run.ctx.editor, 'results')?.contestId).toBe(d.enters?.contestId);
  });
});
