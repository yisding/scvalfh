/**
 * Writes data/<sport>/official/bval-2026.json, the BVAL official fixtures of the build's sport (boys
 * basketball, girls soccer or girls volleyball: the name is from when both were winter sports), from the text
 * of the league's 2026-27 division schedules
 * (tests/fixtures/official/source/bval-<sport>-<gender>-<division>-2026.txt: `pandoc -t plain --wrap=none` of
 * each Google Doc's .docx download, byte for byte).
 *
 *   SCVAL_SPORT=basketball pnpm build-bval-winter-fixtures            write the file
 *   SCVAL_SPORT=soccer pnpm build-bval-winter-fixtures --check        exit 1 if the file differs
 *
 * The text's shape, its time notes and the parser are src/ingest/official/bval-winter-text.ts, which the cron also uses to
 * read a division's live document when BVAL revises it after the bundled copy.
 *
 * Deterministic and offline. Every division is checked with assertDoubleRoundRobin before anything is written.
 */

import { createHash } from 'node:crypto';
import { mkdirSync, readFileSync, writeFileSync } from 'node:fs';
import path from 'node:path';

import { getDivision } from '../../src/catalog/leagues/leagues';
import { BVAL_WINTER_GAME_TIMES, fixturesOf, parseDivisionText, parseGameTimes, type GameTimes } from '../../src/ingest/official/bval-winter-text';
import {
  OFFICIAL_BUNDLE_SCHEMA,
  bundleToFixtures,
  compareBundleFixtures,
  parseOfficialBundle,
  serializeBundle,
  type BundleFixture,
  type OfficialBundle,
} from '../../src/ingest/official/official-schema';
import { hasOfficialDocument } from '../../src/catalog/leagues/official-documents';
import { assertDoubleRoundRobin } from '../../src/ingest/official/validate';
import { IS_BASKETBALL, IS_VOLLEYBALL, SPORT_ID } from '../../src/catalog/sports/current';
import { officialSchedulePath, seasonStartYear } from '../../src/catalog/sports/all-seasons';
import type { DivisionId } from '../../src/model/ids';
import { runCliIfMain } from '../lib/cli';

const REPO = path.resolve(import.meta.dirname, '..', '..');
const SOURCE_DIR = path.join(REPO, 'tests', 'fixtures', 'official', 'source');

/** The day the winter documents were read and transcribed. */
export const TRANSCRIBED_ON = '2026-11-13';

export interface WinterSource {
  division: DivisionId;
  file: string;
  /** sha256 of the .docx itself (the division's `bundledSha256`), not of this text. */
  sha256: string;
}

interface WinterSport {
  out: string;
  /** The calendar year the sport's school year starts in: the documents print dates without one. */
  startYear: number;
  /** The day the documents were read, where it is not TRANSCRIBED_ON (volleyball: 2026-11-14; basketball: 2026-11-21; soccer: 2026-11-29). */
  transcribedOn?: string;
  /** The document's GAME TIMES line, 24h (src/ingest/official/bval-winter-text.ts BVAL_WINTER_GAME_TIMES). */
  defaults: GameTimes;
  sources: readonly WinterSource[];
}

export const WINTER: Readonly<Record<'basketball' | 'soccer' | 'volleyball', WinterSport>> = {
  basketball: {
    out: officialSchedulePath('basketball', 'bval'),
    startYear: seasonStartYear('basketball'),
    // All four documents were read again on 2026-11-21, when West Valley's revision of 11/16/26 was transcribed.
    transcribedOn: '2026-11-21',
    defaults: BVAL_WINTER_GAME_TIMES.basketball,
    sources: [
      { division: 'mt-hamilton', file: 'bval-basketball-boys-mt-hamilton-2026.txt', sha256: '6c24b33883200a28ac55acdd0a758ec0ee0eed07d0db80e8b18f918683629b26' },
      { division: 'santa-teresa', file: 'bval-basketball-boys-santa-teresa-2026.txt', sha256: '9c9afaa021a3fea7002d09fe73a3cd5cd1f62e2dae038ee92cd73011e2260506' },
      { division: 'almaden-valley', file: 'bval-basketball-boys-almaden-valley-2026.txt', sha256: '16c96915204856d9f27705ca50b3486dd29528e749e0f22c190ffb83004131df' },
      { division: 'west-valley', file: 'bval-basketball-boys-west-valley-2026.txt', sha256: 'e15451db7e3957b7459935c6ed3abf817d2e93639f7c894857c21b1f63259174' },
    ],
  },
  soccer: {
    out: officialSchedulePath('soccer', 'bval'),
    startYear: seasonStartYear('soccer'),
    // All three documents were read again on 2026-11-29, when Mt. Hamilton's re-issued 10/27/26 schedule was transcribed.
    transcribedOn: '2026-11-29',
    defaults: BVAL_WINTER_GAME_TIMES.soccer,
    sources: [
      { division: 'mt-hamilton', file: 'bval-soccer-girls-mt-hamilton-2026.txt', sha256: 'b43a7eb96c5112630c592e5ae738a4988a3257567d41cfa765492b661207dada' },
      { division: 'santa-teresa', file: 'bval-soccer-girls-santa-teresa-2026.txt', sha256: '270d47692b8eb72215c8a327fa66d8f23c684c79c0aec83cc69fcf4e4971b9ca' },
      { division: 'west-valley', file: 'bval-soccer-girls-west-valley-2026.txt', sha256: '4f0c1c3fd4ef2a4117e680d1e9d0eef7de69db4ef6adb6dae5709a9244ea0849' },
    ],
  },
  volleyball: {
    out: officialSchedulePath('volleyball', 'bval'),
    startYear: seasonStartYear('volleyball'),
    transcribedOn: '2026-11-14',
    defaults: BVAL_WINTER_GAME_TIMES.volleyball,
    sources: [
      { division: 'mt-hamilton', file: 'bval-volleyball-girls-mt-hamilton-2026.txt', sha256: '4a01f0a2318b3c2a29d4838840aca19478c4e0ce9a58d1bda60be3abe6a1a8ba' },
      { division: 'santa-teresa', file: 'bval-volleyball-girls-santa-teresa-2026.txt', sha256: '44b92c7022e6d0585c597add6c997d6e1483a174d2231ad10641745db4ba4d41' },
      { division: 'almaden-valley', file: 'bval-volleyball-girls-almaden-valley-2026.txt', sha256: 'ab42b90af4cc51e2c57b29da3886c59a7de27901a848a98f16bd3554f458300e' },
      { division: 'west-valley', file: 'bval-volleyball-girls-west-valley-2026.txt', sha256: '94baad9cd57b8e6774b306de4eeab92cf28d9c32cc9046f12105dbf0e0bfa2cc' },
    ],
  },
};

