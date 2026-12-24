/**
 * src/ingest/sources/sportsrecruits-club.ts: a club's public player list and an athlete's description line, as far as
 * data/volleyball/club-recruiting.json keeps them, and which list players a read keeps. The pages here are made up, in
 * the shape the site serves (read 2026-12-13); no real player is named.
 */
import { describe, expect, it } from 'vitest';

import { admitsClass, parseAthleteHead, parseClubPlayerList, selectListed, type RosterTeam } from '../../../src/ingest/sources/sportsrecruits-club';

const player = (id: string, label: string, positions = '') => `
<div class="col-xs-12 col-sm-6 make-flex avatar-item">
  <img class="avatar-img circle" src="https://cdn.example/x.jpg" width="60" alt="${label}">
  <div class="club_team_content space-between make-flex">
    <div class="make-flex col-xs-12 space-between avatar-name-container">
      <a href="https://my.sportsrecruits.com/athlete/${id}" style="" class="weight-400 name" target="_blank">${label}</a>
    </div>
    <p class="col-xs-12">
      ${positions}
    </p>
  </div>
</div>`;

const LIST = `
<div id="teams-section" class="ClubProfile-teams start-xs">
 <div class="card">
  <h3><a href="https://my.sportsrecruits.com/organization/example/example_18_blue" class="weight-400" target="_blank">Example 18 Blue</a></h3>
  <div class="toggle-container row">
   ${player('ada_alpha2', 'Ada Alpha, 2027', 'Outside Hitter')}
   ${player('bea_o_brien', 'Bea O&#039;Brien, 2027')}
  </div>
  <h3><a href="https://my.sportsrecruits.com/organization/example/example_16_blue" class="weight-400" target="_blank">Example 16 &amp; Under</a></h3>
  <div class="toggle-container row">
   ${player('cy_gamma', 'Cy Gamma')}
   ${player('di_delta', '  Di   Delta,   2029 ')}
  </div>
 </div>
</div>`;

describe('parseClubPlayerList', () => {
  it('reads each player under her team: her name, her class where the row gives one, her profile', () => {
    expect(parseClubPlayerList(LIST)).toEqual([
      { team: 'Example 18 Blue', name: 'Ada Alpha', classYear: 2027, url: 'https://my.sportsrecruits.com/athlete/ada_alpha2' },
      { team: 'Example 18 Blue', name: "Bea O'Brien", classYear: 2027, url: 'https://my.sportsrecruits.com/athlete/bea_o_brien' },
      { team: 'Example 16 & Under', name: 'Cy Gamma', classYear: null, url: 'https://my.sportsrecruits.com/athlete/cy_gamma' },
      { team: 'Example 16 & Under', name: 'Di Delta', classYear: 2029, url: 'https://my.sportsrecruits.com/athlete/di_delta' },
    ]);
  });

  it('gives a player under no heading no team, and a page with no player nothing', () => {
    expect(parseClubPlayerList(player('eve_epsilon', 'Eve Epsilon, 2030'))).toEqual([
      { team: null, name: 'Eve Epsilon', classYear: 2030, url: 'https://my.sportsrecruits.com/athlete/eve_epsilon' },
    ]);
    expect(parseClubPlayerList('<html><body><h3>Page Not Found</h3></body></html>')).toEqual([]);
  });

  it('reads no link but an athlete page’s', () => {
    const other = '<h3>Team</h3><a href="https://my.sportsrecruits.com/organization/example/team" class="name">Not a player, 2027</a><a href="https://example.com/athlete/x" class="name">Nor this, 2027</a>';
    expect(parseClubPlayerList(other)).toEqual([]);
  });
});

const head = (content: string) => `<html><head><title>x</title><meta name="description" content="${content}" /></head><body></body></html>`;

