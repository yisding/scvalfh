/**
 * A school's campus address (src/catalog/schools/schools.ts, from the school table: src/catalog/schools/table/), and the game-address
 * rules every Directions link and the game page's WHERE line share (src/store/season/venue.ts).
 */

import { describe, expect, it } from 'vitest';

import { getLeagueTournament } from '../../src/store/season/postseason';
import { SCHOOL_ADDRESSES, schoolAddress } from '../../src/catalog/schools/schools';
import { SCHOOLS, schoolTableProblems } from '../../src/catalog/schools/table';
import { TEAMS } from '../../src/catalog/teams/teams';
import type { Game } from '../../src/model/game';
import { gameAddress, offCampusPlace } from '../../src/store/season/venue';
import { addressLine } from '../../src/domain/games/address-line';
import { game } from '../support/game-builder';

describe('a school’s address', () => {
  it('is there for every registry team, and for every school of the table', () => {
    for (const t of TEAMS) expect(schoolAddress(t.slug), t.slug).toBe(SCHOOL_ADDRESSES[t.slug]);
    expect(Object.keys(SCHOOL_ADDRESSES).sort()).toEqual(SCHOOLS.map((s) => s.slug).sort());
    expect(SCHOOLS.length).toBeGreaterThan(TEAMS.length);
  });

  it('is as MaxPreps gives it, ordinal suffixes lower-cased and ZIPs at five digits', () => {
    for (const s of SCHOOLS) {
      expect(s.address.street, s.slug).not.toMatch(/\d(ST|ND|RD|TH)\b/);
      expect(s.address.postalCode, s.slug).toMatch(/^\d{5}$/);
    }
    expect(addressLine({ street: '1 Main St', city: 'Sunnyvale', region: 'CA', postalCode: '94087' })).toBe('1 Main St, Sunnyvale, CA 94087');
  });

  it('a malformed record is a named problem, and an unknown slug is refused', () => {
    const fremont = SCHOOLS.find((s) => s.slug === 'fremont')!;
    const withAddress = (patch: Partial<typeof fremont.address>) => [{ ...fremont, address: { ...fremont.address, ...patch } }];
    expect(schoolTableProblems([fremont])).toEqual([]);
    expect(schoolTableProblems(withAddress({ postalCode: '94087-1234' }))).toEqual(['fremont: address postalCode 94087-1234 is not a five-digit ZIP code']);
    expect(schoolTableProblems(withAddress({ street: ' ' }))).toEqual(['fremont: address has no street']);
    expect(schoolTableProblems(withAddress({ region: 'California' }))).toEqual(['fremont: address region California is not a two-letter state code']);
    expect(() => schoolAddress('not-a-school')).toThrow(/no record for not-a-school/);
  });
});

describe('gameAddress (src/store/season/venue.ts)', () => {
  it('a home game is at the host school', () => {
    const g = game({ home: 'fremont', away: 'cupertino' });
    expect(gameAddress(g)).toMatchObject({ source: 'host-school', address: schoolAddress('fremont') });
    expect(gameAddress(g)?.school?.slug).toBe('fremont');
  });

  it('the game’s own address wins over the school’s', () => {
    const own = { street: '1 Field Rd', city: 'Sunnyvale', region: 'CA', postalCode: '94087' };
    const g = game({ home: 'fremont', away: 'cupertino' });
    const withOwn: Game = { ...g, venue: { ...g.venue, address: own } };
    expect(gameAddress(withOwn)).toEqual({ address: own, source: 'game', school: null });
  });

  it('a named venue that is a registry school is at that school; any other named venue has no address', () => {
    const g = game({ home: 'st-ignatius', away: 'scripps-ranch' });
    const atMitty: Game = { ...g, venue: { ...g.venue, name: 'Archbishop Mitty High School' } };
    expect(gameAddress(atMitty)).toMatchObject({ source: 'venue-school', address: schoolAddress('mitty') });
    const elsewhere: Game = { ...g, venue: { ...g.venue, name: 'Kezar Stadium' } };
    expect(gameAddress(elsewhere)).toBeNull();
  });

  it('a neutral site and a disputed host have no address', () => {
    const g = game({ home: 'fremont', away: 'cupertino' });
    expect(gameAddress({ ...g, site: 'neutral' })).toBeNull();
    expect(gameAddress({ ...g, provenance: { ...g.provenance, hostConflict: 'the official schedule has Cupertino hosting.' } }))
      .toBeNull();
  });

  it('a game whose note names another place is there, by the off-campus table: that school’s address, or none', () => {
    const noted = (home: string, text: string): Game => {
      const g = game({ home, away: 'fremont' });
      return { ...g, venue: { ...g.venue, text } };
    };
    const atVista = noted('mission-vista', 'Game played at Vista High School');
    expect(gameAddress(atVista)).toMatchObject({ source: 'off-campus', address: schoolAddress('vista') });
    expect(offCampusPlace(atVista)).toMatchObject({ school: { slug: 'vista' }, place: null, source: null });
    const atCollege = noted('lick-wilmerding', '@ City College of SF');
    expect(gameAddress(atCollege)).toBeNull();
    expect(offCampusPlace(atCollege)).toEqual({ school: null, place: 'City College of San Francisco', source: null });
    // A note the table does not have is a note: the host's campus stands.
    const plain = noted('mission-vista', 'Senior Night');
    expect(gameAddress(plain)).toMatchObject({ source: 'host-school', address: schoolAddress('mission-vista') });
    expect(offCampusPlace(plain)).toBeNull();
    // What already says where the game is, or that nobody can, comes first.
    const named: Game = { ...atVista, venue: { ...atVista.venue, name: 'Fremont High School' } };
    expect(gameAddress(named)).toMatchObject({ source: 'venue-school', address: schoolAddress('fremont') });
    const disputed: Game = { ...atVista, provenance: { ...atVista.provenance, hostConflict: 'the official schedule has Fremont hosting.' } };
    for (const g of [named, disputed, { ...atVista, site: 'neutral' as const }]) expect(offCampusPlace(g)).toBeNull();
    expect(gameAddress(disputed)).toBeNull();
  });

  it('the MCAL final is at its fixed site (Redwood, where it was moved), whoever MaxPreps lists as home', () => {
    const final = getLeagueTournament('mcal').games.find((tg) => tg.round === 'final')?.game;
    if (!final) return; // a snapshot from before the final is set
    expect(gameAddress(final)).toMatchObject({ source: 'final-site', address: schoolAddress('redwood') });
    const swapped: Game = { ...final, home: final.away, away: final.home };
    expect(gameAddress(swapped)).toMatchObject({ source: 'final-site', address: schoolAddress('redwood') });
  });
});
