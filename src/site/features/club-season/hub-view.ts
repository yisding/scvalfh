/**
 * The hub's league blocks and its "Your teams" list as words and links (/club-season; DESIGN §41.9; docs/MULTI-SPORT.md,
 * "The home page and the high school season": "the league's standings, its next day of play and last season's final
 * standings join it with the pages"). Pure apart from the files it reads (src/store/club-season/ncva.ts, at build time), so
 * tests/site/features/club-season/club-hub.test.ts can read every word over the real file and over files built in memory.
 *
 * One block per NCVA event file the build has: where the league stands against the day its file was read (never the
 * build's clock or the reader's, DESIGN §34.2), its next or most recent day of play, every day with a page, and the top
 * of each age group's standings as the NCVA gives them (the finished league's record; before that, whatever standings
 * the NCVA has published). No block says "Live" (DESIGN §39): the stamp says how old the scores are.
 *
 * The states (src/domain/club-season/club-day.ts `leagueState`): no result public, before the first day, a day of play, between days,
 * finished. A league with no public result still has a block (its listed days, no links), so the hub reads the same
 * the week a new league lands.
 */
import { dateWithYear, shortDate } from '../../../core/dates';
import { teamPath } from '../../../domain/club-season/club-season';
import { dayIndex, leagueState, standingsTop, type LeagueState } from '../../../domain/club-season/club-day';
import { ageGroupPath, ageGroupTitle, dayPath, leagueOf, ordinal, scoreWords, teamSeason } from '../../../domain/club-season/club-season';
import type { NcvaEventEntry } from '../../../domain/club-season/ncva-event-files';
import type { ClubFollowTeam } from './follow/follow-css';
import { CLUB_FIND_TEAM_PATH, CLUB_YOUR_TEAMS_PATH, aliasesOf } from './follow/follow-script';
import { clubHasRecord, dayHeading, eventWords, noStandingsWords, leagueEntries, seasonTeams, stampLine, teamRef, teamTitle, type TeamRef } from './league-view';

// ---------------------------------------------------------------- the league block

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

const countWords = (n: number, one: string, many = `${one}s`) => `${n} ${n === 1 ? one : many}`;

