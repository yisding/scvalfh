/**
 * src/ingest/sources/scval-pdf.ts — the two official SCVAL schedule-grid PDFs (SPEC §1.3).
 *
 * `tests/fixtures/scval/{da,ec}-pdftotext.txt` are the REAL `pdftotext -layout` output of
 * https://scval.com/fallSports/26-27%20SCVAL%20FH%20{DA,EC}%20Final.pdf, and
 * `standings-index.html` is the real https://www.scval.com/standings/ page. The grid parser has to
 * reproduce 56 fixtures per division from them: 8 teams × 7 opponents, home and away — less, in
 * De Anza, the 14 involving Wilcox, which is on the grid but not fielding a team.
 */

import { readFileSync } from 'node:fs';
import path from 'node:path';

import { describe, expect, it } from 'vitest';

import {
  carryOfficialForward,
  diffMembership,
  findStandingsPdfLink,
  listFieldHockeyLinks,
  parseSchedulePdfText,
  scvalPdfDivisions,
  scvalScheduleUrl,
} from '../../../src/ingest/sources/scval-pdf';
import { teamsInDivision } from '../../../src/catalog/teams/teams';
import type { OfficialFixture, OfficialStamp } from '../../../src/model/game';
import { REPO, game } from '../../support/helpers';

/** The widened stamp the legacy matcher writes for a De Anza / El Camino fixture. */
const stamp = (
  division: string,
  scheduledDate: string,
  away: string,
  home: string,
  pass: OfficialStamp['pass'] = 'same-date',
): OfficialStamp => ({
  scheduledDate,
  division,
  source: 'scval-pdf',
  fixtureId: `${division}:${scheduledDate}:${away}@${home}`,
  pass,
});

const FIX = path.join(REPO, 'tests', 'fixtures', 'scval');
const daText = readFileSync(path.join(FIX, 'da-pdftotext.txt'), 'utf8');
const ecText = readFileSync(path.join(FIX, 'ec-pdftotext.txt'), 'utf8');
const indexHtml = readFileSync(path.join(FIX, 'standings-index.html'), 'utf8');

const da = parseSchedulePdfText(daText, 'de-anza');
const ec = parseSchedulePdfText(ecText, 'el-camino');

