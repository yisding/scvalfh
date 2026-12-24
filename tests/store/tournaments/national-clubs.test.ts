/**
 * The national club registry (data/field-hockey/national-clubs.json, DESIGN §56; contract src/domain/tournaments/national-clubs-schema.ts,
 * read rules src/domain/tournaments/national-club-registry.ts): the committed file's own invariants, the one rule that ties a team name
 * to a club with and without an event, and a bad file refused by name. Each event's teams against its clubs are
 * tests/store/tournaments/festival-clubs.test.ts (the festival) and the events' own file tests; the rating's use of it is
 * tests/data/club-rating-file.test.ts.
 */

import { readFileSync } from 'node:fs';
import path from 'node:path';

import { describe, expect, it } from 'vitest';

import { getNationalClubs } from '../../../src/store/tournaments/national-clubs';
import { eventClubs, findNationalClub, loadNationalClubs, rootClub, tieTeam } from '../../../src/domain/tournaments/national-club-registry';
import { descriptionWords, NationalClubsFileSchema, type NationalClubsFile } from '../../../src/domain/tournaments/national-clubs-schema';
import { getClub } from '../../../src/store/clubs/clubs';
import { REPO } from '../../support/helpers';

const raw = JSON.parse(readFileSync(path.join(REPO, 'data/field-hockey/national-clubs.json'), 'utf8')) as NationalClubsFile;
const registry = getNationalClubs();
const hasClub = (s: string) => getClub(s) !== undefined;

describe('data/field-hockey/national-clubs.json', () => {
  it('validates, every siteClub is a club on this site, and it is what the loader serves', () => {
    expect(NationalClubsFileSchema.safeParse(raw).success).toBe(true);
    expect(loadNationalClubs(raw, hasClub)).toEqual(raw);
    expect(registry).toEqual(raw);
    for (const c of raw.clubs) if (c.siteClub !== undefined) expect(getClub(c.siteClub), c.slug).toBeDefined();
  });

  it('holds the four events the tournament pages read', () => {
    expect(Object.keys(raw.events).sort()).toEqual(['festival', 'nitq', 'shootingstar', 'winterescape']);
  });

  it('names every club once, by its slug or an old slug', () => {
    const names = raw.clubs.flatMap((c) => [c.slug, ...(c.aliases ?? [])]);
    expect(new Set(names).size).toBe(names.length);
    for (const c of raw.clubs) for (const a of c.aliases ?? []) expect(findNationalClub(raw, a)!.slug).toBe(c.slug);
    expect(findNationalClub(raw, 'san-francisco-hawks')!.slug).toBe('sf-hawks');
    expect(findNationalClub(raw, 'no-such-club')).toBeUndefined();
  });

  it('gives a prefix to one club, and at each event to one of its clubs', () => {
    const prefixes = raw.clubs.flatMap((c) => c.match);
    expect(new Set(prefixes).size).toBe(prefixes.length);
    for (const event of Object.keys(raw.events)) {
      const atEvent = eventClubs(raw, event).clubs.flatMap((c) => c.match);
      expect(new Set(atEvent).size, event).toBe(atEvent.length);
    }
  });

  it('makes a program of a club that is no program itself: NorCal Wolves and Omega Blue', () => {
    const programs = raw.clubs.filter((c) => c.programOf !== undefined);
    expect(programs.map((c) => [c.slug, c.programOf])).toEqual([
      ['norcal-wolves', 'norcal-impact'],
      ['omega-blue', 'omega'],
    ]);
    for (const c of programs) {
      const parent = raw.clubs.find((p) => p.slug === c.programOf);
      expect(parent, c.slug).toBeDefined();
      expect(parent!.programOf, c.slug).toBeUndefined();
    }
  });

  it('cites evidence for every claim beyond a name, and keeps every description to 25 words', () => {
    for (const c of raw.clubs) {
      if (c.region !== undefined || c.california || c.norCal || c.siteClub !== undefined || c.website || c.description) {
        expect((c.evidence ?? []).length, c.slug).toBeGreaterThan(0);
      }
      if (c.norCal) expect(c.california, c.slug).toBe(true);
      if (c.description) expect(descriptionWords(c.description), c.slug).toBeLessThanOrEqual(25);
      for (const e of c.evidence ?? []) expect(e.quote.trim().length, c.slug).toBeGreaterThan(0);
    }
    for (const e of Object.values(raw.events)) {
      for (const [slug, o] of Object.entries(e.overrides ?? {})) if (o.description) expect(descriptionWords(o.description), slug).toBeLessThanOrEqual(25);
    }
  });

  it('lists at each event only clubs of the registry, each once', () => {
    const slugs = new Set(raw.clubs.map((c) => c.slug));
    for (const [event, e] of Object.entries(raw.events)) {
      expect(new Set(e.clubs).size, event).toBe(e.clubs.length);
      for (const s of e.clubs) expect(slugs.has(s), `${event} ${s}`).toBe(true);
    }
  });
});

