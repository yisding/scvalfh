/**
 * The league blocks of /club-season as words and links (DESIGN §41.9). One block per NCVA event file: where the league
 * stands against the day its file was read, its next or most recent day of play, every day with a page, and the top of
 * each age group's standings as the NCVA gives them.
 *
 * Everything is said as of the read, never the build's clock or the reader's (DESIGN §34.2), and no block says "Live"
 * (DESIGN §39): the stamp says how old the scores are. A league with no public result still has a block (its listed days,
 * no links), so the hub reads the same the week a new league lands. The states are `leagueState` of
 * src/domain/club-season/club-day.ts. Held by tests/site/features/club-season/club-hub.test.ts over files built in memory.
 */
import { dateWithYear, shortDate } from '../../../../core/dates';
import { plural } from '../../../../core/words';
import type { LeagueState } from '../../../../domain/club-season/club-day';
import { dayIndex, leagueState, standingsTop } from '../../../../domain/club-season/club-day';
import {
  ageGroupPath,
  ageGroupTitle,
  dayPath,
  leagueOf,
  ordinal,
  scoreWords,
} from '../../../../domain/club-season/club-season';
import type { NcvaEventEntry } from '../../../../domain/club-season/ncva-event-files';
import { clubHasRecord, leagueEntries } from './entries';
import { dayHeading, eventWords, noStandingsWords, stampLine } from './league-words';
import type { TeamRef } from './links';
import { teamRef } from './links';

export interface HubDayLink {
  day: string;
  /** 'Sat Jan 10' */
  label: string;
  heading: string;
  /** The day's page, or null for a day listed with no page yet. */
  href: string | null;
}

export interface HubFocus {
  /** Said as of the read: 'Day of play when read', 'Next day of play when read', 'Most recent day of play when read', 'Last day of play', 'First day of play', 'First day with public results when read', 'Next day listed when read'. */
  label: string;
  day: HubDayLink;
}

export interface HubTopLine {
  key: string;
  /** '1st' */
  place: string;
  team: TeamRef;
  /** The league score as given, labelled ('1341.75 points'), or null. */
  score: string | null;
}

export interface HubAgeGroup {
  key: string;
  name: string;
  href: string;
  /** 'Final standings' or 'Standings' over `top`; null when there are none. */
  topLabel: string | null;
  top: HubTopLine[];
  /** Why there is no standing, when `top` is empty. */
  none: string | null;
}

export interface HubLeague {
  key: string;
  title: string;
  season: string;
  /** Says the league belongs to another season than the page's, or null. */
  seasonNote: string | null;
  stamp: string;
  state: LeagueState['kind'];
  /** 'Saturday, January 10, 2026 to Sunday, May 10, 2026'-ish: the first and last day, as 'Jan 10 to May 10, 2026'. */
  dates: string | null;
  /** The one sentence that says where the league stands. */
  status: string;
  /** The next and the most recent day, as the state calls for. */
  focus: HubFocus[];
  /** Every day with a page, in order. */
  days: HubDayLink[];
  /** Days listed after the read day that have no page yet. */
  upcoming: HubDayLink[];
  /** Days listed up to the read day with no match posted, said in a sentence, or null. */
  emptyNote: string | null;
  ageGroups: HubAgeGroup[];
}

export function dayLink(season: string, day: string, hasPage: boolean): HubDayLink {
  return { day, label: shortDate(`${day}T12:00:00`), heading: dayHeading(day), href: hasPage ? dayPath(season, day) : null };
}

/** 'Jan 10 to May 10, 2026'; the year of each end when they differ; one day alone as 'Jan 10, 2026'. */
export function rangeWords(first: string, last: string): string {
  if (first === last) return dateWithYear(`${first}T12:00:00`);
  const a = first.slice(0, 4) === last.slice(0, 4) ? shortMonthDay(first) : dateWithYear(`${first}T12:00:00`);
  return `${a} to ${dateWithYear(`${last}T12:00:00`)}`;
}

function shortMonthDay(day: string): string {
  return dateWithYear(`${day}T12:00:00`).replace(/, \d{4}$/, '');
}

/**
 * Said whenever a round's results are not public while the event's are (`state.withheld`). Round existence is public
 * (the age group pages list every round), so saying it gives nothing away; where a withheld round's matches fall is
 * not, so with it the block names only the days with public results and no sentence depends on those days.
 */
export const WITHHELD_WORDS = 'The NCVA had not made every round’s results public; only days with public results are named here.';

/**
 * The sentence that says where a league stands. `range` is its days as 'Jan 10 to May 10, 2026' (null when none are
 * listed); a league with no public result counts the days still ahead of its read, one that is finished the days played.
 */
export function leagueStatusWords(state: LeagueState, range: string | null): string {
  // Every sentence is about the read ("when the scores were read"): the file is rewritten only when a shown fact changes,
  // so a reader may come days later and nothing here may say "now", "yet" or "ahead" of the reader.
  const withheld = state.withheld ? ` ${WITHHELD_WORDS}` : '';
  switch (state.kind) {
    case 'no-results': {
      const n = state.upcoming.length + state.empty.length;
      const why =
        state.why === 'flag'
          ? 'When the scores were read, the NCVA had not made this league’s results public.'
          : state.why === 'rounds'
            ? 'When the scores were read, no round’s results were public.'
            : state.why === 'some-rounds'
              ? 'When the scores were read, no match of a round with public results had been posted.'
              : 'When the scores were read, no match had been posted.';
      return `No results are shown. ${why}${n > 0 && range ? ` The NCVA lists ${plural(n, 'day')}, ${range}.` : ''}${state.why === 'some-rounds' ? withheld : ''}`;
    }
    case 'before':
      return state.withheld
        ? `When the scores were read, no day with public results had come.${withheld}`
        : 'When the scores were read, results were public and the first day of play had not come.';
    case 'day-of-play':
      return `When the scores were last read, ${dayHeading(state.readDay)} was a day of play. Its page has the matches posted by then.${withheld}`;
    case 'between':
      return `When the scores were read, the league was between days of play.${withheld}`;
    case 'finished':
      return `When the scores were read, the league was finished: ${plural(state.pages.length, 'day')} of play${range ? `, ${range}` : ''}.`;
    case 'partial':
      return `When the scores were read, results were public for ${plural(state.pages.length, 'day')} of play${range ? `, ${range}` : ''}.${withheld}`;
  }
}