describe('scval-pdf: urls', () => {
  it('uses https, because http 302s', () => {
    expect(scvalScheduleUrl('de-anza')).toMatch(/^https:\/\/scval\.com\//);
    expect(scvalScheduleUrl('el-camino')).toMatch(/^https:\/\/scval\.com\//);
  });

  it('parses only the live-PDF (SCVAL) divisions', () => {
    expect(scvalPdfDivisions()).toEqual(['de-anza', 'el-camino']);
  });
});

describe('scval-pdf: the day-header grid', () => {
  it('reads the roster line and the year label', () => {
    expect(da.yearLabel).toBe('2026 - 2027');
    expect(da.officialTeamNames).toEqual([
      'Cupertino', 'Fremont', 'Homestead', 'Los Altos',
      'Saint Francis', 'Saint Ignatius', 'Valley Christian',
    ]);
    expect(ec.officialTeamNames).toEqual([
      'Los Gatos', 'Lynbrook', 'Mitty', 'Monta Vista',
      'Palo Alto', 'Presentation', 'Santa Clara', 'Saratoga',
    ]);
    // Grid prose spellings are aliases, so all 15 resolve.
    expect(da.officialTeamSlugs).not.toContain(null);
    expect(ec.officialTeamSlugs).not.toContain(null);
  });

  it('extracts a complete double round robin over 14 dates, no bad rows', () => {
    // El Camino: 8 teams, 56 fixtures, 4 a day. De Anza: the grid's 56 less Wilcox's 14.
    for (const [schedule, teams] of [[da, 7], [ec, 8]] as const) {
      const total = teams * (teams - 1);
      expect(schedule.fixtures).toHaveLength(total);
      expect(new Set(schedule.fixtures.map((f) => f.dateKey)).size).toBe(14);
      expect(schedule.fixtures.every((f) => f.awaySlug !== null && f.homeSlug !== null)).toBe(true);
      const byDate = new Map<string, number>();
      for (const f of schedule.fixtures) byDate.set(f.dateKey, (byDate.get(f.dateKey) ?? 0) + 1);
      expect([...new Set(byDate.values())]).toEqual([Math.floor(teams / 2)]);
      // Every ordered pair exactly once ⇒ home and away against every opponent.
      const keys = schedule.fixtures.map((f) => `${f.awaySlug}@${f.homeSlug}`);
      expect(new Set(keys).size).toBe(total);
      expect(schedule.warnings).toEqual([]);
    }
  });

  it('drops every fixture of a school that is not fielding a team', () => {
    expect(daText).toMatch(/WILCOX\s+@\s+VALLEY CHRISTIAN/);
    expect(da.fixtures.some((f) => /WILCOX/.test(f.awayName) || /WILCOX/.test(f.homeName))).toBe(false);
  });

  it('assigns each matchup to its own COLUMN, not to the line it shares', () => {
    // Wed Sep 9 / Mon Sep 14 / Wed Sep 16 are one three-column band; naive line reading would
    // put all three on the same date.
    const sep9 = da.fixtures.filter((f) => f.dateKey === '2026-09-09');
    expect(sep9.map((f) => `${f.awayName} @ ${f.homeName}`).sort()).toEqual([
      'HOMESTEAD @ CUPERTINO',
      'ST. FRANCIS @ FREMONT',
      'ST. IGNATIUS @ LOS ALTOS',
    ]);
    expect(da.fixtures.filter((f) => f.dateKey === '2026-09-14')).toHaveLength(3);
    expect(da.fixtures.filter((f) => f.dateKey === '2026-09-16')).toHaveLength(3);
  });

  it('survives the irregular spacing that broke the split-on-2-spaces approach', () => {
    // `ST. FRANCIS        @   FREMONT` — three spaces after the @.
    const row = da.fixtures.find(
      (f) => f.dateKey === '2026-09-09' && f.awayName === 'ST. FRANCIS',
    );
    expect(row?.homeName).toBe('FREMONT');
    expect(row?.homeSlug).toBe('fremont');
    // `MITTY        @ LOS GATOS` on the El Camino grid.
    expect(
      ec.fixtures.find((f) => f.dateKey === '2026-10-20' && f.awayName === 'MITTY')?.homeName,
    ).toBe('LOS GATOS');
  });

  it('reads group 1 as AWAY and group 2 as HOME', () => {
    const row = da.fixtures.find((f) => f.dateKey === '2026-09-09' && f.awaySlug === 'homestead');
    expect(row?.homeSlug).toBe('cupertino');
  });

  it('covers the verified windows: DA Mon/Wed Sep 9 – Oct 26, EC Tue/Thu Sep 10 – Oct 27', () => {
    const daDates = [...new Set(da.fixtures.map((f) => f.dateKey))].sort();
    expect(daDates[0]).toBe('2026-09-09');
    expect(daDates[daDates.length - 1]).toBe('2026-10-26');
    const ecDates = [...new Set(ec.fixtures.map((f) => f.dateKey))].sort();
    expect(ecDates[0]).toBe('2026-09-10');
    expect(ecDates[ecDates.length - 1]).toBe('2026-10-27');
  });

  it('skips the Oct 30 crossover block but records its date', () => {
    // `DE ANZA #4 VS EL CAMINO #4` and `#1 v. #1` carry no '@' and must not become fixtures.
    expect(da.fixtures.some((f) => f.dateKey === '2026-10-30')).toBe(false);
    expect(da.crossoverDate).toBe('2026-10-30');
    expect(ec.crossoverDate).toBe('2026-10-30');
    expect(da.fixtures.some((f) => /#/.test(f.awayName) || /#/.test(f.homeName))).toBe(false);
  });

  it('handles the day header with no comma ("MONDAY OCTOBER 26")', () => {
    expect(da.fixtures.filter((f) => f.dateKey === '2026-10-26')).toHaveLength(3);
    expect(ec.fixtures.filter((f) => f.dateKey === '2026-10-22')).toHaveLength(4);
  });

  it('warns when handed the other division\'s text', () => {
    const wrong = parseSchedulePdfText(ecText, 'de-anza');
    expect(wrong.warnings.some((w) => /division header/.test(w))).toBe(true);
  });
});

describe('scval-pdf: membership diff', () => {
  it('agrees with the registry on both divisions', () => {
    for (const schedule of [da, ec]) {
      const diff = diffMembership(schedule);
      expect(diff.unknownOfficialNames).toEqual([]);
      expect(diff.missingFromOfficial).toEqual([]);
      expect(diff.wrongDivision).toEqual([]);
      expect(diff.warnings).toEqual([]);
    }
  });

  it('leaves Wilcox out of De Anza membership without a warning', () => {
    expect(teamsInDivision('de-anza')).toHaveLength(7);
    const diff = diffMembership(da);
    expect(diff.unknownOfficialNames).toEqual([]);
    expect(diff.missingFromOfficial).toEqual([]);
    expect(diff.warnings).toEqual([]);
  });

  it('warns rather than rewriting when the official roster disagrees', () => {
    const diff = diffMembership({
      ...da,
      officialTeamNames: ['Cupertino', 'Mitty', 'Somewhere Else'],
      officialTeamSlugs: ['cupertino', 'mitty', null],
    });
    expect(diff.unknownOfficialNames).toEqual(['Somewhere Else']);
    expect(diff.wrongDivision).toEqual([{ slug: 'mitty', registryDivision: 'el-camino' }]);
    expect(diff.missingFromOfficial).toContain('fremont');
    expect(diff.warnings.length).toBeGreaterThan(0);
  });
});

describe('scval-pdf: SPEC §5.3 per-division carry-forward', () => {
  const fixture = (
    division: OfficialFixture['division'],
    dateKey: string,
    away: string,
    home: string,
  ): OfficialFixture => ({
    id: `${division}:${dateKey}:${away}@${home}`,
    league: 'scval',
    division,
    dateKey,
    time: null,
    awayName: away.toUpperCase(),
    homeName: home.toUpperCase(),
    awaySlug: away as OfficialFixture['awaySlug'],
    homeSlug: home as OfficialFixture['homeSlug'],
    source: 'scval-pdf',
  });

  /** A De Anza game and an El Camino game, each already carrying an `official` marker. */
  const previousGames = [
    {
      ...game({ home: 'los-altos', away: 'cupertino', hs: 2, as: 1, date: '2026-09-23' }),
      official: stamp('de-anza', '2026-09-23', 'cupertino', 'los-altos'),
    },
    {
      ...game({ home: 'lynbrook', away: 'saratoga', hs: 0, as: 3, date: '2026-09-24' }),
      official: stamp('el-camino', '2026-09-24', 'saratoga', 'lynbrook'),
    },
  ];
  /** The SAME two contests (same contestIds) as a fresh run produces them: no `official`. */
  const freshGames = () => previousGames.map(({ official, ...g }) => (void official, g));

  const previous = {
    officialFixtures: [
      fixture('de-anza', '2026-09-16', 'homestead', 'cupertino'),
      fixture('el-camino', '2026-10-05', 'mitty', 'presentation'),
    ],
    games: previousGames,
  };

  it('restores ONLY the failed division when the other grid was read', () => {
    const res = carryOfficialForward(['de-anza'], previous, freshGames());
    expect(res.fixtures.map((f) => f.division)).toEqual(['de-anza']);
    expect(res.carried).toBe(1);
    const byDivision = new Map(res.games.map((g) => [g.leagueDivision, g.official]));
    // De Anza's unmatched fixtures and markers survive one failed PDF …
    expect(byDivision.get('de-anza')).toEqual(stamp('de-anza', '2026-09-23', 'cupertino', 'los-altos'));
    // … and El Camino, which WAS read this run, keeps exactly what this run said about it.
    expect(byDivision.get('el-camino')).toBeUndefined();
  });

  it('restores both when neither grid could be read', () => {
    const res = carryOfficialForward(['de-anza', 'el-camino'], previous, freshGames());
    expect(res.fixtures).toHaveLength(2);
    expect(res.carried).toBe(2);
  });

  it('does nothing when both grids were read', () => {
    const fresh = freshGames();
    const res = carryOfficialForward([], previous, fresh);
    expect(res.fixtures).toEqual([]);
    expect(res.carried).toBe(0);
    expect(res.games.every((g) => g.official === undefined)).toBe(true);
  });

  it('never overwrites a marker this run produced', () => {
    const thisRun = freshGames().map((g) =>
      g.leagueDivision === 'de-anza'
        ? { ...g, official: stamp('de-anza', '2026-09-21', 'cupertino', 'los-altos') }
        : g,
    );
    const res = carryOfficialForward(['de-anza'], previous, thisRun);
    expect(res.carried).toBe(0);
    expect(res.games.find((g) => g.leagueDivision === 'de-anza')?.official?.scheduledDate).toBe(
      '2026-09-21',
    );
  });
});

describe('scval-pdf: standings-index poll', () => {
  it('finds the two 2025-26 field hockey PDFs on the real index', () => {
    const links = listFieldHockeyLinks(indexHtml);
    expect(links).toContain('2025-26 Field Hockey standings.pdf');
    expect(links).toContain('SCVAL 2025-26 Field Hockey all league.pdf');
  });

  it('reports NO 2026-27 standings PDF, because SCVAL has not published one', () => {
    expect(findStandingsPdfLink(indexHtml)).toBeNull();
  });

  it('percent-encodes the filename when the file does appear', () => {
    const link = findStandingsPdfLink(indexHtml, { start: '2025-26', alt: '25-26' });
    expect(link?.href).toBe('2025-26 Field Hockey standings.pdf');
    expect(link?.url).toBe(
      'https://www.scval.com/standings/2025-26%20Field%20Hockey%20standings.pdf',
    );
  });

  it('does not mistake the all-league PDF for a standings PDF', () => {
    const html = '<a href="SCVAL 2026-27 Field Hockey all league.pdf">x</a>';
    expect(findStandingsPdfLink(html)).toBeNull();
  });
});
