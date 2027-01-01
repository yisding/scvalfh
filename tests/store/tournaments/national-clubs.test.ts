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
import { eventClubs, findNationalClub, loadNationalClubs, rootClub, tieArchivedTeam, tieTeam } from '../../../src/domain/tournaments/national-club-registry';
import { clubDisplayName } from '../../../src/domain/clubs/clubs-schema';
import { descriptionWords, NationalClubsFileSchema, type NationalClubsFile } from '../../../src/domain/tournaments/national-clubs-schema';
import { getClub } from '../../../src/store/clubs/clubs';
import { readPastEditions } from '../../../src/store/tournaments/past-results';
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
      // A siteClub is a claim about the names the club's prefixes match; with no prefix it is this site's own club, whose
      // evidence is in clubs.json.
      const claimsSiteClub = c.siteClub !== undefined && c.match.length > 0;
      if (c.region !== undefined || c.california || c.norCal || claimsSiteClub || c.website || c.description) {
        expect((c.evidence ?? []).length, c.slug).toBeGreaterThan(0);
      }
      if (c.norCal) expect(c.california, c.slug).toBe(true);
      if (c.description) expect(descriptionWords(c.description), c.slug).toBeLessThanOrEqual(25);
      for (const e of c.evidence ?? []) expect(e.quote.trim().length, c.slug).toBeGreaterThan(0);
    }
  });

  it('ties a club no name reaches by hand: one of this site’s own, with an archived team that says so', () => {
    const named = new Set(raw.teams.map((t) => t.club));
    const members = new Set(raw.clubs.flatMap((c) => c.joint?.members ?? []));
    const byEvent = new Set(Object.values(raw.events).flatMap((e) => Object.entries(e.overrides ?? {}).flatMap(([s, o]) => (o.match ? [s] : []))));
    const handTied = new Set(readPastEditions(REPO).flatMap((e) => e.divisions.flatMap((d) => d.teams.map((t) => t.club))));
    const unnamed = raw.clubs.filter((c) => c.match.length === 0 && !c.joint && !named.has(c.slug) && !members.has(c.slug) && !byEvent.has(c.slug));
    expect(unnamed.map((c) => c.slug)).toEqual(['roseville-fhc', 'sc-royals', 'sj-khalsa', 'socal-strikers']);
    for (const c of unnamed) {
      expect(c.siteClub, c.slug).toBeDefined();
      expect(handTied.has(c.siteClub!), c.slug).toBe(true);
    }
  });

  it('gives a club of this site one registry club: HTC CA is /clubs’ HTC, and HTC of Connecticut is not', () => {
    // A program has no page of its own, so it may name its parent's club.
    const roots = raw.clubs.filter((c) => c.siteClub !== undefined && c.programOf === undefined);
    expect(new Set(roots.map((c) => c.siteClub)).size).toBe(roots.length);
    expect(roots.find((c) => c.siteClub === 'htc')!.slug).toBe('htc-ca');
    const conn = raw.clubs.find((c) => c.slug === 'htc-fhc')!;
    expect([conn.state, conn.siteClub]).toEqual(['CT', undefined]);
    for (const c of raw.clubs.filter((x) => x.programOf !== undefined && x.siteClub !== undefined)) {
      expect(raw.clubs.find((p) => p.slug === c.programOf)!.siteClub, c.slug).toBe(c.siteClub);
    }
  });

  it('names a club of this site as its page at /clubs does (DESIGN §75.2)', () => {
    for (const c of raw.clubs) {
      if (c.siteClub === undefined || c.programOf !== undefined) continue;
      expect(c.name, c.slug).toBe(clubDisplayName(getClub(c.siteClub)!));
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
    // Shooting Star's research gives "Breakaway Recruit - Empower" to Empower; the rating to no club.
    expect(tieTeam(raw, 'Breakaway Recruit - Empower', 'shootingstar').club).toBe('empower-fha');
    expect(tieTeam(raw, 'Breakaway Recruit - Empower')).toEqual({ club: null, via: 'team' });
    // Alpha and Empower's joint squad is a club of its own at both (DESIGN §52.2).
    for (const event of ['shootingstar', undefined]) expect(tieTeam(raw, 'Alpha - Empower U12', event).club).toBe('alpha-empower');
    // A club an event does not list is no club there: Rocky Mountain FHC is the Winter Escape's, not the qualifier's.
    expect(tieTeam(raw, 'Rocky Mountain FHC U14', 'nitq')).toEqual({ club: null, via: 'none' });
    expect(tieTeam(raw, 'Rocky Mountain FHC U14', 'winterescape').club).toBe('rocky-mountain');
    expect(tieTeam(raw, 'Rocky Mountain FHC U14').club).toBe('rocky-mountain');
  });

  it('ties the 2026-12-21 research: a club’s own name, a team entry, and a shared word left untied', () => {
    expect(tieTeam(raw, 'MAYHEM Blaze', 'nitq')).toEqual({ club: 'mayhem', via: 'prefix' });
    expect(tieTeam(raw, 'SI Huskies', 'nitq')).toEqual({ club: 'strong-island', via: 'team' });
    expect(tieTeam(raw, 'Surge Orange', 'nitq')).toEqual({ club: 'electric-surge', via: 'team' });
    // Summit's seven at Fitchburg, none of them entered as Summit.
    for (const name of ['U16 Liberty', 'U16 major', 'U16 monadnock', 'U16 Monroe', 'U19 kearsarge', 'U19 Monadnock', 'U19 Washington']) {
      expect(tieTeam(raw, name, 'nitq'), name).toEqual({ club: 'summit', via: 'team' });
    }
    // Two New York clubs are Stampedes; USA Field Hockey's assignments send only Williamsville's to these qualifiers
    // (§64.1). Many clubs name a team Storm: these are MetroWest's, by the owner's word and by LIFT's own page (§76.11).
    expect(tieTeam(raw, 'Stampede U19 Black', 'nitq')).toEqual({ club: 'williamsville-stampede', via: 'team' });
    expect(tieTeam(raw, 'Storm U14', 'winterescape')).toEqual({ club: 'metrowest-storm', via: 'team' });
    expect(tieTeam(raw, 'Storm/LIFT', 'winterescape')).toEqual({ club: 'metrowest-storm', via: 'prefix' });
    expect(tieTeam(raw, 'Williamsville Stampede U16 Black', 'nitq').club).toBe('williamsville-stampede');
    // Elite H is USA Field Hockey's New York member club, not CT Elite, whose region and website it once had. Its own site
    // was found on 2026-12-25 (DATA-SOURCES §1.16o).
    const eliteH = raw.clubs.find((c) => c.slug === 'elite-h')!;
    expect(eliteH.state).toBe('NY');
    expect(eliteH.region).toBe('Binghamton, N.Y.');
    expect(eliteH.website).toBe('https://elitehfieldhockey.com/');
  });

  it('ties a name at some rated events alone where the registry says so, and nowhere else (DESIGN §76.12)', () => {
    for (const edition of ['winter-escape-2024', 'winter-escape-2025', 'winter-escape-2026']) expect(tieArchivedTeam(raw, 'Storm', edition), edition).toEqual({ club: 'metrowest-storm', via: 'team' });
    expect(tieArchivedTeam(raw, 'Storm', 'nitq-brighton-2025')).toEqual({ club: 'cfhc', via: 'team' });
    expect(tieArchivedTeam(raw, 'Storm', 'ncc-2026')).toEqual({ club: null, via: 'team' });
    expect(tieTeam(raw, 'Storm').club).toBeNull();
    // A name with nothing of its own at the event is tied as everywhere.
    expect(tieArchivedTeam(raw, 'Rocky Mountain FHC U14', 'winter-escape-2026')).toEqual(tieTeam(raw, 'Rocky Mountain FHC U14'));
  });

  it('ties a program’s team to the program, whose root is its parent', () => {
    expect(tieTeam(raw, 'NorCal Wolves U16').club).toBe('norcal-wolves');
    expect(tieTeam(raw, 'NorCal Wolves U16', 'festival').club).toBe('norcal-wolves');
    expect(rootClub(raw, 'norcal-wolves')).toBe('norcal-impact');
    expect(rootClub(raw, 'htc-ca')).toBe('htc-ca');
  });

  it('says one thing of a club at every event: its entry’s region, website and description, under the name its page has (DESIGN §74.1)', () => {
    for (const event of Object.keys(raw.events)) {
      for (const c of eventClubs(raw, event).clubs) {
        const own = raw.clubs.find((x) => x.slug === c.slug)!;
        expect([c.name, c.region, c.website, c.description], `${event} ${c.slug}`).toEqual([raw.clubs.find((x) => x.slug === rootClub(raw, c.slug))!.name, own.region ?? null, own.website ?? null, own.description ?? null]);
      }
    }
  });

  it('sends a club at an event to its own page, and a program to its parent’s', () => {
    for (const event of Object.keys(raw.events)) {
      for (const c of eventClubs(raw, event).clubs) expect(c.page, `${event} ${c.slug}`).toBe(rootClub(raw, c.slug));
    }
    expect(eventClubs(raw, 'festival').clubs.find((c) => c.slug === 'norcal-wolves')!.page).toBe('norcal-impact');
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

  it('refuses a club listed without a team that has nothing to say, or whose page is another club’s (DESIGN §82)', () => {
    for (const k of ['state', 'website', 'description'] as const) {
      expect(bad((f) => delete at('door5')(f)[k]), k).toThrow('door5 has a page with no team on it, so it needs a state, a website and a description');
    }
    const said = 'is a program, a joint squad or a club of /clubs, whose page is not this entry\'s';
    expect(bad((f) => (at('door5')(f).programOf = 'agh'))).toThrow(`door5 ${said}`);
    expect(bad((f) => (at('sf-hawks')(f).listed = true))).toThrow(`sf-hawks ${said}`);
  });

  it('names a siteClub that is not a club on this site', () => {
    expect(bad((f) => (at('sf-hawks')(f).siteClub = 'no-such-club'))).toThrow(
      'national-clubs: sf-hawks names siteClub no-such-club, which is not a club in data/field-hockey/clubs.json',
    );
  });

  it('refuses a website or a description for a club /clubs has them for (DESIGN §75.2)', () => {
    const said = 'sf-hawks\'s website and description are sf-hawks\'s in data/field-hockey/clubs.json';
    expect(bad((f) => (at('sf-hawks')(f).website = 'https://example.org/'))).toThrow(said);
    expect(bad((f) => (at('sf-hawks')(f).description = 'A club.'))).toThrow(said);
  });

  it('refuses a program of a program, or of no club', () => {
    expect(bad((f) => (at('agh')(f).programOf = 'norcal-wolves'))).toThrow('norcal-wolves is itself a program of norcal-impact');
    expect(bad((f) => (at('agh')(f).programOf = 'no-such-club'))).toThrow('no-such-club is not another club');
  });

  it('refuses an event club, override or team tie that is not one of the event’s clubs', () => {
    expect(bad((f) => f.events.festival!.clubs.push('no-such-club'))).toThrow('no-such-club is not a club');
    expect(bad((f) => f.events.festival!.clubs.push('agh'))).toThrow('agh is listed twice');
    expect(bad((f) => ((f.events.festival!.overrides ??= {})['adk'] = { match: ['adk one'] }))).toThrow("adk is not one of the event's clubs");
    expect(bad((f) => (f.events.winterescape!.teams = [{ name: 'Ambush', club: 'adk-2' }]))).toThrow("adk-2 is not one of the event's clubs");
  });

  it('refuses a tie at one event to no club, or at an event the name is not checked at', () => {
    const storm = (f: NationalClubsFile) => f.teams.find((t) => t.name === 'Storm')!;
    expect(bad((f) => (storm(f).clubAt = { 'winter-escape-2026': 'no-such-club' }))).toThrow('no-such-club is not a club');
    expect(bad((f) => (storm(f).clubAt = { 'cal-cup-2026': 'metrowest-storm' }))).toThrow("cal-cup-2026 is not one of Storm's events");
  });

  it('refuses a club no prefix, event, teams entry or siteClub can reach', () => {
    const unnamed = (f: NationalClubsFile) => {
      f.teams = f.teams.filter((t) => t.club !== 'kings');
    };
    // Its archived teams are tied by hand to its siteClub, which reaches it.
    expect(bad(unnamed)).not.toThrow();
    const unreachable = (f: NationalClubsFile) => {
      unnamed(f);
      delete at('kings')(f).siteClub;
    };
    expect(bad(unreachable)).toThrow(/kings has no prefix/);
    // A tie at one event reaches it as well.
    expect(
      bad((f) => {
        unreachable(f);
        f.teams.find((t) => t.name === 'Storm')!.clubAt = { 'winter-escape-2026': 'kings' };
      }),
    ).not.toThrow();
  });
});
