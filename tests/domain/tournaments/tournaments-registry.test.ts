/**
 * The tournament registry (src/domain/tournaments/editions.ts, DESIGN §57.1): every event key, announced id, calendar id and
 * archive id names exactly one edition, and back; no two editions share an address; an edition's own static
 * segments, its division slugs and the NITQ sites' slugs never collide; and the event registries' bases are the
 * registry's addresses.
 */

import { describe, expect, it } from 'vitest';

import { FESTIVAL_EVENTS } from '../../../src/domain/tournaments/live-events';
import { festivalDivisionSlugs, festivalInfo, nitqSites } from '../../../src/store/tournaments/live-event-files';
import { NITQ_SEASON } from '../../../src/domain/tournaments/nitq-season';
import { UPCOMING_EVENTS, UPCOMING_EVENT_IDS } from '../../../src/domain/tournaments/upcoming-events';
import { getPastEditions } from '../../../src/store/tournaments/past-results';
import { NITQ_SINGLE_SITE_SEGMENTS } from '../../../src/domain/tournaments/redirects';
import {
  EDITION_STATIC_SEGMENTS,
  TOURNAMENTS_PATH,
  TOURNAMENT_EDITIONS,
  TOURNAMENT_SERIES,
  editionByParams,
  editionOfArchiveId,
  editionOfCalendarId,
  editionOfFestivalKey,
  editionOfShortPath,
  editionOfUpcoming,
  editionPath,
  nitqSeasonEdition,
  seriesEditions,
  tournamentSeries,
} from '../../../src/domain/tournaments/editions';
import { builtEditions, festivalKeyOfParams, liveEditions, registryEditions } from '../../../src/store/tournaments/tournaments';

const FESTIVAL_KEYS = ['festival', 'shootingstar', 'winterescape', ...NITQ_SEASON.sites.map((s) => `nitq/${s.slug}`)];
const dupes = (xs: readonly string[]) => xs.filter((x, i) => xs.indexOf(x) !== i);

describe('the registry’s shape', () => {
  it('lists each series once, and each edition under a series it lists', () => {
    expect(dupes(TOURNAMENT_SERIES.map((s) => s.slug))).toEqual([]);
    for (const e of TOURNAMENT_EDITIONS) expect(tournamentSeries(e.series), e.path).toBeDefined();
    for (const s of TOURNAMENT_SERIES) expect(seriesEditions(s.slug).length, s.slug).toBeGreaterThan(0);
  });

  it('gives each edition its own address, /tournaments/<series>/<edition>, and finds it again from the params', () => {
    expect(dupes(TOURNAMENT_EDITIONS.map((e) => e.path))).toEqual([]);
    for (const e of TOURNAMENT_EDITIONS) {
      expect(e.path).toBe(editionPath(e.series, e.edition));
      expect(e.path.startsWith(`${TOURNAMENTS_PATH}/`)).toBe(true);
      expect(editionByParams(e.series, e.edition)).toBe(e);
    }
    expect(editionByParams('festival', 'nope')).toBeUndefined();
    expect(editionByParams('toString', '2026')).toBeUndefined();
  });

  it('has the addresses the spec names', () => {
    expect(TOURNAMENT_EDITIONS.map((e) => e.path)).toEqual(
      expect.arrayContaining([
        '/tournaments/festival/2026',
        '/tournaments/shootingstar/2026',
        '/tournaments/winter-escape/2027',
        '/tournaments/sunshine-showcase/2027',
        '/tournaments/nitq/2026-27',
        '/tournaments/nitq-brighton/2027',
      ]),
    );
    expect(TOURNAMENT_EDITIONS).toHaveLength(5 + NITQ_SEASON.sites.length);
  });

  it('keeps series and edition slugs to lowercase URL words', () => {
    for (const e of TOURNAMENT_EDITIONS) {
      expect(e.series).toMatch(/^[a-z0-9]+(-[a-z0-9]+)*$/);
      expect(e.edition).toMatch(/^\d{4}(-\d{2})?$/);
    }
  });

  it('gives a series at most one short address, and no two editions the same one', () => {
    const short = TOURNAMENT_EDITIONS.flatMap((e) => (e.shortPath ? [e.shortPath] : []));
    expect(dupes(short)).toEqual([]);
    for (const s of TOURNAMENT_SERIES) expect(seriesEditions(s.slug).filter((e) => e.shortPath).length, s.slug).toBeLessThanOrEqual(1);
    for (const p of short) {
      expect(p.startsWith(TOURNAMENTS_PATH)).toBe(false);
      expect(editionOfShortPath(p)?.shortPath).toBe(p);
    }
  });

  it('nests each NITQ site under the season, and nothing else', () => {
    const season = nitqSeasonEdition();
    expect(season.kind).toBe('season');
    for (const e of TOURNAMENT_EDITIONS) {
      const isSite = e.festivalKey?.startsWith('nitq/') ?? false;
      expect(e.parentPath, e.path).toBe(isSite ? season.path : null);
      if (isSite) expect(tournamentSeries(e.series)?.parent).toBe('nitq');
    }
  });
});

