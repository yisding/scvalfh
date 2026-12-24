/**
 * The BVAL's division schedules for boys basketball, girls soccer and girls volleyball → their bundled fixtures
 * (data/<sport>/official/bval-2026.json). They are Google Docs of one shape, which src/ingest/official/bval-winter-text.ts
 * reads; the cron reads a division's live document with the same parser when the BVAL revises it.
 *
 * Every division of a sport is read again when one of them is revised, so a sport has one `transcribedOn`.
 */

import { seasonStartYear } from '../../../catalog/sports/all-seasons';
import { BVAL_WINTER_GAME_TIMES, fixturesOf, parseDivisionText, parseGameTimes, type BvalWinterSport } from '../bval-winter-text';
import type { OfficialBundle } from '../official-schema';
import { transcribeBundle } from './bundle';
import { readSourceText, type SourceDocument } from './source-texts';

interface SportSchedules {
  transcribedOn: string;
  documents: readonly SourceDocument[];
}

const SCHEDULES: Readonly<Record<BvalWinterSport, SportSchedules>> = {
  basketball: {
    // West Valley's revision of 11/16/26.
    transcribedOn: '2026-11-21',
    documents: [
      { division: 'mt-hamilton', file: 'bval-basketball-boys-mt-hamilton-2026.txt', sha256: '6c24b33883200a28ac55acdd0a758ec0ee0eed07d0db80e8b18f918683629b26' },
      { division: 'santa-teresa', file: 'bval-basketball-boys-santa-teresa-2026.txt', sha256: '9c9afaa021a3fea7002d09fe73a3cd5cd1f62e2dae038ee92cd73011e2260506' },
      { division: 'almaden-valley', file: 'bval-basketball-boys-almaden-valley-2026.txt', sha256: '16c96915204856d9f27705ca50b3486dd29528e749e0f22c190ffb83004131df' },
      { division: 'west-valley', file: 'bval-basketball-boys-west-valley-2026.txt', sha256: 'e15451db7e3957b7459935c6ed3abf817d2e93639f7c894857c21b1f63259174' },
    ],
  },
  soccer: {
    // Mt. Hamilton's re-issued schedule of 10/27/26.
    transcribedOn: '2026-11-29',
    documents: [
      { division: 'mt-hamilton', file: 'bval-soccer-girls-mt-hamilton-2026.txt', sha256: 'b43a7eb96c5112630c592e5ae738a4988a3257567d41cfa765492b661207dada' },
      { division: 'santa-teresa', file: 'bval-soccer-girls-santa-teresa-2026.txt', sha256: '270d47692b8eb72215c8a327fa66d8f23c684c79c0aec83cc69fcf4e4971b9ca' },
      { division: 'west-valley', file: 'bval-soccer-girls-west-valley-2026.txt', sha256: '4f0c1c3fd4ef2a4117e680d1e9d0eef7de69db4ef6adb6dae5709a9244ea0849' },
    ],
  },
  volleyball: {
    transcribedOn: '2026-11-14',
    documents: [
      { division: 'mt-hamilton', file: 'bval-volleyball-girls-mt-hamilton-2026.txt', sha256: '4a01f0a2318b3c2a29d4838840aca19478c4e0ce9a58d1bda60be3abe6a1a8ba' },
      { division: 'santa-teresa', file: 'bval-volleyball-girls-santa-teresa-2026.txt', sha256: '44b92c7022e6d0585c597add6c997d6e1483a174d2231ad10641745db4ba4d41' },
      { division: 'almaden-valley', file: 'bval-volleyball-girls-almaden-valley-2026.txt', sha256: 'ab42b90af4cc51e2c57b29da3886c59a7de27901a848a98f16bd3554f458300e' },
      { division: 'west-valley', file: 'bval-volleyball-girls-west-valley-2026.txt', sha256: '94baad9cd57b8e6774b306de4eeab92cf28d9c32cc9046f12105dbf0e0bfa2cc' },
    ],
  },
};

export function buildBundle(sport: BvalWinterSport, readSource = readSourceText): OfficialBundle {
  const { transcribedOn, documents } = SCHEDULES[sport];
  const defaults = BVAL_WINTER_GAME_TIMES[sport];
  return transcribeBundle(
    {
      league: 'bval',
      source: 'bval-docx',
      transcribedOn,
      documents,
      documentUrl: 'revision-check',
      checksConfiguredHash: true,
      read({ division }, text, official) {
        const parsed = parseDivisionText(division, text, seasonStartYear(sport));
        const times = parseGameTimes(text);
        if (times.varsity !== defaults.varsity || times.jv !== defaults.jv) {
          throw new Error(`${division}: GAME TIMES says varsity ${times.varsity}, JV ${times.jv}; the build's are ${defaults.varsity}, ${defaults.jv}`);
        }
        if (official.revisedOn !== parsed.revisedOn) {
          throw new Error(`${division}: revisedOn is ${official.revisedOn}, the document says ${parsed.revisedOn}`);
        }
        return { fixtures: fixturesOf(defaults, parsed), revisedOn: parsed.revisedOn };
      },
    },
    readSource,
  );
}
