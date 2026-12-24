/**
 * data/basketball/history-2025-26.json: the WCAL's, the WBAL's and the PAL's 2025-26 boys basketball standings, from
 * each league's own documents (data/basketball/official/<league>-2025-26.json, transcribed 2026-11-21), and the
 * SCCAL's card, which has none to show. Its own file because it reads the basketball registry (SCVAL_SPORT is set
 * before anything that reads it is imported). The tables themselves are held by the byte-for-byte rebuild
 * (tests/ingest/history/history-other-sports.test.ts) and by the rules every built table satisfies
 * (tests/store/history/history-league-documents.test.ts).
 */
import { beforeAll, describe, expect, it, vi } from 'vitest';

type Modules = {
  history: typeof import('../../../src/store/history/history');
  documents: typeof import('../../../src/ingest/history/league-documents');
};
let m: Modules;

beforeAll(async () => {
  vi.stubEnv('SCVAL_SPORT', 'basketball');
  vi.resetModules();
  m = {
    history: await import('../../../src/store/history/history'),
    documents: await import('../../../src/ingest/history/league-documents'),
  };
});

describe('data/basketball/history-2025-26.json: the WCAL, the WBAL, the PAL and the AAA', () => {
  it('has the four leagues from their own documents, and the SCCAL, the PCAL, the PSAL and the CCS independents unavailable', () => {
    expect(m.history.getAvailableHistoryLeagues().map((l) => l.id)).toEqual(['scval', 'bval', 'wcal', 'wbal', 'pal', 'aaa']);
    expect(m.history.getUnavailableHistoryLeagues().map((l) => l.id)).toEqual(['sccal', 'pcal', 'psal', 'independents']);
    for (const id of ['wcal', 'wbal', 'pal', 'aaa']) {
      const tr = m.documents.readLeagueTranscription('data/basketball', id);
      expect(m.documents.buildLeagueDocumentsHistory(id, tr, '2025-26').problems, id).toEqual([]);
    }
  });
});
