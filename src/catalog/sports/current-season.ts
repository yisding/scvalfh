/**
 * Verified season constants: a leaf whose only import is the sport switch (src/catalog/sports/current.ts, itself
 * import-free). Client modules may reach it, but src/catalog/sports/deciders takes TIME_ZONE from src/core/time-zone.ts so
 * that pages do not bundle the sport definition. League, division and CCS facts live in lib/league-config/; the
 * Season record is built by src/domain/snapshot/season-build.ts (SPEC §13.3).
 *
 * Every value below is derived from the sport definition (src/catalog/sports/field-hockey.ts), where each one
 * read from a live response or an official PDF keeps its citation; the names and values here are
 * unchanged from when they were literals, so every importer reads them as before.
 * The bootstrap step in scripts/refresh/fetch-data.ts re-reads the season ids on every run and ABORTS
 * rather than publishing a half-migrated season if they ever change (SPEC §1.1h, §5.2).
 */

import { MAXPREPS_SPORT_SEASON, SPORT, SPORT_SEASON } from './current';

/**
 * The season's MaxPreps ids, or null in a build MaxPreps does not carry (the VAL's middle school soccer, read from
 * the league's own site: src/catalog/sports/val-soccer.ts). The MaxPreps constants below are '' there: only MaxPreps'
 * readers use them, and no MaxPreps step or fetcher runs in such a build (src/ingest/pipeline/primary.ts, and each
 * MaxPreps-only script's requireMaxpreps).
 */
const MAXPREPS_SEASON = MAXPREPS_SPORT_SEASON;

export const MAXPREPS_API = 'https://production.api.maxpreps.com';
export const MAXPREPS_WEB = 'https://www.maxpreps.com';
/** MaxPreps' California root for the sport: maxpreps.com/ca/field-hockey. */
export const MAXPREPS_SPORT_WEB = `${MAXPREPS_WEB}/ca/${SPORT.maxpreps.slug}`;
/** si.com's California root for the sport (ex-SBLive): team, scoreboard and league pages sit under it. */
export const SBLIVE_WEB = `https://www.si.com/high-school/stats/california/${SPORT.sblive.slug}`;

/** The bootstrap page whose __NEXT_DATA__ carries ssid + allSeasonId (SPEC §1.1h, verdict 5). */
export const BOOTSTRAP_URL = MAXPREPS_SEASON ? `${MAXPREPS_WEB}${MAXPREPS_SEASON.hubPath}` : '';
/** The ssid the bootstrap page serves for this season (SportSeason.hubSportSeasonId, else the season's own). */
export const HUB_SPORT_SEASON_ID: string = MAXPREPS_SEASON ? (MAXPREPS_SEASON.hubSportSeasonId ?? MAXPREPS_SEASON.sportSeasonId) : '';

/** [V] leagues/{id}/v1 .year; team-context .year */
export const SEASON_YEAR: string = SPORT_SEASON.year;
/** [V] leagues/{id}/v1 .sportSeasonName */
export const SEASON_LABEL: string = SPORT_SEASON.label;
/** '2026': the calendar year the fall season is played in. Derived from SEASON_YEAR, not read. */
export const SEASON_CALENDAR_YEAR = `20${SEASON_YEAR.slice(0, 2)}`;
/**
 * The season's years as the site's own copy names them: '2026' for a fall season, '2026-27' for one that
 * runs into the next calendar year. Derived from SEASON_YEAR, not read.
 */
export const SEASON_YEARS_DISPLAY =
  SPORT_SEASON.term === 'Fall' ? SEASON_CALENDAR_YEAR : `${SEASON_CALENDAR_YEAR}-${SEASON_YEAR.slice(3, 5)}`;
