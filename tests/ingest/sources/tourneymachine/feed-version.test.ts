/**
 * src/ingest/sources/tourneymachine/{requests,feed-version}.ts: the feed's addresses, and whether a cached copy is new enough.
 */

import { readFileSync } from 'node:fs';
import path from 'node:path';
import { describe, expect, it } from 'vitest';

import { FESTIVAL_TIME_ZONE } from '../../../../src/ingest/sources/tourneymachine/feed-event';
import { FEED_CLOCK_MARGIN_MS, feedIsCurrent, parseLastUpdated, versionInstant } from '../../../../src/ingest/sources/tourneymachine/feed-version';
import {
  FESTIVAL_INFO_URL,
  FESTIVAL_TOURNAMENT_ID,
  lastUpdatedUrl,
  tmTournamentPageUrl,
  tournamentResultsUrl,
} from '../../../../src/ingest/sources/tourneymachine/requests';
import { REPO } from '../../../support/helpers';

const FIXTURES = path.join(REPO, 'tests', 'fixtures', 'tourneymachine');

const LAST_UPDATED_BODY = readFileSync(path.join(FIXTURES, 'last-updated-2026-11-26T1535Z.json'), 'utf8');
/** The live value: TourneyMachine prints a narrow no-break space (U+202F) before PM. */
const VERSION_1535 = 'v6_11/26/2026 3:26:47 PM';

const VERSION_1518 = 'v6_11/26/2026 3:13:00 PM';

describe('tourneymachine: endpoints and the version stamp', () => {
  it('builds the whole-feed, version and public results URLs for the festival', () => {
    expect(FESTIVAL_TOURNAMENT_ID).toBe('h20260601141424398b290c0851f3e4c');
    expect(tournamentResultsUrl(FESTIVAL_TOURNAMENT_ID)).toBe(
      'https://tourneymachine.com/Public/Service/JSON/TournamentResults.aspx?IDTournament=h20260601141424398b290c0851f3e4c&nofile=true',
    );
    expect(lastUpdatedUrl(FESTIVAL_TOURNAMENT_ID)).toBe(
      'https://tourneymachine.com/Public/Service/JSON/TournamentResultsLastUpdated.aspx?IDTournament=h20260601141424398b290c0851f3e4c',
    );
    expect(tmTournamentPageUrl(FESTIVAL_TOURNAMENT_ID)).toBe(
      'https://tourneymachine.com/Public/Results/Tournament.aspx?IDTournament=h20260601141424398b290c0851f3e4c',
    );
    expect(FESTIVAL_INFO_URL).toBe('https://www.usafieldhockey.com/events/2026/november/26/festival');
    expect(FESTIVAL_TIME_ZONE).toBe('America/New_York');
  });

  it('reads the version as an opaque string, escaped slashes and narrow no-break space included', () => {
    expect(LAST_UPDATED_BODY).toContain('\\/');
    expect(parseLastUpdated(LAST_UPDATED_BODY)).toBe(VERSION_1535);
    expect(() => parseLastUpdated('""')).toThrow();
    expect(() => parseLastUpdated('<html>')).toThrow();
  });

  it('reads the version’s clock as UTC, whatever space sits before AM or PM', () => {
    expect(versionInstant(VERSION_1535)).toBe(Date.UTC(2026, 10, 26, 15, 26, 47));
    expect(versionInstant('v6_11/26/2026 3:26:47 PM')).toBe(Date.UTC(2026, 10, 26, 15, 26, 47));
    expect(versionInstant('v6_11/27/2026 12:05:00 AM')).toBe(Date.UTC(2026, 10, 27, 0, 5, 0));
    expect(versionInstant('v6_11/27/2026 12:05:00 PM')).toBe(Date.UTC(2026, 10, 27, 12, 5, 0));
    expect(versionInstant('v7_something else')).toBeNull();
  });

  it('calls a whole-feed read current only when its Last-Modified is more than the margin after the version', () => {
    // The cached copy seen on 2026-11-26 (served at age 82): made 15:17:21, after the 3:13:00 PM version but
    // before 3:26:47 PM.
    const cached = 'Thu, 26 Nov 2026 15:17:21 GMT';
    expect(feedIsCurrent(cached, VERSION_1518)).toBe(true);
    expect(feedIsCurrent(cached, VERSION_1535)).toBe(false);
    // Both stamps are cut to the second: a copy stamped the version's own second may have been made just before
    // the score went in, and one within the clocks' margin may be too. Stale, so the next run reads again.
    expect(FEED_CLOCK_MARGIN_MS).toBe(2_000);
    expect(feedIsCurrent('Thu, 26 Nov 2026 15:26:47 GMT', VERSION_1535)).toBe(false);
    expect(feedIsCurrent('Thu, 26 Nov 2026 15:26:49 GMT', VERSION_1535)).toBe(false);
    expect(feedIsCurrent('Thu, 26 Nov 2026 15:26:50 GMT', VERSION_1535)).toBe(true);
    // Unknowable counts as current: no header, an unparseable one, a version of another shape.
    expect(feedIsCurrent(null, VERSION_1535)).toBe(true);
    expect(feedIsCurrent('yesterday', VERSION_1535)).toBe(true);
    expect(feedIsCurrent(cached, 'v7_opaque')).toBe(true);
  });
});