describe('tieTeam: one rule for the events and the rating', () => {
  it('ties a name at an event only to that event’s clubs, and with no event to any club', () => {
    // Winter Escape leaves "Ambush" an automatic club; the rating ties it to Charlotte Ambush.
    expect(tieTeam(raw, 'Ambush', 'winterescape')).toEqual({ club: null, via: 'team' });
    expect(tieTeam(raw, 'Ambush')).toEqual({ club: 'charlotte-ambush', via: 'prefix' });
    // Shooting Star's research gives "Alpha - Empower" to Empower; the rating to the joint squad.
    expect(tieTeam(raw, 'Alpha - Empower U12', 'shootingstar').club).toBe('empower-fha');
    expect(tieTeam(raw, 'Alpha - Empower U12').club).toBe('alpha-empower');
    // A club an event does not list is no club there: Rocky Mountain FHC is the Winter Escape's, not the qualifier's.
    expect(tieTeam(raw, 'Rocky Mountain FHC U14', 'nitq')).toEqual({ club: null, via: 'none' });
    expect(tieTeam(raw, 'Rocky Mountain FHC U14', 'winterescape').club).toBe('rocky-mountain');
    expect(tieTeam(raw, 'Rocky Mountain FHC U14').club).toBe('rocky-mountain');
  });

  it('ties the 2026-12-21 research: a club’s own name, a team entry, and a shared word left untied', () => {
    expect(tieTeam(raw, 'MAYHEM Blaze', 'nitq')).toEqual({ club: 'mayhem', via: 'prefix' });
    expect(tieTeam(raw, 'SI Huskies', 'nitq')).toEqual({ club: 'strong-island', via: 'team' });
    expect(tieTeam(raw, 'Surge Orange', 'nitq')).toEqual({ club: 'electric-surge', via: 'team' });
    // Two New York clubs are Stampedes; USA Field Hockey's assignments send only Williamsville's to these qualifiers
    // (§64.1). Many clubs name a team Storm, and nothing says whose this one is.
    expect(tieTeam(raw, 'Stampede U19 Black', 'nitq')).toEqual({ club: 'williamsville-stampede', via: 'team' });
    expect(tieTeam(raw, 'Storm U14', 'winterescape')).toEqual({ club: null, via: 'team' });
    expect(tieTeam(raw, 'Williamsville Stampede U16 Black', 'nitq').club).toBe('williamsville-stampede');
    // Elite H is USA Field Hockey's New York member club, not CT Elite.
    const eliteH = raw.clubs.find((c) => c.slug === 'elite-h')!;
    expect(eliteH.region).toBe('New York');
    expect(eliteH.website).toBeUndefined();
  });

  it('ties a program’s team to the program, whose root is its parent', () => {
    expect(tieTeam(raw, 'NorCal Wolves U16').club).toBe('norcal-wolves');
    expect(tieTeam(raw, 'NorCal Wolves U16', 'festival').club).toBe('norcal-wolves');
    expect(rootClub(raw, 'norcal-wolves')).toBe('norcal-impact');
    expect(rootClub(raw, 'htc-ca')).toBe('htc-ca');
  });

  it('prints an event’s own name and facts where the event says otherwise', () => {
    const at = (event: string, slug: string) => eventClubs(raw, event).clubs.find((c) => c.slug === slug)!;
    expect(at('festival', 'mid-jersey-knights').name).toBe('Mid Jersey Knights');
    expect(at('winterescape', 'mid-jersey-knights').name).toBe('Mid-Jersey Knights FHC');
    expect(at('festival', 'summit').region).toBe('Henniker, N.H.');
    expect(at('shootingstar', 'summit').region).toBe('Bedford, N.H.');
  });
});

