#!/usr/bin/env tsx
/**
 * Build data/field-hockey/history-2025-26.json: one entry per league. With SCVAL_SPORT=soccer, basketball or volleyball, build
 * data/<sport>/history-2025-26.json instead: SCVAL from its standings PDF and the hand transcription of the sport's
 * all-league PDFs (src/ingest/history/scval-documents.ts; `--from tests/fixtures/<sport>/scval-history` rebuilds it
 * offline), BVAL from its 2025-26 standings sheet for the sport (src/ingest/history/bval-sheet.ts;
 * `--bval-from tests/fixtures/<sport>/bval-history --retrieved-on 2026-11-16` offline), the WCAL and the WBAL from their
 * own documents in the soccer, basketball and volleyball builds, and the PAL from its own in the soccer and basketball
 * builds (src/ingest/history/league-documents.ts); the SCCAL, the PCAL and the PSAL publish no standings and are
 * 'unavailable' (sccalNoStandings, pcalNoStandings, psalNoStandings). The AAA (soccer and basketball, added 2026-12-07;
 * volleyball, 2026-12-13) is built from cifsf.org's standings page like the PAL; the CCS independents (basketball,
 * volleyball and, since 2026-12-15, soccer) are 'unavailable' (ccsIndependentsNoTable). In the volleyball build the PAL is 'unavailable' too
 * (palVolleyballUnread): its site refused our requests, so its volleyball standings were not read.
 *
 *   SCVAL  the two official scval.com end-of-season PDFs (standings, all-league)
 *   BVAL   the official BVAL standings Google Sheet and the two all-league documents, as linked
 *          from bval.org/standings and bval.org/all-league
 *   PCAL, MCAL, EAL  'unavailable', with the reason (below): we found no official 2025-26 final standings
 *   Sunset, City, North County, Metro  'unavailable' likewise (DESIGN-socal §2.2)
 *   LA independents  'unavailable': this site's grouping, so no 2025-26 table of it was published (DESIGN §24.10)
 *
 *   pnpm build-history
 *   pnpm build-history --from tests/fixtures/scval \
 *     --bval-from tests/fixtures/bval --retrieved-on 2026-10-03          # fully offline, from fixtures
 *   pnpm build-history --dry-run
 *   pnpm build-history --out <path>                                     # write somewhere else
 *
 * --retrieved-on is the day the BVAL documents were read. A live run defaults it to today; with
 * --bval-from it is required (YYYY-MM-DD), because only the person who saved the fixtures knows it.
 *
 * Nothing is written unless the assembled file passes src/domain/history/history-schema.ts' schema and the build
 * found no problem (an unresolved school, a missing block): it exits 1 instead.
 *
 * Run once per season, by hand — NOT from the cron. These documents are published once a year and
 * the file they produce is committed, because prior-season standings exist nowhere else: MaxPreps'
 * league URL year segment is cosmetic and always serves the current table (SPEC §1.1h).
 *
 * The output is deliberately record-only. No points column and no recomputed ranking: the PDF has no
 * game-level data, so its "SCHOOL by finish" order is the only ordering that can be published
 * honestly, and the 3-points-a-win system is only ASSUMED for 2025-26 (BYLAWS-ADDENDUM note 6).
 * BVAL's sheet adds an overall record, kept as published; its JV records (one JV place in the whole
 * sheet) are not a standings table and are not stored.
 */

import { mkdirSync, readFileSync, writeFileSync } from 'node:fs';
import path from 'node:path';

import { SCVAL_HISTORY_PDFS } from '../../src/ingest/sources/scval/requests';
import {
  ScvalClient,
  parseAllLeaguePdfText,
  parseStandingsPdfText,
  type AllLeagueBlock,
  type HistoryStandingsBlock,
} from '../../src/ingest/sources/scval/history';
import { hasPdftotext } from '../../src/ingest/sources/scval/pdf-text';
import {
  BVAL_HISTORY_SOURCES,
  BVAL_SEASON_SHEETS,
  bvalDocExportUrl,
  bvalSheetUrls,
  bvalRegistrySlugs,
  parseAllLeagueHtml,
  parseStandingsCsv,
  type BvalAllLeagueBlock,
  type BvalStandingsBlock,
} from '../../src/ingest/sources/bval-sheet';
import { HttpClient } from '../../src/ingest/sources/http';
import { HistorySchema } from '../../src/domain/history/history-schema';
import { divisionsOf, getLeague } from '../../src/catalog/leagues/leagues';
import { isCalendarDate } from '../../src/core/schema-primitives';
import { bySport, DATA_DIR, IS_FIELD_HOCKEY, IS_VOLLEYBALL, SPORT_ID } from '../../src/catalog/sports/current';
import { stableStringify } from '../../src/core/stable-json';
import { runCliIfMain } from '../lib/cli';
import { buildBvalSheetHistory, bvalJvNote } from '../../src/ingest/history/bval-sheet';
import { buildLeagueDocumentsHistory, readLeagueTranscription } from '../../src/ingest/history/league-documents';
import { buildScvalDocumentsHistory, transcriptionPath, type Transcription } from '../../src/ingest/history/scval-documents';
import { BUILT_BY } from '../../src/ingest/pipeline/built-by';

