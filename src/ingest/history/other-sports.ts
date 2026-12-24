/**
 * data/<sport>/history-2025-26.json for the soccer, basketball and volleyball builds: one entry a league, from the
 * leagues' own documents, or the reason there is none. scripts/season/build-history.ts calls it, as it calls
 * ./field-hockey.ts for field hockey. The entries, by where they come from:
 *
 *   SCVAL            the standings PDF and the hand transcription of the all-league PDFs (./scval-documents.ts); `from` is a
 *                    folder with the PDF's text (tests/fixtures/<sport>/scval-history)
 *   BVAL             the league's standings sheet (./bval-sheet.ts); `bvalFrom` is a folder with its CSV
 *                    (tests/fixtures/<sport>/bval-history)
 *   WCAL, WBAL, PAL, AAA
 *                    each league's documents, transcribed in data/<sport>/official/<league>-2025-26.json
 *                    (./league-documents.ts); nothing is downloaded for them
 *   the others       no standings: what we looked at, and when
 *
 * It returns the file and the problems found; build-history validates it and writes nothing on any problem. The reasons
 * and addresses are text in the committed files, which tests/ingest/history/history-other-sports.test.ts rebuilds byte
 * for byte.
 */

import { readFileSync } from 'node:fs';
import path from 'node:path';

import { getLeague } from '../../catalog/leagues/leagues';
import { DATA_DIR, IS_VOLLEYBALL, SPORT_ID, SPORT_SEASON } from '../../catalog/sports/current';
import { BVAL_SEASON_SHEETS, bvalSheetUrls } from '../sources/bval-sheet';
import { HttpClient } from '../sources/http';
import { buildBvalSheetHistory, type BvalSheetSport } from './bval-sheet';
import { buildLeagueDocumentsHistory, readLeagueTranscription } from './league-documents';
import { buildScvalDocumentsHistory, transcriptionPath, type Transcription } from './scval-documents';

export interface OtherSportHistoryOptions {
  from: string | null;
  bvalFrom: string | null;
  /** The day BVAL's sheet was read. */
  retrievedOn: string;
  log: (line: string) => void;
}

/** The sport as a sentence says it: "girls soccer". */
const SPORT_WORDS = `${SPORT_SEASON.gender} ${SPORT_SEASON.sport.noun}`;

/** The day this site added a league to the build. */
const addedOn = (winter: string) => (IS_VOLLEYBALL ? 'December 13, 2026' : winter);

function sccalNoStandings() {
  return {
    status: 'unavailable' as const,
    league: getLeague('sccal').name,
    checkedOn: IS_VOLLEYBALL ? '2026-12-13' : '2026-11-21',
    reason: `We found no official 2025-26 final standings for SCCAL ${SPORT_WORDS}: sccal.org keeps no standings page or archive. This site added SCCAL ${SPORT_WORDS} on ${addedOn('November 21, 2026')}. We do not show standings or awards from third-party sources.`,
    checked: ['https://sccal.org/ (the league’s site: its menu links schedules, by-laws and policies, and no standings)'],
  };
}

function pcalNoStandings() {
  return {
    status: 'unavailable' as const,
    league: getLeague('pcal').name,
    checkedOn: '2026-11-25',
    reason: `We found no official 2025-26 final standings for PCAL ${SPORT_WORDS}: pcalathletics.org’s History pages name each season’s division title holders, the last for 2024-25, and publish no standings. This site added PCAL ${SPORT_WORDS} on ${addedOn('November 25, 2026')}. We do not show standings or awards from third-party sources.`,
    checked: [
      'https://pcalathletics.org/history/ (the league’s History pages: division title holders by season, through 2024-25, and no standings)',
      `https://pcalathletics.org/${SPORT_WORDS.replace(' ', '-')}/ (this season’s schedules only)`,
    ],
  };
}

function psalNoStandings() {
  return {
    status: 'unavailable' as const,
    league: getLeague('psal').name,
    checkedOn: '2026-11-25',
    reason: `We found no official 2025-26 final standings for PSAL ${SPORT_WORDS}: the league’s site keeps no standings and names MaxPreps as its official site for schedules and stats. This site added PSAL ${SPORT_WORDS} on ${addedOn('November 25, 2026')}. We do not show standings or awards from third-party sources.`,
    checked: [
      'https://sites.google.com/almaheights.org/psal (the league’s site: members, schedules, governance and honors, and no standings)',
      'https://sites.google.com/almaheights.org/psal/schedules (this season’s schedules, which name MaxPreps as the league’s official site)',
    ],
  };
}

/**
 * The CCS independents are this site's group, so no 2025-26 table of it was published. What MaxPreps had of its schools
 * that season is from their team-context (`lastYearStandingsData`): "Freelance" is its name for no league.
 */
function ccsIndependentsNoTable() {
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

/** pal.smcoe.org holds the PAL's volleyball standings and documents, and answered every request with 403. */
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

async function bvalEntry({ bvalFrom, retrievedOn, log }: OtherSportHistoryOptions): Promise<ReturnType<typeof buildBvalSheetHistory>> {
  if (!Object.hasOwn(BVAL_SEASON_SHEETS, SPORT_ID)) throw new Error(`build-history: the ${SPORT_ID} build has no BVAL standings sheet`);
  const sport = SPORT_ID as BvalSheetSport;
  let csv: string;
  if (bvalFrom) {
    csv = readFileSync(path.join(bvalFrom, 'standings-2025-26.csv'), 'utf8');
    log(`build-history: BVAL offline, from ${bvalFrom} (retrieved-on ${retrievedOn})`);
  } else {
    log('build-history: downloading the BVAL standings sheet');
    const http = new HttpClient({ onLog: (l) => log(`  ${l}`) });
    csv = (await http.text(bvalSheetUrls(BVAL_SEASON_SHEETS[sport]).csv, 'text/csv,*/*')).body;
  }
  return buildBvalSheetHistory({ sport, csv, retrievedOn });
}

export async function buildOtherSportHistory(opts: OtherSportHistoryOptions): Promise<{ history: Record<string, unknown>; problems: string[] }> {
  const transcription = JSON.parse(readFileSync(transcriptionPath(DATA_DIR), 'utf8')) as Transcription;
  const { season, sport } = transcription;
  const scval = await buildScvalDocumentsHistory({ from: opts.from, transcription, log: opts.log });
  const bval = await bvalEntry(opts);
  const problems = [...scval.problems, ...bval.problems];
  const documented = (leagueId: 'wcal' | 'wbal' | 'pal' | 'aaa') => {
    const league = buildLeagueDocumentsHistory(leagueId, readLeagueTranscription(DATA_DIR, leagueId), season);
    problems.push(...league.problems);
    return league.entry;
  };
  const leagues = {
    scval: scval.entry,
    bval: bval.entry,
    wcal: documented('wcal'),
    wbal: documented('wbal'),
    pal: IS_VOLLEYBALL ? palVolleyballUnread() : documented('pal'),
    sccal: sccalNoStandings(),
    pcal: pcalNoStandings(),
    psal: psalNoStandings(),
    aaa: documented('aaa'),
    independents: ccsIndependentsNoTable(),
  };
  return { history: { season, sport, leagues }, problems };
}
