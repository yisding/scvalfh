import { HAS_NATIONAL_CLUBS } from '../../../catalog/sports/features';
import { NAV_LABELS } from '../../words/nav-labels';

/**
 * What /clubs is called, as its title and by every link to it: "California clubs" where /national-clubs lists the other
 * states' (field hockey's build, DESIGN §75.3), "Club teams" in the others.
 */
export const CLUB_LIST_TITLE: string = HAS_NATIONAL_CLUBS ? NAV_LABELS.californiaClubs : 'Club teams';
