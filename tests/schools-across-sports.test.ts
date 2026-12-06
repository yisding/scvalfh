/**
 * One school, one set of facts, in every sport's registry.
 *
 * A school that plays several of the site's sports has a seed in each sport's registry (lib/registry/**), written
 * out again (basketball's are mostly built from soccer's, lib/registry/basketball/from-soccer.ts; the rest are
 * literals), and an address in each sport's data/<sport>/schools.json. Nothing made the copies agree but care.
 * These tests do: what belongs to the school must be the same wherever the school appears, and only what belongs
 * to a team in one sport may differ.
 *
 *   The school's: id, slug, name, short name, acronym, mascot, city, section, colors and their source, its MaxPreps
 *                 school path (`/ca/<city>/<school>/`), its si.com school id, its VNN site id, its address.
 *   The team's:   league and division, data coverage, the sport part of the MaxPreps path, the si.com team id and
 *                 slug, the 2-letter abbr (unique within one build, so two builds may settle a clash differently),
 *                 and the aliases (a sport's sources spell a school their own ways).
 */
import { readFileSync } from 'node:fs';
import path from 'node:path';

import { describe, expect, it } from 'vitest';

import type { Seed } from '../lib/registry/seed';
import { SEEDS_BY_SPORT } from '../lib/schools/other-sports';
import { SPORT_IDS, type SportId } from '../lib/sports/current';

/** `/ca/palo-alto/castilleja-gators/soccer/girls/winter/` → `/ca/palo-alto/castilleja-gators/`. */
function schoolPath(maxprepsPath: string | null): string | null {
  if (maxprepsPath === null) return null;
  const parts = maxprepsPath.split('/').filter(Boolean);
  return `/${parts.slice(0, 3).join('/')}/`;
}

/** What a seed says about the school itself. */
const schoolFacts = (s: Seed) => ({
  slug: s.slug,
  name: s.name,
  shortName: s.shortName,
  acronym: s.acronym,
  mascot: s.mascot,
  city: s.city,
  section: s.section,
  colors: s.colors,
  colorSource: s.colorSource,
});

/** Every seed of every registry, by school id. */
const BY_SCHOOL = new Map<string, Array<{ sport: SportId; seed: Seed }>>();
for (const sport of SPORT_IDS) {
  for (const seed of SEEDS_BY_SPORT[sport]) BY_SCHOOL.set(seed.id, [...(BY_SCHOOL.get(seed.id) ?? []), { sport, seed }]);
}
const SHARED = [...BY_SCHOOL.values()].filter((entries) => entries.length > 1);

describe('a school in more than one sport’s registry', () => {
  it('is there at all: the registries overlap, so these tests check something', () => {
    expect(SHARED.length).toBeGreaterThan(100);
  });

  it('appears once per registry', () => {
    for (const entries of BY_SCHOOL.values()) {
      const sports = entries.map((e) => e.sport);
      expect(new Set(sports).size, `${entries[0].seed.slug} in ${sports.join(', ')}`).toBe(sports.length);
    }
  });

  it('has one slug per school and one school per slug across every registry', () => {
    const idBySlug = new Map<string, string>();
    for (const [id, entries] of BY_SCHOOL) {
      for (const { sport, seed } of entries) {
        expect(idBySlug.get(seed.slug) ?? id, `${sport} ${seed.slug}`).toBe(id);
        idBySlug.set(seed.slug, id);
      }
    }
  });

  it('has the same name, short name, acronym, mascot, city, section and colors in each', () => {
    for (const entries of SHARED) {
      const [first, ...rest] = entries;
      for (const other of rest) {
        expect(schoolFacts(other.seed), `${first.seed.slug}: ${other.sport} against ${first.sport}`).toEqual(schoolFacts(first.seed));
      }
    }
  });

  it('is on one MaxPreps school path, each sport’s page under it', () => {
    for (const entries of SHARED) {
      const paths = entries.flatMap((e) => (e.seed.maxprepsPath === null ? [] : [{ sport: e.sport, path: schoolPath(e.seed.maxprepsPath) }]));
      for (const p of paths) expect(p.path, `${entries[0].seed.slug}: ${p.sport} against ${paths[0].sport}`).toBe(paths[0].path);
    }
  });

  it('has one si.com school id and one VNN site id wherever a registry records them', () => {
    for (const key of ['sbliveSchoolId', 'vnnSiteId'] as const) {
      for (const entries of SHARED) {
        const known = entries.flatMap((e) => (e.seed[key] === undefined ? [] : [{ sport: e.sport, value: e.seed[key] }]));
        for (const k of known) expect(k.value, `${entries[0].seed.slug} ${key}: ${k.sport} against ${known[0].sport}`).toBe(known[0].value);
      }
    }
  });
});

describe('a school’s address (data/<sport>/schools.json)', () => {
  const addresses = new Map<SportId, Record<string, unknown>>(
    SPORT_IDS.map((sport) => {
      const file = JSON.parse(readFileSync(path.join(import.meta.dirname, '..', 'data', sport, 'schools.json'), 'utf8')) as {
        schools: Record<string, unknown>;
      };
      return [sport, file.schools];
    }),
  );

  it('is the same in every sport’s file that has the school', () => {
    let compared = 0;
    for (const entries of SHARED) {
      const known = entries.flatMap((e) => {
        const address = addresses.get(e.sport)?.[e.seed.slug];
        return address === undefined ? [] : [{ sport: e.sport, address }];
      });
      for (const k of known.slice(1)) {
        compared += 1;
        expect(k.address, `${entries[0].seed.slug}: ${k.sport} against ${known[0].sport}`).toEqual(known[0].address);
      }
    }
    expect(compared).toBeGreaterThan(100);
  });
});
