import { listWords, numberWord } from '../../../core/words';
import { HAS_CLUB_LEAGUE, HAS_FESTIVAL } from '../../../catalog/sports/features';
import { HOME_IS_SCORES } from '../../../catalog/sports/home';
import { IS_FIELD_HOCKEY, SPORT } from '../../../catalog/sports/current';
import { FESTIVAL_EVENT_IDS, FESTIVAL_EVENTS } from '../../../domain/tournaments/live-events';

/**
 * What this build keeps in a reader's browser, one line a storage key (src/site/prefs/local-store.ts): four in every
 * build; in field hockey's a list of followed teams for each live event (DESIGN §35.7), and in volleyball's the club
 * teams (§41.8), from which the "Your teams" page removes the teams with no page there. Where the league choice is seen
 * follows the home switch: the home page where it is Scores, the scores pages while `/` is the club season's home.
 */
export const STORED_THINGS: readonly string[] = [
  'a theme choice',
  'a pinned team',
  `the league you chose to see on ${HOME_IS_SCORES ? 'the home page' : 'the scores pages'}`,
  `the region you chose (Northern or Southern California${IS_FIELD_HOCKEY ? '' : `; this ${SPORT.noun} site covers Northern California only`})`,
  ...(HAS_FESTIVAL ? FESTIVAL_EVENT_IDS.map((id) => `the ${FESTIVAL_EVENTS[id].title} teams you follow`) : []),
  ...(HAS_CLUB_LEAGUE ? ['the club teams you follow (opening “Your teams” removes any that no longer have a page here)'] : []),
];

/** 'exactly four things, all only in your browser: a theme choice, …', after "This site stores". */
export const STORED_WORDS = `exactly ${numberWord(STORED_THINGS.length)} things, all only in your browser: ${listWords(STORED_THINGS)}`;
