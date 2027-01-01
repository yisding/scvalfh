/**
 * A club at the tournaments, as its one page has it (ClubTournaments.tsx, DESIGN §74.1, §74.3, §75.1): what its teams play
 * next, the titles it has won, then every tournament on this site it entered, by season, with each team's record and how
 * it did.
 *
 * Which team is whose is src/store/tournaments/national-club-directory.ts' rule. What it says of a team is what the
 * team's own page or division page says (club-team-rows.ts). No player and no rating (§17.2, §44.1, §51.8).
 *
 * The builder takes the page and the lookups as parameters, so a test feeds it its own.
 */
import { compareNames } from '../../../../core/name-order';
import { teamEditionKey, type NationalClubPage, type NationalTeam } from '../../../../domain/club-rating/national-club-teams';
import { archiveEditionPath } from '../../../../domain/tournaments/archive-editions';
import { archiveAddress, editionAnchor } from '../../../../domain/tournaments/editions';
import { festivalEventOf } from '../../../../domain/tournaments/event-keys';
import type { FestivalEventId } from '../../../../domain/tournaments/live-events';
import type { NationalClub } from '../../../../domain/tournaments/national-clubs-schema';
import { getClubEventsFor, getClubEventsForNational } from '../../../../store/clubs/club-events';
import { getFestival } from '../../../../store/tournaments/live-event-files';
import { clubPagePath, teamEditionEnd, teamEditionStart, teamSeason } from '../../../../store/tournaments/national-club-directory';
import { seriesName } from '../../../../store/tournaments/tournaments';
import { datesWithYear } from '../../../words/date-spans';
import { eventPlace } from '../../../words/event-place';
import { editionWhen } from '../archive/archive-links';
import { underWay } from '../archive/under-way';
import { clubProfile, type ClubProfileModel } from '../event/club-profile';
import { siteClubInfo } from '../event/site-clubs';
import { clubNext, eventOver, type ClubNext } from './club-next';
import type { ClubTeamRow } from '../event/team-row';
import { clubTeamRows, clubTitles, type ClubTitle } from './club-team-rows';
import { stateName } from './states';

export interface ClubEventView {
  key: string;
  /** 'ncc-2026': what a link from the event's own pages opens here. */
  anchor: string;
  /** Whose follow list its teams are in, at a live event. */
  event: FestivalEventId | null;
  /** 'National Club Championship'. */
  name: string;
  href: string;
  /** 'Jun 22–30, 2026'. */
  when: string;
  place: string | null;
  /** A league part-way through its season. */
  underWay: boolean;
  teams: ClubTeamRow[];
}

export interface ClubSeasonView {
  /** '2026–27'. */
  season: string;
  events: ClubEventView[];
}

export interface ClubTitlesView {
  /** The tournament, and its years, newest first, each with the age groups won. */
  name: string;
  years: Array<{ year: string; titles: ClubTitle[] }>;
}

export interface ClubLinkModel {
  name: string;
  /** Its page here, or null for a club that has none. */
  href: string | null;
}

export interface NationalClubView extends ClubProfileModel {
  slug: string;
  name: string;
  /** A joint squad's clubs. */
  jointOf: ClubLinkModel[] | null;
  /** Its joint squads, each with the squad's other clubs. */
  squads: Array<{ name: string; href: string; with: string[]; listed: boolean }>;
  /** Whether a joint squad's teams are listed on its clubs' pages too (`joint.together`), as `squads[].listed` says of one of theirs. */
  jointListed: boolean;
  /** The programs whose teams are listed here ('Omega Blue'). */
  programs: string[];
  next: ClubNext;
  titles: ClubTitlesView[];
  seasons: ClubSeasonView[];
  events: number;
  teams: number;
}

export interface NationalViewDeps {
  /** A registry club by slug. */
  club: (slug: string) => NationalClub | undefined;
  /** Whether a registry club has a page here. */
  hasPage: (slug: string) => boolean;
  /** The /clubs club a registry club is (src/store/tournaments/national-club-directory.ts siteClubsOfNational). */
  siteClub: (slug: string) => string | undefined;
  /** The newest day anything here was read (src/store/tournaments/data-day.ts), and the club calendar's own. */
  day: string;
  calendarDay: string;
}

interface Entry {
  t: NationalTeam;
  squad: NationalClub | null;
}

type EventHead = Omit<ClubEventView, 'teams'>;