function focusOf(season: string, state: LeagueState): HubFocus[] {
  const link = (d: { day: string; page: boolean }) => dayLink(season, d.day, d.page);
  switch (state.kind) {
    case 'no-results':
      return state.next ? [{ label: 'Next day listed when read', day: link(state.next) }] : [];
    case 'before':
      // With a round withheld, an earlier day of that round may exist: the first day of the block is the first with public results.
      return state.next ? [{ label: state.withheld ? 'First day with public results when read' : 'First day of play', day: link(state.next) }] : [];
    case 'day-of-play':
      return [
        ...(state.latest ? [{ label: 'Day of play when read', day: link(state.latest) }] : []),
        ...(state.next ? [{ label: 'Next day of play when read', day: link(state.next) }] : []),
      ];
    case 'between':
      return [
        ...(state.next ? [{ label: 'Next day of play when read', day: link(state.next) }] : []),
        ...(state.latest ? [{ label: 'Most recent day of play when read', day: link(state.latest) }] : []),
      ];
    case 'partial':
      return state.latest ? [{ label: 'Most recent day of play when read', day: link(state.latest) }] : [];
    case 'finished':
      return state.latest ? [{ label: 'Last day of play', day: link(state.latest) }] : [];
  }
}

/**
 * A league's state, from its entry: the source's listed days, the days with a page, the flag, the rounds' flags and the
 * read. A round whose results are not public (`withheld`) is told to the state from the rounds' flags alone, whatever
 * days its matches are on (round existence is public on the age group pages; its days are not): the state then never
 * says the league is finished, and the block names only the days with a page, since naming a listed day with no page
 * would tell whether a withheld round plays on it. With the event's flag off the pages name no day at all. Were
 * the state told only of a day that holds withheld matches alone, the words would depend on, and give away, how a
 * withheld round's matches are laid out over the days.
 */
export function entryState(entry: NcvaEventEntry): LeagueState {
  const league = leagueOf(entry.file);
  const resultsPublic = entry.file.event.resultsPublic;
  const rounds = league.ageGroups.flatMap((a) => a.rounds);
  const withheld = resultsPublic && rounds.some((r) => !r.shown);
  const allWithheld = withheld && rounds.every((r) => !r.shown);
  return leagueState({
    listed: resultsPublic && !withheld ? entry.file.event.dates : [],
    pages: dayIndex(league, clubHasRecord).playDays,
    resultsPublic,
    fetchedAt: entry.file.fetchedAt,
    withheld,
    allWithheld,
  });
}

/** The hub's league blocks: one per event file, in registry order. [] outside the volleyball build. */
export function hubLeagues(span?: string): HubLeague[] {
  return leagueEntries().map((e) => hubLeague(e, span));
}

/** One event's block, from its entry (a test feeds entries built in memory). */
export function hubLeague(entry: NcvaEventEntry, span?: string): HubLeague {
  const league = leagueOf(entry.file);
  const { season } = entry;
  const state = entryState(entry);
  const all = [...state.pages, ...state.upcoming, ...state.empty].sort();
  const range = all.length > 0 ? rangeWords(all[0], all.at(-1)!) : null;
  const finished = state.kind === 'finished';
  return {
    key: `${entry.info.key}-${season}`,
    title: eventWords(entry),
    season,
    // The hub is headed by the season it is about (`span`); a league of another season says so.
    seasonNote: span !== undefined && span !== season ? `These are the ${season} season’s results, not the ${span} season’s.` : null,
    stamp: stampLine(entry.file.fetchedAt),
    state: state.kind,
    dates: range,
    status: leagueStatusWords(state, range),
    focus: focusOf(season, state),
    days: state.pages.map((d) => dayLink(season, d, true)),
    upcoming: state.upcoming.map((d) => dayLink(season, d, false)),
    emptyNote:
      state.kind !== 'no-results' && state.empty.length > 0
        ? `The NCVA also listed ${state.empty.map((d) => shortDate(`${d}T12:00:00`)).join(' and ')}; when the scores were read, no match was posted for the age groups this site follows.`
        : null,
    ageGroups: league.ageGroups.map((ag): HubAgeGroup => {
      const withheld = !entry.file.event.resultsPublic || ag.rounds.some((r) => !r.shown);
      const top = withheld ? [] : standingsTop(ag.standings, 3).map((s) => ({
        key: String(s.team),
        place: ordinal(s.place!),
        team: teamRef(league, season, s.team),
        score: s.score === null || (s.score === 0 && !s.rounds.some((x) => x.score !== null)) ? null : `${scoreWords(s.score)} points`,
      }));
      return {
        key: String(ag.ageGroup.id),
        name: ageGroupTitle(ag.ageGroup),
        href: ageGroupPath(season, entry.info.key, ag),
        topLabel: top.length === 0 ? null : finished ? 'Final standings' : 'Standings',
        top,
        none: top.length > 0 ? null : noStandingsWords(withheld),
      };
    }),
  };
}
