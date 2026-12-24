/**
 * The league-roster rule that compares a sport's kept club rosters (data/<sport>/club-rosters.json) with the high
 * school rosters (src/ingest/club-rosters/club-rosters.ts), on made-up rosters: what counts as a match, a name two clubs or two
 * schools carry, a team compared on its birth years or its age group's classes, a file holding two club seasons,
 * and each sport's own idea of a club near enough; and the fetchers' parsers. The soccer and volleyball files on
 * disk are read only for the shape of a file and of a club record. The committed files themselves are checked in
 * tests/data/club-rosters-file.test.ts.
 */

import { readFileSync } from 'node:fs';

import { describe, expect, it } from 'vitest';

import {
  ClubRostersFileSchema,
  LEAGUE_ROSTER_KIND,
  birthYearClassYears,
  birthYearsAdmit,
  birthYearsFromTeamName,
  clubKey,
  compareClubRosters,
  isAnotherFormOf,
  rosterName,
  rosterSource,
  surnameRespelled,
  teamTier,
  type ClubRostersFile,
  type SchoolRow,
} from '../../../src/ingest/club-rosters/club-rosters';
import type { ClubsView } from '../../../src/domain/clubs/clubs-schema';
import { circuitClassYears, isPlaceholder, parseTeamList, parseTeamPage, splitName } from '../../../scripts/by-hand/fetch-club-rosters-circuitstats.mjs';
import { ageGroupClassYears, comparedClassYears } from '../../../scripts/refresh/fetch-club-rosters-ncva.mjs';
import { clubsViewOf } from '../../support/helpers';

const json = (rel: string): unknown => JSON.parse(readFileSync(rel, 'utf8'));
const file = ClubRostersFileSchema.parse(json('data/soccer/club-rosters.json'));

/** data/soccer/clubs.json as the soccer pages read it. Built off disk because this run may be any sport's. */
const clubs = clubsViewOf('soccer');

describe('isAnotherFormOf (a roster spelling a tie may name, owner decision 2026-11-28)', () => {
  it('takes a nickname, a short form, a slip of the pen or a middle name, with the same last name', () => {
    expect(isAnotherFormOf('Gigi Richert', 'Giuliana Richert')).toBe(true); // nickname table
    expect(isAnotherFormOf('Ben Camhi', 'Benjamin Camhi')).toBe(true); // short form
    expect(isAnotherFormOf('Viviana Pena', 'Vivianna Pena')).toBe(true); // a letter doubled
    expect(isAnotherFormOf('Garren Hardy', 'Gerren Hardy')).toBe(true); // a vowel
    expect(isAnotherFormOf('Ranvijay Abhimanyu Sinha', 'Ranvijay Sinha')).toBe(true); // middle name
    expect(isAnotherFormOf('Nick Gklaros-Stavropoulos', 'Nicky Gklaros-Stavropoulos')).toBe(true);
    expect(isAnotherFormOf('Nick Gklaros-Stavropoulos', 'Nicky Gklaros Stavropoulos')).toBe(true); // a space for the hyphen
    expect(isAnotherFormOf('Bella Jansen-Olliges', 'Isabella Jansen-Olliges')).toBe(true);
    expect(isAnotherFormOf('Aaron (Yaozeng) Huang', 'Yaozeng Huang')).toBe(true); // a second given name in parentheses
    expect(isAnotherFormOf('Mikkel Palateo', 'Mikkel Palattao')).toBe(true); // a surname respelled, the first name the same
    expect(isAnotherFormOf('Yaozeng Huang', 'Aaron (Yaozeng) Huang')).toBe(true);
    expect(isAnotherFormOf('Aaron "Yaozeng" Huang', 'Yaozeng Huang')).toBe(true); // the site's own quotes (src/domain/names/name-parts.ts)
    expect(isAnotherFormOf('Rudy Lopez Jr.', 'Rudy Lopez')).toBe(true); // a generational suffix is not the surname
    expect(isAnotherFormOf('Marquez Gray Jr', 'Marquez Gray')).toBe(true);
    expect(isAnotherFormOf('John Smith III', 'John Smith')).toBe(true);
    expect(isAnotherFormOf('Mikkel Palateo Jr.', 'Mikkel Palattao')).toBe(true); // a surname respelled, the suffix aside
    expect(isAnotherFormOf('Stella Broshear', 'Regina Stella Broshear')).toBe(true); // the middle name she goes by (2026-12-13)
    expect(isAnotherFormOf('Regina Stella Broshear', 'Stella Broshear')).toBe(true);
    expect(isAnotherFormOf('Marlenne Monge', 'Marlenne Monge Caceres')).toBe(true); // a second surname left out (2026-12-13)
    expect(isAnotherFormOf('Brie Eisenberg', 'Gabrielle Eisenberg')).toBe(true); // nickname table
    expect(isAnotherFormOf('Julia Koksheneva', 'Iuliia Koksheneva')).toBe(true); // one name, two alphabets' spellings
    // The owner's word, 2026-12-13: three forms the table learned.
    expect(isAnotherFormOf('Eve Dixon', 'Genevieve Dixon')).toBe(true);
    expect(isAnotherFormOf('Bella Herrera', 'Issabella Herrera')).toBe(true);
    expect(isAnotherFormOf('Devin Caditan', 'Devynn Caditan')).toBe(true);
  });

  it('refuses another last name, and first names that are only alike', () => {
    // A hyphenated surname is one word: no second surname left out, no middle name gone by.
    expect(isAnotherFormOf('Sam Smith-Jones', 'Sam Smith')).toBe(false);
    // ... save a pair judged one player by name (ONE_PLAYER_NAMES, 2026-12-14), either way round.
    expect(isAnotherFormOf('Della Daniels', 'Della Daniels-Rienecker')).toBe(true);
    expect(isAnotherFormOf('Kamille Young', 'Millie Young')).toBe(true);
    expect(isAnotherFormOf('Genevieve Casamento', 'Vivi Casamento')).toBe(true);
    expect(isAnotherFormOf('Luella Larochelle-Tran', 'Luella LaRochelle')).toBe(true); // the owner's word, 2026-12-14
    expect(isAnotherFormOf('Catarina Brione', 'Catarina Brione de Oliveira')).toBe(true);
    expect(isAnotherFormOf('Luella Larochelle-Smith', 'Luella LaRochelle')).toBe(false); // the pair, not the shape
    expect(isAnotherFormOf('Gabi Basterra', 'Gabriela Basterra Ronda')).toBe(true); // 2026-12-22
    expect(isAnotherFormOf('Gabi Herrera', 'Gabriela Herrera Ronda')).toBe(false);
    expect(isAnotherFormOf('Della Daniels', 'Della Smith-Rienecker')).toBe(false);
    expect(isAnotherFormOf('Catie Hubbard', 'Catherine Hubbard')).toBe(true); // a short form (src/domain/names/nicknames.ts)
    expect(isAnotherFormOf('Rosa Ana-Lopez', 'Ana Lopez')).toBe(false);
    expect(isAnotherFormOf('Gigi Richert', 'Giuliana Rickert')).toBe(false);
    expect(isAnotherFormOf('Gigi Richert', 'Gina Richert')).toBe(false);
    expect(isAnotherFormOf('Olivia Chen', 'Alicia Chen')).toBe(false);
    expect(isAnotherFormOf('Rylan Wong', 'Dylan Wong')).toBe(false);
    expect(isAnotherFormOf('Hayden Smith', 'Jaylen Smith')).toBe(false);
    expect(isAnotherFormOf('Nick Gklaros-Stavropoulos', 'Nicky Papas-Stavropoulos')).toBe(false); // a hyphenated surname is whole
    expect(isAnotherFormOf('Nick Gklaros-Stavropoulos', 'Nicky Stavropoulos')).toBe(false);
    expect(isAnotherFormOf('Al Smith', 'Alexandra Smith')).toBe(false); // a short form of two letters is not one
    expect(isAnotherFormOf('Gigi Richert', 'Giuliana Rickert')).toBe(false); // a respelled surname needs the same first name
    expect(isAnotherFormOf('Mikkel Palateo', 'Mikkel Palmer')).toBe(false); // three letters apart is another surname
    expect(isAnotherFormOf('Ana Li', 'Ana Lu')).toBe(false); // a short surname is never respelled
    expect(isAnotherFormOf('Sam O-Martin', 'Sam Marton')).toBe(false); // a compound surname is compared whole
    expect(isAnotherFormOf('Sam Marton', 'Sam O-Martin')).toBe(false);
    expect(isAnotherFormOf('Aaron (Yaozeng) Huang', 'Kevin Huang')).toBe(false); // neither given name
    expect(isAnotherFormOf('Stella Broshear', 'Regina Estella Broshear')).toBe(false); // a middle name gone by is the same word
    expect(isAnotherFormOf('Stella Broshear', 'Regina Stella Marie Broshear')).toBe(false); // and the one word between
    expect(isAnotherFormOf('Marlenne Monge', 'Marlene Monge Caceres')).toBe(false); // a second surname needs the same first name
    expect(isAnotherFormOf('Rudy Lopez Jr.', 'Randy Lopez')).toBe(false); // the suffix aside, still another first name
    expect(isAnotherFormOf('John Smith Jr.', 'John Smith Sr.')).toBe(false); // two generations are two people
    expect(isAnotherFormOf('John Smith II', 'John Smith III')).toBe(false);
    expect(isAnotherFormOf('Ann Jr', 'Ann Smith')).toBe(false); // a lone last word is the surname, whatever it reads
    expect(isAnotherFormOf('Aaron Huang (Yaozeng)', 'Yaozeng Huang')).toBe(false); // only straight after the first name
    expect(isAnotherFormOf('Aaron (GK) Huang', 'Gk Huang')).toBe(false); // a note is not a name
  });
});

