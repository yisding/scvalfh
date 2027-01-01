/**
 * /about#jv (src/site/features/about/sections/JvSection.tsx): the JV games, their merges and corrections, and the tables.
 */

import type { JvCorrectionResult, JvNotJvResult } from '../../../../domain/levels/jv-corrections';
import type { JvMergeResult } from '../../../../domain/levels/jv-merge';
import type { JvSchoolSiteMergeResult } from '../../../../domain/levels/jv-school-sites';
import type { JvDivisionTable } from '../../../../domain/levels/jv-standings';
import { getJvCorrections, getJvGames, getJvGamesForTeam, getJvMerge, getJvNotJvSides, getJvSchoolSiteMerge, getJvTables } from '../../../../store/levels/jv';
import { getJvRoster } from '../../../../store/levels/jv-rosters';
import { getTeams } from '../../../../store/season/teams';
import type { AboutLeagues } from './about-leagues';

export interface AboutJv {
  /** The JV games the site lists, the schools with one, all the schools, and the games with a score. */
  listed: { games: number; teamsWithGames: number; teams: number; finals: number };
  merge: JvMergeResult;
  school: JvSchoolSiteMergeResult;
  corrections: JvCorrectionResult;
  /** Games MaxPreps files as a school's JV's that another of its teams played. */
  notJv: JvNotJvResult['fixed'];
  /** The JV tables shown. */
  shown: JvDivisionTable[];
  /** JV games between two schools of one division with no varsity counterpart, over every table. */
  uncounted: number;
  /** Schools whose team page lists a JV roster, and how many of those lists are the school's own site's. */
  rosters: { schools: number; siteSchools: number };
}

export function buildJv({ leagues }: AboutLeagues): AboutJv {
  const tables = leagues.flatMap((l) => getJvTables(l.id));
  const rosters = getTeams().flatMap((t) => getJvRoster(t.slug) ?? []);
  const games = getJvGames();
  const teams = getTeams();
  return {
    listed: {
      games: games.length,
      teamsWithGames: teams.filter((t) => getJvGamesForTeam(t.slug).length > 0).length,
      teams: teams.length,
      finals: games.filter((g) => g.status === 'final').length,
    },
    merge: getJvMerge(),
    school: getJvSchoolSiteMerge(),
    corrections: getJvCorrections(),
    notJv: getJvNotJvSides().fixed,
    shown: tables.filter((t) => t.status === 'shown'),
    uncounted: tables.reduce((n, t) => n + t.uncounted.length, 0),
    rosters: { schools: rosters.length, siteSchools: rosters.filter((r) => r.source === 'school-site').length },
  };
}
