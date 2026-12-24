/**
 * The National Indoor Tournament Qualifier season's data (DESIGN §49.8, DATA-SOURCES §1.16d):
 *
 * - data/field-hockey/nitq.json, every site read so far: it validates and every join holds; each site is the
 *   registry's (src/domain/tournaments/nitq-season.ts) by its first day; src/store/tournaments/live-event-files.ts serves each for its
 *   `nitq/<site>` key; and the shapes TourneyMachine's HTML pages give (one venue with no coordinates, indoor
 *   divisions, crossovers fed from pool places with a bracket layout) hold, and a bad file is refused.
 * - data/field-hockey/nitq-qualified.json, USA Field Hockey's lists: it validates, and each list names a site read.
 *
 * The refresh job (.github/workflows/update-data-nitq.yml) runs this file before it commits a new read, so nothing
 * here may depend on how far a site has got.
 */

import { readFileSync } from 'node:fs';
import path from 'node:path';

import { describe, expect, it } from 'vitest';

import {
  festivalDivisionSlugs,
  festivalInfo,
  festivalTeamSlugs,
  getFestival,
  getNitqOfficial,
  nitqSites,
  nitqTeamSlugs,
} from '../../src/store/tournaments/live-event-files';
import { nitqSiteKey } from '../../src/domain/tournaments/event-keys';
import { festivalSlots } from '../../src/domain/tournaments/event-slots';
import type { FestivalFile } from '../../src/domain/tournaments/event-file-schema';
import { NITQ_SEASON, nitqSite } from '../../src/domain/tournaments/nitq-season';
import {
  NitqOfficialFileSchema,
  NitqSeasonFileSchema,
  type NitqOfficialFile,
  type NitqSeasonFile,
  loadNitqOfficial,
  loadNitqSeason,
} from '../../src/domain/tournaments/nitq-schema';
import { stableStringify } from '../../src/core/stable-json';
import { REPO } from '../support/helpers';

const read = (name: string) => readFileSync(path.join(REPO, 'data', 'field-hockey', name), 'utf8');
const text = read('nitq.json');
const raw = JSON.parse(text) as NitqSeasonFile;
const officialText = read('nitq-qualified.json');
const official = JSON.parse(officialText) as NitqOfficialFile;
const entries = Object.entries(raw.sites);

function bad(edit: (f: NitqSeasonFile) => void): () => NitqSeasonFile {
  const copy = structuredClone(raw);
  edit(copy);
  return () => loadNitqSeason(copy);
}
const first = (f: NitqSeasonFile): FestivalFile => Object.values(f.sites)[0]!;

describe('data/field-hockey/nitq.json', () => {
  it('validates, is committed in canonical form, and holds at least one site', () => {
    expect(NitqSeasonFileSchema.safeParse(raw).success).toBe(true);
    expect(stableStringify(raw)).toBe(text);
    expect(entries.length).toBeGreaterThan(0);
  });

  it('is served site by site, in the host table’s order, each for its own key', () => {
    const order = NITQ_SEASON.sites.map((s) => s.slug).filter((s) => raw.sites[s]);
    expect(nitqSites().map((s) => s.site.slug)).toEqual(order);
    for (const [slug, file] of entries) {
      const key = nitqSiteKey(slug);
      const served = getFestival(key);
      expect({ ...served, teams: [] }).toEqual({ ...file, teams: [] });
      expect(festivalDivisionSlugs(key)).toEqual(file.divisions.map((d) => d.slug));
      expect(festivalTeamSlugs(key)).toHaveLength(file.teams.length);
    }
  });

  it('gives every team of the season its own slug, the season’s one follow list keying off a slug alone', () => {
    const slugs = nitqTeamSlugs();
    expect(new Set(slugs).size).toBe(slugs.length);
    expect(slugs).toHaveLength(entries.reduce((n, [, f]) => n + f.teams.length, 0));
  });

  it('suffixes a later site’s team slug that an earlier site took, and leaves the earlier one', () => {
    const [a, b] = NITQ_SEASON.sites;
    const site = first(raw);
    const twin = structuredClone(site);
    twin.tournament = { ...twin.tournament, id: `${twin.tournament.id}x`, startDate: b!.startDate };
    const loaded = loadNitqSeason({ sites: { [a!.slug]: { ...site, tournament: { ...site.tournament, startDate: a!.startDate } }, [b!.slug]: twin } });
    expect(loaded.sites[a!.slug]!.teams.map((t) => t.slug)).toEqual(site.teams.map((t) => t.slug));
    expect(loaded.sites[b!.slug]!.teams.map((t) => t.slug)).toEqual(site.teams.map((t) => `${t.slug}-${b!.slug}`));
  });

  it('plays each site on the registry’s dates, on Eastern Standard Time, at one venue in the registry’s town', () => {
    for (const [slug, f] of entries) {
      const site = nitqSite(slug)!;
      const t = f.tournament;
      expect([t.startDate, t.endDate, t.timeZone, t.utcOffset], slug).toEqual([site.startDate, site.endDate, 'America/New_York', '-05:00']);
      expect([t.venue.city, t.venue.state], slug).toEqual([site.city, site.state]);
      expect(t.venues, slug).toBeUndefined();
      expect(festivalInfo(nitqSiteKey(slug)).tournamentId).toBe(t.id);
    }
  });

  it('hosts the registry’s age groups, indoors', () => {
    for (const [slug, f] of entries) {
      expect(f.divisions.map((d) => d.short.slice(0, 3)).sort(), slug).toEqual([...nitqSite(slug)!.ages].sort());
      for (const d of f.divisions) expect(d.format, `${slug} ${d.name}`).toBe('Indoor');
    }
  });

  it('feeds every crossover from pool places of its own division, and draws each in the bracket', () => {
    for (const [slug, f] of entries) {
      const pools = new Map(f.divisions.flatMap((d) => d.pools.map((p) => [p.id, d.key])));
      for (const g of f.games.filter((x) => x.kind === 'placement')) {
        expect(g.layout, `${slug} ${g.number}`).not.toBeNull();
        for (const s of g.sides) expect(pools.get(s.source!.poolId), `${slug} ${g.number}`).toBe(g.divisionKey);
      }
    }
  });

  it('groups each site’s games into time slots of the schedule length', () => {
    for (const [slug] of entries) {
      const minutes = festivalInfo(nitqSiteKey(slug)).scheduleGameMinutes;
      for (const slot of festivalSlots(getFestival(nitqSiteKey(slug)), minutes)) {
        expect(Date.parse(slot.endUtc) - Date.parse(slot.startUtc)).toBe(minutes * 60_000);
      }
    }
  });
});