function dayLink(season: string, day: string, hasPage: boolean): HubDayLink {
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
 * The sentence that says where a league stands. `range` is its days as 'Jan 10 to May 10, 2026' (null when none are
 * listed); a league with no public result counts the days still ahead of its read, one that is finished the days played.
 */
/**
 * Said whenever a round's results are not public while the event's are (`state.withheld`). Round existence is public
 * (the age group pages list every round), so saying it gives nothing away; where a withheld round's matches fall is
 * not, so with it the block names only the days with public results and no sentence depends on those days.
 */
export const WITHHELD_WORDS = 'The NCVA had not made every round’s results public; only days with public results are named here.';

export function statusWords(state: LeagueState, range: string | null): string {
  // Every sentence is about the read ("when the scores were read"): the file is rewritten only when a shown fact changes
  // (item 8), so a reader may come days later and nothing here may say "now", "yet" or "ahead" of the reader.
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
      return `No results are shown. ${why}${n > 0 && range ? ` The NCVA lists ${countWords(n, 'day')}, ${range}.` : ''}${state.why === 'some-rounds' ? withheld : ''}`;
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
      return `When the scores were read, the league was finished: ${countWords(state.pages.length, 'day')} of play${range ? `, ${range}` : ''}.`;
    case 'partial':
      return `When the scores were read, results were public for ${countWords(state.pages.length, 'day')} of play${range ? `, ${range}` : ''}.${withheld}`;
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
 * would tell whether a withheld round plays on it. With the event's flag off the pages name no day at all. (The first
 * version told the state only when some day held withheld matches alone, so the words depended on, and gave away, how
 * a withheld round's matches were laid out over the days: the second review of item 5b.)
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
    status: statusWords(state, range),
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

// ---------------------------------------------------------------- "Your teams"

/** The page that lists the teams a reader follows: one address for the one list a browser keeps, whatever the season. */
export const YOUR_TEAMS_PATH = CLUB_YOUR_TEAMS_PATH;
/** The team finder on that page (DESIGN §46.1): where "Find a club team" leads from the hub, /teams and /clubs. */
export const FIND_TEAM_PATH = CLUB_FIND_TEAM_PATH;

export interface HubTeamCard {
  slug: string;
  /** The team's follow entry, `<season>/<slug>`: its `data-club-card` and its React key (a slug alone repeats across seasons). */
  entry: string;
  /** The entries of the slugs the team had earlier in its season (what a stored list may still hold), no current one. */
  former: string[];
  /** The name as the team's page heads it (with its code when a club-mate of the season shares it). */
  name: string;
  href: string;
  /** '16s · Club · 2025-26' (both age groups of a 17s or 18s team). */
  facts: string;
  /**
   * 'Day of play when read', 'Next day of play when read' or 'Most recent day of play when read', with the day and its
   * page; null for a team with no shown match. `readDay` is the Pacific day of the read the words are anchored to (the
   * latest of the team's files); the followed teams' page names it in the label when it is not its stamp's day.
   */
  day: { label: string; link: HubDayLink; readDay: string } | null;
}

export interface HubFollow {
  /** Every team that has a page, with the entries it is followed by: what the stylesheet reveals a card for. */
  teams: ClubFollowTeam[];
  /** One hidden card per team with a page, in age group then name order within each event. */
  cards: HubTeamCard[];
}

/**
 * A team's day for its card: the day the file was read when the team plays on it, as "Day of play when read" (the read
 * may be in the middle of it, so it is neither next nor past); else the first day it plays after the read, as "Next day
 * of play when read"; with none ahead, the last day it played, as "Most recent day of play when read". Pure: `days` are
 * the team's days with a page, sorted.
 */
export function teamDayFor(days: readonly string[], readDay: string): { label: string; day: string } | null {
  const next = days.find((d) => d >= readDay);
  if (next !== undefined) return { label: next === readDay ? 'Day of play when read' : 'Next day of play when read', day: next };
  const last = days.at(-1);
  return last === undefined ? null : { label: 'Most recent day of play when read', day: last };
}

/**
 * The hub's "Your teams": a hidden card for each team with a page, and what the stylesheet needs to show one. One card
 * per team and season whatever events hold it (the team page's own rule, `seasonTeams`), named by the page's title. A
 * card says only what the team's own page shows: no standing (the page's standing line has its own gate), and a day only
 * when a shown match of the team is on it, so a hidden round or an event whose flag is off gives no day and a team with
 * no match none (DESIGN §41.9: a card was 497 B with a place; without it, and with the short date, it is under 300 B).
 */
export function hubFollow(entries: readonly NcvaEventEntry[] = leagueEntries()): HubFollow {
  const teams: ClubFollowTeam[] = [];
  const cards: HubTeamCard[] = [];
  const ranks: number[] = [];
  const multiple = new Set(entries.map((e) => e.season)).size > 1;
  for (const group of seasonTeams(entries)) {
    const { season, found } = group;
    const t = found[0].team;
    // A card only for a team with a page (seasonTeams keeps those alone; the check is the type's too).
    const href = teamPath(season, t, clubHasRecord);
    if (href === null) continue;
    const aliases = [...new Set(found.flatMap((f) => aliasesOf(season, f.team)))];
    teams.push({ entry: aliases[0], aliases });
    const ageGroups = new Map<string, number>();
    const days = new Set<string>();
    let readDay = '';
    for (const { entry, team } of found) {
      const league = leagueOf(entry.file);
      const order = new Map(league.ageGroups.map((a, i) => [a.ageGroup.id, i]));
      for (const id of new Set(team.rows.map((r) => r.ageGroupId))) ageGroups.set(ageGroupTitle(league.ageGroup.get(id)!), order.get(id) ?? 0);
      for (const d of teamSeason(league, team).days) days.add(d.day);
      const rd = entryState(entry).readDay;
      if (rd > readDay) readDay = rd;
    }
    const pick = teamDayFor([...days].sort(), readDay);
    ranks.push(Math.min(...[...ageGroups.values()]));
    cards.push({
      slug: t.slug,
      entry: aliases[0],
      former: aliases.slice(1),
      name: teamTitle(found, season, entries),
      href,
      facts: [[...ageGroups].sort((a, b) => a[1] - b[1]).map((a) => a[0]).join(' and '), t.club, multiple ? season : null].filter((x): x is string => !!x).join(' · '),
      day: pick ? { label: pick.label, link: dayLink(season, pick.day, true), readDay } : null,
    });
  }
  // Age group, then name: the order a revealed card list reads in.
  const order = cards.map((_, i) => i).sort((a, b) => ranks[a] - ranks[b] || cards[a].name.localeCompare(cards[b].name, 'en') || cards[a].entry.localeCompare(cards[b].entry));
  return { teams, cards: order.map((i) => cards[i]) };
}

/**
 * What the "Your teams" page prints: the cards, and the stamp of the oldest file they were read from; null where the build
 * has no league. A card's day is chosen against its own team's read, so where the cards were read on more than one day
 * (a second file read at another time) every card's label says its own: 'Next day of play when read on Jan 3, 2027:'. The
 * first version printed the oldest read alone, and a card of another read said "when read" of a read the page did not
 * name (the pull request's review of item 5b). Cards all read on one day are unchanged, so the one-file build's page is too.
 */
export function yourTeamsView(entries: readonly NcvaEventEntry[] = leagueEntries()): (HubFollow & { stamp: string }) | null {
  if (entries.length === 0) return null;
  const oldest = [...entries].sort((a, b) => a.file.fetchedAt.localeCompare(b.file.fetchedAt))[0];
  const follow = hubFollow(entries);
  const several = new Set(follow.cards.flatMap((c) => (c.day ? [c.day.readDay] : []))).size > 1;
  const cards = !several
    ? follow.cards
    : follow.cards.map((c) => (c.day === null ? c : { ...c, day: { ...c.day, label: `${c.day.label} on ${dateWithYear(`${c.day.readDay}T12:00:00`)}:` } }));
  return { ...follow, cards, stamp: stampLine(oldest.file.fetchedAt) };
}
