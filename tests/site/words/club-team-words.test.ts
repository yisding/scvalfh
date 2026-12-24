/**
 * src/site/words/club-team-words.ts: one shape for the club team a soccer club page prints.
 *
 * The rules are held on wordings the sources have used, with the club names a page would pass written out here
 * (CLUB_NAMES), so they do not move with the data. One check reads the committed file: every `clubTeam` in
 * data/soccer/clubs.json's memberships (read from disk, whatever sport the run is for), under the file's own club
 * names, prints in the one shape. A tie added by hand in a shape the rules miss fails there: read what it prints,
 * and fix the rule rather than the data.
 *
 * Whether a tie's team is one its cited league roster shows is a question about the two data files, not about the
 * words: tests/site/words/club-rosters-consistency.test.ts.
 */

import { readFileSync } from 'node:fs';

import { describe, expect, it } from 'vitest';

import { soccerClubTeamWords } from '../../../src/site/words/club-team-words';
import type { ClubsFile } from '../../../src/domain/clubs/clubs-schema';

/** Club names, short names and aliases as a club page passes them: the ones the wordings below carry. */
const CLUB_NAMES = [
  'AFC',
  'Alum Rock FC',
  'Bay Area Surf',
  'FC Milpitas',
  'Force',
  'Hollister Tremors',
  'LGU',
  'MVLA',
  'NV/SJ United',
  'Santa Clara Sporting',
  'Santa Cruz United FC',
  'Silicon Valley Soccer Academy',
  'Sunnyvale',
  'SVSA',
];
const words = (clubTeam: string) => soccerClubTeamWords(clubTeam, CLUB_NAMES);

