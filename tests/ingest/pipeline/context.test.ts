/** The run context (src/ingest/pipeline/context.ts): the day it reads off the run's stamp, its leagues, its log and its ledgers. */

import { describe, expect, it } from 'vitest';

import { PipelineContext, SILENT_SINK } from '../../../src/ingest/pipeline/context';
import { testRunArgs } from '../../pipeline/support/run-args';

describe('PipelineContext', () => {
  it('derives today from fetchedAt (Pacific), never the clock, and lists leagues in config order', () => {
    const ctx = new PipelineContext({
      args: testRunArgs({ fetchedAt: '2026-10-03T05:00:00.000Z', leagues: ['mcal', 'scval'] }),
      transport: { mode: 'fixture', get: async () => ({ url: '', httpStatus: 200, body: '' }) },
      previous: null,
      sink: SILENT_SINK,
    });
    expect(ctx.today).toBe('2026-10-02');
    expect(ctx.leaguesInRun()).toEqual(['scval', 'mcal']);
    ctx.warn('something', { league: 'mcal', team: 'tamalpais' });
    ctx.log('plain');
    expect(ctx.logLines).toEqual(['WARN something [mcal/tamalpais]', 'plain']);
    ctx.degrade('mcal', 'partial', 'why', 'because');
    expect(ctx.leagues.state('mcal')).toBe('partial');
    expect(ctx.leagues.stateCause('mcal')).toBe('because');
  });
});
