/**
 * The editor's claims: the corrections ledger (src/domain/corrections/) read as one claim per fixture, and the slices
 * each step
 * reads from them. Rebuilt from the ledger every run with `seenAt` the run's stamp, never carried: in the
 * claims file they are informational, and src/ingest/claims/store.ts fromFile discards them.
 *
 * This is the one module under src/ingest/claims that reads the ledger itself (tests/ingest/claims/boundary.test.ts);
 * the rest
 * of the claims code takes an `EditorView` as an argument, so a test can hand in any ledger.
 */

import { DATA_QUALITY } from '../../catalog/leagues/config/data-quality';
import { fixtureKey, LEDGER, ledgerView, type LedgerView } from '../../domain/corrections/ledger';
import type { FixtureLedger } from '../../domain/corrections/shape';
import type { Exclusions } from './exclusions';
import type { ClaimStore } from './store';
import type { EditorClaim } from './types';

/** The same slices as src/domain/corrections/ledger.ts LedgerView, built from the editor's claims. */
export type EditorView = LedgerView;

/** One claim per fixture of `ledger`, keyed by its fixtureKey, in the ledger's order. */
export function editorClaims(ledger: FixtureLedger, fetchedAt: string): EditorClaim[] {
  return ledger.fixtures.map((fixture) => ({ ref: fixtureKey(fixture), seenAt: fetchedAt, fixture }));
}

/** The slices of the ledger whose fixtures are `claims` and whose dropped rows are `ledger`'s: ledgerView of that ledger. */
export function editorView(claims: readonly EditorClaim[], ledger: Pick<FixtureLedger, 'rejected' | 'standIns'>): EditorView {
  return ledgerView({ fixtures: claims.map((c) => c.fixture), rejected: ledger.rejected, standIns: ledger.standIns });
}

/** What applyExclusions drops: the ghost teams' contests (DATA_QUALITY) and the editor's dropped rows. */
export function exclusionsOf(view: EditorView): Exclusions {
  return { ghostTeamIds: DATA_QUALITY.ghostTeamIds, rejected: view.rejected, duplicates: view.duplicates, standIns: view.standIns };
}

/** A ledger (default: this build's) as the editor's claims and their view, stamped `fetchedAt`. */
export function ledgerEditor(fetchedAt: string, ledger: FixtureLedger = LEDGER): { claims: EditorClaim[]; view: EditorView } {
  const claims = editorClaims(ledger, fetchedAt);
  return { claims, view: editorView(claims, ledger) };
}

/**
 * The editor's claims onto the store: a fixture linked to a MaxPreps contest goes to that contest's fixture, and a
 * fixture with a listing (a game no feed lists) to a fixture of its own, named by its fixtureKey; a fixture of that
 * name read from the claims file (holding what other sources said of the listed game) is that one. A fixture linked
 * only to a league fixture is stored on no fixture: its one fact, the day and host it moves that league fixture to,
 * is the view's `moves`, which the official and si.com steps and assembly read.
 */
export function attachEditorClaims(store: ClaimStore, claims: readonly EditorClaim[]): void {
  for (const c of claims) {
    const contest = c.fixture.sources.maxpreps;
    const linked = contest !== undefined ? store.fixtureOf('maxpreps', contest) : undefined;
    if (linked !== undefined) store.attach(linked, 'editor', c);
    else if (c.fixture.listing) {
      const named = store.get(c.ref) !== undefined && store.get(c.ref)?.claims.maxpreps === undefined ? c.ref : undefined;
      store.attach(store.fixtureOf('editor', c.ref) ?? named ?? store.create(c.ref), 'editor', c);
    }
  }
}
