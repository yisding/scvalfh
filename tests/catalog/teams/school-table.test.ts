/**
 * One school, one record (src/catalog/schools/table/), whatever sports it plays.
 *
 * Every sport's registry (src/catalog/teams/registry/**) lists a team as a short entry that names its school, and
 * src/catalog/teams/registry/seed.ts `teamSeeds` joins the two. So a school's name, mascot, colors, MaxPreps root, si.com school id
 * and address cannot differ between two sports' builds: there is one copy. These tests hold the table and the join
 * to that, and to the three values the join takes from the sport.
 *
 *   The school's: id, slug, name, short name, acronym, mascot, city, section, colors and their source, its MaxPreps
 *                 root (`/ca/<city>/<school>/`), its si.com school id, its VNN site id, its address, and its usual
 *                 2-letter abbr and aliases.
 *   The team's:   league and division, the si.com team, and an abbr or aliases of its own where the sport needs
 *                 them (an abbr is unique within one build, and a sport's sources spell a school their own ways).
 */
import { describe, expect, it } from 'vitest';

import { MAXPREPS_TEAM_PATH, teamSeeds, type Seed } from '../../../src/catalog/teams/registry/seed';
import { SEEDS_BY_SPORT } from '../../../src/catalog/teams/all-sports-seeds';
import { SCHOOLS, findSchool, schoolTableProblems } from '../../../src/catalog/schools/table';
import { SPORT_IDS, type SportId } from '../../../src/catalog/sports/current';

const ALL: Array<{ sport: SportId; seed: Seed }> = SPORT_IDS.flatMap((sport) => SEEDS_BY_SPORT[sport].map((seed) => ({ sport, seed })));

describe('the school table', () => {
  it('has no problem, and names one', () => {
    expect(schoolTableProblems(SCHOOLS)).toEqual([]);
    const [a, b] = SCHOOLS;
    expect(schoolTableProblems([a, { ...b, id: a.id }])).toEqual([`${b.slug}: id ${a.id} is another school's too`]);
    expect(schoolTableProblems([a, { ...b, slug: a.slug }])).toEqual([`${a.slug}: slug listed twice`]);
    expect(schoolTableProblems([{ ...a, maxprepsPath: `${a.maxprepsPath}soccer/girls/winter/` }])).toHaveLength(1);
  });

  it('holds only schools some sport’s registry lists, and every school a registry lists', () => {
    const used = new Set(ALL.map((e) => e.seed.slug));
    expect(SCHOOLS.map((s) => s.slug).filter((slug) => !used.has(slug))).toEqual([]);
    for (const { sport, seed } of ALL) expect(findSchool(seed.slug)?.id, `${sport} ${seed.slug}`).toBe(seed.id);
  });

  it('is shared: most schools are in more than one sport’s registry', () => {
    const sportsOf = new Map<string, number>();
    for (const { seed } of ALL) sportsOf.set(seed.slug, (sportsOf.get(seed.slug) ?? 0) + 1);
    expect([...sportsOf.values()].filter((n) => n > 1).length).toBeGreaterThan(100);
  });
});

describe('a registry team (src/catalog/teams/registry/seed.ts teamSeeds)', () => {
  it('is in a registry once', () => {
    for (const sport of SPORT_IDS) {
      const slugs = SEEDS_BY_SPORT[sport].map((s) => s.slug);
      expect(slugs.filter((slug, i) => slugs.indexOf(slug) !== i), sport).toEqual([]);
    }
  });

  it('carries its school’s facts as the table has them', () => {
    for (const { sport, seed } of ALL) {
      const school = findSchool(seed.slug)!;
      expect(
        { id: seed.id, name: seed.name, shortName: seed.shortName, acronym: seed.acronym, mascot: seed.mascot, city: seed.city, section: seed.section, colors: seed.colors, colorSource: seed.colorSource },
        `${sport} ${seed.slug}`,
      ).toEqual({ id: school.id, name: school.name, shortName: school.shortName, acronym: school.acronym, mascot: school.mascot, city: school.city, section: school.section, colors: school.colors, colorSource: school.colorSource });
    }
  });

  it('is on its sport’s page under the school’s MaxPreps root', () => {
    for (const { sport, seed } of ALL) {
      const school = findSchool(seed.slug)!;
      const sportPath = MAXPREPS_TEAM_PATH[sport];
      expect(seed.maxprepsPath, `${sport} ${seed.slug}`).toBe(school.maxprepsPath === null || sportPath === null ? null : `${school.maxprepsPath}${sportPath}`);
    }
    expect(SEEDS_BY_SPORT.soccer.find((s) => s.slug === 'gunn')?.maxprepsPath).toBe('/ca/palo-alto/gunn-titans/soccer/girls/winter/');
    expect(SEEDS_BY_SPORT.basketball.find((s) => s.slug === 'gunn')?.maxprepsPath).toBe('/ca/palo-alto/gunn-titans/basketball/');
    expect(SEEDS_BY_SPORT['val-soccer'].every((s) => s.maxprepsPath === null)).toBe(true);
  });

  it('has the school’s si.com id exactly where the sport’s si.com team is recorded, and that team’s id from its slug', () => {
    for (const { sport, seed } of ALL) {
      const school = findSchool(seed.slug)!;
      expect(seed.sbliveSchoolId, `${sport} ${seed.slug}`).toBe(seed.sbliveSlug === undefined ? undefined : school.sbliveSchoolId);
      if (seed.sbliveSlug !== undefined) expect(seed.sbliveSlug.startsWith(`${seed.sbliveTeamId}-`), `${sport} ${seed.slug}`).toBe(true);
      else expect(seed.sbliveTeamId, `${sport} ${seed.slug}`).toBeUndefined();
    }
  });

  it('has the school’s VNN calendar in field hockey alone', () => {
    for (const { sport, seed } of ALL) {
      expect(seed.vnnSiteId, `${sport} ${seed.slug}`).toBe(sport === 'field-hockey' ? findSchool(seed.slug)!.vnnSiteId : undefined);
    }
    expect(SEEDS_BY_SPORT['field-hockey'].some((s) => s.vnnSiteId !== undefined)).toBe(true);
  });

  it('takes the school’s abbr and aliases unless the entry gives its own', () => {
    const gunn = findSchool('gunn')!;
    const [plain] = teamSeeds('soccer', 'scval', [{ school: 'gunn', division: 'de-anza' }]);
    expect([plain.abbr, plain.aliases, plain.league, plain.division]).toEqual([gunn.abbr, gunn.aliases, 'scval', 'de-anza']);
    expect(plain.sbliveTeamId).toBeUndefined();
    expect(plain.sbliveSchoolId).toBeUndefined();
    const [own] = teamSeeds('soccer', 'scval', [{ school: 'gunn', division: 'de-anza', abbr: 'GU', aliases: ['Gunn'], sblive: '367042-gunn-titans' }]);
    expect([own.abbr, own.aliases]).toEqual(['GU', ['Gunn']]);
    expect([own.sbliveTeamId, own.sbliveSlug, own.sbliveSchoolId]).toEqual(['367042', '367042-gunn-titans', gunn.sbliveSchoolId]);
  });

  it('refuses a school the table lacks and a si.com slug with no team id', () => {
    expect(() => teamSeeds('soccer', 'scval', [{ school: 'no-such-school', division: 'de-anza' }])).toThrow(/no school 'no-such-school' in src\/catalog\/schools\/table/);
    expect(() => teamSeeds('soccer', 'scval', [{ school: 'gunn', division: 'de-anza', sblive: 'gunn-titans' }])).toThrow(/does not start with a team id/);
  });
});