interface Args {
  from: string | null;
  bvalFrom: string | null;
  retrievedOn: string;
  out: string;
  dryRun: boolean;
}

function parseArgs(argv: readonly string[]): Args {
  const out: Omit<Args, 'retrievedOn'> & { retrievedOn: string | null } = {
    from: null,
    bvalFrom: null,
    retrievedOn: null,
    out: path.join(process.cwd(), DATA_DIR, 'history-2025-26.json'),
    dryRun: false,
  };
  for (let i = 0; i < argv.length; i += 1) {
    const arg = argv[i];
    const next = () => {
      const v = argv[i + 1];
      if (v === undefined || v.startsWith('--')) throw new Error(`${arg} needs a value`);
      i += 1;
      return v;
    };
    if (arg === '--from') out.from = path.resolve(next());
    else if (arg === '--bval-from') out.bvalFrom = path.resolve(next());
    else if (arg === '--retrieved-on') out.retrievedOn = next();
    else if (arg === '--out') out.out = path.resolve(next());
    else if (arg === '--dry-run') out.dryRun = true;
    else throw new Error(`unknown flag: ${arg}`);
  }
  if (out.retrievedOn !== null && !isCalendarDate(out.retrievedOn)) {
    throw new Error(`--retrieved-on must be a date written YYYY-MM-DD, got "${out.retrievedOn}"`);
  }
  // Offline, the documents were read whenever the fixtures were saved; today would be a guess.
  if (out.bvalFrom && out.retrievedOn === null) {
    throw new Error('--bval-from needs --retrieved-on YYYY-MM-DD: the day those BVAL files were read');
  }
  return { ...out, retrievedOn: out.retrievedOn ?? new Date().toISOString().slice(0, 10) };
}

function pick<T extends { division: string; level: string }>(
  blocks: readonly T[],
  division: string,
  level: string,
): T | null {
  return blocks.find((b) => b.division === division && b.level === level) ?? null;
}

/**
 * Another sport's build (SCVAL_SPORT=soccer, basketball or volleyball): its file has the SCVAL entry, built from
 * scval.com's standings PDF and the hand transcription of the sport's all-league PDFs
 * (src/ingest/history/scval-documents.ts), and the BVAL entry from the league's standings sheet (bvalFromSheet);
 * the soccer, basketball and volleyball files also have the WCAL's and the WBAL's (and soccer and basketball the PAL's),
 * from each league's own documents as
 * transcribed in data/<sport>/official/<league>-2025-26.json (src/ingest/history/league-documents.ts; nothing is
 * downloaded for them). `--from` is a folder holding the standings PDF's text (tests/fixtures/<sport>/scval-history);
 * `--bval-from` a folder holding the BVAL sheet's CSV (tests/fixtures/<sport>/bval-history).
 */
/**
 * BVAL in the soccer, basketball and volleyball builds: the league's official 2025-26 standings sheet for the sport
 * (src/ingest/history/bval-sheet.ts), given by the owner on 2026-11-16. Downloaded, or read offline from
 * `--bval-from <dir>/standings-2025-26.csv` with `--retrieved-on` (tests/fixtures/<sport>/bval-history).
 */
async function bvalFromSheet(args: Args): Promise<{ entry: Record<string, unknown>; problems: string[] }> {
  if (SPORT_ID === 'field-hockey') throw new Error('build-history: field hockey has no BVAL sheet history (its 2025-26 BVAL entry is the league documents)');
  if (SPORT_ID === 'val-soccer') throw new Error('build-history: the VAL build has no BVAL');
  const sport = SPORT_ID;
  let csv: string;
  if (args.bvalFrom) {
    csv = readFileSync(path.join(args.bvalFrom, 'standings-2025-26.csv'), 'utf8');
    console.log(`build-history: BVAL offline, from ${args.bvalFrom} (retrieved-on ${args.retrievedOn})`);
  } else {
    console.log('build-history: downloading the BVAL standings sheet');
    const http = new HttpClient({ onLog: (l) => console.log(`  ${l}`) });
    csv = (await http.text(bvalSheetUrls(BVAL_SEASON_SHEETS[sport]).csv, 'text/csv,*/*')).body;
  }
  return buildBvalSheetHistory({ sport, csv, retrievedOn: args.retrievedOn });
}

/**
 * The SCCAL, added to the soccer and basketball builds on 2026-11-21: sccal.org keeps no standings page or archive,
 * so its 2025-26 card says so (checked 2026-11-21). The other leagues added that day (the PAL in both builds, the WCAL
 * and the WBAL in basketball) are built from their own documents (src/ingest/history/league-documents.ts).
 */
/** The sport's words and the day this site added the league (the CCS leagues beyond SCVAL, BVAL, the WCAL and the WBAL). */
const SPORT_WORDS = bySport({
  'field-hockey': 'girls field hockey', soccer: 'girls soccer', basketball: 'boys basketball', volleyball: 'girls volleyball',
  'val-soccer': 'girls soccer',
});
const SPORT_PATH = SPORT_WORDS.replace(' ', '-');
const addedOn = (winter: string) => (IS_VOLLEYBALL ? 'December 13, 2026' : winter);

