/**
 * One school, written down once (src/catalog/schools/table/): what is the school's whatever sport it plays. Every sport's
 * registry (lib/registry/**) lists its teams as short entries that name a school here by slug, and
 * src/catalog/teams/registry/seed.ts `teamSeeds` puts the two together, so a school in four sports is one record and four lines.
 *
 * Until 2026-12-06 each sport's registry wrote the whole school out again (429 seeds for 220 schools) and each
 * sport's data/<sport>/schools.json held its own copy of the address. The records here are those values, moved
 * unchanged; a registry file's header still says where its league's values were read (MaxPreps' standings and
 * team-context payloads, si.com's pages), field by field.
 *
 * Where the addresses came from (the five files' own accounts, in the order the files were made):
 * - Field hockey's 102 schools: harvested on 2026-11-03 from the school fields (address, city, state, zipCode)
 *   MaxPreps publishes on each team of a contest in its schedule payloads (the committed corpus under
 *   tests/fixtures/corpus, captured 2026-10-02 to 2026-10-06); every school had exactly one address across all of
 *   its rows. Normalized only by lower-casing ordinal suffixes ("37Th" to "37th") and cutting ZIP+4 codes to five
 *   digits.
 * - Schools added with soccer, basketball and volleyball (2026-11-06 to 2026-11-25): the same MaxPreps school
 *   fields, read from each school's team-context payload or its own row of a schedule payload on the day its
 *   league was added, with the same two normalizations. Rancho San Juan's row has no address, so its address is
 *   the California Department of Education's school directory entry (1100 Rogge Rd, Salinas 93906).
 * - The VAL's eleven middle schools: read on 2026-11-21 from the map links of valleyal.org's girls soccer schedule
 *   pages; each school's home field and gym link the same street address.
 *
 * An address is where the school is, not necessarily the field a game is played on: a page that shows it as a
 * game's address says it is the host school's.
 */

import type { SectionId, TeamId, TeamSlug } from '../../model/ids';
import type { StreetAddress } from '../../model/game';
import type { Team } from '../../model/team';

export interface School {
  /** MaxPreps' id for the school, which is every one of its teams' ids; `val-<slug>` for a school MaxPreps lacks. */
  id: TeamId;
  /** OURS, never derived by string munging: the school's URL segment in every sport's build. */
  slug: TeamSlug;
  name: string;
  shortName: string;
  /**
   * The school's usual 2-letter abbr (OURS). An abbr must be unique within one build, so a sport whose registry has
   * a clash gives its team another (TeamEntry.abbr).
   */
  abbr: string;
  acronym: string;
  mascot: string;
  city: string;
  section: SectionId;
  /** hex without '#', from the standings payload's schoolColor1 / schoolColor2. */
  colors: [string, string];
  colorSource: Team['colors']['source'];
  /** The school's root on MaxPreps, `/ca/<city>/<school>/`; each sport's page is under it. Null where MaxPreps has no such school. */
  maxprepsPath: string | null;
  /**
   * numeric si.com SCHOOL id from a logo URL `/uploads/production/school/{id}/`, or the page props' school.id where
   * the logo is a team image. Never guessed. A team carries it in a sport whose si.com team is recorded.
   */
  sbliveSchoolId?: string;
  /** The school's VNN calendar site. Only field hockey reads the school calendars. */
  vnnSiteId?: string;
  /**
   * Globally unambiguous spellings only (league-grid codes live in LeagueConfig.officialCodes). A sport whose sources
   * spell the school another way lists its own (TeamEntry.aliases).
   */
  aliases: string[];
  /** The campus. */
  address: StreetAddress;
}
