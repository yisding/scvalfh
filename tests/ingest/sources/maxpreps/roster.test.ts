/**
 * The MaxPreps roster page: the positional key list, the rendered-table cross-check, and drift.
 * The 15 captures are SCVAL's, the first league captured; every league's page is the same page. They are in
 * MaxPreps' 2026-10 layout (37 columns); roster-layout-2026-11-st-ignatius.html is a capture in the current one
 * (38 columns, `isClaimed` at 30, read 2026-11-13).
 */

import { readdirSync, readFileSync } from 'node:fs';
import path from 'node:path';

import { describe, expect, it } from 'vitest';

import { RostersSchema, countRosters } from '../../../../src/domain/players/roster-capture-schema';
import { MaxPrepsError } from '../../../../src/ingest/sources/maxpreps/error';
import {
  GRADE_LABELS,
  OtherSeasonRosterError,
  careerIdFromUrl,
  withoutStudentNumber,
  parseRosterPage,
  pendingRoster,
  withoutNullPart,
} from '../../../../src/ingest/sources/maxpreps/roster';
import {
  COL,
  ROSTER_KEYS,
  ROSTER_KEYS_2026_10,
  ROSTER_LAYOUTS,
  ROSTER_ROW_LENGTH,
} from '../../../../src/ingest/sources/maxpreps/roster-columns';
import { flightRosterNextData } from '../../../../src/ingest/sources/maxpreps/roster-payload';
import { jerseyOf, parseRosterTable } from '../../../../src/ingest/sources/maxpreps/roster-table';
import { rosterUrl } from '../../../../src/ingest/sources/maxpreps/requests';
import { isPlaceholderName } from '../../../../src/domain/names/placeholder-name';
import { JV_SPORT_SEASON_ID, SPORT_SEASON_ID } from '../../../../src/catalog/sports/current-season';
import { TEAMS, getTeamBySlug, teamsInLeague } from '../../../../src/catalog/teams/teams';
import { FIXTURE_DIR } from '../../../support/helpers';

const fixture = (slug: string) => readFileSync(path.join(FIXTURE_DIR, `roster-${slug}.html`), 'utf8');

function parse(slug: string) {
  const team = getTeamBySlug(slug)!;
  return parseRosterPage(fixture(slug), {
    expectedTeamId: team.dataCoverage === 'none' ? undefined : team.id,
    url: slug,
  });
}

/** Edit the fixture's __NEXT_DATA__ pageProps in place, leaving the rendered table alone. */
function withPageProps(html: string, edit: (pp: Record<string, unknown>) => void): string {
  return html.replace(
    /(<script id="__NEXT_DATA__"[^>]*>)([\s\S]*?)(<\/script>)/,
    (_m, open: string, body: string, close: string) => {
      const data = JSON.parse(body) as { props: { pageProps: Record<string, unknown> } };
      edit(data.props.pageProps);
      return `${open}${JSON.stringify(data)}${close}`;
    },
  );
}

type Row = unknown[];
const rows = (pp: Record<string, unknown>) => pp.athleteData as Row[];

/** Players per team in the 2026-10-02 captures, after the one soft-deleted row is dropped. */
const EXPECTED: Record<string, number> = {
  'st-ignatius': 23,
  'saint-francis': 25,
  'los-altos': 22,
  'valley-christian': 30,
  fremont: 18,
  cupertino: 15,
  homestead: 24,
  mitty: 22,
  'los-gatos': 58,
  'palo-alto': 19,
  presentation: 16,
  'santa-clara': 16,
  saratoga: 22,
  lynbrook: 15,
  'monta-vista': 16,
};

