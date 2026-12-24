/**
 * One registry seed: the source of a Team (src/catalog/teams/teams.ts `toTeam`), and how a registry file writes one.
 *
 * A registry file (lib/registry/**) lists its league's teams as `TeamEntry`s: the school, by its slug in the school
 * table (src/catalog/schools/table/), and what is this sport's team's alone. `teamSeeds` joins each entry to its school and
 * returns the full `Seed`, which is what everything downstream reads, as it did when the registry files wrote every
 * seed out in full (until 2026-12-06).
 *
 * The values were transcribed from the verified registry seeds (tests/fixtures/seeds/*.json:
 * registry-seed.json, registry-seed-ncs.json, registry-seed-ns.json, and for Southern California
 * registry-seed-ss.json and registry-seed-sds.json; checked field by field by
 * tests/catalog/teams/registry-seeds.test.ts). Slugs and 2-letter abbrs are OURS and are never derived by string
 * munging; ids are MaxPreps GUIDs.
 */

import { findSchool } from '../../schools/table';
import type { SportId } from '../../sports/current';
import type { DivisionId, LeagueId, SectionId, TeamId, TeamSlug } from '../../../model/ids';
import type { Team } from '../../../model/team';

export interface Seed {
  id: TeamId;
  slug: TeamSlug;
  name: string;
  shortName: string;
  abbr: string;
  acronym: string;
  mascot: string;
  city: string;
  section: SectionId;
  league: LeagueId;
  division: DivisionId;
  dataCoverage: Team['dataCoverage'];
  /** hex without '#', from the standings payload's schoolColor1 / schoolColor2. */
  colors: [string, string];
  colorSource: Team['colors']['source'];
  maxprepsPath: string | null;
  /** Globally unambiguous spellings only. League-grid codes live in LeagueConfig.officialCodes. */
  aliases: string[];
  sbliveTeamId?: string;
  /**
   * si.com URL slug. Never guessed: harvested from live si.com payloads (league standings
   * `teamStandings[].team.webPath`, or `opponent.team.webPath` on a team or game page).
   */
  sbliveSlug?: string;
  /**
   * numeric si.com SCHOOL id from a logo URL `/uploads/production/school/{id}/`, or the page props'
   * school.id where the logo is a team image (Pleasant Valley). Never guessed.
   */
  sbliveSchoolId?: string;
  vnnSiteId?: string;
}

/** One team of one sport, as a registry file writes it: its school and what is the team's own. */
export interface TeamEntry {
  /** The school's slug in the school table (src/catalog/schools/table/). */
  school: TeamSlug;
  division: DivisionId;
  /**
   * This sport's team on si.com: its URL slug, `<team id>-<name>`, never guessed (harvested from live si.com
   * payloads: league standings `teamStandings[].team.webPath`, or `opponent.team.webPath` on a team or game page).
   * si.com team ids are per sport; the school id is the school's (School.sbliveSchoolId) and rides with this.
   */
  sblive?: string;
  /** This sport's 2-letter abbr, where the school's usual one is another team's in this build. */
  abbr?: string;
  /** This sport's spellings, where its sources spell the school differently from the school's own list. */
  aliases?: string[];
}

/**
 * The sport part of a team's MaxPreps path, after the school's root: `/ca/palo-alto/gunn-titans/` +
 * `soccer/girls/winter/`. Each is the `teamCanonicalUrl` / `canonicalUrl` MaxPreps gives that sport's teams
 * (tests/ingest/official/basketball.test.ts and tests/catalog/sports/volleyball.test.ts pin paths). Null in a build MaxPreps does not carry.
 */
export const MAXPREPS_TEAM_PATH: Readonly<Record<SportId, string | null>> = {
  'field-hockey': 'field-hockey/',
  soccer: 'soccer/girls/winter/',
  basketball: 'basketball/',
  volleyball: 'volleyball/',
  'val-soccer': null,
};

/**
 * The seeds of one league in one sport, in the entries' order: each entry's school (src/catalog/schools/table/) with the
 * team's own facts. Throws on a slug the school table lacks, and on a si.com slug that does not start with a team id.
 *
 * Three values follow from the sport, not from the entry:
 * - `maxprepsPath` is the school's root with the sport's part (MAXPREPS_TEAM_PATH), or null where either is.
 * - `sbliveSchoolId` is the school's wherever the entry records the sport's si.com team, and absent otherwise: a
 *   build that reads si.com resolves a side by team id, then by school id (src/ingest/sources/sblive/games.ts).
 * - `vnnSiteId` is the school's in field hockey, the one build that reads the school calendars.
 */
export function teamSeeds(sport: SportId, league: LeagueId, entries: readonly TeamEntry[]): Seed[] {
  const sportPath = MAXPREPS_TEAM_PATH[sport];
  return entries.map((entry) => {
    const school = findSchool(entry.school);
    if (!school) throw new Error(`src/catalog/teams/registry (${sport} ${league}): no school '${entry.school}' in src/catalog/schools/table`);
    const sbliveTeamId = entry.sblive === undefined ? undefined : /^(\d+)-./.exec(entry.sblive)?.[1];
    if (entry.sblive !== undefined && sbliveTeamId === undefined) {
      throw new Error(`src/catalog/teams/registry (${sport} ${league}): ${entry.school}'s si.com slug '${entry.sblive}' does not start with a team id`);
    }
    return {
      id: school.id,
      slug: school.slug,
      name: school.name,
      shortName: school.shortName,
      abbr: entry.abbr ?? school.abbr,
      acronym: school.acronym,
      mascot: school.mascot,
      city: school.city,
      section: school.section,
      league,
      division: entry.division,
      dataCoverage: 'full',
      colors: school.colors,
      colorSource: school.colorSource,
      maxprepsPath: school.maxprepsPath === null || sportPath === null ? null : `${school.maxprepsPath}${sportPath}`,
      aliases: entry.aliases ?? school.aliases,
      ...(entry.sblive === undefined ? {} : { sbliveTeamId, sbliveSlug: entry.sblive }),
      ...(entry.sblive !== undefined && school.sbliveSchoolId !== undefined ? { sbliveSchoolId: school.sbliveSchoolId } : {}),
      ...(sport === 'field-hockey' && school.vnnSiteId !== undefined ? { vnnSiteId: school.vnnSiteId } : {}),
    };
  });
}