function sccalNoStandings() {
  const sport = SPORT_WORDS;
  return {
    status: 'unavailable' as const,
    league: getLeague('sccal').name,
    checkedOn: IS_VOLLEYBALL ? '2026-12-13' : '2026-11-21',
    reason: `We found no official 2025-26 final standings for SCCAL ${sport}: sccal.org keeps no standings page or archive. This site added SCCAL ${sport} on ${addedOn('November 21, 2026')}. We do not show standings or awards from third-party sources.`,
    checked: ['https://sccal.org/ (the league’s site: its menu links schedules, by-laws and policies, and no standings)'],
  };
}

/**
 * The PCAL and the PSAL, added to the soccer and basketball builds on 2026-11-25. Neither publishes final standings:
 * pcalathletics.org's History pages list each season's division champions (the last is 2024-25), and the PSAL's site
 * lists champions and links all-league sheets, naming MaxPreps as its official site for schedules and stats (both
 * checked 2026-11-25). So each 2025-26 card says so.
 */
function pcalNoStandings() {
  const sport = SPORT_WORDS;
  return {
    status: 'unavailable' as const,
    league: getLeague('pcal').name,
    checkedOn: '2026-11-25',
    reason: `We found no official 2025-26 final standings for PCAL ${sport}: pcalathletics.org’s History pages name each season’s division title holders, the last for 2024-25, and publish no standings. This site added PCAL ${sport} on ${addedOn('November 25, 2026')}. We do not show standings or awards from third-party sources.`,
    checked: [
      'https://pcalathletics.org/history/ (the league’s History pages: division title holders by season, through 2024-25, and no standings)',
      `https://pcalathletics.org/${SPORT_PATH}/ (this season’s schedules only)`,
    ],
  };
}

function psalNoStandings() {
  const sport = SPORT_WORDS;
  return {
    status: 'unavailable' as const,
    league: getLeague('psal').name,
    checkedOn: '2026-11-25',
    reason: `We found no official 2025-26 final standings for PSAL ${sport}: the league’s site keeps no standings and names MaxPreps as its official site for schedules and stats. This site added PSAL ${sport} on ${addedOn('November 25, 2026')}. We do not show standings or awards from third-party sources.`,
    checked: [
      'https://sites.google.com/almaheights.org/psal (the league’s site: members, schedules, governance and honors, and no standings)',
      'https://sites.google.com/almaheights.org/psal/schedules (this season’s schedules, which name MaxPreps as the league’s official site)',
    ],
  };
}

/**
 * The CCS independents (basketball), added 2026-12-07 with the AAA: the group is this site's, so no 2025-26 table of
 * it was published. Checked 2026-12-07 with MaxPreps' team-context for the 2025-26 season (lastYearStandingsData):
 * seven of the eight were in MaxPreps' "Freelance" group, its name for no league, and Chesterton Academy of St. James
 * in none.
 */
function ccsIndependentsNoTable() {
  // Soccer's two (added 2026-12-15) are league schools in other sports. Checked 2026-12-15 with MaxPreps' team-context
  // (lastYearStandingsData): in 2025-26 Luis Valdez was in no league, and Oakwood sat in MaxPreps' "PCAL - Santa Lucia"
  // table with one game.
  if (SPORT_ID === 'soccer') {
    return {
      status: 'unavailable' as const,
      league: getLeague('independents').name,
      checkedOn: '2026-12-15',
      reason:
        'The CCS independents are this site’s grouping of two CCS schools whose leagues field no girls soccer team for them, so no 2025-26 table of them was published: MaxPreps listed Luis Valdez Leadership Academy in no league that season, and Oakwood in the PCAL’s Santa Lucia table with a single game. This site added the CCS independents’ girls soccer teams on December 15, 2026.',
      checked: [
        'https://www.maxpreps.com/ca/soccer/girls/winter/25-26/league/pcal--santa-lucia/?leagueid=3c9ea12c-a71c-46e9-9d6f-8e0f163af436 (MaxPreps’ 2025-26 PCAL Santa Lucia girls soccer table, where it listed Oakwood)',
        'https://d2o2figo6ddd0g.cloudfront.net/x/6/oveyqe9ewyzm4m/League_Alignments_2026-27.pdf (the CCS’s 2026-27 placement: neither school is in a girls soccer league)',
      ],
    };
  }
  if (IS_VOLLEYBALL) {
    return {
      status: 'unavailable' as const,
      league: getLeague('independents').name,
      checkedOn: '2026-12-13',
      reason:
        'The CCS independents are this site’s grouping of CCS associate members in no league, so no 2025-26 table of them was published. This site added the CCS independents’ girls volleyball teams on December 13, 2026.',
      checked: [
        'https://d2o2figo6ddd0g.cloudfront.net/x/6/oveyqe9ewyzm4m/League_Alignments_2026-27.pdf (the CCS’s 2026-27 placement: “Associate Members”, placed in no league)',
      ],
    };
  }
  return {
    status: 'unavailable' as const,
    league: getLeague('independents').name,
    checkedOn: '2026-12-07',
    reason:
      'The CCS independents are this site’s grouping of CCS associate members in no league, so no 2025-26 table of them was published: MaxPreps listed seven of the eight as “Freelance” (in no league) that season, and Chesterton Academy of St. James in no league either. This site added the CCS independents on December 7, 2026.',
    checked: [
      'https://www.maxpreps.com/ca/san-jose/hillbrook-bears/basketball/25-26/schedule/ (MaxPreps’ 2025-26 season for one of the eight: “Freelance”, no league table)',
      'https://d2o2figo6ddd0g.cloudfront.net/x/6/oveyqe9ewyzm4m/League_Alignments_2026-27.pdf (the CCS’s 2026-27 placement: “Associate Members”, placed in no league)',
    ],
  };
}

