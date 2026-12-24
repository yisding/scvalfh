/**
 * Field hockey's data/field-hockey/history-2025-26.json: SCVAL's and BVAL's entries from the leagues' own documents,
 * and the reason each other league has none. scripts/season/build-history.ts calls it, as it calls ./other-sports.ts
 * for the other sports. Three inputs, downloaded, or read offline from two folders:
 *
 *   SCVAL      scval.com's standings and all-league PDFs, or `<from>/{standings,all-league}-2025-26.txt`
 *              (tests/fixtures/scval, `pdftotext -layout`)
 *   BVAL       the league's standings sheet and its two all-league documents, or `<bvalFrom>/standings-2025-26.csv` and
 *              `<bvalFrom>/all-league-<division>-2025-26.html` (tests/fixtures/bval)
 *
 * It returns the file and the problems found; build-history validates it and writes nothing on any problem.
 *
 * The notes, reasons and addresses below are text in the committed file, which tests/store/history/history.test.ts
 * rebuilds byte for byte. Two notes name files by the paths of the day they were written: they are data and do not
 * follow the code.
 */

import { readFileSync } from 'node:fs';
import path from 'node:path';

import { divisionsOf, getLeague } from '../../catalog/leagues/leagues';
import { BUILT_BY } from '../pipeline/built-by';
import {
  BVAL_HISTORY_SOURCES,
  bvalDocExportUrl,
  bvalRegistrySlugs,
  parseAllLeagueHtml,
  parseStandingsCsv,
  type BvalAllLeagueBlock,
  type BvalStandingsBlock,
} from '../sources/bval-sheet';
import { HttpClient } from '../sources/http';
import {
  ScvalClient,
  parseAllLeaguePdfText,
  parseStandingsPdfText,
  type AllLeagueBlock,
  type HistoryStandingsBlock,
} from '../sources/scval/history';
import { hasPdftotext } from '../sources/scval/pdf-text';
import { SCVAL_HISTORY_PDFS } from '../sources/scval/requests';
import { bvalJvNote } from './bval-sheet';

export interface FieldHockeyHistoryOptions {
  /** The folder of SCVAL's two PDF texts, or null to download the PDFs. */
  from: string | null;
  /** The folder of BVAL's three files, or null to download them. */
  bvalFrom: string | null;
  /** The day BVAL's files were read. */
  retrievedOn: string;
  log: (line: string) => void;
  warn: (line: string) => void;
}

type Level = 'varsity' | 'jv';

/** The block of one division and level, or null. */
const pick = <T extends { division: string; level: string }>(blocks: readonly T[], division: string, level: Level): T | null =>
  blocks.find((b) => b.division === division && b.level === level) ?? null;

async function readScval({ from, log }: FieldHockeyHistoryOptions): Promise<{ standings: HistoryStandingsBlock[]; allLeague: AllLeagueBlock[] }> {
  if (from) {
    const text = (name: string) => readFileSync(path.join(from, name), 'utf8');
    const read = {
      standings: parseStandingsPdfText(text('standings-2025-26.txt')),
      allLeague: parseAllLeaguePdfText(text('all-league-2025-26.txt')),
    };
    log(`build-history: offline, from ${from}`);
    return read;
  }
  if (!hasPdftotext()) throw new Error('pdftotext (poppler-utils) is required. apt install poppler-utils');
  log('build-history: downloading the two scval.com PDFs');
  return new ScvalClient({ onLog: (l) => log(`  ${l}`) }).getHistory();
}

