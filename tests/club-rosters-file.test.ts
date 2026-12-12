/**
 * The kept club rosters, data/<sport>/club-rosters.json, as committed: girls soccer's (the ECNL and ECNL Regional
 * League team rosters, Girls Academy's and NorCal Premier's GotSport and Hudl rosters), volleyball's (the NCVA Girls
 * Power League on TM2Sign), basketball's (The Passport's boys events) and field hockey's (the California clubs' own
 * pages). Each passes the contract, is for this season, maps its clubs to records clubs.json has, and backs every tie
 * in clubs.json that cites it. The rule that compares a file with the high school rosters is tested on made-up
 * rosters in tests/club-rosters.test.ts.
 * Reads the files from disk, whatever sport the run is for.
 *
 * Volleyball's copy is refetched weekly (.github/workflows/update-club-rosters-volleyball.yml) and a refetch can leave a
 * tie's citation unbacked: she changed teams, the club emptied or renamed the team, the league dropped it. The copy then
 * names such citations itself (`staleCitations`, written by `pnpm moved-club-ties:volleyball --write`), and the test below
 * asks of every citation that the copy back it or name it; and of every finding the copy's own check computes, that it is
 * named. A refetch the workflow commits therefore passes whatever the league did; a tie a person adds that the copy does not
 * back fails. Everything else here is about the file alone, and a refetch that fails it is held back.
 */

import { existsSync, readFileSync } from 'node:fs';

import { describe, expect, it } from 'vitest';

import {
  ClubRostersFileSchema,
  LEAGUE_ROSTER_KIND,
  birthYearClassYears,
  birthYearsAdmit,
  clubKey,
  compareClubRosters,
  isAnotherFormOf,
  rosterName,
  rosterSource,
  teamTier,
  type SchoolRow,
} from '../lib/players/club-rosters';
import { findMovedTies, staleCitationsOf } from '../lib/players/moved-ties';
import { nameKey } from '../lib/players/name-compare';
import { recaseName } from '../lib/sources/person-name';
import { eventUrl, rosterTeamId, rosterUrl } from '../lib/sources/tm2sign';
import { clubsViewOf, publishedRosters } from './helpers';

const json = (rel: string): unknown => JSON.parse(readFileSync(rel, 'utf8'));

/** Each sport's file, and for the three with one kind of page per source, the sources its rosters are read from. */
const SPORTS: ReadonlyArray<{ sport: 'soccer' | 'volleyball' | 'basketball' | 'field-hockey'; sources?: readonly string[] }> = [
  { sport: 'soccer' },
  { sport: 'volleyball', sources: ['tm2'] },
  { sport: 'basketball', sources: ['passport', 'circuitstats'] },
  { sport: 'field-hockey', sources: ['sportsrecruits', 'club-site'] },
];