describe('compareClubRosters (the league-roster rule)', () => {
  const team = (clubId: number, teamId: number, players: Array<[string, string, number | null]>): ClubRostersFile['teams'][number] => ({
    league: 'ecnl',
    division: 'GU17',
    teamId,
    teamName: `Team ${teamId}`,
    clubId,
    clubName: `Club ${clubId}`,
    url: `https://app.athleteone.com/public/event/1/schedules-standings/team/${teamId}/1`,
    hidden: 0,
    tooYoung: 0,
    players: players.map(([firstName, lastName, gradYear]) => ({ firstName, lastName, gradYear, position: null, playerType: 'First Team Player' })),
  });
  const rosters = (teams: ClubRostersFile['teams']): ClubRostersFile => ({
    ...file,
    clubSlugs: { '1': 'near', '2': 'far', '3': 'near-two' },
    counts: { ...file.counts, teams: teams.length, players: teams.reduce((n, t) => n + t.players.length, 0) },
    teams,
  });
  const club = (slug: string, region: ClubsView['clubs'][number]['region']) => ({ ...clubs.clubs[0], slug, region });
  const tied: Pick<ClubsView, 'clubs' | 'affiliations' | 'notSame'> = { clubs: [club('near', 'south-bay'), club('near-two', 'peninsula'), club('far', 'sacramento')], affiliations: [] };
  const row = (fullName: string, classYear: number | null, teamSlug = 'gunn', level: SchoolRow['level'] = 'varsity'): SchoolRow => ({
    level,
    teamSlug,
    playerId: `${teamSlug}-${fullName}`,
    fullName,
    classYear,
  });
  const outcome = (teams: ClubRostersFile['teams'], rows: SchoolRow[], c: typeof tied = tied) =>
    compareClubRosters(rosters(teams), rows, c).map((r) => `${r.row.fullName}: ${r.outcome}${r.tie ? ` (${r.tie})` : ''}`);

  it('matches a folded name whose class year agrees, at a club based near the schools', () => {
    expect(outcome([team(1, 10, [['Zoë', "O'Brien", 2028]])], [row('Zoe OBrien', 2028), row('Somebody Else', 2028)])).toEqual(['Zoe OBrien: match (new)']);
  });

  describe('another form of the name (2026-12-03)', () => {
    const forms = (teams: ClubRostersFile['teams'], rows: SchoolRow[], c: typeof tied = tied) =>
      compareClubRosters(rosters(teams), rows, c).map(
        (r) => `${r.row.teamSlug} / ${r.row.fullName}: ${r.nameForm} ${r.outcome}${r.tie ? ` (${r.tie})` : ''} [${r.hits.map((h) => rosterName(h.player)).join(', ')}]`,
      );

    it('compares a row no roster row is named as with the rows named another form of it, and says so', () => {
      // MaxPreps' "Addi Bruni" is the "Addison Bruni" of her club's roster: rule 1 alone never showed her.
      const teams = [team(1, 10, [['Addison', 'Bruni', 2028], ['Giuliana', 'Borello', 2028], ['Lara Dezotti', 'Rezende', 2028], ['Camelia', 'Rivas', 2030]])];
      expect(forms(teams, [row('Addi Bruni', 2028), row('Giuliana (GiGi) Borello', 2028), row('Lara Rezende', 2028), row('Camilia Rivas', 2030)])).toEqual([
        'gunn / Addi Bruni: other match (new) [Addison Bruni]',
        'gunn / Giuliana (GiGi) Borello: other match (new) [Giuliana Borello]',
        'gunn / Lara Rezende: other match (new) [Lara Dezotti Rezende]',
        'gunn / Camilia Rivas: other match (new) [Camelia Rivas]',
      ]);
      // The other rules hold as they do for the same name: the class year, the club's record and where it is.
      expect(forms(teams, [row('Addi Bruni', 2029)])).toEqual(['gunn / Addi Bruni: other class-year-differs [Addison Bruni]']);
      expect(forms([team(2, 20, [['Addison', 'Bruni', 2028]])], [row('Addi Bruni', 2028)])).toEqual(['gunn / Addi Bruni: other club-elsewhere [Addison Bruni]']);
      expect(forms([team(9, 90, [['Addison', 'Bruni', 2028]])], [row('Addi Bruni', 2028)])).toEqual(['gunn / Addi Bruni: other no-club-record [Addison Bruni]']);
      expect(forms([team(1, 10, [['Addison', 'Bruni', 2028]]), team(3, 30, [['Addie', 'Bruni', 2028]])], [row('Addi Bruni', 2028)])).toEqual([
        'gunn / Addi Bruni: other several-clubs [Addison Bruni, Addie Bruni]',
      ]);
    });

    it('leaves out a roster row a person has ruled out for the player, and only for her (clubs.json notSame, 2026-12-06)', () => {
      // "Ellie" is a short form of Eleanor and of Elizabeth: a person who knows she is an Elizabeth rules the Eleanor out.
      const teams = [team(1, 10, [['Eleanor', 'Lee', 2027]])];
      const ellie = row('Ellie Lee', 2027);
      const notSame = [{ playerId: ellie.playerId!, name: 'Ellie Lee', rosterName: 'Eleanor Lee', url: teams[0].url, basis: 'She is an Elizabeth.' }];
      expect(forms(teams, [ellie])).toEqual(['gunn / Ellie Lee: other match (new) [Eleanor Lee]']);
      expect(forms(teams, [ellie], { ...tied, notSame })).toEqual([]);
      // Another team's row of that name is still hers to be compared with, and another player is not touched.
      expect(forms([...teams, team(3, 30, [['Eleanor', 'Lee', 2027]])], [ellie], { ...tied, notSame })).toEqual(['gunn / Ellie Lee: other match (new) [Eleanor Lee]']);
      expect(forms(teams, [row('Ellie Lee', 2027, 'paly')], { ...tied, notSame })).toEqual(['paly / Ellie Lee: other match (new) [Eleanor Lee]']);
      // Ruled out for her, the row no longer makes the name one two schools' rows could claim.
      expect(forms(teams, [ellie, row('Ella Lee', 2027, 'paly')])).toEqual(['gunn / Ellie Lee: other name-at-two-schools [Eleanor Lee]', 'paly / Ella Lee: other name-at-two-schools [Eleanor Lee]']);
      expect(forms(teams, [ellie, row('Ella Lee', 2027, 'paly')], { ...tied, notSame })).toEqual(['paly / Ella Lee: other match (new) [Eleanor Lee]']);
      // A row under her own name is ruled out the same way.
      const same = [{ ...notSame[0], rosterName: 'Ellie Lee' }];
      expect(forms([team(1, 10, [['Ellie', 'Lee', 2027]])], [ellie], { ...tied, notSame: same })).toEqual([]);
    });

    it('keeps to the row\'s own name where a roster row has it, in each tier apart', () => {
      const teams = [team(1, 10, [['Addi', 'Bruni', 2028]]), team(3, 30, [['Addison', 'Bruni', 2028]])];
      expect(forms(teams, [row('Addi Bruni', 2028)])).toEqual(['gunn / Addi Bruni: same match (new) [Addi Bruni]']);
      const ga = { ...team(3, 30, [['Addison', 'Bruni', null]]), url: 'https://rankings.gotsport.com/teams/30/roster', birthYears: [2009, 2010] };
      expect(forms([teams[0], ga], [row('Addi Bruni', 2028)], { ...tied, clubs: [...tied.clubs, club('ga', 'south-bay')] })).toEqual([
        'gunn / Addi Bruni: same match (new) [Addi Bruni]',
        'gunn / Addi Bruni: other no-club-record [Addison Bruni]',
      ]);
    });

    it('leaves a roster row another school\'s row is named as, or is another form of, and gives a schoolmate\'s to her', () => {
      const teams = [team(1, 10, [['Addison', 'Bruni', 2028]])];
      // Another school's player has the roster's own name: the roster row is hers to match.
      expect(forms(teams, [row('Addi Bruni', 2028), row('Addison Bruni', 2028, 'paly')])).toEqual([
        'gunn / Addi Bruni: other name-at-two-schools [Addison Bruni]',
        'paly / Addison Bruni: same match (new) [Addison Bruni]',
      ]);
      // Two schools' rows are each another form of it.
      expect(forms(teams, [row('Addi Bruni', 2028), row('Addie Bruni', 2028, 'paly')])).toEqual([
        'gunn / Addi Bruni: other name-at-two-schools [Addison Bruni]',
        'paly / Addie Bruni: other name-at-two-schools [Addison Bruni]',
      ]);
      // A schoolmate named as the roster row is: the roster row is hers, and the nickname's row has none.
      expect(forms(teams, [row('Addi Bruni', 2028), row('Addison Bruni', 2028)])).toEqual(['gunn / Addison Bruni: same match (new) [Addison Bruni]']);
    });

    it('puts a row with the roster\'s surname before one with only a surname a slip of the pen away', () => {
      const teams = [team(1, 10, [['Isabella', 'Porten', 2028]])];
      expect(surnameRespelled('Isabella Cortes', 'Isabella Porten')).toBe(true);
      expect(surnameRespelled('Bella Porten', 'Isabella Porten')).toBe(false);
      expect(forms(teams, [row('Bella Porten', 2028), row('Isabella Cortes', 2028, 'paly')])).toEqual(['gunn / Bella Porten: other match (new) [Isabella Porten]']);
      // With no such row, the respelled surname is still offered, for a person to check.
      expect(forms(teams, [row('Isabella Cortes', 2028, 'paly')])).toEqual(['paly / Isabella Cortes: other match (new) [Isabella Porten]']);
    });

    it('never takes a class year from a roster row named another form of a row with no grade', () => {
      const teams = [team(1, 10, [['Addison', 'Bruni', 2028]])];
      expect(forms(teams, [row('Addi Bruni', null)])).toEqual(['gunn / Addi Bruni: other no-grade [Addison Bruni]']);
      expect(forms(teams, [{ ...row('Addi Bruni', null), statedClassYears: [2028] }])).toEqual(['gunn / Addi Bruni: other match (new) [Addison Bruni]']);
    });

    it('reads a tie that cites the roster as linked', () => {
      const teams = [team(1, 10, [['Addison', 'Bruni', 2028]])];
      const r = row('Addi Bruni', 2028);
      const linked = {
        ...tied,
        affiliations: [
          {
            ...clubs.affiliations[0],
            teamSlug: r.teamSlug,
            playerId: r.playerId,
            club: 'near',
            sources: [{ ...clubs.affiliations[0].sources[0], kind: LEAGUE_ROSTER_KIND, url: teams[0].url, rosterName: 'Addison Bruni' }],
          },
        ] as ClubsView['affiliations'],
      };
      expect(forms(teams, [r], linked)).toEqual(['gunn / Addi Bruni: other match (linked) [Addison Bruni]']);
    });
  });

  it('never links on a name alone: no class year anywhere, or a class year that disagrees', () => {
    const teams = [team(1, 10, [['Ann', 'Lee', 2028], ['Bea', 'Roe', null]])];
    expect(outcome(teams, [row('Bea Roe', null)])).toEqual(['Bea Roe: no-grade']);
    expect(outcome(teams, [row('Bea Roe', 2028)])).toEqual(['Bea Roe: no-class-year']);
    expect(outcome(teams, [row('Ann Lee', 2029)])).toEqual(['Ann Lee: class-year-differs']);
  });

  it('takes a row with no grade at the class year its own pages state, else the roster\'s (loosened 2026-11-25)', () => {
    const compare = (teams: ClubRostersFile['teams'], rows: SchoolRow[]) =>
      compareClubRosters(rosters(teams), rows, tied).map((r) => `${r.row.fullName}: ${r.outcome} ${r.classYear ?? '-'} ${r.classYearFrom ?? '-'}`);
    const teams = [team(1, 10, [['Ann', 'Lee', 2028], ['Bea', 'Roe', null], ['Cat', 'Fox', 2026]])];
    // The roster's class year, when no linked page states one.
    expect(compare(teams, [row('Ann Lee', null)])).toEqual(['Ann Lee: match 2028 roster']);
    // A linked page's class year comes first, and must agree with the roster's.
    expect(compare(teams, [{ ...row('Ann Lee', null), statedClassYears: [2028] }])).toEqual(['Ann Lee: match 2028 profile']);
    expect(compare(teams, [{ ...row('Ann Lee', null), statedClassYears: [2029] }])).toEqual(['Ann Lee: class-year-differs 2029 profile']);
    // So does the grade: a page that disagrees with it rules the match out.
    expect(compare(teams, [{ ...row('Ann Lee', 2028), statedClassYears: [2029] }])).toEqual(['Ann Lee: class-year-differs 2028 grade']);
    // The roster gives no class year: the name is all there is.
    expect(compare(teams, [row('Bea Roe', null)])).toEqual(['Bea Roe: no-grade - -']);
    // A class no high school player has in 2026-27 (the file's season) disagrees.
    expect(compare(teams, [row('Cat Fox', null)])).toEqual(['Cat Fox: class-year-differs 2026 roster']);
    // Two class years under the name: neither is taken.
    const two = [team(1, 10, [['Ann', 'Lee', 2028]]), team(1, 11, [['Ann', 'Lee', 2029]])];
    expect(compare(two, [row('Ann Lee', null)])).toEqual(['Ann Lee: no-grade - -']);
    // Rules 3-5 still hold.
    expect(compare([team(2, 20, [['Ann', 'Lee', 2028]])], [row('Ann Lee', null)])).toEqual(['Ann Lee: club-elsewhere 2028 roster']);
    expect(compare(teams, [row('Ann Lee', null), row('Ann Lee', null, 'los-altos')])).toEqual([
      'Ann Lee: name-at-two-schools - -',
      'Ann Lee: name-at-two-schools - -',
    ]);
  });

  it('leaves a name two tracked schools carry, or two clubs list at that class year', () => {
    const teams = [team(1, 10, [['Ann', 'Lee', 2028]]), team(3, 30, [['Ann', 'Lee', 2028]])];
    expect(outcome(teams, [row('Ann Lee', 2028)])).toEqual(['Ann Lee: several-clubs']);
    expect(outcome([teams[0]], [row('Ann Lee', 2028), row('Ann Lee', 2027, 'los-altos', 'jv')])).toEqual([
      'Ann Lee: name-at-two-schools',
      'Ann Lee: name-at-two-schools',
    ]);
  });

  it('compares a roster row with no class year on the birth years its team\'s name gives (2026-11-26)', () => {
    expect(birthYearsFromTeamName('Bay Area Surf ECNL G2009/10')).toEqual([2009, 2010]);
    expect(birthYearsFromTeamName('Union FC ECNL RL G 2008/09')).toEqual([2008, 2009]);
    expect(birthYearsFromTeamName('Diablo Valley Futbol Club ECNL RL G07/08')).toEqual([2007, 2008]);
    expect(birthYearsFromTeamName('Bay Area Surf - ECNL G2012')).toEqual([2012]);
    expect(birthYearsFromTeamName('MVLA N1 Gunners Green')).toBeNull();
    expect(birthYearsFromTeamName('Team G2009/12')).toBeNull();
    const named = (clubId: number, teamId: number, name: string, players: Array<[string, string, number | null]>) => ({ ...team(clubId, teamId, players), teamName: name });
    const teams = [named(1, 10, 'Near ECNL G2010/11', [['Bea', 'Roe', null], ['Ann', 'Lee', 2028]]), named(1, 11, 'Near ECNL G2008/09', [['Bea', 'Roe', null]])];
    // The class of 2029 fits 2010/11, not 2008/09: the one agreeing row is enough.
    expect(outcome(teams, [row('Bea Roe', 2029)])).toEqual(['Bea Roe: match (new)']);
    expect(compareClubRosters(rosters(teams), [row('Bea Roe', 2029)], tied)[0].hits.map((h) => h.team.teamName)).toEqual(['Near ECNL G2010/11']);
    // Neither team's birth years admit 2031; a class year the row's do not give still disagrees.
    expect(outcome(teams, [row('Bea Roe', 2031)])).toEqual(['Bea Roe: class-year-differs']);
    // A row with a class year is still compared on it, not on the name's birth years.
    expect(outcome(teams, [row('Ann Lee', 2029)])).toEqual(['Ann Lee: class-year-differs']);
    // With no grade and no class year anywhere, the name is all there is.
    expect(outcome(teams, [row('Bea Roe', null)])).toEqual(['Bea Roe: no-grade']);
    // Rules 3-5 hold: the birth years can agree at two clubs.
    expect(outcome([...teams, named(3, 30, 'Other ECNL G2009/10', [['Bea', 'Roe', null]])], [row('Bea Roe', 2029)])).toEqual(['Bea Roe: several-clubs']);
  });

  it('takes, of several clubs, the one a page other than a league roster ties the row to (2026-11-26)', () => {
    const teams = [team(1, 10, [['Ann', 'Lee', 2028]]), team(3, 30, [['Ann', 'Lee', 2028]]), team(3, 31, [['Ann', 'Lee', 2028]])];
    const r = row('Ann Lee', 2028);
    const tieTo = (club: string, kind: string) => ({ ...clubs.affiliations[0], teamSlug: r.teamSlug, playerId: r.playerId, club, sources: [{ ...clubs.affiliations[0].sources[0], kind }] });
    const withTies = (...ties: ReturnType<typeof tieTo>[]) => ({ ...tied, affiliations: ties as ClubsView['affiliations'] });
    const one = compareClubRosters(rosters(teams), [r], withTies(tieTo('near', 'ncsa')));
    expect(one.map((x) => [x.outcome, x.tie, x.hits.map((h) => h.team.teamId), x.setAside.map((h) => h.team.teamId)])).toEqual([['match', 'tie-without-roster', [10], [30, 31]]]);
    // A tie resting on a league roster alone picks nothing out; nor do ties to two of the clubs.
    expect(outcome(teams, [r], withTies(tieTo('near', LEAGUE_ROSTER_KIND)))).toEqual(['Ann Lee: several-clubs']);
    expect(outcome(teams, [r], withTies(tieTo('near', 'ncsa'), tieTo('near-two', 'hudl')))).toEqual(['Ann Lee: several-clubs']);
    // A tie to a club none of the agreeing rows is at picks nothing out either.
    expect(outcome(teams, [r], withTies(tieTo('far', 'ncsa')))).toEqual(['Ann Lee: several-clubs']);
    // Rule 5 still holds for the club picked out.
    expect(outcome([team(2, 20, [['Ann', 'Lee', 2028]]), teams[1]], [r], withTies(tieTo('far', 'ncsa')))).toEqual(['Ann Lee: club-elsewhere']);
    // A page beneath a kept directory page is that roster's word, not a second page's: it picks nothing out.
    const dir = { ...teams[0], url: 'https://club.example.org/player-directory/' };
    const withDir = { ...rosters([dir, teams[1]]), clubSlugs: { [clubKey(dir)]: 'near', '3': 'near-two' } };
    const site = (url: string) => withTies({ ...tieTo('near', 'club-site'), sources: [{ ...clubs.affiliations[0].sources[0], kind: 'club-site', url }] });
    expect(compareClubRosters(withDir, [r], site('https://club.example.org/player-directory/elite/ann-lee/')).map((x) => x.outcome)).toEqual(['several-clubs']);
    expect(compareClubRosters(withDir, [r], site('https://club.example.org/news/ann-lee/')).map((x) => x.outcome)).toEqual(['match']);
    // Not in the birth-year tier: a GotSport roster is undated, so a second club there says nothing.
    const ga = [gaTeam(1, 10, [2009, 2010], [['Ann', 'Lee']]), gaTeam(7, 70, [2009, 2010], [['Ann', 'Lee']])];
    expect(compareClubRosters(withGa(ga), [r], withTies(tieTo('near', 'ncsa'))).map((x) => x.outcome)).toEqual(['several-clubs']);
  });

  it('leaves a club with no record, and one based away from the schools', () => {
    const teams = [team(2, 20, [['Ann', 'Lee', 2028]]), team(9, 90, [['Bea', 'Roe', 2028]])];
    expect(outcome(teams, [row('Ann Lee', 2028), row('Bea Roe', 2028)])).toEqual(['Ann Lee: club-elsewhere', 'Bea Roe: no-club-record']);
  });

  const gaTeam = (clubId: number, teamId: number, birthYears: number[], players: Array<[string, string]>): ClubRostersFile['teams'][number] => ({
    league: 'ga',
    division: 'U19',
    teamId,
    teamName: `GA ${teamId}`,
    clubId,
    clubName: `Club ${clubId}`,
    url: `https://rankings.gotsport.com/teams/${teamId}/roster`,
    birthYears,
    hidden: 0,
    tooYoung: 0,
    players: players.map(([firstName, lastName]) => ({ firstName, lastName, gradYear: null, position: null, playerType: null })),
  });
  const withGa = (teams: ClubRostersFile['teams']): ClubRostersFile => ({
    ...rosters(teams),
    clubSlugs: { '1': 'near', '2': 'far', '3': 'near-two', 'gotsport-1': 'near-two', 'gotsport-7': 'near' },
  });
  const gaOutcome = (teams: ClubRostersFile['teams'], rows: SchoolRow[]) =>
    compareClubRosters(withGa(teams), rows, tied).map((r) => `${r.row.fullName}: ${r.tier} ${r.outcome}${r.tie ? ` (${r.tie})` : ''}`);

  it('reads a birth-year team as the classes the September 1 cutoff admits, each listed year on its own', () => {
    expect(birthYearClassYears([2008, 2009])).toEqual({ first: 2026, last: 2028 });
    expect(birthYearClassYears([2012])).toEqual({ first: 2030, last: 2031 });
    expect([2025, 2026, 2027, 2028, 2029].filter((c) => birthYearsAdmit([2008, 2009], c))).toEqual([2026, 2027, 2028]);
    // Not consecutive: 2008 gives 2026-2027 and 2011 gives 2029-2030; no listed year gives 2028.
    expect([2026, 2027, 2028, 2029, 2030].filter((c) => birthYearsAdmit([2008, 2011], c))).toEqual([2026, 2027, 2029, 2030]);
    expect(gaOutcome([gaTeam(7, 70, [2008, 2011], [['Ann', 'Lee']])], [row('Ann Lee', 2028)])).toEqual(['Ann Lee: birth-years class-year-differs']);
  });

  it('counts two league clubs mapped to one clubs.json record as one club, and two unmapped clubs as two', () => {
    const withMap = (map: Record<string, string>) => ({ ...withGa([]), clubSlugs: { ...withGa([]).clubSlugs, ...map } });
    const teams = [gaTeam(7, 70, [2008, 2009], [['Ann', 'Lee']]), gaTeam(8, 80, [2008, 2009], [['Ann', 'Lee']])];
    const run = (map: Record<string, string>) => {
      const f = withMap(map);
      return compareClubRosters({ ...f, teams, counts: { ...f.counts, teams: teams.length, players: 2 } }, [row('Ann Lee', 2027)], tied).map((r) => r.outcome);
    };
    expect(run({ 'gotsport-8': 'near' })).toEqual(['match']); // gotsport-7 is 'near' too
    const unmapped = withGa([]).clubSlugs;
    expect(Object.keys(unmapped)).not.toContain('gotsport-9');
    const two = [gaTeam(9, 90, [2008, 2009], [['Ann', 'Lee']]), gaTeam(10, 100, [2008, 2009], [['Ann', 'Lee']])];
    const f = withGa([]);
    expect(compareClubRosters({ ...f, teams: two, counts: { ...f.counts, teams: 2, players: 2 } }, [row('Ann Lee', 2027)], tied).map((r) => r.outcome)).toEqual(['several-clubs']);
  });

  it('matches a GA row whose class year the team\'s birth years admit, and no other', () => {
    const teams = [gaTeam(7, 70, [2008, 2009], [['Ann', 'Lee'], ['Bea', 'Roe'], ['Cy', 'Poe']])];
    expect(gaOutcome(teams, [row('Ann Lee', 2027), row('Bea Roe', 2029), row('Cy Poe', null)])).toEqual([
      'Ann Lee: birth-years match (new)',
      'Bea Roe: birth-years class-year-differs',
      'Cy Poe: birth-years no-grade',
    ]);
  });

  it('keys GotSport clubs apart from Athlete One clubs of the same id', () => {
    // gotsport-1 maps to near-two (peninsula); Athlete One club 1 is near (south-bay).
    const r = compareClubRosters(withGa([gaTeam(1, 10, [2008, 2009], [['Ann', 'Lee']])]), [row('Ann Lee', 2027)], tied);
    expect(r.map((x) => [x.outcome, x.hits[0].club])).toEqual([['match', 'near-two']]);
  });

  it('judges each tier apart: an ECNL row at one club and a GA row at another each match', () => {
    const teams = [team(1, 10, [['Ann', 'Lee', 2027]]), gaTeam(1, 11, [2008, 2009], [['Ann', 'Lee']])];
    expect(gaOutcome(teams, [row('Ann Lee', 2027)])).toEqual(['Ann Lee: class-year match (new)', 'Ann Lee: birth-years match (new)']);
  });

  const hudlTeam = (clubId: number, teamId: number, birthYears: number[], players: Array<[string, string, number | null]>): ClubRostersFile['teams'][number] => ({
    league: 'ga',
    division: 'U17',
    teamId,
    teamName: `AFC U${teamId} GA`,
    clubId,
    clubName: `Club ${clubId}`,
    url: `https://fan.hudl.com/usa/ca/san-jose/organization/${clubId}/club/team/${teamId}/afc-u${teamId}-ga/roster`,
    birthYears,
    hidden: 0,
    tooYoung: 0,
    players: players.map(([firstName, lastName, gradYear]) => ({ firstName, lastName, gradYear, position: null, playerType: null })),
  });
  const withHudl = (teams: ClubRostersFile['teams']): ClubRostersFile => ({ ...withGa(teams), clubSlugs: { ...withGa(teams).clubSlugs, 'hudl-1': 'near' } });

  it('compares a Hudl GA roster in the class-year tier: a row\'s class year, else the team\'s birth years (2026-11-26)', () => {
    const t = hudlTeam(1, 17, [2009, 2010], [['Ann', 'Lee', 2028], ['Bea', 'Roe', null]]);
    expect(clubKey(t)).toBe('hudl-1');
    const run = (rows: SchoolRow[]) => compareClubRosters(withHudl([t]), rows, tied).map((r) => `${r.row.fullName}: ${r.tier} ${r.outcome}`);
    expect(run([row('Ann Lee', 2028), row('Bea Roe', 2029)])).toEqual(['Ann Lee: class-year match', 'Bea Roe: class-year match']);
    // The row's own class year rules, not the birth years (which admit 2027-2029).
    expect(run([row('Ann Lee', 2027)])).toEqual(['Ann Lee: class-year class-year-differs']);
    expect(run([row('Bea Roe', 2030)])).toEqual(['Bea Roe: class-year class-year-differs']);
    // A row with no grade takes the Hudl roster's class year, as it takes an ECNL roster's.
    expect(compareClubRosters(withHudl([t]), [row('Ann Lee', null)], tied).map((r) => [r.outcome, r.classYear, r.classYearFrom])).toEqual([['match', 2028, 'roster']]);
    // An ECNL row at another club at that class year is in the same tier: two clubs.
    expect(compareClubRosters(withHudl([t, team(3, 30, [['Ann', 'Lee', 2028]])]), [row('Ann Lee', 2028)], tied).map((r) => r.outcome)).toEqual(['several-clubs']);
  });

  it('leaves a GotSport roster a Hudl roster supersedes out of the comparison', () => {
    const h = hudlTeam(1, 17, [2009, 2010], [['Ann', 'Lee', 2028]]);
    const plain = gaTeam(1, 70, [2009, 2010], [['Ann', 'Lee'], ['Cy', 'Poe']]);
    const g = { ...plain, supersededBy: h.url };
    const r = compareClubRosters(withHudl([h, g]), [row('Ann Lee', 2028), row('Cy Poe', 2028)], tied);
    // Cy Poe is on the GotSport roster only: no longer compared. Ann Lee is compared on Hudl's alone.
    expect(r.map((x) => `${x.row.fullName}: ${x.tier} ${x.outcome} ${x.hits.map((h2) => h2.team.url === h.url ? 'hudl' : 'gotsport').join(',')}`)).toEqual(['Ann Lee: class-year match hudl']);
    expect(compareClubRosters(withHudl([h, plain]), [row('Cy Poe', 2028)], tied).map((x) => x.outcome)).toEqual(['match']);
  });

  it('accepts supersededBy only on a GotSport roster, naming a Hudl roster of the same league in the file', () => {
    const h = hudlTeam(1, 17, [2009, 2010], [['Ann', 'Lee', 2028]]);
    const g = gaTeam(1, 70, [2009, 2010], [['Ann', 'Lee']]);
    const parse = (teams: ClubRostersFile['teams']) => ClubRostersFileSchema.safeParse({ ...withHudl(teams), counts: { ...file.counts, teams: teams.length, players: teams.reduce((n, t) => n + t.players.length, 0) } }).success;
    expect(parse([h, { ...g, supersededBy: h.url }])).toBe(true);
    expect(parse([{ ...g, supersededBy: h.url }])).toBe(false); // not in the file
    expect(parse([h, { ...g, supersededBy: h.url }, { ...team(1, 10, []), supersededBy: h.url }])).toBe(false); // not a GotSport roster
    expect(parse([h, { ...g, supersededBy: g.url }])).toBe(false); // not a Hudl roster
    expect(parse([{ ...h, birthYears: undefined }])).toBe(false); // a Hudl GA team keeps its birth years
  });

  it('still leaves a GA name two clubs list within the birth years', () => {
    const teams = [gaTeam(1, 10, [2008, 2009], [['Ann', 'Lee']]), gaTeam(7, 70, [2009, 2010], [['Ann', 'Lee']])];
    expect(gaOutcome(teams, [row('Ann Lee', 2028)])).toEqual(['Ann Lee: birth-years several-clubs']);
  });

  it('says how a match stands in clubs.json', () => {
    const teams = [team(1, 10, [['Ann', 'Lee', 2028]])];
    const r = row('Ann Lee', 2028);
    const tie = (kind: string, url = teams[0].url) => ({
      ...tied,
      affiliations: [{ ...clubs.affiliations[0], teamSlug: r.teamSlug, playerId: r.playerId, club: 'near', sources: [{ ...clubs.affiliations[0].sources[0], kind, url }] }] as ClubsView['affiliations'],
    });
    expect(outcome(teams, [r], tie('ncsa', 'https://www.ncsasports.org/womens-soccer-recruiting/california/x/ann-lee'))).toEqual(['Ann Lee: match (tie-without-roster)']);
    expect(outcome(teams, [r], tie(LEAGUE_ROSTER_KIND))).toEqual(['Ann Lee: match (linked)']);
    // A source citing the page links it whatever its kind (a field hockey club's roster is a `club-site` source).
    expect(outcome(teams, [r], tie('club-site'))).toEqual(['Ann Lee: match (linked)']);
    // A league roster the match does not rest on (another team's page) does not link it.
    expect(outcome(teams, [r], tie(LEAGUE_ROSTER_KIND, 'https://app.athleteone.com/public/event/1/schedules-standings/team/99/1'))).toEqual([
      'Ann Lee: match (tie-without-roster)',
    ]);
    // A club directory lists each player with a page of her own beneath it: a tie citing that page cites the roster.
    const directory = [{ ...teams[0], url: 'https://club.example.org/player-directory/' }];
    const under = (url: string) =>
      compareClubRosters({ ...rosters(directory), clubSlugs: { [clubKey(directory[0])]: 'near' } }, [r], tie('club-site', url)).map((x) => `${x.outcome} (${x.tie})`);
    expect(under('https://club.example.org/player-directory/elite/ann-lee/')).toEqual(['match (linked)']);
    expect(under('https://club.example.org/news/ann-lee/')).toEqual(['match (tie-without-roster)']);
    // Her own page only: not a teammate's page beneath the directory, nor the directory with a query.
    expect(under('https://club.example.org/player-directory/elite/bea-wong/')).toEqual(['match (tie-without-roster)']);
    expect(under('https://club.example.org/player-directory/?player=ann-lee')).toEqual(['match (tie-without-roster)']);
    // Only beneath a page that is a directory: an address that merely starts the same is another page.
    expect(outcome(teams, [r], tie(LEAGUE_ROSTER_KIND, `${teams[0].url}0`))).toEqual(['Ann Lee: match (tie-without-roster)']);
  });
});