/** 'Fall 2026', 'Winter 2026-27': the season as the site's own copy names it. Derived from SEASON_YEAR, not read. */
export const SEASON_DISPLAY = `${SPORT_SEASON.term} ${SEASON_YEARS_DISPLAY}`;
/** '2025-26': the finished season the archive holds (the season object's `archive`; src/store/history/history.ts checks its file is that season's). */
export const ARCHIVE_SEASON: string = SPORT_SEASON.archive;
/** '/history/2025-26': the archive page's address, which every link to it reads from here. */
export const ARCHIVE_PATH = `/history/${ARCHIVE_SEASON}`;
/** [V] verdicts 25/28/33/36/37/52 */
export const SPORT_SEASON_ID: string = MAXPREPS_SEASON?.sportSeasonId ?? '';
/** [V] verdicts 5, 33 */
export const ALL_SEASON_ID: string = MAXPREPS_SEASON?.allSeasonId ?? '';
/** [V] verdict 5. A season read elsewhere names its program the same way: 'girls,soccer'. */
export const GENDER_SPORT = SPORT_SEASON.genderSport;
/** [V] only Varsity is verified end to end */
export const TEAM_LEVEL = SPORT_SEASON.level;
/**
 * [V] The JV season of the same sport: `__NEXT_DATA__.query.ssid` of maxpreps.com/ca/field-hockey/jv/
 * (teamLevel 'JV', read 2026-10-05). Each team's JV games come from the same schedule-calculated
 * call with this id; the team id stays the school's own (the registry id). scripts/refresh/fetch-jv.ts only.
 */
export const JV_SPORT_SEASON_ID: string = MAXPREPS_SEASON?.jvSportSeasonId ?? '';
/**
 * [V] The freshman season of the same sport (src/catalog/sports/shape.ts `freshmanSportSeasonId`), read from a school's
 * season list; null in a build that does not cover the freshman level. Read with the school's own id, as the JV
 * season is. `scripts/refresh/fetch-jv.ts --level freshman` only.
 */
export const FRESHMAN_SPORT_SEASON_ID: string | null = MAXPREPS_SEASON?.freshmanSportSeasonId ?? null;

/** MaxPreps' CCS tournament page — currently `<div class="not-published">` (SPEC §1.4); null before MaxPreps makes one. */
export const CCS_BRACKET_URL: string | null =
  MAXPREPS_SEASON?.ccsBracketPath == null ? null : `${MAXPREPS_WEB}${MAXPREPS_SEASON.ccsBracketPath}`;

/** Section-wide deep links rendered by the Attribution component. League links live in lib/league-config/. */
export const SOURCE_LINKS = {
  maxpreps: BOOTSTRAP_URL,
  sblive: SBLIVE_WEB,
  ccs: SPORT.ccs.code === null ? `https://cifccs.org/calendar/${SPORT.ccs.calendar}` : `https://cifccs.org/sports/${SPORT.ccs.code}/index`,
  ccsCalendar: `https://cifccs.org/calendar/${SPORT.ccs.calendar}?print=ical`,
  cifss: 'https://www.cifsshome.org/widget/schedule-score',
} as const;

/**
 * A school's JV team page on MaxPreps, from its varsity team URL: `<varsity URL>jv/` for a sport MaxPreps files by
 * gender alone (field hockey: `/field-hockey/jv/`), or the level put before the season segment where the URL has
 * one (girls soccer: `/soccer/girls/winter/` → `/soccer/girls/jv/winter/`). Ends in '/'.
 */
export function maxprepsJvTeamUrl(varsityUrl: string): string {
  return maxprepsLevelTeamUrl(varsityUrl, 'jv');
}

/**
 * A school's team page at another level on MaxPreps, from its varsity team URL, by maxprepsJvTeamUrl's rule:
 * `/soccer/girls/winter/` → `/soccer/girls/freshman/winter/`, `/basketball/winter/` → `/basketball/freshman/winter/`.
 */
export function maxprepsLevelTeamUrl(varsityUrl: string, level: 'jv' | 'freshman'): string {
  const base = varsityUrl.endsWith('/') ? varsityUrl : `${varsityUrl}/`;
  const m = /^(.*\/)(fall|winter|spring)\/$/.exec(base);
  return m ? `${m[1]}${level}/${m[2]}/` : `${base}${level}/`;
}

/** The IANA zone every date on the site is formatted in (src/core/time-zone.ts, the leaf src/core/dates loads). */
