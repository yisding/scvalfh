/**
 * src/ingest/sources/sblive/requests.ts: the addresses and the options every si.com read uses.
 */

import { describe, expect, it } from 'vitest';

import { LEAGUES } from '../../../../src/catalog/leagues/leagues';
import { SBLIVE_HTTP_OPTIONS, SBLIVE_LEAGUE_SLUGS, sbliveScoresUrl, sbliveTeamGamesUrl } from '../../../../src/ingest/sources/sblive/requests';
import { sbliveIdFromWebPath } from '../../../../src/ingest/sources/sblive/identity';
import { CHROME_USER_AGENT } from '../../../../src/ingest/sources/http';

describe('sblive: the live HTTP options', () => {
  it('exports SBLIVE_HTTP_OPTIONS with the Chrome UA si.com requires and its own serial spacing', () => {
    expect(SBLIVE_HTTP_OPTIONS.userAgent).toBe(CHROME_USER_AGENT);
    expect(SBLIVE_HTTP_OPTIONS.concurrency).toBe(1);
    expect(SBLIVE_HTTP_OPTIONS.spacingMs).toBeGreaterThanOrEqual(500);
  });

  it('takes the league standings slugs from config (harvest only)', () => {
    expect(SBLIVE_LEAGUE_SLUGS).toEqual(LEAGUES.flatMap((l) => l.sblive.leagueSlugs));
    expect(SBLIVE_LEAGUE_SLUGS).toContain('4242-santa-clara-valley-de-anza');
    expect(SBLIVE_LEAGUE_SLUGS).toContain('4190-eastern-athletic');
  });
});

describe('sblive: urls', () => {
  it('builds the verified si.com forms, never scorebooklive.com', () => {
    expect(sbliveTeamGamesUrl('458850-los-altos-eagles')).toBe(
      'https://www.si.com/high-school/stats/california/field-hockey/teams/458850-los-altos-eagles/games',
    );
    expect(sbliveScoresUrl('2026-09-23')).toBe(
      'https://www.si.com/high-school/stats/california/field-hockey/scores?date=2026-09-23',
    );
  });

  it('pulls the numeric SBLive id out of a web path', () => {
    expect(sbliveIdFromWebPath('/california/field-hockey/teams/458850-los-altos-eagles')).toBe('458850');
    expect(sbliveIdFromWebPath('/field-hockey/teams/485424-tba')).toBe('485424');
    expect(sbliveIdFromWebPath(null)).toBeNull();
    expect(sbliveIdFromWebPath('/california/field-hockey/games/6528121-x')).toBeNull();
  });
});
