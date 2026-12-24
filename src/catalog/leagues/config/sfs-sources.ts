/**
 * The San Francisco Section's documents, which its one league, the AAA (Academic Athletic Association), shares
 * with it: src/catalog/leagues/config/basketball/aaa.ts and src/catalog/leagues/config/soccer/aaa.ts cite them, and each winter
 * build's sections.ts names the Section. All read 2026-12-07 from www.cifsf.org.
 *
 *  - SFS_CONSTITUTION: "Constitution, Bylaws, & Rules Governing the California Interscholastic Federation San
 *    Francisco City Section & Academic Athletic Association" (a Word document in Google Docs, linked from the
 *    site's Governance page). Part I §27 (playoffs), §28 (ties, every sport but soccer), §31 (deciding champions:
 *    3-1-0 points where a game may end level, the share of games won otherwise); Part XII §3 (basketball: two
 *    divisions, and a playoff field of the lower division's top two and the upper division's top four or six) and
 *    §13 (soccer: the same, and its own tiebreakers in §13(K)).
 *  - SFS_PLAYOFF_DATES: "2026-27 Playoffs & Championship Event Dates/Times/Locations" (a Google Sheet linked from
 *    the site's Schedule & Dates page): the boys basketball and girls soccer rounds, the finals' sites.
 *  - The boys varsity basketball and girls varsity soccer schedules (Google Sheets linked from the same page), in
 *    each league file.
 */

export const SFS_SITE = 'https://www.cifsf.org/';
export const SFS_SCHEDULE_PAGE = 'https://www.cifsf.org/schedule-and-dates/';
export const SFS_CONSTITUTION = 'https://docs.google.com/document/d/1u4xSGsIvWh9TqtzJysbhBkml4DJ54Fp2/edit';
export const SFS_PLAYOFF_DATES = 'https://docs.google.com/spreadsheets/d/1251JiTmfQmnCdls09g30uzeMpoM49zyc6PJfKpnKbYQ/edit';
export const SFS_CONSTITUTION_NAME = 'AAA/CIF San Francisco City Section Bylaws';
/** MaxPreps' id of the San Francisco Section (each AAA team's team-context `sectionId`, read 2026-12-07). */
export const SFS_MAXPREPS_SECTION_ID = 'c663dcf8-2048-4a79-92f7-c3afff6d6723';