for (const { sport, sources } of SPORTS) {
  const at = `data/${sport}/club-rosters.json`;
  describe(at, () => {
    it('exists and passes the contract', () => {
      expect(existsSync(at)).toBe(true);
      expect(ClubRostersFileSchema.safeParse(json(at)).success).toBe(true);
    });
    if (!existsSync(at)) return;
    const file = ClubRostersFileSchema.parse(json(at));
    const clubs = clubsViewOf(sport);

    it('is for this season, from its own sources, and keeps only players who can be in high school now', () => {
      expect(file.season).toBe(clubs.season);
      expect(file.teams.length).toBeGreaterThan(0);
      if (sources) expect(new Set(file.teams.map((t) => rosterSource(t)))).toEqual(new Set(sources));
      const first = 2000 + Number(file.season.slice(3));
      for (const t of file.teams) {
        for (const p of t.players) if (p.gradYear !== null) expect(p.gradYear, `${t.teamName}: ${rosterName(p)}`).toBeLessThanOrEqual(first + 3);
        // A soccer league roster keeps a graduate its page still lists; the other sports' copies hold this season's classes only.
        if (sport !== 'soccer') for (const p of t.players) if (p.gradYear !== null) expect(p.gradYear, `${t.teamName}: ${rosterName(p)}`).toBeGreaterThanOrEqual(first);
        for (const y of t.classYears ?? []) expect(y >= first && y <= first + 3, t.teamName).toBe(true);
        if (t.birthYears) expect(birthYearClassYears(t.birthYears).first, t.teamName).toBeLessThanOrEqual(first + 3);
      }
    });

    it('keeps nothing but a name, a class year, a position and the roster label for a player', () => {
      const keys = new Set(file.teams.flatMap((t) => t.players.flatMap((p) => Object.keys(p))));
      expect([...keys].sort()).toEqual(['firstName', 'gradYear', 'lastName', 'playerType', 'position']);
    });

    it('maps a club only to a record clubs.json has, and only a club the copy holds', () => {
      const slugs = new Set(clubs.clubs.map((c) => c.slug));
      const keys = new Set(file.teams.map((t) => clubKey(t)));
      expect(Object.keys(file.clubSlugs).length).toBeGreaterThan(0);
      for (const [key, slug] of Object.entries(file.clubSlugs)) {
        expect(keys.has(key), `club ${key}`).toBe(true);
        expect(slugs.has(slug), slug).toBe(true);
      }
    });
    if (sport === 'volleyball') {
      it('holds TM2Sign\'s addresses as lib/sources/tm2sign.ts writes them', () => {
        for (const t of file.teams) {
          expect(t.url, t.teamName).toBe(rosterUrl(t.teamId as number));
          expect(rosterTeamId(t.url), t.teamName).toBe(t.teamId);
        }
        for (const l of file.leagues) if (l.eventId !== undefined) expect(l.url, l.id).toBe(eventUrl(l.eventId));
        expect(file.leagues.filter((l) => l.eventId !== undefined).length).toBeGreaterThan(0);
      });
    }
    if (sport === 'soccer') return;

    it('backs every tie that cites a kept roster, or names it in staleCitations: the page is in the copy, at the tie\'s club, and lists the player with that class year', () => {
      const stored = new Set((file.staleCitations ?? []).map((c) => `${c.playerId}\n${c.url}`));
      const teamByUrl = new Map(file.teams.map((t) => [t.url, t]));
      const cited = [...clubs.affiliations, ...(clubs.jvAffiliations ?? [])].flatMap((a) =>
        a.sources.filter((s) => teamByUrl.has(s.url)).map((s) => ({ a, s, team: teamByUrl.get(s.url)! })),
      );
      for (const { a, s, team } of cited) {
        // A citation the copy names as not backed is the report's, not this test's (see the header).
        if (stored.has(`${a.playerId}\n${s.url}`)) continue;
        const label = `${a.teamSlug} / ${a.fullName} (${a.club}) cites ${team.teamName}`;
        expect(file.clubSlugs[clubKey(team)], label).toBe(a.club);
        // A roster that lists the player under another form of the name (lib/players/clubs-schema.ts `rosterName`) names it on the source.
        if (s.rosterName !== undefined) expect(isAnotherFormOf(a.fullName, s.rosterName), `${label}: ${s.rosterName} is not another form of ${a.fullName}`).toBe(true);
        const listedAs = s.rosterName ?? a.fullName;
        const named = team.players.filter((p) => nameKey(rosterName(p)) === nameKey(listedAs));
        if (team.classYears !== undefined) {
          // A TM2Sign roster states no class year: the tie's quote names the team and the age group, then the row as
          // "Last, First". That row is the tied player's (her name as the site spells it, after NAME_SPELLINGS), and
          // the roster lists her: another player on the roster never stands in for her.
          const [last, first] = s.quote.slice(s.quote.indexOf(' | ') + 3).split(', ');
          expect(nameKey(recaseName(`${first} ${last}`)), `${label}: the quote names another player`).toBe(nameKey(listedAs));
          expect(named.length, `${label}: the roster does not list her`).toBeGreaterThan(0);
          expect(s.statedClassYear, label).toBeNull();
          expect(s.quote.startsWith(`${team.teamName} (${team.division}) | `), label).toBe(true);
        } else if (s.statedClassYear !== null) {
          // A page whose quote is the player's own row (not a club page an older tie quotes in another shape).
          if (s.kind === 'league-roster') expect(named.some((p) => p.gradYear === s.statedClassYear), `${label}: not listed with ${s.statedClassYear}`).toBe(true);
        }
      }
    });

    if (sport === 'volleyball') {
      it('names every citation its own check finds not backed, in staleCitations, sorted and without repeats', () => {
        const found = findMovedTies([...clubs.affiliations, ...(clubs.jvAffiliations ?? [])], file);
        const stored = new Set((file.staleCitations ?? []).map((c) => `${c.playerId}\n${c.url}\n${c.kind}`));
        for (const f of found) expect(stored.has(`${f.playerId}\n${f.url}\n${f.kind}`), `${f.teamSlug} / ${f.fullName}: ${f.kind} ${f.url}: run pnpm moved-club-ties:volleyball --write`).toBe(true);
        // Written by the command, so as it writes it.
        expect(file.staleCitations ?? []).toEqual(staleCitationsOf((file.staleCitations ?? []).map((c) => ({ ...c, fullName: '', teamSlug: '', club: '', clubTeam: null, citedTeam: null, rosterPlayers: null, nowOn: [] }))));
      });
    }
  });
}