function sportOfBuild(): WinterSport {
  if (IS_BASKETBALL) return WINTER.basketball;
  if (IS_VOLLEYBALL) return WINTER.volleyball;
  if (SPORT_ID === 'soccer') return WINTER.soccer;
  throw new Error('build-bval-winter-fixtures: run with SCVAL_SPORT=basketball, SCVAL_SPORT=soccer or SCVAL_SPORT=volleyball');
}

export function buildBundle(
  sport: WinterSport = sportOfBuild(),
  readSource: (file: string) => string = (f) => readFileSync(path.join(SOURCE_DIR, f), 'utf8'),
): OfficialBundle {
  const fixtures: BundleFixture[] = [];
  const documents: OfficialBundle['documents'] = [];
  for (const src of sport.sources) {
    const config = getDivision(src.division);
    if (!hasOfficialDocument(config)) throw new Error(`${src.division} has no official document`);
    const text = readSource(src.file);
    const parsed = parseDivisionText(src.division, text, sport.startYear);
    const times = parseGameTimes(text);
    if (times.varsity !== sport.defaults.varsity || times.jv !== sport.defaults.jv) {
      throw new Error(`${src.division}: GAME TIMES says varsity ${times.varsity}, JV ${times.jv}; the build's are ${sport.defaults.varsity}, ${sport.defaults.jv}`);
    }
    if (config.official.bundledSha256 !== src.sha256) throw new Error(`${src.division}: bundledSha256 is not the document's`);
    if (config.official.revisedOn !== parsed.revisedOn) {
      throw new Error(`${src.division}: revisedOn is ${config.official.revisedOn}, the document says ${parsed.revisedOn}`);
    }
    documents.push({
      division: src.division,
      url: config.official.revisionCheckUrl ?? config.official.scheduleUrl,
      sha256: src.sha256,
      revisionMarker: parsed.revisedOn === null ? null : `Revised ${parsed.revisedOn}`,
    });
    fixtures.push(...fixturesOf(sport.defaults, parsed));
  }
  const bundle: OfficialBundle = {
    schema: OFFICIAL_BUNDLE_SCHEMA,
    league: 'bval',
    source: 'bval-docx',
    transcribedOn: sport.transcribedOn ?? TRANSCRIBED_ON,
    documents,
    fixtures: fixtures.sort(compareBundleFixtures),
    events: [],
  };
  const parsed = parseOfficialBundle(bundle, 'bval');
  const rows = bundleToFixtures(parsed);
  for (const src of sport.sources) assertDoubleRoundRobin(rows.filter((f) => f.division === src.division), src.division);
  return parsed;
}

export async function main(argv: readonly string[] = process.argv.slice(2)): Promise<number> {
  let sport: WinterSport;
  try {
    sport = sportOfBuild();
  } catch (e) {
    console.error((e as Error).message);
    return 1;
  }
  const out = path.join(REPO, sport.out);
  const text = serializeBundle(buildBundle(sport));
  const sha = createHash('sha256').update(text).digest('hex').slice(0, 12);
  if (argv.includes('--check')) {
    let current: string | null = null;
    try {
      current = readFileSync(out, 'utf8');
    } catch {
      current = null;
    }
    if (current !== text) {
      console.error(`${sport.out} differs from the transcription (${sha}); run pnpm build-bval-winter-fixtures`);
      return 1;
    }
    console.log(`${sport.out} is up to date (${sha})`);
    return 0;
  }
  mkdirSync(path.dirname(out), { recursive: true });
  writeFileSync(out, text);
  console.log(`wrote ${sport.out} (${sha})`);
  return 0;
}

runCliIfMain(import.meta.url, main);
