/**
 * The archive's side of the tournaments family (src/store/tournaments/archive.ts, DESIGN §58): every file of
 * data/field-hockey/past-results and ranking-results is one edition at /tournaments/<series>/<edition> and back, no
 * two editions share an address, a registry edition at the same address wins, no archived division takes a static
 * segment's slug, and each archive series has a name that reads well.
 */

import { describe, expect, it } from 'vitest';

import { getPastEditions, readPastEditions } from '../../../src/store/tournaments/past-results';
import { getRankingEditions, readRankingEditions } from '../../../src/store/tournaments/ranking-results';
import type { PastEdition } from '../../../src/domain/tournaments/past-results-schema';
import {
  archiveDivisionParams,
  archiveEditionAt,
  archiveEditionOfId,
  archiveEditions,
} from '../../../src/store/tournaments/archive';
import {
  archiveEditionLabel,
  archiveEditionsOf,
  archiveSeriesOf,
  seriesNameOf,
} from '../../../src/domain/tournaments/archive-editions';
import { EDITION_STATIC_SEGMENTS, TOURNAMENT_EDITIONS, archiveAddress, editionByParams, editionOfFestivalKey } from '../../../src/domain/tournaments/editions';
import { builtEdition, builtEditions, builtSeries, editionHasPages, lastArchiveEdition, registryEditions } from '../../../src/store/tournaments/tournaments';
import { REPO } from '../../support/helpers';

const past = getPastEditions();
const ranking = getRankingEditions();
const files = [...past, ...ranking];
const dupes = (xs: readonly string[]) => xs.filter((x, i) => xs.indexOf(x) !== i);

/** The ranking files that are this season's NITQ sites, which have live pages of their own (DESIGN §58.1). */
const LIVE_OVERLAP = ['nitq-brighton-2027', 'nitq-collegeville-2027', 'nitq-downingtown-2027', 'nitq-ithaca-2027'];

describe('every file is one edition at one address, and back', () => {
  it('reads 16 past-results and 177 ranking-results files, the same the repository holds', () => {
    expect(past).toHaveLength(16);
    expect(ranking).toHaveLength(177);
    expect(readPastEditions(REPO).map((e) => e.id)).toEqual(past.map((e) => e.id));
    expect(readRankingEditions(REPO).map((e) => e.id)).toEqual(ranking.map((e) => e.id));
  });

  it('gives each file the address of its series and its id without the series', () => {
    expect(archiveAddress({ id: 'winter-escape-2026', series: 'winter-escape' }).path).toBe('/tournaments/winter-escape/2026');
    expect(archiveAddress({ id: 'rcc-region-3-u14-2026', series: 'rcc-region-3' })).toEqual({
      series: 'rcc-region-3',
      edition: 'u14-2026',
      path: '/tournaments/rcc-region-3/u14-2026',
    });
    expect(archiveAddress({ id: 'nitq-brighton-2026', series: 'nitq-brighton' }).path).toBe('/tournaments/nitq-brighton/2026');
    // The festival's archive series is its URL series' alias.
    expect(archiveAddress({ id: 'national-hockey-festival-2025', series: 'national-hockey-festival' }).path).toBe('/tournaments/festival/2025');
    expect(() => archiveAddress({ id: 'cal-cup-2026', series: 'stanford-6s' })).toThrow(/does not start with its series/);
    for (const f of files) {
      const at = archiveAddress(f);
      expect(at.edition, f.id).toMatch(/^[a-z0-9]+(-[a-z0-9]+)*$/);
      expect(at.series, f.id).toMatch(/^[a-z0-9]+(-[a-z0-9]+)*$/);
    }
  });

  it('every file but the live overlaps is an archive edition, found again by its params and its id', () => {
    const archive = archiveEditions();
    expect(archive.map((e) => e.archiveId).sort()).toEqual(files.map((f) => f.id).filter((id) => !LIVE_OVERLAP.includes(id)).sort());
    expect(archive).toHaveLength(189);
    for (const e of archive) {
      expect(archiveEditionAt(e.series, e.edition)).toBe(e);
      expect(builtEdition(e.series, e.edition)).toBe(e);
      expect(archiveEditionOfId(e.archiveId)).toBe(e);
      expect(e.path).toBe(archiveAddress(e.file).path);
      expect(e.state).toBe('archive');
      expect(e.set).toBe(past.includes(e.file) ? 'past' : 'ranking');
      expect(e.legacyPath).toBe(e.set === 'past' ? `/club-results/${e.archiveId}` : null);
    }
  });

  it('no two editions with pages share an address, the registry’s and the archive’s together', () => {
    expect(dupes(builtEditions().map((e) => e.path))).toEqual([]);
    expect(dupes(files.map((f) => archiveAddress(f).path))).toEqual([]);
  });
});