/**
 * The PAL in the volleyball build (added 2026-12-13): pal.smcoe.org, where its standings and its girls volleyball
 * documents are, answered every request with 403, so its 2025-26 standings were not read and the card says so.
 */
function palVolleyballUnread() {
  return {
    status: 'unavailable' as const,
    league: getLeague('pal').name,
    checkedOn: '2026-12-13',
    reason:
      'We could not read the PAL’s 2025-26 girls volleyball standings: they are on the league’s own site, which refused our requests. This site added PAL girls volleyball on December 13, 2026. We do not show standings or awards from third-party sources.',
    checked: ['https://pal.smcoe.org/standings (the league’s standings page: it answered our requests with HTTP 403)'],
  };
}

async function mainOtherSport(args: Args): Promise<number> {
  const transcription = JSON.parse(readFileSync(transcriptionPath(DATA_DIR), 'utf8')) as Transcription;
  let built: Awaited<ReturnType<typeof buildScvalDocumentsHistory>>;
  try {
    built = await buildScvalDocumentsHistory({ from: args.from, transcription, log: (l) => console.log(l) });
  } catch (e) {
    console.error(`FAILED: ${(e as Error).message}`);
    return 1;
  }
  const { entry, problems } = built;
  const bval = await bvalFromSheet(args);
  problems.push(...bval.problems);
  // The WCAL and the WBAL (every winter build and volleyball) and the PAL (soccer, basketball) from their own documents, transcribed into
  // data/<sport>/official/<league>-2025-26.json (src/ingest/history/league-documents.ts).
  const documented = (leagueId: 'wcal' | 'wbal' | 'pal' | 'aaa') => {
    const res = buildLeagueDocumentsHistory(leagueId, readLeagueTranscription(DATA_DIR, leagueId), transcription.season);
    problems.push(...res.problems);
    return res.entry;
  };
  const leagues = SPORT_ID === 'volleyball'
    ? {
        scval: entry, bval: bval.entry, wcal: documented('wcal'), wbal: documented('wbal'),
        pal: palVolleyballUnread(), sccal: sccalNoStandings(), pcal: pcalNoStandings(), psal: psalNoStandings(),
        aaa: documented('aaa'), independents: ccsIndependentsNoTable(),
      }
    : {
        scval: entry, bval: bval.entry, wcal: documented('wcal'), wbal: documented('wbal'),
        pal: documented('pal'), sccal: sccalNoStandings(), pcal: pcalNoStandings(), psal: psalNoStandings(),
        aaa: documented('aaa'),
        independents: ccsIndependentsNoTable(),
      };
  const history = { season: transcription.season, sport: transcription.sport, leagues };
  const json = stableStringify(history);
  const parsed = HistorySchema.safeParse(JSON.parse(json));
  if (!parsed.success) {
    for (const i of parsed.error.issues.slice(0, 10)) problems.push(`schema: ${i.path.join('.') || '(root)'}: ${i.message}`);
  }
  if (problems.length) {
    console.error(`\nFAILED: ${problems.length} problem(s), nothing written:`);
    for (const p of problems) console.error(`  ${p}`);
    return 1;
  }
  if (args.dryRun) {
    console.log('\ndry run: valid, nothing written');
    return 0;
  }
  mkdirSync(path.dirname(args.out), { recursive: true });
  writeFileSync(args.out, json, 'utf8');
  console.log(`\nwrote ${path.relative(process.cwd(), args.out)}`);
  return 0;
}