describe('each key to one address and back', () => {
  it('every live-family event key', () => {
    const paths = FESTIVAL_KEYS.map((k) => editionOfFestivalKey(k).path);
    expect(dupes(paths)).toEqual([]);
    for (const k of FESTIVAL_KEYS) {
      const e = editionOfFestivalKey(k);
      expect(TOURNAMENT_EDITIONS.filter((x) => x.festivalKey === k)).toEqual([e]);
      expect(e.state).toBe('live');
      expect(e.kind).toBe('event');
    }
    expect(() => editionOfFestivalKey('nope')).toThrow();
  });

  it('every built live edition’s params give back its key', () => {
    for (const e of liveEditions()) expect(festivalKeyOfParams(e.series, e.edition)).toBe(e.festivalKey);
  });

  it('every announced event id', () => {
    for (const id of UPCOMING_EVENT_IDS) {
      const e = editionOfUpcoming(id);
      expect(TOURNAMENT_EDITIONS.filter((x) => x.upcomingId === id)).toEqual([e]);
      expect(e.state).toBe('announced');
    }
  });

  it('every calendar id and archive id names at most one edition', () => {
    const cal = TOURNAMENT_EDITIONS.flatMap((e) => (e.calendarId ? [e.calendarId] : []));
    expect(dupes(cal)).toEqual([]);
    for (const id of cal) expect(editionOfCalendarId(id)?.calendarId).toBe(id);
    expect(dupes(TOURNAMENT_EDITIONS.map((e) => e.archiveId))).toEqual([]);
    for (const e of TOURNAMENT_EDITIONS) expect(editionOfArchiveId(e.archiveId)).toBe(e);
  });

  it('the festival’s archive id is the archive files’ series, national-hockey-festival', () => {
    expect(editionOfFestivalKey('festival').archiveId).toBe('national-hockey-festival-2026');
    // Each archived edition of a series the registry has is filed under the registry's archive series.
    const archiveSeries = new Set(TOURNAMENT_SERIES.map((s) => s.archiveSeries));
    const archived = getPastEditions().filter((p) => archiveSeries.has(p.id.replace(/-\d{4}(-\d{2})?$/, '')));
    expect(archived.map((p) => p.id)).toEqual(
      expect.arrayContaining(['national-hockey-festival-2025', 'shootingstar-2025', 'winter-escape-2026', 'sunshine-showcase-2026']),
    );
  });
});

describe('the event registries take their bases from the tournament registry', () => {
  it('src/domain/tournaments/live-events.ts', () => {
    expect(FESTIVAL_EVENTS.festival.base).toBe(editionOfFestivalKey('festival').path);
    expect(FESTIVAL_EVENTS.shootingstar.base).toBe(editionOfFestivalKey('shootingstar').path);
    expect(FESTIVAL_EVENTS.winterescape.base).toBe(editionOfFestivalKey('winterescape').path);
    expect(FESTIVAL_EVENTS.nitq.base).toBe(nitqSeasonEdition().path);
  });

  it('each NITQ site’s base', () => {
    for (const s of nitqSites()) expect(festivalInfo(s.key).base, s.key).toBe(editionOfFestivalKey(s.key).path);
  });

  it('src/domain/tournaments/upcoming-events.ts', () => {
    for (const id of UPCOMING_EVENT_IDS) expect(UPCOMING_EVENTS[id].base).toBe(editionOfUpcoming(id).path);
  });
});

describe('no route collisions', () => {
  it('no live edition has a division slug that is one of an edition’s static segments', () => {
    for (const e of liveEditions()) {
      for (const slug of festivalDivisionSlugs(e.festivalKey)) expect(EDITION_STATIC_SEGMENTS as readonly string[], `${e.path}/${slug}`).not.toContain(slug);
    }
  });

  it('no NITQ site slug is one of the single-site addresses the old /nitq rules take', () => {
    for (const s of NITQ_SEASON.sites) expect(NITQ_SINGLE_SITE_SEGMENTS, s.slug).not.toContain(s.slug);
  });

  it('every built edition is one of the registry’s or an archived one (tests/store/tournaments/tournaments-archive.test.ts)', () => {
    for (const e of builtEditions()) {
      if (e.state === 'archive') continue;
      expect(TOURNAMENT_EDITIONS).toContain(e);
    }
    for (const e of registryEditions()) expect(TOURNAMENT_EDITIONS).toContain(e);
  });
});

describe('the archive’s link to this year’s page (DESIGN §57.4; the other way, through the series, §58.4)', () => {
  it('every past edition’s next.href is a series’ short address the registry knows, or none', () => {
    for (const p of getPastEditions()) {
      const href = p.next?.href ?? null;
      if (href === null) continue;
      expect(editionOfShortPath(href), `${p.id}: ${href}`).toBeDefined();
    }
  });
});