describe('data/soccer/club-rosters.json: the leagues\' own shapes', () => {
  const file = ClubRostersFileSchema.parse(json('data/soccer/club-rosters.json'));
  /** data/soccer/clubs.json as the soccer pages read it. Built off disk because this run may be any sport's. */
  const clubs = clubsViewOf('soccer');

  /**
   * The class years a soccer row admits this season, by team and person: its grade's and, where a person marked its
   * list a season behind (a `listBehind` conflict), the one that list's own grade would mean.
   */
  function soccerClassYears(): Map<string, number[]> {
    const end = 2000 + Number(file.season.slice(3));
    const out = new Map<string, number[]>();
    for (const t of publishedRosters('soccer').teams) {
      for (const p of [...t.varsity.players, ...t.jv.players]) {
        if (p.playerId === null) continue;
        const grades = [...(p.grade === null ? [] : [p.grade]), ...p.conflicts.filter((c) => c.field === 'grade' && c.listBehind).map((c) => Number(c.other))];
        const key = `${t.slug} ${p.playerId}`;
        if (grades.length > 0) out.set(key, [...(out.get(key) ?? []), ...grades.map((g) => end + 12 - g)]);
      }
    }
    return out;
  }

  it('compares a GotSport team (Girls Academy, NorCal Premier) on its birth years: a Rankings roster, no class year', () => {
    const gotsport = new Set(['ga', 'n1', 'norcal-fall']);
    for (const id of gotsport) expect(file.teams.some((t) => t.league === id && rosterSource(t) === 'gotsport'), id).toBe(true);
    for (const t of file.teams.filter((x) => gotsport.has(x.league) && rosterSource(x) !== 'hudl')) {
      expect(t.url, t.teamName).toMatch(/^https:\/\/rankings\.gotsport\.com\/teams\/\d+\/roster$/);
      expect(teamTier(t), t.teamName).toBe('birth-years');
      expect(t.birthYears, t.teamName).toBeDefined();
      expect(t.players.every((p) => p.gradYear === null)).toBe(true);
    }
    for (const t of file.teams.filter((x) => !gotsport.has(x.league))) expect(t.birthYears).toBeUndefined();
  });

  it('keeps a team from Hudl where the club keeps it there, and the GotSport roster it replaces as superseded (2026-11-26)', () => {
    const hudl = file.teams.filter((t) => rosterSource(t) === 'hudl');
    for (const t of hudl) {
      expect(teamTier(t)).toBe('class-year');
      expect(t.birthYears, t.teamName).toBeDefined();
      // Each replaces the club's GotSport roster of the same age group, which says so.
      const replaced = file.teams.filter((g) => g.supersededBy === t.url);
      expect(replaced.map((g) => [rosterSource(g), g.clubName, g.division, g.birthYears]), t.teamName).toEqual([['gotsport', t.clubName, t.division, t.birthYears]]);
    }
    expect(file.teams.filter((t) => t.supersededBy !== undefined)).toHaveLength(hudl.length);
  });

  it('backs every league-roster source in clubs.json, varsity and JV: the team page is in the copy and lists the player with that class year (or, on a GA team, one its birth years admit)', () => {
    const tieByUrl = (url: string) => [...clubs.affiliations, ...(clubs.jvAffiliations ?? [])].filter((a) => a.sources.some((s) => s.url === url));
    // A superseded GotSport roster is not the season's: a tie still citing it is not current on it.
    for (const t of file.teams.filter((x) => x.supersededBy !== undefined)) {
      for (const a of tieByUrl(t.url)) expect(a.status, `${a.teamSlug} / ${a.fullName} cites ${t.teamName} (${t.url}), superseded by ${t.supersededBy}`).not.toBe('current');
    }
    const teamByUrl = new Map(file.teams.map((t) => [t.url, t]));
    const classYears = soccerClassYears();
    const cited = [...clubs.affiliations, ...(clubs.jvAffiliations ?? [])].flatMap((a) =>
      a.sources.filter((s) => s.kind === LEAGUE_ROSTER_KIND).map((s) => ({ a, s })),
    );
    expect(cited.length).toBeGreaterThan(0);
    expect(cited.some(({ a }) => (clubs.jvAffiliations ?? []).includes(a))).toBe(true);
    for (const { a, s } of cited) {
      const label = `${a.teamSlug} / ${a.fullName} (${a.club})`;
      const team = teamByUrl.get(s.url);
      expect(team, `${label}: ${s.url} is not a team in the kept copy`).toBeDefined();
      expect(file.clubSlugs[clubKey(team!)], label).toBe(a.club);
      // A roster that lists her under another form of her name (a nickname's full form, a spelling) names it on the source.
      if (s.rosterName !== undefined) expect(isAnotherFormOf(a.fullName, s.rosterName), `${label}: ${s.rosterName} is not another form of ${a.fullName}`).toBe(true);
      const listedAs = s.rosterName ?? a.fullName;
      const listed = team!.players.some((p) => nameKey(rosterName(p)) === nameKey(listedAs) && p.gradYear === s.statedClassYear);
      expect(listed, `${label}: the kept roster of ${team!.teamName} does not list her with class year ${s.statedClassYear}`).toBe(true);
      expect(s.statedSchool).toBeNull();
      if (rosterSource(team!) === 'hudl') {
        // The season's roster: its quote names the team and the season, and a row with no class year is one the team's birth years admit.
        expect(s.quote.startsWith(team!.teamName) && s.quote.includes('Season 2026-2027 | '), label).toBe(true);
        expect(s.sourceDate, label).toBe('2026-27');
        const years = classYears.get(`${a.teamSlug} ${a.playerId}`);
        if (s.statedClassYear === null && years !== undefined) {
          expect(years.some((y) => birthYearsAdmit(team!.birthYears!, y)), `${label}: ${team!.teamName} admits no class of ${years.join(' or ')}`).toBe(true);
        }
      } else if (team!.birthYears) {
        // The GotSport page states no class year; the tie's player's must be one the team's birth years admit.
        expect(s.statedClassYear, label).toBeNull();
        expect(s.quote.startsWith(`${team!.teamName} | `), label).toBe(true);
        expect(a.confidence === 'medium' || a.sources.some((x) => x.kind !== LEAGUE_ROSTER_KIND), label).toBe(true);
        // A row MaxPreps no longer lists is roster drift (left out, kept on purpose): it has no grade to check.
        const years = classYears.get(`${a.teamSlug} ${a.playerId}`);
        if (years !== undefined) {
          expect(years.some((y) => birthYearsAdmit(team!.birthYears!, y)), `${label}: ${team!.teamName} (born ${team!.birthYears!.join('/')}) admits no class of ${years.join(' or ')}`).toBe(true);
        }
      }
    }
  });

  it('offers the roster row of every tie in clubs.json that names a roster spelling', () => {
    // The soccer files as they are: a tie made on a roster's other spelling rests on a row the comparison
    // shows, whatever it then makes of it (a class year one off and a name another school has are left to a
    // person, and the tie's basis tells). A row MaxPreps has since respelled as the roster does is its own name's.
    const named = [...clubs.affiliations, ...(clubs.jvAffiliations ?? [])].filter((a) => a.sources.some((s) => s.rosterName !== undefined));
    expect(named.length).toBeGreaterThan(0);
    const rows: SchoolRow[] = named.map((a) => ({ level: 'varsity', teamSlug: a.teamSlug, playerId: a.playerId, fullName: a.fullName, classYear: null }));
    const compared = compareClubRosters(file, rows, clubs);
    for (const a of named) {
      const found = compared.filter((r) => r.row.playerId === a.playerId && r.row.teamSlug === a.teamSlug);
      const cited = new Set(a.sources.filter((s) => s.rosterName !== undefined).map((s) => s.url));
      expect(found.some((r) => r.hits.some((h) => cited.has(h.team.url))), `${a.teamSlug} / ${a.fullName}: the comparison does not offer the roster row her tie names`).toBe(true);
    }
  });
});