export async function main(argv: readonly string[]): Promise<number> {
  const args = parseArgs(argv);
  if (!IS_FIELD_HOCKEY) return mainOtherSport(args);

  let standings: HistoryStandingsBlock[];
  let allLeague: AllLeagueBlock[];
  if (args.from) {
    standings = parseStandingsPdfText(
      readFileSync(path.join(args.from, 'standings-2025-26.txt'), 'utf8'),
    );
    allLeague = parseAllLeaguePdfText(
      readFileSync(path.join(args.from, 'all-league-2025-26.txt'), 'utf8'),
    );
    console.log(`build-history: offline, from ${args.from}`);
  } else {
    if (!hasPdftotext()) {
      console.error('FAILED: pdftotext (poppler-utils) is required. apt install poppler-utils');
      return 1;
    }
    console.log('build-history: downloading the two scval.com PDFs');
    const res = await new ScvalClient({ onLog: (l) => console.log(`  ${l}`) }).getHistory();
    standings = res.standings;
    allLeague = res.allLeague;
  }

  // The PDF has exactly four blocks in each file; anything else means the format changed.
  const problems: string[] = [];
  if (standings.length !== 4) problems.push(`standings PDF yielded ${standings.length} blocks, expected 4`);
  if (allLeague.length !== 4) problems.push(`all-league PDF yielded ${allLeague.length} blocks, expected 4`);
  // Four blocks is not enough: each division/level must appear exactly once, or a duplicated block
  // would hide a missing one and `pick` below would quietly write it as empty.
  const expectedBlocks = divisionsOf('scval').flatMap(({ id }) => [`${id}/varsity`, `${id}/jv`]);
  for (const [name, blocks] of [
    ['standings', standings],
    ['all-league', allLeague],
  ] as const) {
    const keys = blocks.map(({ division, level }) => `${division}/${level}`);
    for (const key of new Set(keys)) {
      if (keys.filter((k) => k === key).length > 1) problems.push(`${name} PDF has more than one ${key} block`);
    }
    for (const key of expectedBlocks) {
      if (!keys.includes(key)) problems.push(`${name} PDF has no ${key} block`);
    }
  }
  for (const block of standings) {
    if (block.rows.length === 0) problems.push(`${block.division}/${block.level} standings block is empty`);
    for (const row of block.rows) {
      if (!row.slug) problems.push(`standings name "${row.name}" resolves to no registry team`);
    }
  }
  for (const block of allLeague) {
    for (const player of [...block.firstTeam, ...block.secondTeam, ...block.honorableMention]) {
      if (!player.slug) problems.push(`all-league school "${player.school}" resolves to no registry team`);
    }
  }
  for (const p of problems) console.warn(`WARN ${p}`);
  const scvalProblems = problems.length;

  // ---- SCVAL: only its own two divisions, never ALL_DIVISIONS.
  const scvalDivisions = divisionsOf('scval').map(({ id: division, label }) => ({
    division,
    label,
    standings: {
      varsity: pick(standings, division, 'varsity')?.rows ?? [],
      jv: pick(standings, division, 'jv')?.rows ?? [],
    },
    awards: {
      varsity: pick(allLeague, division, 'varsity'),
      jv: pick(allLeague, division, 'jv'),
    },
  }));

  const scval = {
    status: 'available',
    league: getLeague('scval').name,
    /** How this entry was made, and what it deliberately does not contain. */
    provenance: {
      source: 'scval-pdf',
      builtBy: BUILT_BY.history,
      standingsPdf: SCVAL_HISTORY_PDFS.standings,
      allLeaguePdf: SCVAL_HISTORY_PDFS.allLeague,
      extraction: 'pdftotext -layout',
      notes: [
        'Rows are in the PDF\'s own "SCHOOL by finish" order. We do not recompute a ranking: the PDF carries no game-level data.',
        'The PDF\'s "Overall record" column is EMPTY in the 2025-26 file, so every overallRecord is null.',
        'No points column: the 3-points-a-win system is only assumed for 2025-26 (SCVAL By-Laws revision history), and the PDF prints W-L-T alone.',
        'JV membership differs from varsity: De Anza JV has 6 teams (no Valley Christian, no Wilcox) and El Camino JV has 6 (no Saratoga, no Presentation).',
        'De Anza varsity had SEVEN teams in 2025-26 — Wilcox is new to the 2026-27 grid.',
        'School spellings are the PDFs\' own and are inconsistent even within one file ("St Ignatius" in the awards block, "Saint Ignatius" in the team table). `slug` is the join key.',
        'Overall-award values are stored verbatim: De Anza writes "School- Player", El Camino writes "Player School Year" and "Player, Position, School". The page splits them around the one school spelling in each (components/history/history-view.ts); the file keeps the text as written.',
      ],
    },
    divisions: scvalDivisions,
  };

  // ---- BVAL: the official sheet and the two all-league documents.
  let bvalStandings: BvalStandingsBlock[];
  const bvalAllLeague: BvalAllLeagueBlock[] = [];
  const bvalDocUrls = BVAL_HISTORY_SOURCES.allLeagueDocs;
  if (args.bvalFrom) {
    bvalStandings = parseStandingsCsv(readFileSync(path.join(args.bvalFrom, 'standings-2025-26.csv'), 'utf8'));
    for (const division of Object.keys(bvalDocUrls)) {
      bvalAllLeague.push(
        parseAllLeagueHtml(
          readFileSync(path.join(args.bvalFrom, `all-league-${division}-2025-26.html`), 'utf8'),
          division,
        ),
      );
    }
    console.log(`build-history: BVAL offline, from ${args.bvalFrom} (retrieved-on ${args.retrievedOn})`);
  } else {
    console.log('build-history: downloading the BVAL sheet and the two all-league documents');
    const http = new HttpClient({ onLog: (l) => console.log(`  ${l}`) });
    bvalStandings = parseStandingsCsv((await http.text(BVAL_HISTORY_SOURCES.standingsSheet, 'text/csv,*/*')).body);
    for (const [division, editUrl] of Object.entries(bvalDocUrls)) {
      bvalAllLeague.push(parseAllLeagueHtml((await http.text(bvalDocExportUrl(editUrl))).body, division));
    }
  }
  const bvalDivisions = divisionsOf('bval').map(({ id: division, label }) => {
    const block = bvalStandings.find((b) => b.division === division);
    const awards = bvalAllLeague.find((b) => b.division === division);
    if (!block || block.rows.length === 0) problems.push(`BVAL sheet has no ${division} block`);
    if (!awards) problems.push(`BVAL all-league document for ${division} is missing`);
    for (const row of block?.rows ?? []) {
      if (!row.slug) problems.push(`BVAL standings name "${row.name}" resolves to no registry team`);
    }
    for (const player of awards ? [...awards.firstTeam, ...awards.secondTeam, ...awards.honorableMention] : []) {
      if (!player.slug) problems.push(`BVAL all-league school "${player.school}" resolves to no registry team`);
    }
    return {
      division,
      label,
      standings: { varsity: block?.rows ?? [], jv: [] },
      awards: {
        varsity: awards
          ? {
              division,
              level: 'varsity',
              overall: awards.overall,
              firstTeam: awards.firstTeam,
              secondTeam: awards.secondTeam,
              honorableMention: awards.honorableMention,
            }
          : null,
        jv: null,
      },
    };
  });
  const bvalPlaced = bvalDivisions.flatMap((d) => d.standings.varsity.map((r) => r.slug));
  for (const slug of bvalRegistrySlugs()) {
    if (!bvalPlaced.includes(slug)) problems.push(`BVAL registry team ${slug} is in no 2025-26 standings block`);
  }
  const emptyRows = bvalAllLeague.flatMap((b) => b.emptyRows.map((e) => `${b.division}/${e.team}/${e.school}`));

  const bval = {
    status: 'available',
    league: getLeague('bval').name,
    provenance: {
      source: 'bval-sheet',
      builtBy: BUILT_BY.history,
      standingsSheet: BVAL_HISTORY_SOURCES.standingsSheet,
      standingsSheetView: BVAL_HISTORY_SOURCES.standingsSheetView,
      standingsIndex: BVAL_HISTORY_SOURCES.standingsIndex,
      allLeagueDocs: bvalDocUrls,
      retrievedOn: args.retrievedOn,
      extraction:
        'Google Sheets CSV export of the standings sheet; Google Docs HTML export of the two all-league documents (table cells).',
      jvNote: bvalJvNote({ stored: false, placed: bvalStandings.reduce((n, b) => n + b.jv.length, 0) }),
      notes: [
        'Official BVAL sheet titled "BVAL Field Hockey / 2025-26 Team Standings", linked from bval.org/standings. Varsity order is the sheet\'s own "Place".',
        'Records only: the sheet has Overall and League Record per school and no points, goals or tiebreak data, so none are stored or computed.',
        'Division membership is the 2025-26 sheet as printed: Leland is in Santa Teresa and Prospect in Mt. Hamilton, although lib/registry/bval.ts lists leland under mt-hamilton and prospect under santa-teresa (the 2026-27 alignment). The registry is not changed; the page says both teams moved.',
        'Sobrato\'s league and overall record is printed "4 - 6" with no ties field. It is stored as published ("4-6"), t is null (unpublished), and nothing assumes 0 ties.',
        'JV is not stored: the sheet has a JV Record column, but a JV Place for Leigh only, so there is no JV standings order to publish.',
        'All-league awards come from the two official BVAL documents linked from bval.org/all-league (Field Hockey: Mt. Hamilton, Santa Teresa). Overall award values are "Name, School, Position" from the three table cells.',
        'Santa Teresa writes the year as a word (Senior, Junior, Sophomore, "Sophmore" sic); it is stored as the grade 12, 11, 10. Names are as typed in the documents, including any typos.',
        'An empty position cell is stored as null. Rows that name a school but no player (the documents\' own placeholders) are skipped: ' +
          (emptyRows.length ? emptyRows.join(', ') : 'none') +
          '.',
        'Mt. Hamilton names no Freshman of the Year; Santa Teresa names no Sophomore of the Year. Neither document has an honorable-mention table.',
      ],
    },
    divisions: bvalDivisions,
  };

  // ---- PCAL, MCAL and EAL: no official final standings, so no table is shown.
  const pcal = {
    status: 'unavailable',
    league: getLeague('pcal').name,
    reason:
      'No official 2025-26 final standings were reachable. pcalathletics.org lists only the current schedules for field hockey, and its history pages stop at the 2024-25 season, with no 2025-26 standings page or document. We do not show standings or awards from third-party sources.',
    checkedOn: '2026-10-03',
    checked: [
      'https://pcalathletics.org/field-hockey/ (current-season schedules only)',
      'pcalathletics.org History pages (latest listing is 2024-25; no 2025-26 page or document)',
    ],
  };
  // mcalsports.org loads (a first request sometimes gets a Sucuri redirect; the cron reads its
  // Schedir.htm), but MCAL posts no standings of its own: the field hockey page's standings link is
  // MaxPreps' current-season table. The official 2025 All-MCAL team IS on that page (#FH25). It is
  // linked, not stored: the schema has no awards-only state. (The card's text avoids the words
  // assert-copy forbids on an unavailable league, such as "all-league": it links awards, shows none.)
  const mcal = {
    status: 'unavailable',
    league: getLeague('mcal').name,
    reason:
      'MCAL published no 2025-26 final standings of its own. Its field hockey page links "League Standings" to MaxPreps’ current-season table, and it posts no 2025 play-off sheet. The league’s official 2025 All-MCAL team is posted on the same page and is linked here, not reproduced: this archive shows a league’s awards only beside its official final standings. We do not show standings from newspapers or third-party sites.',
    checkedOn: '2026-10-03',
    checked: [
      'https://www.mcalsports.org/FieldHockey.htm (loads; its "League Standings" link is MaxPreps’ 2026-27 table, and no 2025 standings are posted)',
      'https://www.mcalsports.org/ (no standings or results archive)',
      'https://www.mcalsports.org/Playoffs/FieldHockeyPlayoffs_25.pdf (404; the name follows the 2026 sheet, FieldHockeyPlayoffs_26.pdf, and the singular FieldHockeyPlayoff_25.pdf is a 404 too)',
    ],
    alsoPublished: [
      { label: '2025 All-MCAL Field Hockey Team', url: 'https://www.mcalsports.org/FieldHockey.htm#FH25' },
    ],
  };

  // The EAL has no league website, and the CIF Northern Section's field hockey page and Playoff Center post no
  // field hockey standings or results (checked 2026-10-04).
  const eal = {
    status: 'unavailable',
    league: getLeague('eal').name,
    reason:
      'The EAL published no 2025-26 final standings of its own. We found no EAL league website, and the CIF Northern Section’s field hockey page and Playoff Center post no field hockey standings or results. We do not show standings from newspapers or third-party sites.',
    checkedOn: '2026-10-04',
    checked: [
      'https://www.cifns.org/sports/fh/index (the Section’s field hockey page: guidelines and announcements; its standings panel is empty)',
      'https://www.cifns.org/guidelines-playoffs-Divisions-archives/playoff-center/index (2025-26 points and brackets list no field hockey)',
      'https://fieldhockeyumpires.org/ (the EAL/SRL umpires’ site: schedules and assignments, no standings)',
    ],
  };

  // ---- The Sunset and the three San Diego Section leagues (DESIGN-socal §2.2): no official final standings.
  // Checked 2026-10-06: cifss.org's field hockey page and its scores site (scores.cifss.org, SBLive's), and
  // cifsds.org's field hockey page and the Section's 2025-26 power rankings (cifsdshome widget, year_id=175).
  const sunset = {
    status: 'unavailable',
    league: getLeague('sunset').name,
    reason:
      'We found no Sunset league website or standings document for 2025-26. The Southern Section holds no field hockey playoffs, and the Sunset table on its scores site (scores.cifss.org) is SBLive’s, built from game labels coaches enter. We do not show standings from third-party sites.',
    checkedOn: '2026-10-06',
    checked: [
      'https://cifss.org/sports/field-hockey/ (the Section’s field hockey page: season preview, Blue Book and rules links, and a schedules-and-results link to its scores site; no league standings)',
      'https://scores.cifss.org/brackets?genderSport=FIELD_HOCKEY (“No Brackets Found”: the Section holds no field hockey playoffs)',
      'https://scores.cifss.org/teams/458746/standings (the Section’s scores site, run by SBLive: its Sunset table is si.com’s, built from the game labels coaches enter)',
      'A web search for a Sunset field hockey league website, bylaws, schedule or standings (none found)',
    ],
  };
  // The reason says what we found, not that nothing exists: a league could have posted standings somewhere
  // the sources below do not reach (the Sunset's reason is worded the same way).
  const sds = (id: 'city' | 'north-county' | 'metro') => ({
    status: 'unavailable',
    league: getLeague(id).name,
    reason:
      'We found no 2025-26 final standings published by the league or the San Diego Section. The Section’s power rankings list results and each school’s league record from game-type labels its schools enter, not league standings. We do not show standings from third-party sites.',
    checkedOn: '2026-10-06',
    checked: [
      'https://www.cifsds.org/sports/fh/index (the Section’s field hockey page: the 2025 playoff brackets, power rankings and Green Book links; no league standings)',
      'https://www.cifsdshome.org/widget/power-rankings?sort-points-desc=1&year_id=175&sport_id=30 (the Section’s 2025-26 power rankings: 40 schools with points, league records and overall records; the Division 1 and Division 2 lists hold 20 each and the Open list is empty; no league tables)',
      'https://www.cifsds.org/school-resources/CIFSDS_Power_Rankings (the page that embeds those power rankings)',
    ],
    // Labelled without 'champion': an unavailable card links documents and claims nothing from them.
    alsoPublished: [
      {
        label: '2025 CIFSDS playoff brackets (Google Sheet)',
        url: 'https://docs.google.com/spreadsheets/d/1P9J_VFYljarF0IxnE4SP8zHey9T6y97IHz6NZZbaBWg/edit?usp=sharing',
      },
    ],
  });

  // ---- The LA independents (DESIGN §24.9, §24.10): the group is this site's (2026-10-06), so no
  // 2025-26 table of it was ever published. Checked 2026-10-06 with MaxPreps' standings API for the 2025-26
  // season (leagues/{id}/standings/v1?sportseasonid=8ae4cbab-…): Glendora's, Harvard-Westlake's and Thousand
  // Oaks' all-sports league tables for that season (the league ids are those in each team's MaxPreps
  // team-context lastYearStandingsData) list that school and no other field hockey team, and MaxPreps' 2025-26
  // Sunset table lists Bonita and Chaminade with the eight Sunset teams (src/catalog/leagues/config/field-hockey/sunset.ts SUNSET). The links are
  // MaxPreps' public pages for those tables (the canonical URLs team-context gives).
  const independents = {
    status: 'unavailable',
    league: getLeague('independents').name,
    reason:
      'The LA independents are this site’s grouping, so no 2025-26 table of them was published: Glendora, Harvard-Westlake and Thousand Oaks had no league table, and MaxPreps listed Bonita and Chaminade in its Sunset table.',
    checkedOn: '2026-10-06',
    checked: [
      'https://www.maxpreps.com/ca/field-hockey/25-26/league/palomares/?leagueid=5d795f4f-0e75-450d-856e-0873b46002de (MaxPreps’ 2025-26 Palomares League table: Glendora is its only field hockey team)',
      'https://www.maxpreps.com/ca/field-hockey/25-26/league/league-b/?leagueid=c2922327-b045-410b-aadd-87cb63b58405 (MaxPreps’ 2025-26 League B table: Harvard-Westlake is its only field hockey team)',
      'https://www.maxpreps.com/ca/field-hockey/25-26/league/marmonte/?leagueid=392fb703-cc64-46d7-8d21-819e13a78c3f (MaxPreps’ 2025-26 Marmonte League table: Thousand Oaks is its only field hockey team)',
      'https://www.maxpreps.com/ca/field-hockey/25-26/league/sunset/?leagueid=1ab67ce6-46a6-42be-a7aa-dd2892d77dff (MaxPreps’ 2025-26 Sunset table: Bonita and Chaminade with the eight Sunset teams)',
    ],
  };

  const history = {
    season: '2025-26',
    sport: 'Girls Field Hockey',
    leagues: {
      scval, bval, pcal, mcal, eal, sunset, city: sds('city'), 'north-county': sds('north-county'), metro: sds('metro'),
      independents,
    },
  };
  const divisions = [...scvalDivisions, ...bvalDivisions];
  for (const p of problems.slice(scvalProblems)) console.warn(`WARN ${p}`);

  console.log('');
  for (const d of divisions) {
    console.log(
      `${d.label.padEnd(12)} varsity ${String(d.standings.varsity.length).padStart(2)} rows · ` +
        `jv ${String(d.standings.jv.length).padStart(2)} rows · ` +
        `awards V ${d.awards.varsity ? `${d.awards.varsity.overall.length} overall / ${d.awards.varsity.firstTeam.length} first / ${d.awards.varsity.secondTeam.length} second / ${d.awards.varsity.honorableMention.length} hm` : 'none'} · ` +
        `awards JV ${d.awards.jv ? `${d.awards.jv.firstTeam.length} first / ${d.awards.jv.secondTeam.length} second / ${d.awards.jv.honorableMention.length} hm` : 'none'}`,
    );
    console.log(`  ${d.standings.varsity.map((r) => `${r.name} ${r.leagueRecord}`).join(' · ')}`);
  }
  console.log('PCAL, MCAL, EAL, Sunset, City, North County, Metro, LA independents: unavailable (see reasons in the file)');

  // Validate against the contract before anything is written. src/domain/history/history-schema.ts does not load
  // the committed file (src/store/history/history.ts does), so a broken committed file cannot block the rebuild
  // that replaces it.
  const json = stableStringify(history);
  const parsed = HistorySchema.safeParse(JSON.parse(json));
  if (!parsed.success) {
    for (const i of parsed.error.issues.slice(0, 10)) {
      problems.push(`schema: ${i.path.join('.') || '(root)'}: ${i.message}`);
    }
  }

  if (problems.length) {
    console.error(`\nFAILED: ${problems.length} problem(s), nothing written:`);
    for (const p of problems) console.error(`  ${p}`);
    return 1;
  }
  if (args.dryRun) {
    console.log('\ndry run: valid, nothing written');
    return 0;
  }
  mkdirSync(path.dirname(args.out), { recursive: true });
  writeFileSync(args.out, json, 'utf8');
  console.log(`\nwrote ${path.relative(process.cwd(), args.out)}`);
  return 0;
}

runCliIfMain(import.meta.url, main);
