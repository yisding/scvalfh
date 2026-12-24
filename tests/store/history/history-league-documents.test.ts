/**
 * The 2025-26 archive of the leagues read from their own documents (the WCAL, the WBAL and the PAL; soccer and
 * volleyball since 2026-11-16, basketball since 2026-11-21): each league's final standings and all-league teams,
 * transcribed into data/<sport>/official/<league>-2025-26.json and built by src/ingest/history/league-documents.ts
 * into data/<sport>/history-2025-26.json. tests/ingest/history/history-other-sports.test.ts rebuilds those files byte for byte, so
 * no table is repeated here: this file holds what the builder refuses, what every built table has to satisfy, and
 * the reads the pages make of it. The soccer build's modules are loaded with the switch set, as
 * tests/catalog/sports/volleyball.test.ts loads volleyball's; the other sports' files are read as JSON.
 */
import { readFileSync } from 'node:fs';
import path from 'node:path';

import { beforeAll, describe, expect, it, vi } from 'vitest';

import { REPO } from '../../support/helpers';

type Modules = {
  history: typeof import('../../../src/store/history/history');
  rows: typeof import('../../../src/domain/history/history-rows');
  documents: typeof import('../../../src/ingest/history/league-documents');
};

let m: Modules;

beforeAll(async () => {
  vi.stubEnv('SCVAL_SPORT', 'soccer');
  vi.resetModules();
  m = {
    history: await import('../../../src/store/history/history'),
    rows: await import('../../../src/domain/history/history-rows'),
    documents: await import('../../../src/ingest/history/league-documents'),
  };
});

interface Row { place: number; name: string; slug: string | null; leagueRecord: string; t: number | null; overallRecord: string | null }
interface Player { player: string; school: string; slug: string | null; position: string | null; year: number | null }
interface Awards { overall: Array<{ award: string; value: string }>; firstTeam: Player[]; secondTeam: Player[]; honorableMention: Player[] }
interface Division {
  division: string;
  standings: { varsity: Row[]; jv: Row[] };
  awards: { varsity: Awards | null; jv: Awards | null };
}
type Entry = { status: string; provenance?: { source: string; publisher: string }; divisions?: Division[] };

const SPORTS = ['soccer', 'basketball', 'volleyball'] as const;
const readFile = (sport: (typeof SPORTS)[number]) =>
  JSON.parse(readFileSync(path.join(REPO, 'data', sport, 'history-2025-26.json'), 'utf8')) as {
    leagues: Record<string, Entry>;
  };
/** Every division a build's file has from a league's own documents, with the sport and league it is of. */
const documentDivisions = () =>
  SPORTS.flatMap((sport) =>
    Object.entries(readFile(sport).leagues)
      .filter(([, entry]) => entry.provenance?.source === 'league-documents')
      .flatMap(([league, entry]) =>
        (entry.divisions ?? []).map((d) => ({ at: `${sport} ${league}/${d.division}`, sport, d, leftBuild: leftBuildOf(sport, league) })),
      ),
  );
/** The schools a league's transcription keeps with no slug: in its 2025-26 tables, in no league of the build now. */
const leftBuildOf = (sport: (typeof SPORTS)[number], league: string): string[] =>
  (JSON.parse(readFileSync(path.join(REPO, 'data', sport, 'official', `${league}-2025-26.json`), 'utf8')) as { leftBuild?: string[] })
    .leftBuild ?? [];