describe('the league-roster rule, as the other sports use it', () => {
  const base: ClubRostersFile = {
    builtBy: 'test',
    fetchedAt: '2026-11-27T00:00:00.000Z',
    season: '26-27',
    notes: [],
    leagues: [
      { id: 'ncva-power-2026', name: '2026', eventId: 2136, url: 'https://tm2sign.com/api/public/events/2136', clubSeason: '2025-26' },
      { id: 'ncva-power-2027', name: '2027', eventId: 2585, url: 'https://tm2sign.com/api/public/events/2585', clubSeason: '2026-27' },
    ],
    clubSlugs: { 'tm2-Near Club': 'near', 'tm2-Other Club': 'near-two', 'tm2-Far Club': 'far' },
    counts: { teams: 0, players: 0, hidden: 0, tooYoung: 0, emptyTeams: 0 },
    teams: [],
  };
  const tm2 = (id: number, league: string, club: string, classYears: number[], names: Array<[string, string]>): ClubRostersFile['teams'][number] => ({
    league,
    division: '16s',
    teamId: id,
    teamName: `${club} 16`,
    clubId: club,
    clubName: club,
    url: `https://tm2sign.com/api/public/scheduler-teams/${id}/roster`,
    classYears,
    hidden: 0,
    tooYoung: 0,
    players: names.map(([firstName, lastName]) => ({ firstName, lastName, gradYear: null, position: null, playerType: null })),
  });
  const withTeams = (teams: ClubRostersFile['teams']): ClubRostersFile => ({
    ...base,
    teams,
    counts: { ...base.counts, teams: teams.length, players: teams.reduce((n, t) => n + t.players.length, 0) },
  });
  const club = (slug: string, region: ClubsView['clubs'][number]['region']) => ({ ...clubsViewOf('volleyball').clubs[0], slug, region });
  const clubs = { clubs: [club('near', 'south-bay'), club('near-two', 'peninsula'), club('far', 'sacramento')], affiliations: [] as ClubsView['affiliations'] };
  const row = (fullName: string, classYear: number | null, teamSlug = 'gunn'): SchoolRow => ({ level: 'varsity', teamSlug, playerId: `${teamSlug}-${fullName}`, fullName, classYear });
  const outcomes = (file: ClubRostersFile, rows: SchoolRow[], options = {}) =>
    compareClubRosters(file, rows, clubs, options).map((r) => `${r.row.fullName}: ${r.outcome}${r.tie ? ` (${r.tie})` : ''} ${r.hits.map((h) => h.club).join(',')}`.trim());

  it('reads a USA Volleyball age group as two classes (July 1 age definition, September 1 school cutoff)', () => {
    expect(ageGroupClassYears(16, 2026)).toEqual([2027, 2028]);
    expect(ageGroupClassYears(17, 2026)).toEqual([2026, 2027]);
    expect(ageGroupClassYears(14, 2027)).toEqual([2030, 2031]);
  });

  it('compares an age group on its classes in high school, and one whose classes have all graduated on the two after them', () => {
    const season = { first: 2027, last: 2030 };
    expect(comparedClassYears(16, 2026, season)).toEqual([2027, 2028]);
    // The 2026 league's 17s: the class of 2026 has graduated, the class of 2027 has not; no player playing up.
    expect(comparedClassYears(17, 2026, season)).toEqual([2027]);
    // The 2026 league's 18s (2025 and 2026): every row still in high school played up one or two years (2026-12-13).
    expect(comparedClassYears(18, 2026, season)).toEqual([2027, 2028]);
    expect(comparedClassYears(18, 2027, season)).toEqual([2027]);
    // Too young for high school: nothing.
    expect(comparedClassYears(13, 2027, season)).toEqual([]);
  });

  it('compares a TM2Sign row on its age group\'s classes, in the class-year tier, and a player playing up two classes at most', () => {
    const names: Array<[string, string]> = [['Ann', 'Lee'], ['Bea', 'Ray'], ['Cy', 'Day'], ['Di', 'Fox'], ['Eve', 'Kim']];
    const file = withTeams([tm2(1, 'ncva-power-2026', 'Near Club', [2027, 2028], names)]);
    expect(rosterSource(file.teams[0])).toBe('tm2');
    expect(teamTier(file.teams[0])).toBe('class-year');
    expect(clubKey(file.teams[0])).toBe('tm2-Near Club');
    // The 2026 league's 16s are the classes of 2027 and 2028; a player of 2029 or 2030 played up on it (owner's
    // decision, 2026-12-14: Washington's Samira Zamora Espinoza, the class of 2028 on SF Tremors' 17s). Three classes
    // younger is no player of the team's, and an older one never played down.
    expect(outcomes(file, [row('Ann Lee', 2028), row('Bea Ray', 2029), row('Cy Day', 2030), row('Di Fox', 2031), row('Eve Kim', 2026)])).toEqual([
      'Ann Lee: match (new) near',
      'Bea Ray: match (new) near',
      'Cy Day: match (new) near',
      'Di Fox: class-year-differs near',
      'Eve Kim: class-year-differs near',
    ]);
  });

  it('matches a player on the latest club season\'s roster when an older season lists her at another club', () => {
    const file = withTeams([
      tm2(1, 'ncva-power-2026', 'Far Club', [2027, 2028], [['Ann', 'Lee']]),
      tm2(2, 'ncva-power-2027', 'Near Club', [2028, 2029], [['Ann', 'Lee']]),
    ]);
    const [r] = compareClubRosters(file, [row('Ann Lee', 2028)], clubs);
    expect([r.outcome, r.hits.map((h) => h.club), r.setAside.map((h) => h.club)]).toEqual(['match', ['near'], ['far']]);
    // Two clubs in the same season are still two clubs.
    const same = withTeams([
      tm2(1, 'ncva-power-2027', 'Other Club', [2028, 2029], [['Ann', 'Lee']]),
      tm2(2, 'ncva-power-2027', 'Near Club', [2028, 2029], [['Ann', 'Lee']]),
    ]);
    expect(compareClubRosters(same, [row('Ann Lee', 2028)], clubs).map((x) => x.outcome)).toEqual(['several-clubs']);
  });

  it('asks the sport which clubs are near enough', () => {
    const file = withTeams([tm2(1, 'ncva-power-2026', 'Far Club', [2027, 2028], [['Ann', 'Lee']])]);
    expect(outcomes(file, [row('Ann Lee', 2028)])).toEqual(['Ann Lee: club-elsewhere far']);
    expect(outcomes(file, [row('Ann Lee', 2028)], { isLocal: () => true })).toEqual(['Ann Lee: match (new) far']);
  });

  it('counts the whole Bay Area and the Central Coast as near the schools, in every sport (owner decision, 2026-11-27)', () => {
    const file = withTeams([tm2(1, 'ncva-power-2026', 'Far Club', [2027, 2028], [['Ann', 'Lee']])]);
    // The default rule 5 (no sport option) takes an East Bay or Marin club, and not a Sacramento one.
    for (const region of ['east-bay', 'marin'] as const) {
      expect(compareClubRosters(file, [row('Ann Lee', 2028)], { ...clubs, clubs: [club('far', region)] }).map((r) => r.outcome), region).toEqual(['match']);
    }
    expect(compareClubRosters(file, [row('Ann Lee', 2028)], { ...clubs, clubs: [club('far', 'sacramento')] }).map((r) => r.outcome)).toEqual(['club-elsewhere']);
  });

  it('tells each source by its page', () => {
    const at = (url: string) => rosterSource({ url });
    expect(at('https://api.the-passport.com/api/events/11222/teams/40618/roster')).toBe('passport');
    expect(at('https://nfhca.sportsrecruits.com/organization/San_Francisco_Youth_FHC/u16_hawks_blue')).toBe('sportsrecruits');
    expect(at('https://nfhca.sportsrecruits.com/organization/San_Francisco_Youth_FHC/embed/?type=players&teamid=all')).toBe('sportsrecruits');
    expect(at('https://sfyouthfieldhockey.com/current-players/')).toBe('club-site');
    expect(at('https://tm2sign.com/api/public/scheduler-teams/245850/roster')).toBe('tm2');
    expect(at('https://rankings.gotsport.com/teams/145734/roster')).toBe('gotsport');
    expect(at('https://www.circuitstats.com/eybl/u15/team/oakland-soldiers')).toBe('circuitstats');
    expect(at('https://www.circuitstats.com/uaa/u15/session2/team/canada-elite-west')).toBe('circuitstats');
  });

  const circuit = (slug: string, classYears: number[] | undefined, names: Array<[string, string]>): ClubRostersFile['teams'][number] => ({
    league: 'circuitstats-eybl-u16',
    division: '16U',
    teamId: slug,
    teamName: `${slug} EYBL 16U`,
    clubId: slug,
    clubName: slug,
    url: `https://www.circuitstats.com/eybl/u16/team/${slug}`,
    classYears,
    hidden: 0,
    tooYoung: 0,
    players: names.map(([firstName, lastName]) => ({ firstName, lastName, gradYear: null, position: null, playerType: null })),
  });
  const circuitFile = (teams: ClubRostersFile['teams']): ClubRostersFile => ({
    ...withTeams(teams),
    leagues: [{ id: 'circuitstats-eybl-u16', name: 'Nike EYBL 16U', url: 'https://www.circuitstats.com/eybl/u16/teams', clubSeason: '2025-26' }],
    clubSlugs: { 'circuitstats-near-club': 'near' },
  });

  it('reads a grade-based circuit age group as its class and the one below it (2026 17U: 2027 and 2028)', () => {
    expect(circuitClassYears(17, 2026)).toEqual([2027, 2028]);
    expect(circuitClassYears(16, 2026)).toEqual([2028, 2029]);
    expect(circuitClassYears(15, 2026)).toEqual([2029, 2030]);
  });

  it('compares a Circuit Stats row on its age group\'s classes, keyed by the team\'s slug, and refuses one without them', () => {
    const file = circuitFile([circuit('near-club', [2028, 2029], [['Ann', 'Lee'], ['Bea', 'Ray']])]);
    expect(ClubRostersFileSchema.safeParse(file).success).toBe(true);
    expect(clubKey(file.teams[0])).toBe('circuitstats-near-club');
    expect(teamTier(file.teams[0])).toBe('class-year');
    expect(outcomes(file, [row('Ann Lee', 2029), row('Bea Ray', 2027)])).toEqual(['Ann Lee: match (new) near', 'Bea Ray: class-year-differs near']);
    const t = file.teams[0];
    expect(ClubRostersFileSchema.safeParse(circuitFile([{ ...t, classYears: undefined }])).success).toBe(false);
    expect(ClubRostersFileSchema.safeParse(circuitFile([{ ...t, players: [{ ...t.players[0], gradYear: 2028 }] }])).success).toBe(false);
  });

  it('reads Circuit Stats\' team lists and team pages', () => {
    const list =
      '<a class="t-card" href="/eybl/u15/team/oakland-soldiers"><div class="t-rank">#8 &nbsp;14W–5L</div><div class="t-name">Oakland Soldiers</div><div class="t-meta">8 players</div></a>' +
      '<a class="t-card" href="/eybl/u15/team/st-marys"><div class="t-rank">#9</div><div class="t-name">St. Mary&#8217;s</div><div class="t-meta">1 players</div></a>';
    expect(parseTeamList(list)).toEqual([
      { path: '/eybl/u15/team/oakland-soldiers', slug: 'oakland-soldiers', name: 'Oakland Soldiers' },
      { path: '/eybl/u15/team/st-marys', slug: 'st-marys', name: 'St. Mary’s' },
    ]);
    expect(() => parseTeamList('<html><body>Something went wrong</body></html>')).toThrow();
    expect(() => parseTeamPage('<html><body>Something went wrong</body></html>')).toThrow();
    expect(parseTeamPage('<table class="box-table"><tbody><tr><td>Team Avg</td></tr></tbody></table>')).toEqual([]);
    const page =
      '<table class="box-table"><tbody><tr><td class="sc"><a class="player-link" href="/player/judah-van-ewijk-eybl-u15">Judah Van Ewijk</a></td><td>13</td></tr>' +
      '<tr><td class="sc"><a class="player-link" href="/player/place-place-eybl-u16">place place</a></td></tr><tr><td>Team Avg</td></tr></tbody>';
    expect(parseTeamPage(page)).toEqual(['Judah Van Ewijk', 'place place']);
    expect(parseTeamPage(page).filter((n) => !isPlaceholder(n))).toEqual(['Judah Van Ewijk']);
    expect(splitName('Judah Van Ewijk')).toEqual({ firstName: 'Judah', lastName: 'Van Ewijk' });
  });

  it('refuses a TM2Sign roster without its age group\'s classes, or with a class year on a row', () => {
    const t = tm2(1, 'ncva-power-2026', 'Near Club', [2027, 2028], [['Ann', 'Lee']]);
    const parse = (teams: ClubRostersFile['teams']) => ClubRostersFileSchema.safeParse(withTeams(teams)).success;
    expect(parse([t])).toBe(true);
    expect(parse([{ ...t, classYears: undefined }])).toBe(false);
    expect(parse([{ ...t, players: [{ ...t.players[0], gradYear: 2027 }] }])).toBe(false);
    expect(parse([{ ...t, url: 'https://tm2sign.com/app/event/2136/team/1' }])).toBe(false); // a named host, but no team page of it
  });
});
