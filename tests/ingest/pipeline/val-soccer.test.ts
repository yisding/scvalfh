/**
 * The VAL build's pipeline (SCVAL_SPORT=val-soccer), offline from the recorded corpus
 * (tests/fixtures/corpus/val-soccer-2026-11-21/): the first build whose primary source is not MaxPreps but the league's
 * own TeamSideline site (src/ingest/pipeline/primary.ts). One day's exact schedule is held here, on the corpus; what the
 * committed files must hold whatever the league posts is tests/refresh/live-data.test.ts's.
 */
import { mkdtempSync, readFileSync, writeFileSync } from 'node:fs';
import { tmpdir } from 'node:os';
import path from 'node:path';

import { beforeAll, describe, expect, it, vi } from 'vitest';

import type { Snapshot } from '../../../src/model/snapshot';
import { REPO } from '../../support/helpers';
import { importSeason } from '../../support/season';

const CORPUS = 'val-soccer-2026-11-21' as const;

let support: typeof import('../../pipeline/support/run-corpus');
let snapshot: Snapshot;
let run: Awaited<ReturnType<typeof support.snapshotOf>>['run'];

beforeAll(async () => {
  vi.stubEnv('SCVAL_SPORT', 'val-soccer');
  vi.resetModules();
  support = await import('../../pipeline/support/run-corpus');
  ({ snapshot, run } = await support.snapshotOf({ corpus: CORPUS }));
}, 120_000);

describe('the VAL pipeline, offline from the corpus', () => {
  it('reads the league’s page as its primary source, and asks MaxPreps and si.com for nothing', () => {
    expect(run.result?.meta.requests).toMatchObject({ maxpreps: 0, sblive: 0, official: 1 });
    // The page as read on 2026-11-21: the single round robin's 55 league games, no playoff seat filled yet.
    expect(snapshot.games).toHaveLength(55);
    expect(snapshot.games.every((g) => g.countsFor === 'val' && /^teamsideline:731407-[a-z-]+-at-[a-z-]+$/.test(g.contestId))).toBe(true);
    expect(new Set(snapshot.games.map((g) => [g.home.slug, g.away.slug].sort().join('~'))).size).toBe(55);
    expect([snapshot.games[0].dateKey, snapshot.games.at(-1)?.dateKey]).toEqual(['2026-12-14', '2027-01-28']);
    expect(snapshot.games.find((g) => g.contestId === 'teamsideline:731407-sunnyvale-ms-at-lawson')).toMatchObject({
      dateLocal: '2026-12-14T16:00:00',
      venue: { name: 'Lawson Field', address: { street: '10401 Vista Drive', city: 'Cupertino', region: 'CA', postalCode: '95014' } },
      status: 'scheduled',
    });
    expect(snapshot.playoffs).toBeNull();
    expect(snapshot.season.sections.map((s) => [s.id, s.maxprepsSectionId])).toEqual([['none', null]]);
    expect(snapshot.sources.map((s) => [s.id, s.kind, s.status, s.rowCount])).toEqual([['teamsideline', 'league-schedule', 'ok', 60]]);
  });

  it('draws the semifinals from the quarterfinals they follow, not by reseeding', async () => {
    const file = path.join(mkdtempSync(path.join(tmpdir(), 'scvalfh-val-')), 'snapshot.json');
    writeFileSync(file, JSON.stringify(snapshot));
    vi.stubEnv('SCVAL_SNAPSHOT', file);
    vi.resetModules();
    const data = await importSeason();
    const projection = data.getLeagueTournament('val');
    const sf = projection.games.filter((g) => g.round === 'semifinal');
    expect(sf.map((g) => [g.id, g.home.kind === 'seed' ? g.home.seed : null, g.away.kind === 'winner-of' ? g.away.gameId : null])).toEqual([
      ['sf-1', 1, 'qf-1'],
      ['sf-2', 2, 'qf-2'],
    ]);
    expect(projection.playIn).toBeNull();
    expect(projection.games.find((g) => g.id === 'final')?.site).toBeNull();
  });

  it('publishes nothing when the page cannot be read: the league freezes and the run aborts', async () => {
    const variant = support.writeTempVariant({ 'teamsideline/schedule/main': 503 });
    await expect(support.snapshotOf({ corpus: CORPUS, variants: [variant] })).rejects.toThrow(/systemic outage/);
  }, 120_000);

  it('reads no page that is another program’s or another level’s', async () => {
    const html = readFileSync(path.join(REPO, 'tests/fixtures/teamsideline/val-girls-soccer-6th7th-2026-11-21.html'), 'utf8');
    const variant = support.writeTempVariant({ 'teamsideline/schedule/main': { rel: 'teamsideline/schedule/main.html', body: html } });
    await expect(support.snapshotOf({ corpus: CORPUS, variants: [variant] })).rejects.toThrow(/systemic outage/);
  }, 120_000);
});