describe('parseAthleteHead', () => {
  it('reads her class and the parts after it', () => {
    expect(parseAthleteHead(head('Watch Ada&#039;s recruiting video • 2028 • Defensive Specialist, Libero • Example Volleyball • San Jose, CA'))).toEqual({
      classYear: 2028,
      parts: ['Defensive Specialist, Libero', 'Example Volleyball', 'San Jose, CA'],
      commitment: null,
    });
  });

  it('reads a profile with no video, which opens with another sentence', () => {
    expect(parseAthleteHead(head('Review Ada&#039;s academic and athletic recruiting information • 2029 • Example Volleyball Club'))).toEqual({
      classYear: 2029,
      parts: ['Example Volleyball Club'],
      commitment: null,
    });
  });

  it('reads the college of a "Committed to" part, in the profile’s words', () => {
    const read = parseAthleteHead(head('Watch Ada&#039;s recruiting video • 2027 • Setter • Committed to University of Example &amp; Arts • Example Volleyball'));
    expect(read?.commitment).toBe('University of Example & Arts');
    expect(read?.classYear).toBe(2027);
  });

  it('gives no class where the line has none, and nothing for a page that is not a profile', () => {
    expect(parseAthleteHead(head('Watch Ada&#039;s recruiting video • Setter'))).toEqual({ classYear: null, parts: ['Setter'], commitment: null });
    expect(parseAthleteHead(head('SportsRecruits is a recruiting network.'))).toBeNull();
    expect(parseAthleteHead('<html><head></head></html>')).toBeNull();
  });
});

describe('selectListed', () => {
  const team = (season: string, url: string, first: number, last: number, names: string[]): RosterTeam => ({ season, url, classes: { first, last }, names });
  const listed = (name: string, classYear: number | null, id = name.toLowerCase().replace(/\W+/g, '_')) => ({ team: 'T', name, classYear, url: `https://my.sportsrecruits.com/athlete/${id}` });
  const teams = [
    team('2026-27', 'https://tm2sign.com/api/public/scheduler-teams/1/roster', 2028, 2031, ['ADA ALPHA', 'Bea Beta', 'Two Teams']),
    team('2026-27', 'https://tm2sign.com/api/public/scheduler-teams/2/roster', 2027, 2030, ['Cy Gamma', 'Two Teams']),
    team('2025-26', 'https://tm2sign.com/api/public/scheduler-teams/3/roster', 2028, 2031, ['Ada Alpha', 'Old Omega']),
  ];
  const names = (rows: ReturnType<typeof selectListed>) => rows.map((r) => r.player.name);

  it('keeps a name the list gives once, on a roster of the club that admits her class, whatever the case', () => {
    expect(names(selectListed([listed('Ada Alpha', 2029), listed('Cy Gamma', 2027), listed('Old Omega', 2031)], teams))).toEqual(['Ada Alpha', 'Cy Gamma', 'Old Omega']);
  });

  it('leaves out a name on no roster, a name the list gives twice, and a class no team of her name admits', () => {
    expect(names(selectListed([listed('No Body', 2029)], teams))).toEqual([]);
    expect(names(selectListed([listed('Bea Beta', 2029, 'bea_beta'), listed('Bea Beta', 2030, 'bea_beta2')], teams))).toEqual([]);
    expect(names(selectListed([listed('Bea Beta', 2027)], teams))).toEqual([]);
    expect(names(selectListed([listed('Cy Gamma', 2031)], teams))).toEqual([]);
  });

  it('leaves out a name on two teams of one season, and keeps one on a team in each of two seasons', () => {
    expect(names(selectListed([listed('Two Teams', 2029)], teams))).toEqual([]);
    expect(names(selectListed([listed('Ada Alpha', 2028)], teams))).toEqual(['Ada Alpha']);
  });

  it('keeps a row with no class for her profile to give one, which a team of her name must admit', () => {
    const [row] = selectListed([listed('Cy Gamma', null)], teams);
    expect(row.player.classYear).toBeNull();
    expect(admitsClass(row, 2027)).toBe(true);
    expect(admitsClass(row, 2030)).toBe(true);
    expect(admitsClass(row, 2026)).toBe(false);
    expect(admitsClass(row, 2031)).toBe(false);
  });
});