async function buildScval(opts: FieldHockeyHistoryOptions) {
  const { standings, allLeague } = await readScval(opts);
  const problems: string[] = [];

  // Four blocks a PDF, or its format changed; and each division and level once, or a block printed twice would hide a
  // missing one, which `pick` would then write as an empty table.
  if (standings.length !== 4) problems.push(`standings PDF yielded ${standings.length} blocks, expected 4`);
  if (allLeague.length !== 4) problems.push(`all-league PDF yielded ${allLeague.length} blocks, expected 4`);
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

  const divisions = divisionsOf('scval').map(({ id: division, label }) => ({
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

  const entry = {
    status: 'available',
    league: getLeague('scval').name,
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
    divisions,
  };
  return { entry, problems };
}

async function readBval({ bvalFrom, retrievedOn, log }: FieldHockeyHistoryOptions): Promise<{ standings: BvalStandingsBlock[]; allLeague: BvalAllLeagueBlock[] }> {
  const docs = Object.entries(BVAL_HISTORY_SOURCES.allLeagueDocs);
  if (bvalFrom) {
    const text = (name: string) => readFileSync(path.join(bvalFrom, name), 'utf8');
    const read = {
      standings: parseStandingsCsv(text('standings-2025-26.csv')),
      allLeague: docs.map(([division]) => parseAllLeagueHtml(text(`all-league-${division}-2025-26.html`), division)),
    };
    log(`build-history: BVAL offline, from ${bvalFrom} (retrieved-on ${retrievedOn})`);
    return read;
  }
  log('build-history: downloading the BVAL sheet and the two all-league documents');
  const http = new HttpClient({ onLog: (l) => log(`  ${l}`) });
  const standings = parseStandingsCsv((await http.text(BVAL_HISTORY_SOURCES.standingsSheet, 'text/csv,*/*')).body);
  const allLeague: BvalAllLeagueBlock[] = [];
  for (const [division, editUrl] of docs) {
    allLeague.push(parseAllLeagueHtml((await http.text(bvalDocExportUrl(editUrl))).body, division));
  }
  return { standings, allLeague };
}

async function buildBval(opts: FieldHockeyHistoryOptions) {
  const { standings, allLeague } = await readBval(opts);
  const problems: string[] = [];

  const divisions = divisionsOf('bval').map(({ id: division, label }) => {
    const block = standings.find((b) => b.division === division);
    const awards = allLeague.find((b) => b.division === division);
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
  const placed = divisions.flatMap((d) => d.standings.varsity.map((r) => r.slug));
  for (const slug of bvalRegistrySlugs()) {
    if (!placed.includes(slug)) problems.push(`BVAL registry team ${slug} is in no 2025-26 standings block`);
  }
  const emptyRows = allLeague.flatMap((b) => b.emptyRows.map((e) => `${b.division}/${e.team}/${e.school}`));

  const entry = {
    status: 'available',
    league: getLeague('bval').name,
    provenance: {
      source: 'bval-sheet',
      builtBy: BUILT_BY.history,
      standingsSheet: BVAL_HISTORY_SOURCES.standingsSheet,
      standingsSheetView: BVAL_HISTORY_SOURCES.standingsSheetView,
      standingsIndex: BVAL_HISTORY_SOURCES.standingsIndex,
      allLeagueDocs: BVAL_HISTORY_SOURCES.allLeagueDocs,
      retrievedOn: opts.retrievedOn,
      extraction:
        'Google Sheets CSV export of the standings sheet; Google Docs HTML export of the two all-league documents (table cells).',
      jvNote: bvalJvNote({ stored: false, placed: standings.reduce((n, b) => n + b.jv.length, 0) }),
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
    divisions,
  };
  return { entry, problems };
}

/**
 * The entries of the leagues with no official 2025-26 final standings. A reason says what we found, not that nothing
 * exists: a league could have posted a table somewhere the addresses under `checked` do not reach. They are built when
 * asked for, since every sport's build loads this module and only field hockey's has these leagues.
 */
function leaguesWithoutStandings() {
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
  return {
    pcal: {
      status: 'unavailable',
      league: getLeague('pcal').name,
      reason:
        'No official 2025-26 final standings were reachable. pcalathletics.org lists only the current schedules for field hockey, and its history pages stop at the 2024-25 season, with no 2025-26 standings page or document. We do not show standings or awards from third-party sources.',
      checkedOn: '2026-10-03',
      checked: [
        'https://pcalathletics.org/field-hockey/ (current-season schedules only)',
        'pcalathletics.org History pages (latest listing is 2024-25; no 2025-26 page or document)',
      ],
    },
    // The schema has no state for awards without standings, so the official 2025 All-MCAL team, on the league's field
    // hockey page (#FH25), is linked and not stored. The reason avoids the words assert-copy forbids on an unavailable
    // league, such as "all-league": the card links awards and shows none.
    mcal: {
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
    },
    eal: {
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
    },
    sunset: {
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
    },
    city: sds('city'),
    'north-county': sds('north-county'),
    metro: sds('metro'),
    // The group is this site's (DESIGN §24.9, §24.10), so no 2025-26 table of it exists. MaxPreps' tables for that
    // season (leagues/{id}/standings/v1?sportseasonid=8ae4cbab-…, read 2026-10-06) list Glendora, Harvard-Westlake and
    // Thousand Oaks each alone in its all-sports league, by the ids in the teams' team-context (lastYearStandingsData),
    // and Bonita and Chaminade in the Sunset's. The links are MaxPreps' public pages for those tables.
    independents: {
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
    },
  };
}

interface Awards {
  overall: readonly unknown[];
  firstTeam: readonly unknown[];
  secondTeam: readonly unknown[];
  honorableMention: readonly unknown[];
}

interface Division {
  label: string;
  standings: { varsity: ReadonlyArray<{ name: string; leagueRecord: string }>; jv: readonly unknown[] };
  awards: { varsity: Awards | null; jv: Awards | null };
}

/** The tables in short, two lines a division, for the person running it. */
function summary(divisions: readonly Division[]): string[] {
  const teams = (a: Awards) =>
    `${a.firstTeam.length} first / ${a.secondTeam.length} second / ${a.honorableMention.length} hm`;
  return divisions.flatMap(({ label, standings, awards }) => [
    `${label.padEnd(12)} varsity ${String(standings.varsity.length).padStart(2)} rows · ` +
      `jv ${String(standings.jv.length).padStart(2)} rows · ` +
      `awards V ${awards.varsity ? `${awards.varsity.overall.length} overall / ${teams(awards.varsity)}` : 'none'} · ` +
      `awards JV ${awards.jv ? teams(awards.jv) : 'none'}`,
    `  ${standings.varsity.map((r) => `${r.name} ${r.leagueRecord}`).join(' · ')}`,
  ]);
}

export async function buildFieldHockeyHistory(opts: FieldHockeyHistoryOptions): Promise<{ history: Record<string, unknown>; problems: string[] }> {
  const { log, warn } = opts;
  const scval = await buildScval(opts);
  for (const p of scval.problems) warn(`WARN ${p}`);
  const bval = await buildBval(opts);
  for (const p of bval.problems) warn(`WARN ${p}`);

  log('');
  for (const line of summary([...scval.entry.divisions, ...bval.entry.divisions])) log(line);
  log('PCAL, MCAL, EAL, Sunset, City, North County, Metro, LA independents: unavailable (see reasons in the file)');

  const history = {
    season: '2025-26',
    sport: 'Girls Field Hockey',
    leagues: { scval: scval.entry, bval: bval.entry, ...leaguesWithoutStandings() },
  };
  return { history, problems: [...scval.problems, ...bval.problems] };
}
