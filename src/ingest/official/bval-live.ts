/**
 * A BVAL division's live schedule document, read by the cron (src/ingest/pipeline/steps/official-step.ts) when the document's
 * sha256 is no longer our bundled copy's: BVAL revised it, and the revision is what the league plays, so its
 * fixtures replace the bundled ones for that division this run.
 *
 * Every BVAL schedule is a Google Doc (a .docx in Drive) whose `scheduleUrl` is its `/edit` link; Google serves its
 * plain text at `/export?format=txt`, the same lines `pandoc -t plain` gives of the .docx download (read
 * 2026-12-05 on West Valley boys basketball: identical but for runs of spaces, which the parsers trim). The text is
 * parsed by the build's own transcription parser (field hockey: src/ingest/official/bval-text.ts; the winter sports:
 * src/ingest/official/bval-winter-text.ts), so a document only reads live when it reads as the bundled copy did: anything
 * new (a team of another division, a time note no one has read) throws, and the cron keeps the bundled copy. A game
 * with no time note starts at the times of the document's OWN `GAME TIMES` line (parseGameTimes), never the bundled
 * copy's, so a revised header is applied too.
 */

import { SPORT_ID, type SportId } from '../../catalog/sports/current';
import { seasonStartYear } from '../../catalog/sports/all-seasons';
import type { DivisionId, LeagueId } from '../../model/ids';
import type { OfficialFixture } from '../../model/game';
import { BVAL_DEFAULT_VARSITY, parseBvalScheduleText } from './bval-text';
import { fixturesOf, parseDivisionText, parseGameTimes } from './bval-winter-text';
import { OFFICIAL_BUNDLE_SCHEMA, bundleToFixtures, type BundleFixture } from './official-schema';
import { assertDoubleRoundRobin } from './validate';

const DOC_EDIT_RE = /^(https:\/\/docs\.google\.com\/document\/d\/[\w-]+)\/edit\b/;

/** The plain-text export of a Google Doc's `/edit` link, or null for any other URL. */
export function googleDocTextUrl(scheduleUrl: string): string | null {
  const m = DOC_EDIT_RE.exec(scheduleUrl);
  return m ? `${m[1]}/export?format=txt` : null;
}

/** The bundle fixtures of one division's schedule text, by the build's parser. Throws when it does not read. */
function bundleFixturesOf(division: DivisionId, text: string, sport: SportId): BundleFixture[] {
  const times = parseGameTimes(text);
  if (sport === 'field-hockey') {
    // Its parser starts every game without an override at BVAL_DEFAULT_VARSITY: a header that says otherwise is new.
    if (times.varsity !== BVAL_DEFAULT_VARSITY) throw new Error(`GAME TIMES gives varsity ${times.varsity}, not ${BVAL_DEFAULT_VARSITY}`);
    return parseBvalScheduleText(text, division).fixtures.map((f): BundleFixture => {
      const { timeOverride, ...fixture } = f;
      void timeOverride;
      return fixture;
    });
  }
  if (sport === 'basketball' || sport === 'soccer' || sport === 'volleyball') {
    return fixturesOf(times, parseDivisionText(division, text, seasonStartYear(sport)));
  }
  throw new Error(`no BVAL schedule parser for ${sport}`);
}

/**
 * One division's live schedule text → its official fixtures, checked as the bundled copy is (every side a team of
 * this division, a double round robin). Throws with the reason when it does not read.
 */
export function readLiveBvalSchedule(division: DivisionId, text: string, sport: SportId = SPORT_ID): OfficialFixture[] {
  const normalized = text.replace(/^﻿/, '').replace(/\r\n?/g, '\n');
  const fixtures = bundleFixturesOf(division, normalized, sport);
  if (fixtures.length === 0) throw new Error('the document holds no games');
  const league: LeagueId = 'bval';
  const rows = bundleToFixtures({
    schema: OFFICIAL_BUNDLE_SCHEMA,
    league,
    source: 'bval-docx',
    transcribedOn: '',
    documents: [],
    fixtures,
    events: [],
  });
  assertDoubleRoundRobin(rows, division);
  return rows;
}
