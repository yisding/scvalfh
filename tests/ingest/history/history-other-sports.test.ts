/**
 * The 2025-26 archive of the soccer, basketball and volleyball builds: data/<sport>/history-2025-26.json. BVAL's
 * entry is its official 2025-26 standings sheet for the sport (tests/fixtures/<sport>/bval-history/standings-2025-26.csv,
 * the sheet's CSV export, read 2026-11-16; tested at the end of this file). SCVAL's is built from its standings
 * PDF (tests/fixtures/<sport>/scval-history/standings-2025-26.txt, the real `pdftotext -layout` output of
 * scval.com's "SCVAL 2025-26 Girls' Soccer Standings.pdf" and "SCVAL 2025-26 Boys' Basketball standings.pdf",
 * read 2026-11-11) and the hand transcription of the all-league PDFs (data/<sport>/official/
 * scval-all-league-2025-26.json).
 *
 * The rebuild holds every value of the three files, so no table is repeated here: after the script's own cases come
 * the few rules each entry has to satisfy whatever its documents printed.
 */
import { mkdtempSync, readFileSync, writeFileSync } from 'node:fs';
import { tmpdir } from 'node:os';
import path from 'node:path';

import { describe, expect, it } from 'vitest';

import { gradeOf } from '../../../src/ingest/history/scval-documents';
import { REPO, runScript } from '../../support/helpers';

const SPORTS = ['soccer', 'basketball'] as const;

interface Row { place: number; slug: string; leagueRecord: string; w: number; l: number; t: number | null }
interface Player { player: string; slug: string; year: number }
interface Awards { firstTeam: Player[]; secondTeam: Player[]; thirdTeam?: Player[]; honorableMention: Player[] }
interface Division {
  division: string;
  standings: { varsity: Row[]; jv: Row[] };
  awards: { varsity: Awards | null; jv: Awards | null };
}
interface Entry { status: string; provenance: { source: string; notes: string[]; allLeagueDocs?: object }; divisions: Division[] }

const BUILDS = [...SPORTS, 'volleyball'] as const;
const leaguesOf = (sport: (typeof BUILDS)[number]) =>
  (JSON.parse(readFileSync(path.join(REPO, 'data', sport, 'history-2025-26.json'), 'utf8')) as { leagues: { scval: Entry; bval: Entry } }).leagues;

/** The offline BVAL flags: the sheet's CSV as saved on 2026-11-16 (tests/fixtures/<sport>/bval-history). */
const bvalFlags = (sport: string) => ['--bval-from', `tests/fixtures/${sport}/bval-history`, '--retrieved-on', '2026-11-16'];