function eventHead(t: NationalTeam['team']): EventHead {
  if (t.kind === 'live') {
    const { tournament } = getFestival(t.edition.festivalKey);
    return {
      key: teamEditionKey(t),
      anchor: editionAnchor(t.edition.path),
      event: festivalEventOf(t.edition.festivalKey),
      name: seriesName(t.edition.series),
      href: t.edition.path,
      when: datesWithYear(tournament.startDate, tournament.endDate),
      place: eventPlace(tournament),
      underWay: false,
    };
  }
  const { path, series } = archiveAddress(t.edition);
  return {
    key: teamEditionKey(t),
    anchor: editionAnchor(path),
    event: null,
    name: seriesName(series),
    href: archiveEditionPath(t.edition),
    when: editionWhen(t.edition),
    place: t.edition.place,
    underWay: underWay(t.edition),
  };
}

const groupBy = <T>(list: readonly T[], key: (x: T) => string): Map<string, T[]> => {
  const out = new Map<string, T[]>();
  for (const x of list) out.set(key(x), [...(out.get(key(x)) ?? []), x]);
  return out;
};

/** The titles by tournament, each in the year its event ended: the one won last first. */
function titlesOf(editions: ReadonlyArray<{ entries: readonly Entry[]; head: EventHead; end: string }>): ClubTitlesView[] {
  const out = new Map<string, ClubTitlesView>();
  for (const { entries, head, end } of [...editions].sort((a, b) => b.end.localeCompare(a.end))) {
    const titles = clubTitles(entries);
    if (titles.length === 0) continue;
    if (!out.has(head.name)) out.set(head.name, { name: head.name, years: [] });
    const { years } = out.get(head.name)!;
    const year = end.slice(0, 4);
    const same = years.find((y) => y.year === year);
    // A region that plays each age group as a tournament of its own has several editions in a year.
    if (same) same.titles = [...titles, ...same.titles].sort((a, b) => compareNames(a.age, b.age));
    else years.push({ year, titles });
  }
  return [...out.values()];
}

export function buildNationalClubView(page: NationalClubPage, deps: NationalViewDeps): NationalClubView {
  const c = page.club;
  const nameOf = (slug: string) => deps.club(slug)?.name ?? slug;
  const site = deps.siteClub(c.slug) ?? null;
  const entries: Entry[] = [...page.own.map((t) => ({ t, squad: null })), ...page.squads.flatMap((s) => s.teams.map((t) => ({ t, squad: s.squad })))];
  const rows = (list: readonly Entry[]) => clubTeamRows(list, c.slug, nameOf, deps.hasPage);
  const byEdition = groupBy(entries, (e) => teamEditionKey(e.t.team));

  const next = clubNext(entries.map((e) => e.t), site === null ? getClubEventsForNational(c.slug) : getClubEventsFor(site), deps.day, deps.calendarDay);
  for (const e of next.events) {
    if (e.kind !== 'live') continue;
    const teams = rows(byEdition.get(e.key)!);
    if (teams.some((t) => t.record !== null)) e.rows = teams;
  }

  const editions = [...byEdition.values()]
    .filter((list) => {
      const { team } = list[0]!.t;
      return team.kind === 'archive' || eventOver(team.edition, list.flatMap((e) => (e.t.team.kind === 'live' ? [e.t.team] : [])), deps.day);
    })
    .map((list) => ({ entries: list, head: eventHead(list[0]!.t.team), start: teamEditionStart(list[0]!.t.team), end: teamEditionEnd(list[0]!.t.team), season: teamSeason(list[0]!.t.team) }));
  const seasons = [...groupBy(editions, (e) => e.season)]
    .sort((a, b) => b[0].localeCompare(a[0]))
    .map(([season, list]) => ({
      season: season.replace('-', '–'),
      events: list
        .sort((a, b) => b.start.localeCompare(a.start) || compareNames(a.head.name, b.head.name))
        .map((e) => ({ ...e.head, teams: rows(e.entries) })),
    }));

  const profile = clubProfile(c, site === null ? null : siteClubInfo(site));
  return {
    ...profile,
    region: c.region ?? profile.region ?? (c.state ? stateName(c.state) : null),
    slug: c.slug,
    name: c.name,
    jointOf: c.joint ? c.joint.members.map((m) => ({ name: nameOf(m), href: deps.hasPage(m) ? clubPagePath(m) : null })) : null,
    squads: page.squads.map(({ squad }) => ({
      name: squad.name,
      href: clubPagePath(squad.slug),
      with: (squad.joint?.members ?? []).filter((m) => m !== c.slug).map(nameOf),
      listed: squad.joint?.together ?? false,
    })),
    jointListed: c.joint?.together ?? false,
    programs: [...new Set(page.own.filter((t) => t.club !== c.slug).map((t) => nameOf(t.club)))],
    next,
    titles: titlesOf(editions),
    seasons,
    events: byEdition.size,
    teams: entries.length,
  };
}
