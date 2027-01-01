/**
 * A club team's season page (`/clubs/<club>/<season>/<team>`) as words and links: for each event of the season the team
 * is in, its standing in each age group and its matches by day, then its roster (team-season-roster.ts). A team page
 * links its age groups' pages, its club's page and each opponent that has a page. A round whose results are not public
 * gives a sentence and no match. The page's title and description name no player.
 *
 * Held by tests/site/features/club-season/{club-league,club-league-states,club-withheld}.test.ts.
 */
import type { LeagueIndex } from '../../../../domain/club-season/league-index';
import { ageGroupPath, ageGroupTitle, dayPath, teamPath } from '../../../../domain/club-season/addresses';
import { leagueOf } from '../../../../domain/club-season/league-index';
import { matchNumber } from '../../../../domain/club-season/bracket';
import { teamSeason } from '../../../../domain/club-season/team-season';
import { ordinal } from '../../../../core/words';
import type { NcvaEventEntry } from '../../../../domain/club-season/ncva-event-files';
import type { NcvaTeam } from '../../../../domain/club-season/ncva-event-schema';
import { getClub } from '../../../../store/clubs/clubs';
import { clubDisplayName } from '../../../../domain/clubs/clubs-schema';
import { aliasesOf } from '../follow/follow-script';
import { clubHasRecord, teamInSeason, teamTitle } from './entries';
import {
  dayHeading,
  eventWords,
  noStandingsWords,
  stampLine,
  startTime,
  pointsWords,
  scoreWords,
  seatSourceWords,
  setsWords,
} from './league-words';
import type { TeamRef } from './links';
import { poolAnchor, roundPath, teamRef } from './links';
import { courtOf } from './match-rows';
import type { TeamPlayerView } from './team-players';
import { seasonPlayers } from './team-players';
import type { TeamRosterView } from './team-season-roster';
import { seasonRoster } from './team-season-roster';

export interface TeamMatchView {
  key: string;
  time: string;
  dateTime: string;
  court: string;
  site: string;
  /** 'League 1 · Seeds 1-12 · Pool 1', linking the pool or bracket on its round page. */
  where: string;
  whereHref: string;
  /** The age group, when the team plays in two. */
  ageGroup: string | null;
  opponent: TeamRef | null;
  /** Where the opponent's seat comes from, while it is not filled. */
  opponentSlot: string | null;
  /** 'Won', 'Lost', or null (a split match prints its sets and no word; a match with no result says so in `status`). */
  result: 'Won' | 'Lost' | null;
  /** '2-1', from the team's side. */
  sets: string | null;
  /** '25-22, 21-25, 15-12', from the team's side. */
  points: string | null;
  status: string | null;
}

export interface TeamDayView {
  day: string;
  heading: string;
  /** The day of play's page, which lists the local teams' matches of the day. */
  href: string;
  matches: TeamMatchView[];
}

export interface TeamStandingView {
  key: string;
  ageGroup: string;
  ageGroupHref: string;
  /** The name it is entered under in that age group. */
  name: string;
  /** 'Place 3 of 128 · 1341.75 points', or why there is none. */
  line: string;
  rounds: { name: string; finish: string | null; score: string | null }[];
}

/** One event of the team's season: its standing and its matches. */
export interface TeamEventView {
  key: string;
  /** 'NCVA Girls Power League 2025-26' */
  event: string;
  stamp: string;
  ageGroups: { name: string; href: string }[];
  standings: TeamStandingView[];
  days: TeamDayView[];
  /** The matches shown (in rounds whose results are public). */
  matchCount: number;
  /** Why some or all matches are not shown (a round whose results are not public), or null. */
  hiddenNote: string | null;
  /** Why no match is shown, when none is and `hiddenNote` does not already say why; null otherwise. */
  noMatches: string | null;
  /** Whether any of its rows has a line in the NCVA's standings. */
  hasStanding: boolean;
}

export interface TeamView {
  /** The team's name; with its code (or its row id) when another team of its club and season has the same name. */
  name: string;
  club: { name: string; href: string };
  /** Its events' names, joined: 'NCVA Girls Power League 2025-26'. */
  event: string;
  /** The earliest read of its events' files. */
  stamp: string;
  ageGroups: { name: string; href: string }[];
  /** Each event of the season the team is in (one in every committed season). */
  events: TeamEventView[];
  matchCount: number;
  /** Whether any match of the team is held back (a round whose results are not public). */
  anyHidden: boolean;
  hasStanding: boolean;
  /**
   * The tracked players whose club links cite the team: the rows of `roster` with a school, and the club page's list.
   */
  players: TeamPlayerView[];
  /** The team's roster: every player the league roster names, and `players`. */
  roster: TeamRosterView;
  /** 'varsity rosters and JV lists' */
  rosters: string;
  canonical: string;
  /**
   * The team's slugs, the current one first, then its former ones: what a follow list stores
   * (src/site/features/club-season/follow).
   */
  aliases: string[];
}