describe('a bad registry is refused', () => {
  function bad(edit: (f: NationalClubsFile) => void): () => NationalClubsFile {
    const copy = structuredClone(raw);
    edit(copy);
    return () => loadNationalClubs(copy, hasClub);
  }
  const at = (slug: string) => (f: NationalClubsFile) => f.clubs.find((c) => c.slug === slug)!;

  it('names a duplicate slug or alias, and a prefix two clubs claim', () => {
    expect(bad((f) => f.clubs.push({ ...f.clubs[0]!, match: ['zzz'], aliases: undefined, usafh: undefined }))).toThrow(`${raw.clubs[0]!.slug} is also`);
    expect(bad((f) => (at('agh')(f).aliases = ['sf-hawks']))).toThrow("sf-hawks is also agh's slug or alias");
    expect(bad((f) => (at('wizards')(f).match = ['agh']))).toThrow("agh is also agh's prefix");
  });

  it('refuses a prefix that is not lower case and single-spaced, at a club or an event', () => {
    expect(bad((f) => (at('windy-city')(f).match = ['Windy City']))).toThrow('Windy City is not a lower-case, single-spaced prefix');
    expect(bad((f) => (f.events.shootingstar!.overrides!['maine-styx']!.match = ['styx  x']))).toThrow('styx  x is not a lower-case, single-spaced prefix');
  });

  it('refuses a Northern California club that is not a California club', () => {
    expect(bad((f) => (at('sf-hawks')(f).california = false))).toThrow('a Northern California club is a California club');
  });

  it('refuses a region, a California flag, a siteClub, a website or a description with no evidence', () => {
    const claim = 'a region, California flag, siteClub, website or description cites its evidence';
    const bare = (f: NationalClubsFile) => {
      const c = at('agh')(f);
      for (const k of ['region', 'california', 'norCal', 'siteClub', 'website', 'description', 'evidence'] as const) delete c[k];
      return c;
    };
    expect(bad((f) => (bare(f).region = 'Somewhere, Pa.'))).toThrow(claim);
    expect(bad((f) => (bare(f).california = true))).toThrow(claim);
    expect(bad((f) => (bare(f).siteClub = 'htc'))).toThrow(claim);
    expect(bad((f) => (bare(f).website = 'https://example.org/'))).toThrow(claim);
    expect(bad((f) => (bare(f).description = 'A youth field hockey club.'))).toThrow(claim);
  });

  it('takes an http website and evidence page, for a club whose site serves no https, but not another scheme', () => {
    const http = (f: NationalClubsFile) => {
      const c = at('agh')(f);
      c.website = 'http://example.org/';
      c.evidence!.push({ url: 'http://example.org/teams.html', quote: 'A youth field hockey club.' });
    };
    expect(bad(http)).not.toThrow();
    expect(bad((f) => (at('agh')(f).website = 'ftp://example.org/'))).toThrow('expected an http(s) URL');
  });

  it('refuses a club description longer than 25 words', () => {
    const long = Array.from({ length: 26 }, () => 'word').join(' ');
    expect(bad((f) => (at('agh')(f).description = long))).toThrow('a club description is one sentence of at most 25 words');
  });

  it('names a siteClub that is not a club on this site', () => {
    expect(bad((f) => (at('htc-fhc')(f).siteClub = 'no-such-club'))).toThrow(
      'national-clubs: htc-fhc names siteClub no-such-club, which is not a club in data/field-hockey/clubs.json',
    );
  });

  it('refuses a program of a program, or of no club', () => {
    expect(bad((f) => (at('agh')(f).programOf = 'norcal-wolves'))).toThrow('norcal-wolves is itself a program of norcal-impact');
    expect(bad((f) => (at('agh')(f).programOf = 'no-such-club'))).toThrow('no-such-club is not another club');
  });

  it('refuses an event club, override or team tie that is not one of the event’s clubs', () => {
    expect(bad((f) => f.events.festival!.clubs.push('no-such-club'))).toThrow('no-such-club is not a club');
    expect(bad((f) => f.events.festival!.clubs.push('agh'))).toThrow('agh is listed twice');
    expect(bad((f) => (f.events.festival!.overrides!['adk'] = { name: 'ADK' }))).toThrow("adk is not one of the event's clubs");
    expect(bad((f) => (f.events.winterescape!.teams = [{ name: 'Ambush', club: 'adk-2' }]))).toThrow("adk-2 is not one of the event's clubs");
  });

  it('refuses a club no prefix, event or teams entry can reach', () => {
    const unreachable = (f: NationalClubsFile) => {
      f.teams = f.teams.filter((t) => t.club !== 'kings');
    };
    expect(bad(unreachable)).toThrow(/kings has no prefix/);
  });
});