describe('data/<sport>/history-2025-26.json: the leagues read from their own documents', () => {
  it('has the WCAL, the WBAL, the PAL and the AAA available in the soccer build, beside SCVAL and BVAL', () => {
    // BVAL from its standings sheet (tests/ingest/history/history-other-sports.test.ts); the SCCAL, the PCAL and the PSAL publish
    // no standings, and the CCS independents (2026-12-15) had no table of their own.
    expect(m.history.getAvailableHistoryLeagues().map((l) => l.id)).toEqual(['scval', 'bval', 'wcal', 'wbal', 'pal', 'aaa']);
    expect(m.history.getUnavailableHistoryLeagues().map((l) => l.id)).toEqual(['sccal', 'pcal', 'psal', 'independents']);
    expect(documentDivisions().length).toBeGreaterThan(0);
  });

  it('places every table as its league does: a place two teams share is given to both, and the next is skipped', () => {
    for (const { at, d } of documentDivisions()) {
      for (const level of ['varsity', 'jv'] as const) {
        const places = d.standings[level].map((r) => r.place);
        places.forEach((place, i) => {
          expect(place === i + 1 || (i > 0 && place === places[i - 1]), `${at} ${level}: place ${place} at row ${i + 1}`).toBe(true);
        });
      }
    }
  });

  it('keys every school of a table but one that left the build, and of an all-league team, and counts no ties in a sport that has none', () => {
    for (const { at, sport, d, leftBuild } of documentDivisions()) {
      for (const r of [...d.standings.varsity, ...d.standings.jv]) {
        // A school that left the build (the AAA's 2025-26 The Academy) is printed as its table spells it, unlinked.
        expect(leftBuild.includes(r.name) ? r.slug === null : Boolean(r.slug), `${at}: ${r.name}`).toBe(true);
        if (sport !== 'soccer') expect(r.t ?? 0, `${at}: ${r.name}`).toBe(0);
      }
      for (const awards of [d.awards.varsity, d.awards.jv]) {
        for (const p of awards ? [...awards.firstTeam, ...awards.secondTeam, ...awards.honorableMention] : []) {
          expect(p.slug, `${at}: ${p.player}`).toBeTruthy();
        }
      }
    }
  });

  it('reads a shared place as shared, for exactly the rows that hold one', () => {
    for (const { sport, d } of documentDivisions()) {
      if (sport !== 'soccer') continue;
      const rows = m.history.getHistoryStandings(d.division);
      const shared = rows.filter((r) => rows.some((x) => x !== r && x.place === r.place)).map((r) => r.slug);
      expect(rows.filter((r) => m.rows.historyPlaceShared(rows, r)).map((r) => r.slug), d.division).toEqual(shared);
    }
  });

  it('says which teams moved, Presentation from one league to the other', () => {
    expect(m.history.getHistoryDivisionChanges('wcal')).toEqual([
      {
        slug: 'presentation', name: 'Presentation', historyDivision: 'wcal', historyLabel: 'WCAL',
        registryDivision: 'foothill', registryLabel: 'Foothill', registryLeague: 'wbal',
      },
    ]);
    // Presentation's team page reads its WCAL rows.
    expect(m.history.getHistoryFor('presentation')).toMatchObject([
      { division: 'wcal', level: 'varsity' },
      { division: 'wcal', level: 'jv' },
    ]);
  });
});

describe('src/ingest/history/league-documents.ts', () => {
  const transcription = () => m.documents.readLeagueTranscription('data/soccer', 'wbal');

  it('builds the WBAL entry with no problem', () => {
    expect(m.documents.buildLeagueDocumentsHistory('wbal', transcription(), '2025-26').problems).toEqual([]);
  });

  it('names a school it cannot key, a team missing from every table, and a soccer record with no ties field', () => {
    const tr = transcription();
    tr.divisions[1].standings.varsity[4].name = 'Eastside Prep Academy';
    tr.divisions[1].standings.varsity[3].league = '2-6';
    tr.joinedSince = [];
    expect(m.documents.buildLeagueDocumentsHistory('wbal', tr, '2025-26').problems).toEqual([
      'wbal: league record "2-6" of Pinewood (skyline/varsity) has no ties field',
      'wbal: standings name "Eastside Prep Academy" (skyline/varsity) resolves to no team of the league or its former members',
      'wbal: team presentation is in no 2025-26 varsity table and is not listed as joinedSince',
      'wbal: team eastside is in no 2025-26 varsity table and is not listed as joinedSince',
    ]);
  });

  it('keys Oceana, a PSAL team since 2026-27, as a former member, and lets leftBuild name only a school out of the build', () => {
    const tr = m.documents.readLeagueTranscription('data/soccer', 'pal');
    expect(m.documents.buildLeagueDocumentsHistory('pal', tr, '2025-26').problems).toEqual([]);
    expect(m.documents.buildLeagueDocumentsHistory('pal', { ...tr, formerMembers: [] }, '2025-26').problems).toEqual([
      'pal: standings name "OCEANA" (ocean/varsity) resolves to no team of the league or its former members',
    ]);
    expect(m.documents.buildLeagueDocumentsHistory('pal', { ...tr, leftBuild: ['OCEANA'] }, '2025-26').problems).toEqual([
      'pal: "OCEANA" (leftBuild) is a team of this build',
    ]);
    // A listed name that no row prints (a typo, a stale entry) is an error too.
    expect(m.documents.buildLeagueDocumentsHistory('pal', { ...tr, leftBuild: ['OCEANNA'] }, '2025-26').problems).toEqual([
      'pal: "OCEANNA" (leftBuild) is in no standings table',
    ]);
  });

  it('keys a school of another league only when the transcription names it a former member', () => {
    const tr = m.documents.readLeagueTranscription('data/soccer', 'wcal');
    tr.formerMembers = [];
    expect(m.documents.buildLeagueDocumentsHistory('wcal', tr, '2025-26').problems).toContain(
      'wcal: standings name "Presentation" (wcal/varsity) resolves to no team of the league or its former members',
    );
  });
});