describe('maxpreps roster: the key list', () => {
  it("is MaxPreps' own 38-key GSSP_ROSTER_SERIALIZE_KEYS, in order", () => {
    expect(ROSTER_ROW_LENGTH).toBe(38);
    expect(new Set(ROSTER_KEYS).size).toBe(38);
    expect(COL.athleteId).toBe(4);
    expect(COL.firstName).toBe(5);
    expect(COL.classYear).toBe(7);
    expect(COL.jersey).toBe(8);
    expect(COL.heightInches).toBe(9);
    expect(COL.heightFeet).toBe(10);
    expect(COL.position1).toBe(12);
    expect(COL.isCaptain).toBe(16);
    expect(COL.isDeleted).toBe(17);
    expect(COL.schoolId).toBe(26);
    expect(COL.sportSeasonId).toBe(27);
    expect(COL.careerProfileId).toBe(29);
    expect(COL.isClaimed).toBe(30);
    expect(COL.createdOn).toBe(31);
    expect(COL.canonicalUrl).toBe(32);
    expect(COL.formattedPositions).toBe(33);
    expect(COL.formattedName).toBe(34);
    expect(COL.formattedClassYear).toBe(37);
  });

  it('still reads the 2026-10 layout: the same keys in the same order, without isClaimed', () => {
    expect(ROSTER_KEYS_2026_10).toHaveLength(37);
    expect(ROSTER_KEYS_2026_10).toEqual(ROSTER_KEYS.filter((k) => k !== 'isClaimed'));
    const old = ROSTER_LAYOUTS.get(37)!;
    expect(old.careerProfileId).toBe(29);
    expect(old.createdOn).toBe(30);
    expect(old.formattedClassYear).toBe(36);
    expect([...ROSTER_LAYOUTS.keys()].sort()).toEqual([37, 38]);
  });

  it("builds the roster URL from the registry's canonical team URL, never a slug", () => {
    expect(rosterUrl(getTeamBySlug('los-altos')!)).toBe(
      'https://www.maxpreps.com/ca/los-altos/los-altos-eagles/field-hockey/roster/',
    );
    for (const team of TEAMS) expect(rosterUrl(team)).toMatch(/^https:\/\/www\.maxpreps\.com\/.+\/field-hockey\/roster\/$/);
  });

  it('reads the ?careerid= short key', () => {
    expect(careerIdFromUrl('https://www.maxpreps.com/x/athletes/a-b/?careerid=6jijuu90hc0o8')).toBe('6jijuu90hc0o8');
    expect(careerIdFromUrl('https://www.maxpreps.com/x/athletes/a-b/')).toBeNull();
    expect(careerIdFromUrl(null)).toBeNull();
  });

  it('takes a student ID number out of a career link, and nothing else', () => {
    const link = (slug: string) => `https://www.maxpreps.com/ca/x/y-raiders/athletes/${slug}/?careerid=6jijuu90hc0o8`;
    expect(withoutStudentNumber(link('00000000-smith'))).toBe(link('smith'));
    expect(withoutStudentNumber(link('00000000-de-la-cruz'))).toBe(link('de-la-cruz'));
    expect(withoutStudentNumber(link('smith-00000000'))).toBe(link('smith'));
    for (const slug of ['player-4', 'jane-smith', '00000000']) expect(withoutStudentNumber(link(slug))).toBe(link(slug));
    expect(withoutStudentNumber(null)).toBeNull();
  });

  it('leaves no number in a career link of any committed file', () => {
    const dir = path.join(process.cwd(), 'data');
    const files = readdirSync(dir, { recursive: true, encoding: 'utf8' }).filter((f) => /(rosters|stats|players)[^/]*\.json$/.test(f));
    expect(files.length).toBeGreaterThan(10);
    const bad = files.filter((f) => /maxpreps\.com\/[^"\s]*\/athletes\/(\d{4,}|[^/?"]*-\d{4,}[/?])/.test(readFileSync(path.join(dir, f), 'utf8')));
    expect(bad).toEqual([]);
  });
});