describe('soccerClubTeamWords', () => {
  it('prints the club teams the sources have written, each in one shape', () => {
    const examples: Record<string, string> = {
      // A league and a birth year, in the shapes sources write the year.
      "'07 ECNL RL": 'ECNL RL G2007',
      '2009/10G ECRL': 'ECNL RL G2009/10',
      '09G Girls Academy': 'GA G2009',
      'ECNL G10': 'ECNL G2010',
      'GA 08/09': 'GA G2008/09',
      'Santa Cruz United FC CNL RL G2009/10': 'ECNL RL G2009/10',
      // Two leagues, two teams' years.
      '11G, GA & NPL': 'GA and NPL G2011',
      'GA & NPL 1': 'GA and NPL 1',
      NPL1: 'NPL 1',
      '11-10G - PSG': 'PSG G2011 and G2010',
      // A team's own name comes first, the years last.
      '08/09G Blue': 'Blue G2008/09',
      '10g Black': 'Black G2010',
      '2011/2012 Girls Blue': 'Blue G2011/12',
      'Elite, Girls Academy': 'Elite GA',
      'G2009/10 Elite (CA)': 'Elite G2009/10',
      'N1 G2008/09 Gunners Green (CA)': 'Gunners Green N1 G2008/09',
      'Hollister Tremors N1 G2010/11 Black CA': 'Black N1 G2010/11',
      // The club's name is not printed (the page is the club's), nor "(CA)".
      'Alum Rock FC N1 G2008/09 Stingrays (CA)': 'Stingrays N1 G2008/09',
      'Bay Area Surf - ECNL RL G2008/09': 'ECNL RL G2008/09',
      'Bay Area Surf 09G': 'G2009',
      'FC Milpitas Pumas 10/11G': 'Pumas G2010/11',
      'Force (CA) ECNL G2008/09': 'ECNL G2008/09',
      'NV/SJ United 2009/10G Storm': 'Storm G2009/10',
      // An age group is not a birth year and is left out, as is "Girls".
      'AFC U16 GA': 'GA',
      'AFC U15GA': 'GA',
      'High School Girls': 'High School',
      'Panthers Black U17G': 'Panthers Black',
      'Sunnyvale U19G Red 08/09': 'Red G2008/09',
      'U17/U18G Comp I': 'Comp I',
    };
    for (const [raw, printed] of Object.entries(examples)) expect(words(raw), raw).toBe(printed);
  });

  it('prints nothing when only the club’s name is left', () => {
    expect(words('AFC')).toBeNull();
    expect(words('Bay Area Surf')).toBeNull();
  });

  it('never prints a club name or an age group, and writes every birth year one way, last, for every club team in data/soccer/clubs.json', () => {
    const clubs = JSON.parse(readFileSync('data/soccer/clubs.json', 'utf8')) as ClubsFile;
    const NAMES = clubs.clubs.flatMap((c) => [c.name, ...(c.shortName !== null ? [c.shortName] : []), ...c.aliases]);
    const printed = clubs.memberships.flatMap((a) => {
      const w = a.clubTeam !== null ? soccerClubTeamWords(a.clubTeam, NAMES) : null;
      return w !== null ? [w] : [];
    });
    for (const w of printed) {
      // Digits only in a birth year (G2009, G2008/09) or a league's own number (N1, NPL 1).
      const years = w.replace(/\b(?:N1|NPL 1)\b/g, '');
      for (const token of years.match(/\S*\d\S*/g) ?? []) expect(token).toMatch(/^G20\d{2}(?:\/\d{2})?$/);
      const at = w.search(/\bG20\d{2}/);
      if (at >= 0) expect(w.slice(at)).toMatch(/^G20\d{2}(?:\/\d{2})?(?: and G20\d{2}(?:\/\d{2})?)*$/); // years come last
      expect(w).not.toMatch(/\bU-?\d/i);
      expect(w).not.toMatch(/\bGirls\b/);
      for (const name of NAMES) expect(` ${w} `.toLowerCase()).not.toContain(` ${name.toLowerCase()} `);
    }
  });

  it('writes a birth year as G and the year, a pair earlier first, whatever shape the source used', () => {
    for (const raw of ['2009', '2009G', 'G2009', '09G', '09g', '09', 'G09', "'09", 'Girls 09']) expect(words(`ECNL ${raw}`)).toBe('ECNL G2009');
    for (const raw of ['G2008/09', '2008/09', '2008/09G', '08/09', '2009/08', '09/08']) expect(words(`ECNL RL ${raw}`)).toBe('ECNL RL G2008/09');
    for (const raw of ['U17', 'U-16', '16u', 'U15G', 'U17/U18G']) expect(words(`ECNL RL ${raw}`)).toBe('ECNL RL'); // an age group is not a birth year
  });

  it('keeps a team name and drops a club name, a partner club’s or an age group', () => {
    expect(words('MVLA Madrid ECNL')).toBe('Madrid ECNL');
    expect(words('Juventus ECNL')).toBe('Juventus ECNL');
    expect(words('LGU Girls Academy, ECNL RL')).toBe('GA and ECNL RL');
    expect(words('Santa Clara Sporting G ECNL-RL U17')).toBe('ECNL RL');
    expect(words('U19 GA SVSA (Silicon Valley Soccer Academy)')).toBe('GA');
    expect(words('SVSA Girls Academy II')).toBe('GA II');
    expect(words('Quicksilver Green 2009 and 08/07 GA')).toBe('Quicksilver Green GA G2009 and G2007/08');
  });

  it('names the National 1 League N1, however the source writes it', () => {
    for (const raw of ['N1', 'N1NPL', 'National 1', 'National 1 League']) expect(words(raw)).toBe('N1');
  });

  it('spells each league one way, and keeps the order the source gives two in', () => {
    for (const raw of ['ECNL-RL', 'ECNL RL', 'Ecnl rl', 'ECRL', 'RL-ECNL', 'RL ECNL']) expect(words(raw)).toBe('ECNL RL');
    for (const raw of ['GA', 'Girls Academy', 'girls academy']) expect(words(raw)).toBe('GA');
    expect(words('Girls Academy, ECNL RL')).toBe('GA and ECNL RL');
    expect(words('ECNL RL & GA')).toBe('ECNL RL and GA');
    expect(words('ECNL RL G2009 and ECNL RL G2010')).toBe('ECNL RL G2009 and G2010'); // one league, read twice
  });
});