describe('a bad NITQ season file is refused', () => {
  const slug = entries[0]![0];

  it('refuses a site the host table does not have, or one on another first day', () => {
    expect(bad((f) => void (f.sites.nowhere = first(f)))).toThrow(/nowhere is not a site/);
    // A day early: the file is otherwise whole, so only the registry's check refuses it.
    const early = new Date(Date.parse(`${raw.sites[slug]!.tournament.startDate}T12:00:00Z`) - 86_400_000).toISOString().slice(0, 10);
    expect(bad((f) => void (f.sites[slug]!.tournament.startDate = early))).toThrow(/as the host table says/);
  });

  it('refuses one tournament under two sites', () => {
    expect(entries.length).toBeGreaterThan(1);
    expect(bad((f) => void (f.sites[entries[1]![0]]!.tournament.id = entries[0]![1].tournament.id))).toThrow(/are the same tournament/);
  });

  it('refuses a crossover with no layout, or fed from a place its pool does not have', () => {
    const [s, f] = entries.find(([, x]) => x.games.some((g) => g.kind === 'placement'))!;
    const i = f.games.findIndex((g) => g.kind === 'placement');
    expect(bad((c) => void (c.sites[s]!.games[i]!.layout = null))).toThrow('a placement game has a bracket layout');
    expect(bad((c) => void (c.sites[s]!.games[i]!.sides[0]!.source!.place = 99))).toThrow(/has no place 99/);
  });

  it('refuses a format the schema does not know, and anything beside the sites', () => {
    expect(bad((f) => void ((first(f).divisions[0] as { format: string }).format = 'Beach'))).toThrow();
    expect(bad((f) => void ((f as unknown as Record<string, unknown>).extra = 1))).toThrow();
  });
});

describe('data/field-hockey/nitq-qualified.json', () => {
  it('validates, is committed in canonical form, and is what the loader serves', () => {
    expect(NitqOfficialFileSchema.safeParse(official).success).toBe(true);
    expect(stableStringify(official)).toBe(officialText);
    expect(getNitqOfficial()).toEqual(official);
    expect(official.url).toBe(NITQ_SEASON.qualifiedUrl);
  });

  it('lists at most the places a site sends on, once per site and age group', () => {
    const seen = new Set<string>();
    for (const list of official.lists) {
      expect(list.teams.length, list.heading).toBeLessThanOrEqual(NITQ_SEASON.perSite);
      const id = `${list.tournamentId ?? list.heading} ${list.age}`;
      expect(seen.has(id), id).toBe(false);
      seen.add(id);
    }
  });

  it('refuses a list of another age group, or with no teams', () => {
    const list = official.lists[0]!;
    expect(() => loadNitqOfficial({ ...official, lists: [{ ...list, age: 'U14' }] })).toThrow();
    expect(() => loadNitqOfficial({ ...official, lists: [{ ...list, teams: [] }] })).toThrow();
  });
});