describe('maxpreps roster: the 15 captures of 2026-10-02', () => {
  it.each(Object.entries(EXPECTED))('%s decodes and matches its rendered table (%i players)', (slug, n) => {
    const page = parse(slug);
    expect(page.players.length).toBe(n);
    expect(page.athleteCount).toBe(n);
    for (const p of page.players) {
      expect(p.fullName).not.toBe('');
      expect(p.fullName).toBe([p.firstName, p.lastName].filter(Boolean).join(' '));
      if (p.grade !== null) expect(GRADE_LABELS[p.grade]).toBe(p.gradeClass);
      else expect(p.gradeClass).toBeNull();
      expect(p.position).toBe(p.positions.length ? p.positions.join(', ') : null);
      expect(p.careerUrl).toMatch(/^https:\/\/www\.maxpreps\.com\//);
      expect(p.careerId).not.toBeNull();
      expect(p.careerProfileId).not.toBeNull();
    }
  });

  it('every registry team has a fixture and the fixture is for that team', () => {
    for (const team of teamsInLeague('scval')) {
      const page = parse(team.slug);
      if (team.dataCoverage !== 'none') expect(page.teamId).toBe(team.id);
    }
  });

  it('drops the soft-deleted row MaxPreps hides, and says so (Santa Clara: 17 rows, 16 shown)', () => {
    const page = parse('santa-clara');
    expect(page.deletedRows).toBe(1);
    expect(page.players.length).toBe(16);
    expect(page.athleteCount).toBe(16);
    expect(page.warnings).toContain('dropped 1 soft-deleted row (isDeleted)');
  });

  it('renders an empty roster as no players, no table and no error', () => {
    // roster-empty.html is a real 2026-10-02 capture of a MaxPreps roster with no athletes, from
    // a school that is not fielding a team (so not in the registry).
    expect(parseRosterTable(fixture('empty'))).toBeNull();
    const page = parseRosterPage(fixture('empty'), { url: 'empty' });
    expect(page.players).toEqual([]);
    expect(page.athleteCount).toBe(0);
    expect(page.warnings).toEqual([]);
  });

  it('matches the table by career link, not by row order (Mitty lists its jersey-less players first)', () => {
    const table = parseRosterTable(fixture('mitty'))!;
    const page = parse('mitty');
    expect(table[0].jersey).toBeNull();
    expect(page.players[0].jersey).not.toBeNull();
    expect(table.map((r) => r.name).sort()).toEqual(page.players.map((p) => p.fullName).sort());
  });

  it('joins several positions the way the table prints them', () => {
    const multi = parse('mitty').players.filter((p) => p.positions.length > 1);
    expect(multi.length).toBe(9);
    for (const p of multi) expect(p.position).toBe(p.positions.join(', '));
  });

  it('reads the captain flag the page renders as a badge', () => {
    const captains = Object.fromEntries(
      Object.keys(EXPECTED).map((slug) => [slug, parse(slug).players.filter((p) => p.isCaptain).length]),
    );
    expect(captains['st-ignatius']).toBe(2);
    expect(captains['valley-christian']).toBe(4);
    expect(captains['palo-alto']).toBe(3);
    expect(captains['monta-vista']).toBe(4);
    expect(Object.values(captains).reduce((a, b) => a + b, 0)).toBe(13);
  });

  it('reads heights as feet and inches, as the table prints them (Saint Francis)', () => {
    const page = parse('saint-francis');
    const withHeight = page.players.filter((p) => p.height !== null);
    expect(withHeight.length).toBe(25);
    for (const p of withHeight) {
      const m = /^(\d)'(\d{1,2})"$/.exec(p.height!)!;
      expect(m).not.toBeNull();
      expect(p.heightInches).toBe(Number(m[1]) * 12 + Number(m[2]));
    }
    expect(parse('los-altos').players.every((p) => p.height === null && p.heightInches === null)).toBe(true);
  });

  describe('a whole number of feet (Mitty girls soccer, 2026-11-21: the table prints 6\'0 with no inch mark)', () => {
    const OLD = ROSTER_LAYOUTS.get(ROSTER_KEYS_2026_10.length)!;
    const SF = getTeamBySlug('saint-francis')!.id;
    const path0 = (u: string) => u.replace(/^https?:\/\/[^/]+/i, '');
    /** Saint Francis with its first player made `feet`'`inches`" in athleteData and `cell` in the table. */
    function sixFoot(feet: number, inches: number, cell: string) {
      let href = '';
      const edited = withPageProps(fixture('saint-francis'), (pp) => {
        const r = rows(pp)[0];
        r[OLD.heightFeet] = feet;
        r[OLD.heightInches] = inches;
        if (r[OLD.calculatedHeight] !== null) r[OLD.calculatedHeight] = feet * 12 + inches;
        href = path0(String(r[OLD.canonicalUrl]));
      });
      const at = parseRosterTable(edited)!.findIndex((t) => t.href !== null && path0(t.href) === href);
      expect(at).toBeGreaterThanOrEqual(0);
      let n = -1;
      const html = edited.replace(/<tbody[^>]*>[\s\S]*?<\/tbody>/, (body) =>
        body.replace(/<tr[^>]*>[\s\S]*?<\/tr>/g, (tr) => {
          n += 1;
          if (n !== at) return tr;
          let td = -1;
          return tr.replace(/(<td[^>]*>)([\s\S]*?)(<\/td>)/g, (m, open: string, _inner: string, close: string) => {
            td += 1;
            return td === 4 ? `${open}${cell}${close}` : m;
          });
        }),
      );
      return parseRosterPage(html, { expectedTeamId: SF, url: 'test' });
    }

    it('reads 6\'0 in the table as the 6\'0" athleteData gives, and stores 6\'0"', () => {
      const p = sixFoot(6, 0, '6&#x27;0').players[0];
      expect(p.height).toBe('6\'0"');
      expect(p.heightInches).toBe(72);
      expect(sixFoot(6, 0, '6&#x27;0&quot;').players[0].height).toBe('6\'0"');
    });

    it('still throws when the inch mark is missing on any other height, or the numbers disagree', () => {
      expect(() => sixFoot(6, 1, '6&#x27;1')).toThrow(/height is "6'1"" in athleteData but "6'1" in the rendered table/);
      expect(() => sixFoot(6, 0, '5&#x27;0')).toThrow(/height is "6'0"" in athleteData/);
      expect(() => sixFoot(6, 0, '6&#x27;')).toThrow(/height is "6'0"" in athleteData/);
      // Inches out of range are never read through the total: 5'12" is not the table's 6'0.
      expect(() => sixFoot(5, 12, '6&#x27;0')).toThrow(/height is "5'12"" in athleteData but "6'0" in the rendered table/);
    });
  });

  describe('a grade outside 9–12 (San Mateo boys basketball, 2026-12-12: Brian Zamudio, classYear 8, "8th")', () => {
    const OLD = ROSTER_LAYOUTS.get(ROSTER_KEYS_2026_10.length)!;
    const SF = getTeamBySlug('saint-francis')!.id;
    const path0 = (u: string) => u.replace(/^https?:\/\/[^/]+/i, '');
    /** Saint Francis with its first player made `classYear`/`label` in athleteData and `cell` in the table's grade column. */
    function graded(classYear: number | null, label: string | null, cell: string) {
      let href = '';
      const edited = withPageProps(fixture('saint-francis'), (pp) => {
        const r = rows(pp)[0];
        r[OLD.classYear] = classYear;
        r[OLD.formattedClassYear] = label;
        href = path0(String(r[OLD.canonicalUrl]));
      });
      const at = parseRosterTable(edited)!.findIndex((t) => t.href !== null && path0(t.href) === href);
      expect(at).toBeGreaterThanOrEqual(0);
      let n = -1;
      const html = edited.replace(/<tbody[^>]*>[\s\S]*?<\/tbody>/, (body) =>
        body.replace(/<tr[^>]*>[\s\S]*?<\/tr>/g, (tr) => {
          n += 1;
          if (n !== at) return tr;
          let td = -1;
          return tr.replace(/(<td[^>]*>)([\s\S]*?)(<\/td>)/g, (m, open: string, _inner: string, close: string) => {
            td += 1;
            return td === 2 ? `${open}${cell}${close}` : m;
          });
        }),
      );
      return parseRosterPage(html, { expectedTeamId: SF, url: 'test' });
    }

    it('stores the grade as null with a warning, and reads the rest of the team', () => {
      const page = graded(8, '8th', '8th');
      expect(page.players[0].grade).toBeNull();
      expect(page.players[0].gradeClass).toBeNull();
      expect(page.warnings.some((w) => /classYear 8 is outside 9–12, stored as null/.test(w))).toBe(true);
      expect(page.players.length).toBeGreaterThan(1);
    });

    it('still throws when the label is not that grade\'s, or the table shows another', () => {
      expect(() => graded(8, 'Fr.', 'Fr.')).toThrow(/classYear 8 and formattedClassYear "Fr\." disagree/);
      expect(() => graded(8, null, '')).toThrow(/classYear 8 and formattedClassYear null disagree/);
      expect(() => graded(null, '8th', '8th')).toThrow(/classYear null and formattedClassYear "8th" disagree/);
      expect(() => graded(8, '8th', '7th')).toThrow(/grade is "8th" in athleteData but "7th" in the rendered table/);
    });
  });

  it('keeps the jersey a string, so "00" and "21/88" survive', () => {
    const vc = parse('valley-christian');
    expect(vc.players.some((p) => p.jersey === '21/88')).toBe(true);
    expect(parse('mitty').players.some((p) => p.jersey === '00')).toBe(true);
  });

  it('stores a blank as null, never as 0 or ""', () => {
    for (const slug of Object.keys(EXPECTED)) {
      for (const p of parse(slug).players) {
        expect(p.jersey).not.toBe('');
        expect(p.grade).not.toBe(0);
        expect(p.gradeClass).not.toBe('');
        expect(p.position).not.toBe('');
        expect(p.height).not.toBe('');
        expect(p.positions).not.toContain('');
      }
    }
  });

  it('names-only programs come through as names only (Los Gatos publishes 58 names and nothing else)', () => {
    const page = parse('los-gatos');
    expect(page.players.length).toBe(58);
    expect(page.players.every((p) => p.grade === null && p.position === null && p.jersey === null)).toBe(true);
  });
});

describe('maxpreps roster: drift is loud', () => {
  // A 2026-10 capture, so its rows are edited at the 2026-10 layout's indices.
  const OLD = ROSTER_LAYOUTS.get(ROSTER_KEYS_2026_10.length)!;
  const html = fixture('st-ignatius');
  const SI = getTeamBySlug('st-ignatius')!.id;
  const parseIt = (h: string) => parseRosterPage(h, { expectedTeamId: SI, url: 'test' });

  it('a column added upstream at the end of a 2026-10 row (38 elements, not the current layout) throws', () => {
    // 38 is the current length, so the row is read as the current layout: createdOn's string sits where
    // isClaimed's boolean must be.
    const drifted = withPageProps(html, (pp) => rows(pp).forEach((r) => r.push(null)));
    expect(() => parseIt(drifted)).toThrow(/isClaimed is not a boolean/);
  });

  it('a row of any other length throws (39 columns)', () => {
    const drifted = withPageProps(html, (pp) => rows(pp).forEach((r) => r.splice(30, 0, true, null)));
    expect(() => parseIt(drifted)).toThrow(/39 columns, expected 38 \(or 37, the 2026-10 layout\)/);
  });

  it('a page mixing the two layouts throws', () => {
    const drifted = withPageProps(html, (pp) => rows(pp)[1].splice(30, 0, false));
    expect(() => parseIt(drifted)).toThrow(/athleteData\[1\] has 38 columns but athleteData\[0\] has 37 — one page, two layouts/);
  });

  it('a column removed upstream (every value shifted) throws before anything is read', () => {
    const drifted = withPageProps(html, (pp) => rows(pp).forEach((r) => r.splice(0, 1)));
    expect(() => parseIt(drifted)).toThrow(MaxPrepsError);
  });

  it('a grade that disagrees with the rendered table throws', () => {
    const drifted = withPageProps(html, (pp) => {
      const r = rows(pp)[0];
      r[OLD.classYear] = 9;
      r[OLD.formattedClassYear] = 'Fr.';
    });
    expect(() => parseIt(drifted)).toThrow(/grade is "Fr\." in athleteData but "Sr\." in the rendered table/);
  });

  it('a grade whose number and label disagree throws', () => {
    const drifted = withPageProps(html, (pp) => {
      rows(pp)[0][OLD.classYear] = 11;
    });
    expect(() => parseIt(drifted)).toThrow(/classYear 11 and formattedClassYear "Sr\." disagree/);
  });

  it('a position that disagrees with the rendered table throws', () => {
    const drifted = withPageProps(html, (pp) => {
      const r = rows(pp)[0];
      r[OLD.position1] = 'G';
      r[OLD.formattedPositions] = 'G';
    });
    expect(() => parseIt(drifted)).toThrow(/position is "G" in athleteData but "F" in the rendered table/);
  });

  it('a name that disagrees with the rendered table throws (matched by its career link)', () => {
    const drifted = withPageProps(html, (pp) => {
      const r = rows(pp)[0];
      r[OLD.firstName] = 'Someone';
      r[OLD.formattedName] = 'Someone Lewis';
    });
    expect(() => parseIt(drifted)).toThrow(/name is "Someone Lewis" in athleteData but "Storey Lewis" in the rendered table/);
  });

  it('a row whose link and name are both unknown to the table throws', () => {
    const drifted = withPageProps(html, (pp) => {
      const r = rows(pp)[0];
      r[OLD.formattedName] = 'Someone Else';
      r[OLD.canonicalUrl] = 'https://www.maxpreps.com/x/athletes/someone-else/?careerid=zzz';
    });
    expect(() => parseIt(drifted)).toThrow(/Someone Else .* is in athleteData but not in the rendered table/);
  });

  it('a row the table does not show (without the deleted flag) throws', () => {
    const drifted = withPageProps(html, (pp) => {
      const extra = [...rows(pp)[0]];
      extra[OLD.formattedName] = 'Extra Player';
      extra[OLD.canonicalUrl] = 'https://www.maxpreps.com/x/athletes/extra-player/?careerid=zzz';
      rows(pp).push(extra);
    });
    expect(() => parseIt(drifted)).toThrow(/rendered table has 23 rows, athleteData has 24 undeleted rows/);
  });

  it('a redesigned table header throws', () => {
    expect(() => parseIt(html.replace('>Grade<', '>Year<'))).toThrow(/roster table headers changed/);
  });

  it("another season's page throws", () => {
    const drifted = withPageProps(html, (pp) => {
      (pp.countData as Record<string, unknown>).sportSeasonId = 'another-season';
    });
    expect(() => parseIt(drifted)).toThrow(/sportSeasonId another-season, expected/);
    const driftedRow = withPageProps(html, (pp) => {
      rows(pp)[0][OLD.sportSeasonId] = 'another-season';
    });
    expect(() => parseIt(driftedRow)).toThrow(/not the page's sportSeasonId/);
  });

  /** The page, its count and every row, for another sport season. */
  const anotherSeason = (h: string) =>
    withPageProps(h, (pp) => {
      (pp.countData as Record<string, unknown>).sportSeasonId = 'another-season';
      rows(pp).forEach((r) => (r[OLD.sportSeasonId] = 'another-season'));
    });

  it('keeps sportSeasonId at one index in both layouts (the other-season check reads it before the layout)', () => {
    expect(OLD.sportSeasonId).toBe(COL.sportSeasonId);
  });

  it("another season's page throws an OtherSeasonRosterError naming the season it serves and the team", () => {
    const drifted = anotherSeason(html);
    let thrown: unknown;
    try {
      parseIt(drifted);
    } catch (err) {
      thrown = err;
    }
    expect(thrown).toBeInstanceOf(OtherSeasonRosterError);
    expect(thrown).toBeInstanceOf(MaxPrepsError);
    expect((thrown as OtherSeasonRosterError).servedSportSeasonId).toBe('another-season');
    expect((thrown as OtherSeasonRosterError).teamId).toBe(SI);
  });

  it('a page whose rows name another season than its count is drift, never another season', () => {
    // Only the count moved: the rows are still this season's.
    const countOnly = withPageProps(html, (pp) => {
      (pp.countData as Record<string, unknown>).sportSeasonId = 'another-season';
    });
    let thrown: unknown;
    try {
      parseIt(countOnly);
    } catch (err) {
      thrown = err;
    }
    expect(thrown).toBeInstanceOf(MaxPrepsError);
    expect(thrown).not.toBeInstanceOf(OtherSeasonRosterError);
    expect((thrown as Error).message).toMatch(/and its athleteData rows name "e302eb3e-/);
    // One row of a third season is the same.
    const oneRow = withPageProps(anotherSeason(html), (pp) => {
      rows(pp)[3][OLD.sportSeasonId] = 'a-third-season';
    });
    expect(() => parseIt(oneRow)).toThrow(/rows name "a-third-season" too/);
  });

  it("another team's page is checked before the season: a wrong team is never read as another season", () => {
    const drifted = anotherSeason(html);
    let thrown: unknown;
    try {
      parseRosterPage(drifted, { expectedTeamId: 'someone-else', url: 'test' });
    } catch (err) {
      thrown = err;
    }
    expect(thrown).toBeInstanceOf(MaxPrepsError);
    expect(thrown).not.toBeInstanceOf(OtherSeasonRosterError);
    expect((thrown as Error).message).toMatch(/expected someone-else/);
  });

  it("another team's page throws (the Presentation URL once served Los Gatos)", () => {
    expect(() => parseRosterPage(html, { expectedTeamId: getTeamBySlug('presentation')!.id, url: 'test' })).toThrow(
      /page is for team .* expected/,
    );
  });

  it('a page without __NEXT_DATA__ throws', () => {
    expect(() => parseIt('<html><body>maintenance</body></html>')).toThrow(/__NEXT_DATA__/);
  });
});

describe('maxpreps roster: one career link on two rows (Huntington Beach, 2026-10-06)', () => {
  // MaxPreps lists Valentina D'Angelo twice: one row "D'Angelo" (Sr., F) and one "D'angelo" with no
  // grade, both linking the same career page, both rendered in the table. Each athleteData row takes
  // its own table row (exact name first), the field checks pass, and the duplicate is a warning: the
  // page is read as MaxPreps publishes it, never merged and never dropped. The warning quotes
  // MaxPreps' own spelling; the rows come back recased, so both read "D'Angelo".
  it('reads both rows and warns about the duplicate career id', () => {
    const roster = parse('huntington-beach');
    expect(roster.players).toHaveLength(17);
    expect(roster.athleteCount).toBe(17);
    expect(roster.players.filter((p) => p.careerId === 'k0qcpr2eeq0n7').map((p) => [p.fullName, p.gradeClass, p.position])).toEqual([
      ["Valentina D'Angelo", 'Sr.', 'F'],
      ["Valentina D'Angelo", null, null],
    ]);
    expect(roster.warnings).toEqual([
      `duplicate career id 2a9d3bf3-fc27-42cd-8a79-97cb3c3d4bb2: "Valentina D'Angelo" and "Valentina D'angelo"`,
    ]);
  });

  it('still fails when two athleteData rows share a link the table shows once', () => {
    const html = fixture('huntington-beach');
    // Drop the second rendered row of the shared link: two athleteData rows, one table row.
    const marker = 'valentina-dangelo/?careerid=k0qcpr2eeq0n7';
    const first = html.indexOf(marker);
    const second = html.indexOf(marker, first + marker.length);
    const rowStart = html.lastIndexOf('<tr', second);
    const rowEnd = html.indexOf('</tr>', second) + '</tr>'.length;
    expect(second).toBeGreaterThan(first);
    expect(() => parseRosterPage(html.slice(0, rowStart) + html.slice(rowEnd), { url: 'hb' })).toThrow(
      /rendered table has 16 rows, athleteData has 17 undeleted rows/,
    );
  });
});

describe('every league has a roster page URL and a claim-free placeholder', () => {
  it('rosterUrl is the team page plus roster/, for every team', () => {
    for (const team of TEAMS) {
      expect(rosterUrl(team), team.slug).toBe(`${team.external.maxprepsTeamUrl!.replace(/\/+$/, '')}/roster/`);
    }
  });

  it('pendingRoster is a valid status-pending entry for every team, and fills a whole file', () => {
    const teams = TEAMS.map((t) => pendingRoster(t));
    for (const t of teams) {
      expect(t.status).toBe('pending');
      expect(t.players).toEqual([]);
      expect(t.fetchedAt).toBeNull();
      expect(t.athleteCount).toBeNull();
      expect(t.rosterUrl).toBe(rosterUrl(getTeamBySlug(t.slug)!));
    }
    const file = {
      season: '26-27',
      fetchedAt: '2026-10-02T00:00:00.000Z',
      source: { id: 'maxpreps-html' as const, builtBy: 'test', notes: [] },
      teams,
      counts: countRosters(teams),
    };
    expect(RostersSchema.safeParse(file).success).toBe(true);
  });
});

describe('maxpreps roster: the current layout (38 columns, isClaimed)', () => {
  const html = fixture('layout-2026-11-st-ignatius');
  const SI = getTeamBySlug('st-ignatius')!.id;
  const parseIt = (h: string) => parseRosterPage(h, { expectedTeamId: SI, url: 'test' });

  it('reads the 2026-11-13 capture: every row, no warning, each one checked against the rendered table', () => {
    const page = parseIt(html);
    expect(page.players).toHaveLength(23);
    expect(page.warnings).toEqual([]);
    // createdOn is read from its new index (31), so it is a timestamp, not the career URL or a boolean.
    expect(page.players.every((p) => p.createdOn === null || /^\d{4}-\d\d-\d\dT/.test(p.createdOn))).toBe(true);
    expect(page.players.every((p) => p.careerUrl === null || p.careerUrl.includes('careerid='))).toBe(true);
  });

  it('reads the "Claimed profile" badge apart from the name, and holds it to isClaimed', () => {
    const table = parseRosterTable(html)!;
    const claimed = table.filter((t) => t.claimed);
    expect(claimed.length).toBeGreaterThan(0);
    expect(table.every((t) => !/Claimed profile/.test(t.name))).toBe(true);
    // The same capture with one claimed row's isClaimed flipped: the badge no longer agrees.
    const flipped = withPageProps(html, (pp) => {
      const row = rows(pp).find((r) => r[COL.isClaimed] === true)!;
      row[COL.isClaimed] = false;
    });
    expect(() => parseIt(flipped)).toThrow(/isClaimed is false in athleteData but the rendered table shows a "Claimed profile" badge/);
  });

  it('reads a jersey typed as "n/a", "na" or bare punctuation as no number, on both sides of the cross-check', () => {
    for (const typed of ['n/a', 'na', 'N/A', 'N.A.', '.', '#', '-!']) {
      const marked = withPageProps(html, (pp) => {
        rows(pp)[0][COL.jersey] = typed;
      });
      // athleteData now reads null; the table still prints the real number, so the cross-check names the null.
      const first = parseIt(html).players[0];
      expect(() => parseIt(marked), typed).toThrow(new RegExp(`${first.fullName}: jersey is "null" in athleteData`));
    }
    for (const real of ['00', '21/88', '#12', 'GK', 'Sub', 'G1', 'Nate', 'NA1']) expect(jerseyOf(real), real).toBe(real);
    for (const none of ['n/a', 'na', 'N/A', 'n / a', 'N.A.', '-', '.', '#', '-!', 'Unkno', 'Unknown', '252', '100', null]) expect(jerseyOf(none), String(none)).toBeNull();
  });

  it('reads a jersey typed as "-" as no number, as the table prints a blank one', () => {
    // The table still shows the real number here, so the cross-check fails, and its message shows the "-"
    // was read as no jersey (null), the value a "-" cell in the table also reads as.
    const first = parseIt(html).players[0];
    expect(first.jersey).not.toBeNull();
    const dashed = withPageProps(html, (pp) => {
      rows(pp)[0][COL.jersey] = '-';
    });
    expect(() => parseIt(dashed)).toThrow(new RegExp(`${first.fullName}: jersey is "null" in athleteData but "${first.jersey}"`));
  });

  it('decodes a 2026-10 capture the same once the column is inserted (no badge, so false)', () => {
    const old = fixture('st-ignatius');
    const inserted = withPageProps(old, (pp) => rows(pp).forEach((r) => r.splice(30, 0, false)));
    expect(parseIt(inserted).players).toEqual(parseIt(old).players);
  });
});

describe('isPlaceholderName', () => {
  it("names nobody for MaxPreps' stand-ins: a bare number's, and the form text a coach left (Riordan basketball, 2026-12-15)", () => {
    for (const name of ['Player #4', 'Player 25', 'player', 'Player #Unknown', 'Player Name', "Player Name B'S", "player name a's"]) {
      expect(isPlaceholderName(name), name).toBe(true);
    }
    for (const name of ['Player Namey', 'Playerson Name', 'Name Player', 'Player Name Smith', 'Tyler Player']) {
      expect(isPlaceholderName(name), name).toBe(false);
    }
  });
});

describe("maxpreps roster: stat-entry placeholders (Mitty girls volleyball, 2026-11-14)", () => {
  // MaxPreps' stat entry created an athlete for five numbers nobody is rostered under (2026-10-19): no
  // first name, the last name "Player #4", and MaxPreps' own page prints them as "null Player #4".
  const html = fixture('volleyball-2026-11-mitty');
  const MITTY = getTeamBySlug('mitty')!.id;
  const parseIt = (h: string) =>
    parseRosterPage(h, { expectedTeamId: MITTY, url: 'test', sportSeasonId: '9f2e0dd1-c299-4f3e-8e0e-744d108b6db7' });

  it('MaxPreps itself prints the placeholders as "null Player #N", in the array and the table', () => {
    expect(parseRosterTable(html)!.filter((t) => t.name.startsWith('null Player #')).map((t) => t.jersey)).toEqual([
      '4', '5', '9', '11', '18',
    ]);
  });

  it('keeps each placeholder row under "Player #N" (no "null"), names them in a warning, and keeps every named player', () => {
    const page = parseIt(html);
    expect(page.athleteCount).toBe(17);
    expect(page.players).toHaveLength(17);
    expect(page.players.some((p) => /null/.test(p.fullName))).toBe(false);
    const stand = page.players.filter((p) => p.firstName === null);
    expect(stand.map((p) => [p.fullName, p.lastName, p.jersey])).toEqual([
      ['Player #4', 'Player #4', '4'],
      ['Player #5', 'Player #5', '5'],
      ['Player #9', 'Player #9', '9'],
      ['Player #11', 'Player #11', '11'],
      ['Player #18', 'Player #18', '18'],
    ]);
    expect(stand.every((p) => p.grade === null && p.position === null && p.careerId !== null)).toBe(true);
    expect(page.warnings).toEqual([
      '5 stat-entry placeholder rows with no name on MaxPreps: Player #4, Player #5, Player #9, Player #11, Player #18',
    ]);
  });

  it('still holds every row, placeholders included, to the rendered table first', () => {
    const renamed = withPageProps(html, (pp) => {
      const row = rows(pp).find((r) => r[COL.lastName] === 'Player #4')!;
      row[COL.formattedName] = 'null Player #40';
    });
    expect(() => parseIt(renamed)).toThrow(/null Player #40: name is "null Player #40" in athleteData but "null Player #4"/);
  });
});

describe('withoutNullPart', () => {
  it('drops a blank name part MaxPreps spelled out as "null", and nothing else', () => {
    expect(withoutNullPart({ firstName: null, lastName: 'Smith', fullName: 'null Smith' }).fullName).toBe('Smith');
    expect(withoutNullPart({ firstName: 'Ava', lastName: null, fullName: 'Ava null' }).fullName).toBe('Ava');
    expect(withoutNullPart({ firstName: 'Null', lastName: 'Smith', fullName: 'Null Smith' }).fullName).toBe('Null Smith');
    expect(withoutNullPart({ firstName: 'Ava', lastName: 'Smith', fullName: 'Ava Smith' }).fullName).toBe('Ava Smith');
  });
});

describe('parseRosterPage: a byte MaxPreps could not decode', () => {
  it('drops U+FFFD from names and jersey numbers, so the page parses as if it were not there (El Camino SSF, 2026-12-01)', () => {
    const html = fixture('mitty');
    const clean = parseRosterPage(html, { url: 'mitty' });
    const first = clean.players[0];
    expect(first).toBeDefined();
    const last = first.lastName ?? '';
    expect(last).not.toBe('');
    const broken = html.split(last).join(`${last}\uFFFD`);
    expect(broken).not.toBe(html);
    expect(parseRosterPage(broken, { url: 'mitty' })).toEqual(clean);
  });
});

describe('parseRosterPage: the sport season a page must be for', () => {
  /** The smallest page parseRosterPage accepts: no players, MaxPreps' JV season id. */
  const page = (sportSeasonId: string) =>
    `<script id="__NEXT_DATA__" type="application/json">${JSON.stringify({
      props: {
        pageProps: {
          countData: { teamId: 't-1', sportSeasonId, athleteCount: 0, staffCount: 2 },
          athleteData: [],
        },
      },
    })}</script><table><thead><tr><th>#</th><th>Player</th><th>Grade</th><th>Position</th><th>Height</th></tr></thead><tbody></tbody></table>`;

  it('reads a JV page with the JV season id, and refuses it as a varsity page', () => {
    expect(parseRosterPage(page(JV_SPORT_SEASON_ID), { sportSeasonId: JV_SPORT_SEASON_ID }).players).toEqual([]);
    expect(() => parseRosterPage(page(JV_SPORT_SEASON_ID))).toThrow(new RegExp(`expected ${SPORT_SEASON_ID}`));
    expect(() => parseRosterPage(page(SPORT_SEASON_ID), { sportSeasonId: JV_SPORT_SEASON_ID })).toThrow(
      new RegExp(`expected ${JV_SPORT_SEASON_ID}`),
    );
  });
});

describe('maxpreps roster: the App Router page (Mitty girls soccer, 2026-12-12)', () => {
  // MaxPreps' roster pages stopped shipping __NEXT_DATA__ by 2026-12-12 (every roster read of that day's soccer
  // refresh failed on it); the same pageProps is a prop of the page wrapper's element in the flight stream.
  const html = fixture('app-router-2026-12-mitty-soccer');
  const SOCCER_GIRLS_2026_27 = '893e6888-5e0c-48eb-b952-16ac29e0ae0a';
  const MITTY = '0f63870a-34f3-4d5b-9dbf-653c8410f969';
  const parseIt = (h: string) => parseRosterPage(h, { expectedTeamId: MITTY, sportSeasonId: SOCCER_GIRLS_2026_27, url: 'test' });
  const fail = (message: string): never => {
    throw new MaxPrepsError(message, { url: 'test' });
  };

  it('has no __NEXT_DATA__, and reads every row from the flight stream, each checked against the rendered table', () => {
    expect(html).not.toContain('__NEXT_DATA__');
    const page = parseIt(html);
    expect(page.players).toHaveLength(26);
    expect(page.warnings).toEqual([]);
    expect(page.players[0]).toMatchObject({ fullName: 'Megan Azevedo', grade: 12, positions: ['GK'], jersey: '0' });
  });

  it('reads the same players as the Pages Router page carrying the same pageProps', () => {
    const data = flightRosterNextData(html, fail);
    const pages = html.replace('</body>', `<script id="__NEXT_DATA__" type="application/json">${JSON.stringify(data)}</script></body>`);
    expect(parseIt(pages)).toEqual(parseIt(html));
  });

  it('fails loudly on a flight reference inside a roster row, rather than guessing at it', () => {
    const referenced = html.replace('\\"Azevedo\\"', '\\"$12:3:lastName\\"');
    expect(referenced).not.toBe(html);
    expect(() => parseIt(referenced)).toThrow(/athleteData\[0\]\[6\] holds "\$12:3:lastName", a reference this parser does not follow/);
  });

  it('says so when a page has neither __NEXT_DATA__ nor a flight stream', () => {
    expect(() => parseIt('<html><body><table></table></body></html>')).toThrow(/neither a __NEXT_DATA__ script tag nor a flight stream/);
  });
});
