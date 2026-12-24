/**
 * The three places /club-calendar's own words depend on the sport (DESIGN §34): the sport named in its description,
 * what moves besides dates ("dates and fields change"), and what the events were read from ("How this list is
 * made"). Null in a build without the page (src/catalog/sports/current.ts HAS_CLUB_CALENDAR). Field hockey's phrases are the
 * page's words before volleyball's calendar (2026-12-06), so its page reads as it did; volleyball's name only the
 * NCVA's pages and TM2Sign, which are all its file was read from (data/volleyball/club-events.json, DATA-SOURCES
 * §1.18), and none of the words its copy rule bans (scripts/checks/lib/copy/other-sport-words.ts NO_TIES_SPORT_CLAIMS).
 */
import { bySport } from '../../../catalog/sports/current';

export interface CalendarWords {
  /** The sport, as the description names it: "Northern California club <sport> tournaments, …". */
  readonly sport: string;
  /** What changes besides the dates, in the lede: "because dates and <places> change". */
  readonly places: string;
  /** "Every event here was read from <readFrom> on <day>": its own comma before " on" where it has one. */
  readonly readFrom: string;
}

export const CALENDAR_WORDS = bySport<CalendarWords | null>({
  'field-hockey': {
    sport: 'field hockey',
    places: 'fields',
    readFrom: 'its organizer’s own page, or from a club’s or a field hockey association’s page,',
  },
  soccer: null,
  basketball: null,
  volleyball: {
    sport: 'volleyball',
    places: 'sites',
    readFrom: 'the NCVA’s own pages and its public list of events on TM2Sign,',
  },
  'val-soccer': null,
});
