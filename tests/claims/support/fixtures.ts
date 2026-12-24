/**
 * What the claims tests (and tests/ingest/pipeline/carry.test.ts) share: the real official and si.com steps, a run read
 * back as the next run reads it, and the two overlays several files run the corpora with (the San Diego bracket
 * sheet's tabs on a playoff day, and the feed row that gives an si.com rule-2 game its MaxPreps contest).
 */

import { readFileSync } from 'node:fs';
import path from 'node:path';

import { claimsFileText, parseClaimsText } from '../../../src/ingest/claims/file';
import type { ClaimsFile } from '../../../src/ingest/claims/types';
import type { PipelineSteps } from '../../../src/ingest/pipeline/contract';
import { stepOfficial } from '../../../src/ingest/pipeline/steps/official-step';
import { stepSblive } from '../../../src/ingest/pipeline/steps/sblive-step';
import { loadSnapshot } from '../../../src/domain/snapshot/snapshot-load';
import type { Game } from '../../../src/model/game';
import type { Snapshot } from '../../../src/model/snapshot';
import { REPO, corpusDir } from '../../support/helpers';
import { writeTempVariant } from '../../pipeline/support/run-corpus';

/** The real official and si.com steps (the corpus runner's default is a pair of no-op steps). */
export const STEPS: PipelineSteps = { official: stepOfficial, sblive: stepSblive };

/** A day in the San Diego playoffs, when the bracket sheet is read and the editor's listings are published. */
export const PLAYOFF_DAY = '2026-11-07T15:00:00.000Z';

/** What a later run reads back: the snapshot and the claims file as written. */
export function asWritten(run: { snapshot: Snapshot; claims: ClaimsFile }): { previous: Snapshot; claims: ClaimsFile } {
  return {
    previous: loadSnapshot(JSON.parse(JSON.stringify(run.snapshot)) as unknown),
    claims: parseClaimsText(claimsFileText(run.claims)),
  };
}

/** A game without its run history, which assembly gives every game from the previous snapshot: slug, aliases and provenance.contentChangedAt. */
export function sansHistory(g: Game): Game {
  const { slug: _slug, aliases: _aliases, ...rest } = g;
  const { contentChangedAt: _changed, ...provenance } = g.provenance;
  void [_slug, _aliases, _changed];
  return { ...rest, provenance };
}

/** The contest ids a claims file holds a MaxPreps claim for. */
export const maxprepsRefs = (claims: ClaimsFile): Set<string> =>
  new Set(claims.fixtures.flatMap((f) => (f.claims.maxpreps ? [f.claims.maxpreps.ref] : [])));

/** A schedule feed of the all corpus, as captured. */
export const allCorpusSchedule = (slug: string): string =>
  readFileSync(path.join(corpusDir('all-2026-10-02'), 'maxpreps', 'schedule', `${slug}.json`), 'utf8');

/**
 * A variant of the all corpus in which Santa Catalina's feed lists the Greenfield game of 9/4 (contest
 * 11111111-2222-4333-8444-555555555555, tests/fixtures/pipeline/santa-catalina-gre-0904-row.json): the game a corpus
 * run publishes as si.com's rule-2 `sblive:6541425`. `also` adds more entries (a failed feed, say).
 */
export function catalinaContestVariant(also: Record<string, number> = {}): string {
  const row = JSON.parse(readFileSync(path.join(REPO, 'tests', 'fixtures', 'pipeline', 'santa-catalina-gre-0904-row.json'), 'utf8')) as unknown;
  const cat = JSON.parse(allCorpusSchedule('santa-catalina')) as { data: unknown[] };
  return writeTempVariant({
    ...also,
    'maxpreps/schedule/santa-catalina': { rel: 'santa-catalina.json', body: JSON.stringify({ ...cat, data: [...cat.data, row] }) },
  });
}

type SheetDivision = 'open' | 'division-1' | 'division-2';
/** A tab of the San Diego bracket sheet: as captured on 2026-11-06 (tests/fixtures/sds/sheet-2026/), that capture edited, or an HTTP status. */
type SheetTab = 'captured' | number | ((csv: string) => string);

/** A variant holding the bracket sheet's three tabs; no corpus has them, so a run reads the sheet only with one. */
export function sheetVariant(tabs: Partial<Record<SheetDivision, SheetTab>> = {}): string {
  const entry = (division: SheetDivision): number | { rel: string; body: string } => {
    const tab = tabs[division] ?? 'captured';
    if (typeof tab === 'number') return tab;
    const csv = readFileSync(path.join(REPO, 'tests', 'fixtures', 'sds', 'sheet-2026', `${division}.csv`), 'utf8');
    return { rel: `${division}.csv`, body: tab === 'captured' ? csv : tab(csv) };
  };
  return writeTempVariant({
    'sds/bracket-sheet/open': entry('open'),
    'sds/bracket-sheet/division-1': entry('division-1'),
    'sds/bracket-sheet/division-2': entry('division-2'),
  });
}