describe('an overlap: the registry’s edition wins', () => {
  it('this season’s NITQ sites the rating also captured are the live editions, which have pages', () => {
    for (const id of LIVE_OVERLAP) {
      const f = ranking.find((r) => r.id === id)!;
      const at = archiveAddress(f);
      const live = editionByParams(at.series, at.edition)!;
      expect(live.state, id).toBe('live');
      expect(editionHasPages(live), id).toBe(true);
      expect(archiveEditionOfId(id), id).toBeUndefined();
      expect(builtEdition(at.series, at.edition), id).toBe(live);
    }
  });

  it('no other file is at a registry edition’s address', () => {
    const registry = new Set(TOURNAMENT_EDITIONS.map((e) => e.path));
    expect(files.filter((f) => registry.has(archiveAddress(f).path)).map((f) => f.id).sort()).toEqual(LIVE_OVERLAP);
  });

  it('drops a file at a registry address, and refuses two files at one address', () => {
    const file = (id: string, series: string) => ({ ...past[0], id, series }) as PastEdition;
    expect(archiveEditionsOf([file('national-hockey-festival-2026', 'national-hockey-festival')], [])).toEqual([]);
    expect(() => archiveEditionsOf([file('cal-cup-2030', 'cal-cup')], [file('cal-cup-2030', 'cal-cup')])).toThrow(/both \/tournaments\/cal-cup\/2030/);
  });
});

describe('no route collisions', () => {
  it('no archived division of the 571 is one of an edition’s static segments, nor any division of the four live overlaps', () => {
    const divisions = files.flatMap((f) => f.divisions.map((d) => `${f.id}/${d.slug}`));
    expect(divisions).toHaveLength(571);
    for (const f of files) for (const d of f.divisions) expect(EDITION_STATIC_SEGMENTS as readonly string[], `${f.id}/${d.slug}`).not.toContain(d.slug);
    // Eight are the overlaps', and an edition of one division has no division page (DESIGN §74.2).
    const pages = archiveEditions().filter((e) => e.file.divisions.length > 1).flatMap((e) => e.file.divisions.map((d) => `${e.path}/${d.slug}`));
    expect(archiveDivisionParams().map((p) => `/tournaments/${p.series}/${p.edition}/${p.division}`).sort()).toEqual(pages.sort());
    expect(pages).toHaveLength(571 - 8 - archiveEditions().filter((e) => e.file.divisions.length === 1).length);
  });
});

