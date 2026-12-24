/**
 * The one word that says what `/` is in a build (DESIGN §40;
 * DESIGN §40): the score day view ('scores': DESIGN §33, "Home is Scores") or the club season's hub ('club-season', the
 * page of /club-season). Volleyball's is the hub until its build rolls to the next high school season in August;
 * setting it back is this word (docs/season-rollover.md). Every address and rule that follows from it
 * is derived in src/catalog/sports/home.ts. This module is apart from it so that a test can force the word and have
 * the rules follow (tests/support/home-build.ts).
 */
import { bySport, type SportId } from './current';

export type SportHome = 'scores' | 'club-season';

export const SPORT_HOMES: Readonly<Record<SportId, SportHome>> = {
  'field-hockey': 'scores',
  soccer: 'scores',
  basketball: 'scores',
  volleyball: 'club-season',
  'val-soccer': 'scores',
};

export const SPORT_HOME = bySport(SPORT_HOMES);
