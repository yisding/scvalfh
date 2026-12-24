/**
 * The kept club rosters, data/<sport>/club-rosters.json, as committed: girls soccer's (the ECNL and ECNL Regional
 * League team rosters, Girls Academy's and NorCal Premier's GotSport and Hudl rosters), volleyball's (the NCVA Girls
 * Power League on TM2Sign), basketball's (The Passport's boys events) and field hockey's (the California clubs' own
 * pages). Each passes the contract, is for this season, maps its clubs to records clubs.json has, and backs every tie
 * in clubs.json that cites it. The rule that compares a file with the high school rosters is tested on made-up
 * rosters in tests/ingest/club-rosters/compare-club-rosters.test.ts.
 * Reads the files from disk, whatever sport the run is for.
 *
 * What is asked of each copy is tests/support/club-rosters-expectations.ts `copyFailures`, one `it` per group here: volleyball's copy
 * is refetched and committed weekly (.github/workflows/update-club-rosters-volleyball.yml), and tests/scripts/moved-club-ties.test.ts
 * holds copies built the way that run builds them to the same list, so a commit the run makes cannot turn this file red.
 * A refetch can leave a tie's citation unbacked (she changed teams, the roster spells her name otherwise, a club renamed
 * the team, the team is another club's): the copy then names it itself (`staleCitations`, written by
 * `pnpm moved-club-ties:volleyball --write` from src/ingest/club-rosters/moved-ties.ts `checkCitations`, the one rule), and the
 * citations group asks of every problem that rule finds that it be stored, kind for kind. A tie a person adds that the copy
 * does not back fails; what does not depend on the copy (the tie's quote and fields) is asked of every citation always.
 */

import { readFileSync } from 'node:fs';

import { describe, expect, it } from 'vitest';

import {
  ClubRostersFileSchema,
  LEAGUE_ROSTER_KIND,
  clubKey,
  rosterName,
  rosterSource,
} from '../../src/ingest/club-rosters/club-rosters';
import { birthYearsAdmit, birthYearsFromTeamName } from '../../src/ingest/club-rosters/roster-class-years';
import { compareClubRosters } from '../../src/ingest/club-rosters/compare-club-rosters';
import { teamTier, type SchoolRow } from '../../src/ingest/club-rosters/compare-row';
import { isAnotherFormOf } from '../../src/ingest/player-registry/name-forms';
import { nameKey } from '../../src/domain/names/name-compare';
import { copyChecksFor, copyFailures, shownNameIn, type CopyCheck, type CopySport } from '../support/club-rosters-expectations';
import { clubsViewOf, publishedRosters } from '../support/helpers';

const json = (rel: string): unknown => JSON.parse(readFileSync(rel, 'utf8'));

/** What each group asks, as the tests are named. */
const NAMES: Record<CopyCheck, string> = {
  contract: 'exists and passes the contract',
  season: 'is for this season, from its own sources, and keeps only players who can be in high school now',
  'player fields': 'keeps nothing but a name, a class year, a position and the roster label for a player (and in volleyball, her jersey number)',
  'club map': 'maps a club only to a record clubs.json has, and only a club the copy holds',
  addresses: "holds TM2Sign's addresses as src/ingest/sources/tm2sign.ts writes them",
  citations: "backs every tie that cites a kept roster (the page is in the copy, at the tie's club, and lists the player as the tie names her), or names each problem in staleCitations; and the tie's own quote and fields hold, stored or not",
  'as written': 'is as pnpm moved-club-ties:volleyball --write writes it: writing the stored list again changes nothing',
  carried: 'says which teams are carried forward, in a note that dates no read, and no tie resting on one is a finding',
  'content key': 'is no change against itself read a week later',
};

for (const sport of ['soccer', 'volleyball', 'basketball', 'field-hockey'] as const satisfies readonly CopySport[]) {
  const at = `data/${sport}/club-rosters.json`;
  describe(at, () => {
    let failures: Record<CopyCheck, string[]> | undefined;
    const of = (c: CopyCheck) => (failures ??= copyFailures(sport, readFileSync(at, 'utf8'), clubsViewOf(sport)))[c];
    for (const c of copyChecksFor(sport)) it(NAMES[c], () => expect(of(c)).toEqual([]));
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
      if (s.rosterName !== undefined) expect(isAnotherFormOf(a.fullName, s.rosterName) || isAnotherFormOf(shownNameIn('soccer', a.teamSlug, a.fullName), s.rosterName), `${label}: ${s.rosterName} is not another form of ${a.fullName}`).toBe(true);
      const listedAs = s.rosterName ?? a.fullName;
      const listed = team!.players.some((p) => nameKey(rosterName(p)) === nameKey(listedAs) && p.gradYear === s.statedClassYear);
      expect(listed, `${label}: the kept roster of ${team!.teamName} does not list her with class year ${s.statedClassYear}`).toBe(true);
      // A roster whose class year its team's birth years overrule gives those years as the team's name does.
      if (s.teamBirthYears !== undefined) expect(s.teamBirthYears, label).toEqual(birthYearsFromTeamName(team!.teamName));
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