describe('scripts/season/build-history.ts for the soccer, basketball and volleyball builds', () => {
  for (const sport of BUILDS) {
    it(`rebuilds data/${sport}/history-2025-26.json byte for byte from the fixtures`, () => {
      const out = path.join(mkdtempSync(path.join(tmpdir(), `scvalfh-history-${sport}-`)), 'history.json');
      const r = runScript(
        'scripts/season/build-history.ts',
        ['--from', `tests/fixtures/${sport}/scval-history`, ...bvalFlags(sport), '--out', out],
        { env: { ...process.env, SCVAL_SPORT: sport } },
      );
      expect(r.status, r.output).toBe(0);
      expect(readFileSync(out, 'utf8')).toBe(
        readFileSync(path.join(REPO, 'data', sport, 'history-2025-26.json'), 'utf8'),
      );
    }, 60_000);
  }

  // The path is text in the data file, as the file was when it was first built: it does not follow the registry's files.
  it('keeps the registry path the BVAL notes name, which is data', () => {
    const source = readFileSync(path.join(REPO, 'src/ingest/history/bval-sheet.ts'), 'utf8');
    expect(source).toContain('in lib/registry/${sport}/bval.ts.`');
    for (const sport of BUILDS) {
      expect(leaguesOf(sport).bval.provenance.notes.filter((n) => n.includes(`not 2026-27's in lib/registry/${sport}/bval.ts.`))).toHaveLength(1);
    }
  });

  it('writes nothing, and exits 1, when a standings name does not resolve', () => {
    const dir = mkdtempSync(path.join(tmpdir(), 'scvalfh-history-bad-'));
    const text = readFileSync(path.join(REPO, 'tests/fixtures/soccer/scval-history/standings-2025-26.txt'), 'utf8');
    writeFileSync(path.join(dir, 'standings-2025-26.txt'), text.replace('Santa Clara ', 'Santa Clarx '));
    const out = path.join(dir, 'history.json');
    const r = runScript('scripts/season/build-history.ts', ['--from', dir, ...bvalFlags('soccer'), '--out', out], {
      env: { ...process.env, SCVAL_SPORT: 'soccer' },
    });
    expect(r.status).toBe(1);
    expect(r.output).toMatch(/"Santa Clarx" resolves to no registry team/);
    expect(r.output).toMatch(/nothing written/);
  }, 60_000);

  it('writes nothing, and exits 1, when a BVAL sheet name does not resolve or a division block is missing', () => {
    const dir = mkdtempSync(path.join(tmpdir(), 'scvalfh-history-bval-bad-'));
    const csv = readFileSync(path.join(REPO, 'tests/fixtures/basketball/bval-history/standings-2025-26.csv'), 'utf8');
    writeFileSync(
      path.join(dir, 'standings-2025-26.csv'),
      csv.replace('Overfelt,', 'Overfeld,').replace('Santa Teresa - South,', 'Santa Teresa South,'),
    );
    const out = path.join(dir, 'history.json');
    const r = runScript(
      'scripts/season/build-history.ts',
      ['--from', 'tests/fixtures/basketball/scval-history', '--bval-from', dir, '--retrieved-on', '2026-11-16', '--out', out],
      { env: { ...process.env, SCVAL_SPORT: 'basketball' } },
    );
    expect(r.status).toBe(1);
    expect(r.output).toMatch(/"Overfeld" resolves to no registry team/);
    expect(r.output).toMatch(/has 0 "Santa Teresa - South" blocks, expected 1/);
    expect(r.output).toMatch(/nothing written/);
  }, 60_000);

  it('needs --retrieved-on with --bval-from: only the person who saved the sheet knows the day', () => {
    const r = runScript('scripts/season/build-history.ts', ['--bval-from', 'tests/fixtures/basketball/bval-history', '--dry-run'], {
      env: { ...process.env, SCVAL_SPORT: 'basketball' },
    });
    expect(r.status).not.toBe(0);
    expect(r.output).toMatch(/--bval-from needs --retrieved-on/);
  }, 60_000);

  it('reads every year cell the documents print as a grade', () => {
    expect(['Fr', 'Frosh', 'Fresh', 'So', 'SO', 'Soph', 'Jr', 'Junior', 'Sr', 'Senior', '9', '12'].map(gradeOf)).toEqual([
      9, 9, 9, 10, 10, 10, 11, 11, 12, 12, 9, 12,
    ]);
    expect(gradeOf('8')).toBeNull();
    expect(gradeOf('')).toBeNull();
  });
});

describe('the SCVAL and BVAL entries of the three builds', () => {
  it('each is available from the league’s own documents: SCVAL’s PDFs, and BVAL’s standings sheet with no all-league awards', () => {
    for (const sport of BUILDS) {
      const { scval, bval } = leaguesOf(sport);
      expect([scval.status, scval.provenance.source], sport).toEqual(['available', 'scval-documents']);
      expect([bval.status, bval.provenance.source, bval.provenance.allLeagueDocs], sport).toEqual(['available', 'bval-sheet', {}]);
      expect(bval.divisions.every((d) => d.awards.varsity === null && d.awards.jv === null), sport).toBe(true);
    }
  });

  it('a sport no game of which ends level has W-L records with zero ties, never unpublished ones', () => {
    for (const sport of ['basketball', 'volleyball'] as const) {
      const { scval, bval } = leaguesOf(sport);
      for (const d of [...scval.divisions, ...bval.divisions]) {
        for (const r of [...d.standings.varsity, ...d.standings.jv]) {
          expect([r.t, r.leagueRecord], `${sport} ${d.division} ${r.slug}`).toEqual([0, `${r.w}-${r.l}`]);
        }
      }
    }
  });

  it('keys every all-league player to a school, with the grade the document printed', () => {
    for (const sport of SPORTS) {
      for (const d of leaguesOf(sport).scval.divisions) {
        for (const a of [d.awards.varsity, d.awards.jv]) {
          expect(a, `${sport} ${d.division}`).not.toBeNull();
          for (const p of [...a!.firstTeam, ...a!.secondTeam, ...(a!.thirdTeam ?? []), ...a!.honorableMention]) {
            expect(p.slug, `${sport} ${d.division}: ${p.player}`).toBeTruthy();
            expect([9, 10, 11, 12], `${sport} ${d.division}: ${p.player}`).toContain(p.year);
          }
        }
      }
    }
  });
});
