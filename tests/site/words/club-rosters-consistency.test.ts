/**
 * data/soccer/clubs.json against data/soccer/club-rosters.json: the club team a tie prints is one its cited league
 * rosters show (owner's request, 2026-11-25; clubs.json's notes say how the team is chosen).
 *
 * Both files are curated by hand and by `pnpm club-rosters`, and are read from disk, whatever sport the run is for.
 * This is a lint of that curation, run with the full suite: a data refresh rewrites neither file, so it is not part
 * of the refresh gate (tests/refresh). The wording rules themselves are tests/site/words/club-team-words.test.ts.
 */

import { readFileSync } from 'node:fs';

import { describe, expect, it } from 'vitest';

import { soccerClubTeamWords } from '../../../src/site/words/club-team-words';
import { clubKey, LEAGUE_ROSTER_KIND, type ClubRostersFile } from '../../../src/ingest/club-rosters/club-rosters';
import type { ClubsFile } from '../../../src/domain/clubs/clubs-schema';
import { publishedRosters } from '../../support/helpers';

const clubs = JSON.parse(readFileSync('data/soccer/clubs.json', 'utf8')) as ClubsFile;
const NAMES = clubs.clubs.flatMap((c) => [c.name, ...(c.shortName !== null ? [c.shortName] : []), ...c.aliases]);
const words = (clubTeam: string) => soccerClubTeamWords(clubTeam, NAMES);
const rosters = JSON.parse(readFileSync('data/soccer/club-rosters.json', 'utf8')) as ClubRostersFile;
const ROSTER_BY_URL = new Map(rosters.teams.map((t) => [t.url, t]));
/**
 * The names a cited roster's team goes by: its own, and, for a Hudl roster ("AFC U17 GA", whose age group
 * is not printed), the name of the GotSport roster of the same team it supersedes ("GA 09/10").
 */
const TEAM_NAMES = new Map<string, string[]>(rosters.teams.map((t) => [t.url, [t.teamName]]));
for (const t of rosters.teams) if (t.supersededBy !== undefined) TEAM_NAMES.get(t.supersededBy)?.push(t.teamName);
// The ties a club page prints: a membership whose person is on no soccer row this season is kept and shown nowhere
// (data/soccer/team-rosters.json), so the rules below do not read it.
const ON_A_ROW = new Set(publishedRosters('soccer').teams.flatMap((t) => [...t.varsity.players, ...t.jv.players].map((p) => p.playerId)));
const TIES = clubs.memberships.filter((m) => ON_A_ROW.has(m.playerId));

describe('the club team a soccer tie prints, against the league rosters it cites', () => {
  // Where a league roster shows the team, the page prints that team, in the leagues' own shape, not an older
  // profile's "ECNL" or "2010G ECNL".
  it('prints, for a tie that cites a league roster, a team on one of those rosters', () => {
    const off: string[] = [];
    for (const a of TIES) {
      const teams = a.sources.filter((s) => s.kind === LEAGUE_ROSTER_KIND).map((s) => ROSTER_BY_URL.get(s.url));
      if (teams.length === 0) continue;
      expect(teams.every((t) => t !== undefined), `${a.name}: a cited roster is not in club-rosters.json`).toBe(true);
      const printed = a.clubTeam !== null ? words(a.clubTeam) : null;
      if (!teams.some((t) => t !== undefined && TEAM_NAMES.get(t.url)!.some((n) => words(n) === printed))) off.push(`${a.name} (${a.club}): ${a.clubTeam}`);
    }
    expect(off).toEqual([]);
  });

  it('prints the team the league marks her First Team Player on, when one cited roster does', () => {
    // ECNL's rosters label each row (the quote ends with it); GotSport's carry no label, so they never decide.
    const off: string[] = [];
    for (const a of TIES) {
      const first = [
        ...new Set(
          a.sources
            .filter((s) => s.kind === LEAGUE_ROSTER_KIND && /\|\s*First Team Player\s*$/.test(s.quote))
            .map((s) => ROSTER_BY_URL.get(s.url)?.teamName),
        ),
      ];
      if (first.length !== 1 || first[0] === undefined) continue;
      const printed = a.clubTeam !== null ? words(a.clubTeam) : null;
      if (printed !== words(first[0])) off.push(`${a.name} (${a.club}): ${a.clubTeam}, First Team on ${first[0]}`);
    }
    expect(off).toEqual([]);
  });

  it("never prints a current tie's team in an ECNL league its club has no team in", () => {
    // ECNL's three Northern California leagues were read whole, so a club's ECNL and ECNL RL teams are all known.
    const ecnlLeagues = new Map<string, Set<string>>();
    for (const t of rosters.teams) {
      const slug = rosters.clubSlugs[clubKey(t)];
      const league = t.league === 'ecnl' ? 'ECNL' : t.league.startsWith('ecnl-rl') ? 'ECNL RL' : null;
      if (slug === undefined || league === null) continue;
      if (!ecnlLeagues.has(slug)) ecnlLeagues.set(slug, new Set());
      ecnlLeagues.get(slug)!.add(league);
    }
    const off: string[] = [];
    for (const a of TIES) {
      const has = ecnlLeagues.get(a.club);
      const printed = a.clubTeam !== null ? words(a.clubTeam) : null;
      if (a.status !== 'current' || has === undefined || printed === null) continue;
      for (const league of printed.match(/\bECNL(?: RL)?\b/g) ?? []) if (!has.has(league)) off.push(`${a.name} (${a.club}): ${printed}`);
    }
    expect(off).toEqual([]);
  });
});
