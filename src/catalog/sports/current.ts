/**
 * The sport this build covers: the one switch point (docs/sports/one-build-per-sport.md). Every module that needs a
 * sport fact reads it from SPORT or SPORT_SEASON here, or from the constants src/catalog/sports/current-season.ts
 * derives from them, never from a literal. One sport per build: `SCVAL_SPORT` picks it (SPORT_IDS; 'val-soccer' is the
 * Valley Athletic League's middle school girls soccer, a second soccer build read from the league's own site rather
 * than MaxPreps), and next.config.ts and vite.config.ts inline the variable so the browser bundles, the prerender and a
 * Worker all read the same value. Any other value fails the build here. Which pages a sport has is
 * src/catalog/sports/features.ts.
 *
 * Server modules only: it imports every sport's definition, which a client bundle must not carry
 * (tests/architecture/client-boundary.test.ts); a client module gets a per-build fact as a prop.
 */

import { BASKETBALL_BOYS_SEASON } from './basketball';
import { FIELD_HOCKEY_GIRLS_SEASON } from './field-hockey';
import type { SecondarySourceId } from './shape';
import { SOCCER_GIRLS_SEASON } from './soccer';
import { VAL_SOCCER_GIRLS_SEASON } from './val-soccer';
import { VOLLEYBALL_GIRLS_SEASON } from './volleyball';

/** The sports a build can cover, by `Sport.id`. */
export const SPORT_IDS = ['field-hockey', 'soccer', 'basketball', 'volleyball', 'val-soccer'] as const;

export type SportId = (typeof SPORT_IDS)[number];

/** `SCVAL_SPORT`, else field hockey. */
export const SPORT_ID: SportId = (() => {
  const raw = process.env.SCVAL_SPORT;
  if (raw === undefined || raw === '') return 'field-hockey';
  if ((SPORT_IDS as readonly string[]).includes(raw)) return raw as SportId;
  throw new Error(`src/catalog/sports/current.ts: SCVAL_SPORT=${raw} is not one of ${SPORT_IDS.join(', ')}`);
})();

/** Whether this build is field hockey's: the pages and files only field hockey has branch on this. */
export const IS_FIELD_HOCKEY = SPORT_ID === 'field-hockey';

/**
 * Whether this build is boys basketball's: for a check that is about basketball alone (a choice among sports is
 * `bySport`).
 */
export const IS_BASKETBALL = SPORT_ID === 'basketball';

/**
 * Whether this build is girls volleyball's: for a check that is about volleyball alone (a choice among sports is
 * `bySport`).
 */
export const IS_VOLLEYBALL = SPORT_ID === 'volleyball';

/**
 * This build's value out of one value per sport: the way every per-sport choice is made
 * (docs/sports/one-build-per-sport.md, "The seam"). The record must name every SportId, so a sport added to SPORT_IDS
 * is a type error at each choice that has no value for it, never a silent fall into another sport's
 * (tests/architecture/sport-choices.test.ts holds the code to this). Under tsx and the tests every value is evaluated,
 * so pass ones that are cheap and safe in any build. The site's builds fold a call written with an object literal
 * naming each sport to the build's own value (scripts/bundler/fold-by-sport.ts), so the other values, and the modules
 * only they import, stay out of the bundle; a data file is still a literal `process.env.SCVAL_SPORT` chain, which the
 * bundler folds too.
 */
export function bySport<T>(values: Readonly<Record<SportId, T>>): T {
  return values[SPORT_ID];
}

export const SPORT_SEASON = bySport<
  | typeof FIELD_HOCKEY_GIRLS_SEASON
  | typeof SOCCER_GIRLS_SEASON
  | typeof BASKETBALL_BOYS_SEASON
  | typeof VOLLEYBALL_GIRLS_SEASON
  | typeof VAL_SOCCER_GIRLS_SEASON
>({
  'field-hockey': FIELD_HOCKEY_GIRLS_SEASON,
  soccer: SOCCER_GIRLS_SEASON,
  basketball: BASKETBALL_BOYS_SEASON,
  volleyball: VOLLEYBALL_GIRLS_SEASON,
  'val-soccer': VAL_SOCCER_GIRLS_SEASON,
});

export const SPORT = SPORT_SEASON.sport;

/**
 * Where this build's games are read first (src/catalog/sports/shape.ts PrimarySourceId): MaxPreps for every high school
 * build, the league's own TeamSideline site for the VAL. The pipeline's first stage, and every MaxPreps-only fetcher,
 * branch on it (src/ingest/pipeline/primary.ts).
 */
export const PRIMARY_SOURCE = SPORT_SEASON.primary;

/**
 * Whether MaxPreps carries this build's season at all: false for the VAL, whose middle schools MaxPreps does not list.
 */
export const HAS_MAXPREPS = PRIMARY_SOURCE === 'maxpreps';

/** The other sources that cover the season (src/catalog/sports/shape.ts SecondarySourceId). */
export const SECONDARY_SOURCES: readonly SecondarySourceId[] = SPORT_SEASON.secondary;

/**
 * The season with its MaxPreps ids (src/catalog/sports/shape.ts MaxprepsSportSeason), or null in a build MaxPreps does
 * not carry.
 */
export const MAXPREPS_SPORT_SEASON = SPORT_SEASON.primary === 'maxpreps' ? SPORT_SEASON : null;

/**
 * The repo-relative folder of this sport's data files. The fetchers write here; the bundled imports
 * (src/store/bundled/) pick the same folder's file.
 */
export const DATA_DIR = `data/${SPORT_ID}`;

/** 'Girls': the program's gender as MaxPreps and the schools' calendars capitalize it. */
export const GENDER_NAME = `${SPORT_SEASON.gender.charAt(0).toUpperCase()}${SPORT_SEASON.gender.slice(1)}`;

/**
 * 'girls varsity': the program, as a sentence names it. A grade level comes first, as people say it: '7th/8th grade
 * girls'.
 */
export const PROGRAM_WORDS =
  SPORT_SEASON.level === 'Varsity'
    ? `${SPORT_SEASON.gender} ${SPORT_SEASON.level.toLowerCase()}`
    : `${SPORT_SEASON.level.toLowerCase()} ${SPORT_SEASON.gender}`;

/** 'girls varsity field hockey': what the site covers, as a sentence names it. */
export const SPORT_AUDIENCE = `${PROGRAM_WORDS} ${SPORT.noun}`;
