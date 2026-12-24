/**
 * Step 09's published brackets (src/ingest/pipeline/steps/secondary-step.ts stepBrackets) on the volleyball corpus
 * (tests/fixtures/corpus/volleyball-2026-11-14): the CCS divisions from the tournament page the bracket poll reads,
 * every CIF State division (the pages our games name, then the championship's division list), and the previous snapshot's copy of
 * any bracket a run could not read. A volleyball build (requireCcs().ccsDivisions is empty), so this file sets the switch
 * before importing anything that reads it.
 */
import { beforeAll, describe, expect, it, vi } from 'vitest';

import type { Snapshot } from '../../../src/model/snapshot';

const CORPUS = 'volleyball-2026-11-14' as const;
const CIF_DIVISION_II = 'maxpreps/tournament/03154bfd-27dc-46b2-ae38-ebc9c4311de6';
const names = (s: Snapshot) => (s.playoffs!.brackets ?? []).map((b) => `${b.event} ${b.name} ${b.matchups.length}`);
const ALL = [
  'ccs Open Division 7', 'ccs Division 1 15', 'ccs Division 2 15', 'ccs Division 3 15', 'ccs Division 4 15', 'ccs Division 5 15',
  'cif Open Division 15', 'cif Division I 31', 'cif Division II 31', 'cif Division III 31', 'cif Division V 31',
];

let support: typeof import('../../pipeline/support/run-corpus');
let schema: typeof import('../../../src/domain/snapshot/schema/postseason');
let first: Snapshot;

beforeAll(async () => {
  vi.stubEnv('SCVAL_SPORT', 'volleyball');
  vi.resetModules();
  support = await import('../../pipeline/support/run-corpus');
  schema = await import('../../../src/domain/snapshot/schema/postseason');
  first = (await support.snapshotOf({ corpus: CORPUS })).snapshot;
}, 120_000);

describe('the published brackets', () => {
  it('reads every CCS division and every CIF State division the championship lists, and the snapshot validates', () => {
    expect(names(first)).toEqual(ALL);
    expect(schema.PlayoffsSchema.safeParse(first.playoffs).success).toBe(true);
    // The division list (MaxPreps' select page, linked from the first CIF page read) names seven divisions; the two no
    // game of ours names, Division IV and NorCal Division VI, are requested too (not in this corpus: skipped).
    expect(first.sources.filter((s) => s.kind === 'tournament-bracket').map((s) => [s.label, s.status, s.rowCount])).toEqual([
      ['cif bracket Division I', 'ok', 31], ['cif bracket Division II', 'ok', 31], ['cif bracket Division III', 'ok', 31],
      ['cif bracket Division IV', 'skipped', undefined], ['cif bracket Division V', 'ok', 31],
      ['cif bracket NorCal Division VI', 'skipped', undefined], ['cif bracket Open Division', 'ok', 15], ['cif divisions', 'ok', 7],
    ]);
  });

  it('keeps the previous copy of a CIF division whose page fails, and says so', async () => {
    const previous = structuredClone(first);
    const marked = previous.playoffs!.brackets?.find((b) => b.event === 'cif' && b.name === 'Division II');
    if (!marked) throw new Error('the first run read CIF Division II');
    marked.tournament = 'carried';
    const variant = support.writeTempVariant({ [CIF_DIVISION_II]: 503 });
    const { snapshot, run } = await support.snapshotOf({ corpus: CORPUS, variants: [variant], previous });
    expect(names(snapshot)).toEqual(ALL);
    expect(snapshot.playoffs!.brackets?.filter((b) => b.tournament === 'carried').map((b) => b.name)).toEqual(['Division II']);
    expect(snapshot.sources.find((s) => s.label === 'cif bracket Division II')?.status).toBe('error');
    expect(run.result?.logLines).toContain('  brackets carried from the previous snapshot: CIF Division II');
  }, 120_000);

  it('reads the division list from a CIF page whose bracket does not parse', async () => {
    // Every CIF page our games name, reduced to its link to the division list: no bracket parses, the list is read.
    const link = '<a href="/tournament/select.aspx?ssid=9f2e0dd1-c299-4f3e-8e0e-744d108b6db7&amp;tournamentid=9929854c-7b21-4e27-a15c-387acee0c6ed">Brackets</a>';
    const ids = ['03154bfd-27dc-46b2-ae38-ebc9c4311de6', '867b698e-aeb1-4c4f-8813-ee7a53bec55e', 'aaa29471-f0c9-44b4-bd2c-ea7fb36e636a', 'cc4e6cc2-b002-46c5-bcd6-767e314cb33f', 'f16579ea-d6ea-422e-97f9-fd758faf1069'];
    const variant = support.writeTempVariant(
      Object.fromEntries(ids.map((id) => [`maxpreps/tournament/${id}`, { rel: `maxpreps/tournament/${id}.html`, body: `<html>${link}</html>` }])),
    );
    const { snapshot } = await support.snapshotOf({ corpus: CORPUS, variants: [variant] });
    expect(snapshot.sources.find((s) => s.label === 'cif divisions')).toMatchObject({ status: 'ok', rowCount: 7 });
    expect(snapshot.sources.find((s) => s.label === 'cif bracket Division IV')?.status).toBe('skipped');
  }, 120_000);

  it('keeps every CCS division when the tournament page is not the bracket page', async () => {
    const variant = support.writeTempVariant({ 'ccs/bracket': { rel: 'ccs/bracket.html', body: `<html>${'Access denied. '.repeat(200)}</html>` } });
    const { snapshot } = await support.snapshotOf({ corpus: CORPUS, variants: [variant], previous: first });
    expect(names(snapshot)).toEqual(ALL);
    expect(snapshot.sources.find((s) => s.label === 'ccs bracket')?.status).toBe('error');
  }, 120_000);

  it('keeps everything on a run that does not poll the CCS, and has none to keep on a first such run', async () => {
    const kept = await support.snapshotOf({ corpus: CORPUS, previous: first, extraArgs: ['--no-ccs'] });
    expect(names(kept.snapshot)).toEqual(ALL);
    const none = await support.snapshotOf({ corpus: CORPUS, extraArgs: ['--no-ccs'] });
    expect(none.snapshot.playoffs!.brackets).toBeUndefined();
  }, 120_000);
});