function teamMatchView(league: LeagueIndex, season: string, key: string, sm: ReturnType<typeof teamSeason>['days'][number]['matches'][number], twoAgeGroups: boolean): TeamMatchView {
  const { match, pool, group, round, ageGroup, side } = sm;
  const ag = league.ageGroups.find((a) => a.ageGroup.id === ageGroup.id)!;
  const lr = ag.rounds.find((r) => r.round.id === round.id)!;
  const { court, site } = courtOf(league, match.courtId);
  const n = matchNumber(match, pool);
  return {
    key: String(match.id),
    time: startTime(match.start),
    dateTime: match.start,
    court,
    site,
    where: [round.name, group.name, pool.name, n === null ? null : `match ${n}`].filter((x): x is string => x !== null).join(' · '),
    whereHref: `${roundPath(season, key, ag, lr)}#${poolAnchor(pool)}`,
    ageGroup: twoAgeGroups ? ageGroupTitle(ageGroup) : null,
    opponent: sm.opponent === null ? null : teamRef(league, season, sm.opponent),
    opponentSlot: sm.opponent === null && side.theirs.from !== null ? seatSourceWords(league, side.theirs.from, pool) : null,
    result: side.result === 'won' ? 'Won' : side.result === 'lost' ? 'Lost' : null,
    sets: setsWords(side),
    points: side.points.length > 0 ? pointsWords(side.points) : null,
    status: side.mine.sets === null ? 'No result posted' : null,
  };
}

/** A team's season page, or null for an address the build does not have (a team without a club record has none). */
export function buildTeamView(clubSlug: string, season: string, teamSlug: string, rosters: string): TeamView | null {
  const found = teamInSeason(clubSlug, season, teamSlug);
  if (found.length === 0) return null;
  const club = getClub(clubSlug);
  if (!club) return null;
  const events = found.map(({ entry, team }) => teamEventView(entry, team, season));
  const ageGroups = events.flatMap((e) => e.ageGroups).filter((a, i, all) => all.findIndex((b) => b.href === a.href) === i);
  return {
    name: teamTitle(found, season),
    club: { name: clubDisplayName(club), href: `/clubs/${club.slug}` },
    event: events.map((e) => e.event).join(' and '),
    stamp: stampLine([...found.map((f) => f.entry.file.fetchedAt)].sort()[0]),
    ageGroups,
    events,
    matchCount: events.reduce((n, e) => n + e.matchCount, 0),
    anyHidden: events.some((e) => e.hiddenNote !== null),
    hasStanding: events.some((e) => e.hasStanding),
    players: seasonPlayers(found),
    roster: seasonRoster(found),
    rosters,
    canonical: teamPath(season, found[0].team, clubHasRecord)!,
    aliases: [...new Set(found.flatMap((f) => aliasesOf(season, f.team)))],
  };
}

function teamEventView(entry: NcvaEventEntry, team: NcvaTeam, season: string): TeamEventView {
  const league = leagueOf(entry.file);
  const key = entry.info.key;
  const s = teamSeason(league, team);
  const ageGroupIds = [...new Set(team.rows.map((r) => r.ageGroupId))];
  const two = ageGroupIds.length > 1;
  const agOf = (id: number) => league.ageGroups.find((a) => a.ageGroup.id === id)!;
  const matchCount = s.days.reduce((n, d) => n + d.matches.length, 0);
  const allHidden = s.hiddenRounds.length > 0 && matchCount === 0;
  const eventOff = !entry.file.event.resultsPublic;
  return {
    key: `${key}-${entry.season}`,
    event: eventWords(entry),
    stamp: stampLine(entry.file.fetchedAt),
    ageGroups: ageGroupIds.map((id) => ({ name: ageGroupTitle(agOf(id).ageGroup), href: ageGroupPath(season, key, agOf(id)) })),
    standings: s.rows.map(({ row, ageGroup, standing }) => {
      const ag = agOf(ageGroup.id);
      const total = ag.standings.length;
      const line =
        standing === null
          ? ag.standings.length === 0
            ? noStandingsWords(ag.rounds.some((r) => !r.shown))
            : 'Not in the NCVA’s standings.'
          : [
              standing.place === null
                ? 'No place given'
                : `Place ${standing.place} of ${total}${ag.order.kind === 'last-finish' ? `, by finish in the last round played${ag.order.pointsFrom ? ' (no league points yet)' : ''}` : ''}`,
              standing.score !== null && (standing.score !== 0 || standing.rounds.some((x) => x.score !== null)) ? `${scoreWords(standing.score)} points` : null,
            ]
              .filter((x): x is string => x !== null)
              .join(' · ');
      const roundName = new Map(ag.rounds.map((r) => [r.round.id, r.round.name]));
      return {
        key: String(row.id),
        ageGroup: ageGroupTitle(ageGroup),
        ageGroupHref: ageGroupPath(season, key, ag),
        name: row.name,
        line,
        rounds: (standing?.rounds ?? []).map((x) => ({
          key: String(x.roundId),
          name: roundName.get(x.roundId) ?? '',
          finish: x.finish === null ? null : ordinal(x.finish),
          score: x.score === null ? null : scoreWords(x.score),
        })),
      };
    }),
    days: s.days.map((d) => ({
      day: d.day,
      heading: dayHeading(d.day),
      href: dayPath(season, d.day),
      matches: d.matches.map((m) => teamMatchView(league, season, key, m, two)),
    })),
    matchCount,
    hiddenNote:
      eventOff
        ? 'Not shown: the team’s matches, standing and schedule, because the NCVA has not made this event’s results public.'
        : s.hiddenRounds.length === 0
          ? null
          : allHidden
            ? `Not shown: the team’s matches, in ${s.hiddenRounds.map((r) => r.name).join(', ')}, whose results the NCVA has not made public.`
            : `Not shown: the matches of ${s.hiddenRounds.map((r) => r.name).join(', ')}, whose results the NCVA has not made public.`,
    noMatches:
      matchCount > 0 || s.hiddenRounds.length > 0 || eventOff
        ? null
        : 'On the NCVA’s team list for this event, with no match in it.',
    hasStanding: s.rows.some((r) => r.standing !== null),
  };
}
