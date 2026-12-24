/**
 * The league-roster rule: which high school players are the players of a kept club roster (club-rosters.ts), as
 * `pnpm compare-club-rosters` prints them. A roster row and a high school row are one player when
 *   1. the names are the same once folded, first name then last;
 *   2. the class years agree: the high school row's is its grade's, else the one its linked recruiting pages state,
 *      else the one every roster row under the name gives, if it is in high school this season; the roster row's is
 *      its own, or one the team's birth years or age group admit;
 *   3. no other tracked school has a row under that name, varsity or JV;
 *   4. the agreeing rows are at one club, or at several of which exactly one is tied to the player by a page that is
 *      no league roster (the other clubs' rows are then `setAside`);
 *   5. the club has a record in clubs.json and is based near enough (`isLocal`).
 *
 * A name alone never links: whatever stops a pair is reported as its outcome and left for a person. A roster that is
 * dated (class years) and one that is not (GotSport's birth years) are two tiers, each judged on its own, so neither
 * blocks the other. A row with no roster row under its own name is compared under another form of it, and reported
 * apart (`nameForm: 'other'`): a nickname is weaker than a name, so a person checks it before it is tied.
 */

import { LOCAL_REGIONS, type ClubRegion } from '../../domain/clubs/clubs-schema';
import { admitsClassYear, comparedYear, contradictsYear, givesNoClassYear } from './class-year-rule';
import { clubKey, clubSeasonOf, type ClubRostersFile } from './club-rosters';
import { teamTier, type CompareOutcome, type CompareRow, type CompareTier, type NameForm, type RosterHit, type SchoolRow } from './compare-row';
import { rosterNames } from './roster-names';
import { rosterTies, type ComparedClubs } from './roster-ties';

/** What a sport changes in the comparison. */
export interface ClubRosterCompareOptions {
  /**
   * Rule 5: whether a club in this region is near enough to the row's school. Default: the club is in
   * LOCAL_REGIONS (the Bay Area and the Central Coast: soccer's, basketball's and volleyball's).
   */
  isLocal?: (region: ClubRegion, row: SchoolRow) => boolean;
}

/** Rows that agree, and those of other clubs or seasons left out of the match. */
interface Agreeing {
  kept: RosterHit[];
  setAside: RosterHit[];
}

/** Where the copy holds two club seasons, the latest season's rows are the ones compared. */
function latestSeason(file: ClubRostersFile, hits: RosterHit[]): Agreeing {
  const seasons = [...new Set(hits.map((h) => clubSeasonOf(file, h.team)))];
  if (seasons.length < 2 || seasons.includes(null)) return { kept: hits, setAside: [] };
  const latest = (seasons as string[]).sort().at(-1);
  const isLatest = (h: RosterHit) => clubSeasonOf(file, h.team) === latest;
  return { kept: hits.filter(isLatest), setAside: hits.filter((h) => !isLatest(h)) };
}

/**
 * Clubs are counted as clubs.json counts them: hits mapped to one record are one club whatever their league ids; an unmapped
 * hit is its own club, by its league key, so two unknown clubs still count as two.
 */
const clubOf = (h: RosterHit): string => (h.club !== null ? slugKey(h.club) : `key:${clubKey(h.team)}`);
const slugKey = (slug: string): string => `slug:${slug}`;

/** Rule 4: the rows of one club, or of the one of several that another page ties the player to; null when none is picked out. */
function oneClub({ kept, setAside }: Agreeing, tier: CompareTier, tiedElsewhere: () => ReadonlySet<string>): Agreeing | null {
  const clubs = [...new Set(kept.map(clubOf))];
  if (clubs.length < 2) return { kept, setAside };
  // The class-year tier only: its rosters (ECNL's, Hudl's) are this season's, where a GotSport roster is undated and keeps
  // players a team once carried, so a second club there says nothing about which is current.
  if (tier !== 'class-year') return null;
  const tied = new Set([...tiedElsewhere()].map(slugKey));
  const picked = clubs.filter((c) => tied.has(c));
  if (picked.length !== 1) return null;
  const isPicked = (h: RosterHit) => clubOf(h) === picked[0];
  return { kept: kept.filter(isPicked), setAside: [...setAside, ...kept.filter((h) => !isPicked(h))] };
}

/**
 * Every high school row a roster row shares a name with, and what the league-roster rule makes of it (see the header): one
 * entry per row and tier that has a roster row under the name, or, when it has none, under another form of the name
 * (`nameForm: 'other'`).
 */
export function compareClubRosters(
  file: ClubRostersFile,
  rows: readonly SchoolRow[],
  clubs: ComparedClubs,
  options: ClubRosterCompareOptions = {},
): CompareRow[] {
  const isLocal = options.isLocal ?? ((region: ClubRegion) => LOCAL_REGIONS.includes(region));
  const names = rosterNames(file, rows, clubs.notSame ?? []);
  const ties = rosterTies(file, clubs);
  const regionOf = new Map(clubs.clubs.map((c) => [c.slug, c.region]));

  const judge = (row: SchoolRow, tier: CompareTier, nameForm: NameForm, all: RosterHit[]): CompareRow => {
    const isElsewhere = names.isElsewhere(row, nameForm, all);
    const { classYear, from } = isElsewhere ? { classYear: null, from: null } : comparedYear(row, tier, nameForm, all);
    const result = (outcome: CompareOutcome, rest: Partial<Pick<CompareRow, 'hits' | 'tie' | 'setAside'>> = {}): CompareRow => ({
      row,
      tier,
      nameForm,
      outcome,
      classYear,
      classYearFrom: from,
      hits: all,
      tie: null,
      setAside: [],
      ...rest,
    });
    if (isElsewhere) return result('name-at-two-schools');
    if (classYear === null) return result('no-grade');
    if (contradictsYear(row, classYear, from, file)) return result('class-year-differs');
    const agreeing = all.filter((h) => admitsClassYear(file, h, classYear));
    if (agreeing.length === 0) return result(all.every(givesNoClassYear) ? 'no-class-year' : 'class-year-differs');
    const latest = latestSeason(file, agreeing);
    const match = oneClub(latest, tier, () => ties.byOtherPage(row));
    if (match === null) return result('several-clubs', { hits: latest.kept });
    const { club } = match.kept[0];
    const region = club === null ? undefined : regionOf.get(club);
    if (club === null || region === undefined) return result('no-club-record', { hits: match.kept });
    if (!isLocal(region, row)) return result('club-elsewhere', { hits: match.kept });
    return result('match', { hits: match.kept, tie: ties.stateOf(row, club, match.kept), setAside: match.setAside });
  };

  return rows.flatMap((row) => {
    const named = names.named(row);
    const other = names.otherForms(row);
    return (['class-year', 'birth-years'] as const).flatMap((tier) => {
      const same = named.filter((h) => teamTier(h.team) === tier);
      if (same.length > 0) return [judge(row, tier, 'same', same)];
      // Only a row with no roster row under its own name in the tier is compared under another form of it.
      const forms = other.filter((h) => teamTier(h.team) === tier);
      return forms.length > 0 ? [judge(row, tier, 'other', forms)] : [];
    });
  });
}
