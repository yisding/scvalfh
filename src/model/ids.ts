/**
 * The ids everything is joined on. Each is a plain string (validated where a file is read, checked against the config
 * at module load), named so that a signature says which id it takes.
 */

/** MaxPreps `schoolId` / `teamId` GUID. THE primary key across all sources. */
export type TeamId = string;

/**
 * MaxPreps `contestId` GUID, or `sblive:<digits>` for a game that only si.com has and that rule 2 of DATA-SOURCES §5.2
 * published (src/ingest/crosscheck/backfill.ts), or `cifsds:<away>-at-<home>` for a San Diego Section playoff game that
 * only the Section's bracket sheet has (src/ingest/crosscheck/sds-sheet-results.ts). URL params map ':' to '-'
 * (src/domain/games/game-id.ts).
 */
export type ContestId = string;

/**
 * The six CIF sections with a covered league: four in Northern California (CCS, the San Francisco Section 'sfs',
 * NCS, NS) and two in Southern California (the Southern Section's 'ss' and the San Diego Section's 'sds'); and 'none',
 * the place of a league in no CIF section (the Valley Athletic League's middle schools,
 * src/catalog/leagues/config/val-soccer/sections.ts). The snapshot schema's `sectionId` enum is this list
 * (src/domain/snapshot/snapshot-schema.ts proves the two agree at compile time).
 */
export type SectionId = 'ccs' | 'sfs' | 'ncs' | 'ns' | 'ss' | 'sds' | 'none';

/**
 * The site's two halves, the NorCal/SoCal toggle (DESIGN §24.3). A property of a SECTION
 * (SectionConfig.region in src/catalog/leagues/config/sections.ts), so a league's or a team's region is always derived
 * from its section and never stored in the snapshot. Not the clubs' CLUB_REGIONS (src/domain/clubs/clubs-schema.ts) and
 * not a venue's `address.region` (a state code): those are separate concepts that happen to share the word.
 */
export type RegionId = 'norcal' | 'socal';

/**
 * 'scval' | 'bval' | 'pcal' | 'mcal' | 'eal' | 'sunset' | 'city' | 'north-county' | 'metro' as DATA.
 * Validated against LEAGUES at load and at parse.
 */
export type LeagueId = string;

/**
 * One league table. Globally unique: 'de-anza' | 'el-camino' | 'mt-hamilton' | 'santa-teresa' | 'pcal' |
 * 'marin-county' | 'eal' | 'sunset' | 'city-western' | 'city-eastern' | 'avocado' | 'palomar' | 'valley' |
 * 'metro-mesa' | 'metro-south-bay'. A single-division league may reuse its league id ('pcal', 'eal',
 * 'sunset'). Usually one MaxPreps table, but not always: the San Diego Section's Valley division has no
 * MaxPreps table at all (DivisionConfig.maxprepsLeagueId null).
 */
export type DivisionId = string;

/** Our URL slug, validated against the registry. The 15 SCVAL slugs are frozen. */
export type TeamSlug = string;

/** The CCS PLAYOFF division (never a league division). Always "CCS Division 1/2" in copy. */
export type CcsDivisionName = 'Division 1' | 'Division 2';

/** The league documents an official schedule is read from; the snapshot and bundle schemas take z.enum of this list. */
export const OFFICIAL_SOURCE_IDS = ['scval-pdf', 'bval-docx', 'pcal-pdf', 'mcal-pdf'] as const;

export type OfficialSourceId = (typeof OFFICIAL_SOURCE_IDS)[number];

export type SourceId =
  | 'maxpreps-api' | 'maxpreps-html' | 'sblive' | OfficialSourceId
  | 'ccs-pdf' | 'ccs-ical' | 'vnn-ics' | 'cifss' | 'derived'
  /** A JV result transcribed from a school's own athletics site (src/domain/levels/jv-school-sites.ts); JV only. */
  | 'school-site'
  /**
   * The CIF San Diego Section's bracket sheet: a playoff result MaxPreps lacks
   * (src/ingest/crosscheck/sds-sheet-results.ts).
   */
  | 'cifsds-sheet'
  /** A league's own TeamSideline schedule page, the primary source of a build MaxPreps does not carry (the VAL). */
  | 'teamsideline';