describe('the archive series', () => {
  const archiveSeries = new Set(archiveEditions().map((e) => e.series));
  const named = builtSeries().filter((s) => archiveSeries.has(s.slug));

  it('are 76, each named, with an organizer, and each name reads well', () => {
    expect(Object.fromEntries(named.map((s) => [s.slug, s.name]))).toEqual({
      festival: 'National Hockey Festival',
      shootingstar: 'Shooting Star Thanksgiving',
      'winter-escape': 'NFHCA Winter Escape Showcase',
      'sunshine-showcase': 'Sunshine Showcase',
      'nitq-collegeville': 'NIT Qualifier, Collegeville',
      'nitq-brighton': 'NIT Qualifier, Brighton',
      'nitq-ithaca': 'NIT Qualifier, Ithaca',
      'nitq-downingtown': 'NIT Qualifier, Downingtown',
      'nitq-meadowbrook': 'NIT Qualifier, Meadowbrook',
      'nitq-fitchburg': 'NIT Qualifier, Fitchburg',
      'nitq-state-college': 'NIT Qualifier, State College',
      'nitq-hampton': 'NIT Qualifier, Hampton',
      'nitq-charlotte': 'NIT Qualifier, Charlotte',
      'nitq-millersville': 'NIT Qualifier, Millersville',
      'nitq-york': 'NIT Qualifier, York',
      'nitq-virginia-beach': 'NIT Qualifier, Virginia Beach',
      'nitq-spring-city': 'NIT Qualifier, Spring City',
      'bafha-mens-league': 'BAFHA men’s league',
      'cal-cup': 'Cal Cup',
      'nitq-lock-haven': 'NIT Qualifier, Lock Haven',
      'nitq-louisville': 'NIT Qualifier, Louisville',
      'nitq-monroeville': 'NIT Qualifier, Monroeville',
      'cape-ann-winter-classic': 'Cape Ann Winter Classic',
      'h2o-holiday-hockey': 'H2O Holiday Hockey',
      'hcrp-holiday-hockey': 'HCRP Holiday Hockey',
      'hcrp-resolution-rumble': 'HCRP Resolution Rumble',
      'santa-jam': 'Santa Jam',
      'premier-sticks-winter-series': 'Premier Sticks Indoor Winter Series',
      jpil: 'Junior Premier Indoor League',
      jpol: 'Junior Premier Outdoor League',
      'infinity-spring-fling': 'Infinity Spring Fling',
      ncc: 'National Club Championship',
      'nif-ocean-city': 'National Indoor Festival, Ocean City',
      nif: 'National Indoor Festival, Virginia Beach',
      'nit-richmond': 'National Indoor Tournament, Richmond',
      'ncfha-womens-league': 'NCFHA women’s spring league',
      'rcc-region-10': 'Regional Club Championship, Region 10',
      'rcc-region-11': 'Regional Club Championship, Region 11',
      'rcc-region-3': 'Regional Club Championship, Region 3',
      'rcc-region-4': 'Regional Club Championship, Region 4',
      'rcc-region-5': 'Regional Club Championship, Region 5',
      'rcc-region-6': 'Regional Club Championship, Region 6',
      'rcc-region-7': 'Regional Club Championship, Region 7',
      'rcc-region-8n': 'Regional Club Championship, Region 8N',
      'rcc-region-8s': 'Regional Club Championship, Region 8S',
      'rcc-region-9': 'Regional Club Championship, Region 9',
      'stanford-6s': 'Stanford 6s',
      'nit-u14': 'National Indoor Tournament, U14',
      'nit-u16': 'National Indoor Tournament, U16',
      'usa-gold-cup': 'USA Gold Cup',
      'arctic-bash': 'Arctic Bash',
      'ccfhl-fall-youth': 'CCFHL Fall Youth League',
      'limelight-showcase': 'Limelight Showcase',
      'new-england-college-classic': 'New England College Classic',
      'nitq-spooky-nook': 'NIT Qualifier, Manheim',
      'nook-winter-series': 'Nook Sports Winter Field Hockey Series',
      'pre-festival': 'Premier Sticks Pre-Festival',
      'pumpkin-classic': 'Windy City Pumpkin Classic',
      'regional-cup-northeast': 'Regional Cup Northeast',
      'shooting-star-easter': 'Shooting Star Easter',
      'shooting-star-jamboree': 'Shooting Star Jamboree',
      'shootingstar-noreaster': 'Shooting Star Indoor Nor’easter',
      'summer-fling': 'Cape Ann Summer Fling',
      'winter-bash': 'Winter Bash',
      'aim-indoor-jamboree': 'AIM Indoor Jamboree',
      'hcrp-blizzard-bash': 'HCRP Blizzard Bash',
      'hcrp-fall-classic': 'HCRP Fall Classic',
      'hcrp-fall-fest': 'HCRP Fall Fest',
      'hcrp-winterfest': 'HCRP Winterfest',
      'htc-winter-hardcourt': 'HTC Winter Hardcourt Tournaments',
      'premier-sticks-campus-series': 'Premier Sticks Indoor Campus Series',
      'runway-rampage': 'Runway Rampage 7v7',
      'surf-sand-fall-showcase': 'Surf & Sand Fall College Showcase',
      'union-fall-fest-11v11': 'Union Sports Fall Fest, 11v11',
      'union-fall-fest-7v7': 'Union Sports Fall Fest, 7v7',
      'united-club-league': 'United Club League',
    });
    expect(named).toHaveLength(76);
    for (const s of named) {
      expect(s.name, s.slug).not.toMatch(/\d{4}|\(|^\s|\s$/);
      expect(s.organizer.length, s.slug).toBeGreaterThan(0);
      expect(s.parent, s.slug).toBe(s.slug.startsWith('nitq-') ? 'nitq' : null);
    }
  });

  it('take a name from an edition’s own: no year, no age groups', () => {
    expect(seriesNameOf('2026 Cal Cup')).toBe('Cal Cup');
    expect(seriesNameOf('USA Gold Cup 2026')).toBe('USA Gold Cup');
    expect(seriesNameOf('BAFHA men’s league, 2026')).toBe('BAFHA men’s league');
    expect(seriesNameOf('2026 Regional Club Championship, Region 8S (U-14 and U-19)')).toBe('Regional Club Championship, Region 8S');
    expect(archiveSeriesOf([])).toEqual([]);
  });

  it('label an edition by its year, with the age groups its name gives, and a qualifier’s by its season', () => {
    const f = (series: string, id: string, name: string) => ({ id, series, name, start: '2026-05-01' });
    expect(archiveEditionLabel(f('rcc-region-3', 'rcc-region-3-u14-2026', '2026 Regional Club Championship, Region 3 (U-14)'))).toBe('2026 (U14)');
    expect(archiveEditionLabel(f('cal-cup', 'cal-cup-2026', '2026 Cal Cup'))).toBe('2026');
    expect(archiveEditionLabel(f('nitq-brighton', 'nitq-brighton-2026', '2026 NITQ, Brighton'))).toBe('2025–26');
  });
});

describe('last year’s edition, through the series (DESIGN §58.4)', () => {
  it('a live or announced edition finds its series’ newest archived edition', () => {
    expect(lastArchiveEdition(editionOfFestivalKey('festival'))?.archiveId).toBe('national-hockey-festival-2025');
    expect(lastArchiveEdition(editionOfFestivalKey('winterescape'))?.archiveId).toBe('winter-escape-2026');
    expect(lastArchiveEdition(editionOfFestivalKey('nitq/brighton'))?.archiveId).toBe('nitq-brighton-2026');
    const sunshine = registryEditions().find((e) => e.upcomingId === 'sunshine')!;
    expect(lastArchiveEdition(sunshine)?.archiveId).toBe('sunshine-showcase-2026');
  });
});
