/** Rule 2 of the league-roster rule (compare-club-rosters.ts): the class year a high school row has, and the roster rows that admit it. */

import { classesOfDivision } from '../player-registry/club-people';
import { clubSeasonOf, type ClubRostersFile } from './club-rosters';
import { teamTier, type ClassYearFrom, type CompareTier, type NameForm, type RosterHit, type SchoolRow } from './compare-row';
import { birthYearsAdmit, birthYearsFromTeamName, seasonClassYears } from './roster-class-years';

/**
 * The class year a row with no grade takes from a team tier's roster rows (rule 2's last case): the one
 * year every row under the name that gives a class year gives, when it is a class in high school this
 * season; null when the rows give none or two. A year out of season is returned too, so the caller can
 * report it as disagreeing (a class of 2026 on a 2026-27 high school roster).
 */
export function classYearFromRoster(hits: readonly RosterHit[]): number | null {
  const years = new Set(hits.filter((h) => teamTier(h.team) === 'class-year' && h.player.gradYear !== null).map((h) => h.player.gradYear!));
  return years.size === 1 ? [...years][0] : null;
}

/** What a row is compared on: nothing where neither its grade, its own pages nor the roster gives one class year. */
export interface ComparedYear {
  classYear: number | null;
  from: ClassYearFrom | null;
}

/** The class year a row is compared on in a tier, against the roster rows under its name (or under another form of it). */
export function comparedYear(row: SchoolRow, tier: CompareTier, nameForm: NameForm, hits: readonly RosterHit[]): ComparedYear {
  if (row.classYear !== null) return { classYear: row.classYear, from: 'grade' };
  const stated = [...new Set(row.statedClassYears ?? [])];
  if (stated.length === 1) return { classYear: stated[0], from: 'profile' };
  const fromRoster = stated.length === 0 && tier === 'class-year' && nameForm === 'same' ? classYearFromRoster(hits) : null;
  return { classYear: fromRoster, from: fromRoster === null ? null : 'roster' };
}

/** Whether something else rules a compared class year out: a page of the player's own, or, for a roster's word, the season. */
export function contradictsYear(row: SchoolRow, classYear: number, from: ClassYearFrom | null, file: Pick<ClubRostersFile, 'season'>): boolean {
  const { first, last } = seasonClassYears(file.season);
  return (row.statedClassYears ?? []).some((y) => y !== classYear) || (from === 'roster' && (classYear < first || classYear > last));
}

/**
 * A team's birth years: a GotSport team's own; for a row with no class year on another team, the team's own (Hudl's) or its
 * name's (ECNL's).
 */
function birthYearsOf({ team, player }: RosterHit): readonly number[] | null {
  if (teamTier(team) === 'birth-years') return team.birthYears!;
  return player.gradYear === null ? (team.birthYears ?? birthYearsFromTeamName(team.teamName)) : null;
}

/** Whether a roster row can be a player of the class. */
export function admitsClassYear(file: ClubRostersFile, hit: RosterHit, classYear: number): boolean {
  const { team, player } = hit;
  if (teamTier(team) === 'class-year' && player.gradYear !== null) return player.gradYear === classYear;
  if (team.classYears !== undefined) {
    if (team.classYears.includes(classYear)) return true;
    // A TM2Sign team's age group also admits a player playing up on it, as USA Volleyball allows: up to two classes
    // younger than the age group's own (src/ingest/player-registry/club-people.ts `classesOfDivision`, the rule club people and
    // the club lists are read by). Never an older one: a player may not play down.
    const season = clubSeasonOf(file, team);
    const admits = season === null ? null : classesOfDivision(season, team.division);
    return admits !== null && team.classYears.length > 0 && classYear > Math.max(...team.classYears) && classYear <= admits.last;
  }
  const years = birthYearsOf(hit);
  return years !== null && birthYearsAdmit(years, classYear);
}

/** Whether neither a roster row nor its team says anything of a class. */
export const givesNoClassYear = (hit: RosterHit): boolean =>
  birthYearsOf(hit) === null && hit.player.gradYear === null && hit.team.classYears === undefined;
