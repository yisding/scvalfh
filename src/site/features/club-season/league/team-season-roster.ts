/**
 * The "Roster" of a club team's season page (DESIGN §43): every player the NCVA's league roster of
 * the team names, by the two names the kept copy holds and with her number there (src/store/clubs/league-rosters.ts),
 * and with them the tracked players of team-players.ts, each in place of the roster row that is hers.
 *
 * A player with no such link is a number and a name, with what her own recruiting pages say of her where the club
 * people's index has them. No coach, official or staff member and no work assignment is shown anywhere. Held by
 * tests/site/features/club-season/club-team-roster.test.ts.
 */
import { dateWithYear, toLocalTimestamp } from '../../../../core/dates';
import type { ClubPersonView, ClubPlayerIndex } from '../../../../domain/clubs/club-player-index';
import { nameKey } from '../../../../domain/names/name-compare';
import { nicknameInQuotes } from '../../../../domain/names/nickname-quotes';
import type { ProfilePlatform } from '../../../../domain/players/player-profile';
import type { ClubRecruiting } from '../../../../domain/clubs/club-recruiting';
import { classesOfTeam, recruitingOf } from '../../../../domain/clubs/club-recruiting';
import type { LeagueRosters } from '../../../../domain/clubs/league-rosters';
import { rosterOfRows } from '../../../../domain/clubs/league-rosters';
import { clubPlayerIndex } from '../../../../store/clubs/club-player-index';
import { clubRecruiting } from '../../../../store/clubs/club-recruiting';
import { leagueRosters } from '../../../../store/clubs/league-rosters';
import type { RosterProfileLink } from '../../../shared/players/profile-links';
import { profileLinks } from '../../../shared/players/profile-links';
import { schoolName } from '../../../words/source-hosts';
import type { TeamInEvent } from './entries';
import type { TeamCommitView, TeamPlayerView } from './team-players';
import { bySortKeys, trackedPlayers } from './team-players';

/**
 * One line of a team's roster: a player the league roster names, or a tracked player whose club link cites the team.
 */
export interface TeamRosterRowView {
  key: string;
  /**
   * A tracked player's name as the site shows it everywhere (her high school roster's, with the nickname most
   * sources use: MergedPlayer.shownName); any other player's as the league roster spells it, a nickname in quotes.
   */
  name: string;
  /**
   * Her jersey number on the league roster ('7'); null where the copy has none for her, and for a tracked player the
   * roster does not list. A tracked player's is the club roster's number, never her high school's.
   */
  number: string | null;
  /**
   * Her row on this site (school, grade, school position) when a club link ties her to the team; null for any other
   * player.
   */
  player: TeamPlayerView | null;
  /** Her college commitment, where a public page gives one (DESIGN §43.6); null for most rows. */
  commitment: TeamCommitView | null;
  /**
   * Her own recruiting pages, in the school rosters' order and words ("NCSA profile", "SportsRecruits profile"); [] for
   * most rows.
   */
  profiles: RosterProfileLink[];
  /**
   * The high school a club person's own recruiting pages say she attends (DESIGN §47); null for a tracked player (her
   * school is `player`'s) and for a player whose pages name none.
   */
  school: TeamRowSchoolView | null;
}

/** A club person's high school as her own pages name it (DESIGN §47). */
export interface TeamRowSchoolView {
  /** A school this site covers by its name here; any other as her pages name it. */
  name: string;
  /** The school's page on this site, when it covers it; null for any other. */
  href: string | null;
  /** The covered school's slug (its monogram); null for any other. */
  slug: string | null;
  /**
   * 'Pleasanton, CA', as her pages give it, for a school this site does not cover; null where they give none, and for a
   * covered one.
   */
  place: string | null;
  /**
   * Her class (graduation year) as her pages give it, null where they give none: shown with the school, since no
   * school roster of this site lists her to give her grade.
   */
  classOf: number | null;
}

/** A team's roster for its season page (DESIGN §43). */
export interface TeamRosterView {
  /** Every player, by jersey number: the league roster's rows and the tracked players whose links cite the team. */
  rows: TeamRosterRowView[];
  /** How many rows carry a school: a tracked player's. */
  withSchool: number;
  /** How many rows carry a high school their own recruiting pages give (a club person's, DESIGN §47). */
  withPageSchool: number;
  /** Whether any row shows a recruiting page or a commitment: the note says where they are from only then. */
  recruiting: boolean;
  /** The longest jersey number on the list, in characters; 0 when no row has one, and the column is dropped. */
  numberChars: number;
  /** Whether this site's copy of the league's rosters has one for the team. */
  kept: boolean;
  /**
   * 'Roster as of Dec 12, 2026, from the NCVA’s team roster on TM2Sign.', or what stands in for it; null with no copy.
   */
  stamp: string | null;
}

/** 'Dec 12, 2026': a calendar day (YYYY-MM-DD) or an instant's Pacific day. */
function rosterDay(at: string): string {
  return dateWithYear(/^\d{4}-\d{2}-\d{2}$/.test(at) ? at : toLocalTimestamp(at));
}

/**
 * A team's roster for its season page (DESIGN §43): the players the league roster of any of its rows names
 * (`rosterOfRows`, over the events of its season), and the tracked players whose club links cite the team
 * (`seasonPlayers`). A tracked player takes the place of the roster row that is hers: the first row, not yet taken, of
 * a name her link says the roster lists her under (by `nameKey`); one the roster does not list under any such name
 * (the roster changed since the link was made; the weekly roster check reports it) is listed all the same, her link
 * standing until a person moves it.
 *
 * By jersey number, as a school's roster is (§43.6): the smaller number first, a row with none after every numbered
 * one; then by last name and name, a tracked player by her high school row's.
 */
export function seasonRoster(
  events: readonly TeamInEvent[],
  rosters: LeagueRosters = leagueRosters(),
  recruiting: ClubRecruiting = clubRecruiting(),
  people: ClubPlayerIndex = clubPlayerIndex(),
): TeamRosterView {
  const tracked = trackedPlayers(events);
  const season = events[0].entry.season;
  const team = events[0].team;
  const roster = rosterOfRows(rosters, season, [...new Set(events.flatMap(({ team: t }) => t.rows.map((r) => r.id)))]);
  const taken = new Set<number>();
  // Each tracked player's roster row, where she has one: its number is hers on this page.
  const rowOf = tracked.map((t) => {
    const keys = new Set(t.listedAs.map(nameKey).filter((k) => k !== ''));
    const at = roster.players.findIndex((p, i) => !taken.has(i) && keys.has(nameKey(p.name)));
    if (at >= 0) taken.add(at);
    return at;
  });
  // A player of no tracked roster: her own recruiting page and commitment, where her club's public player list gives
  // them under the roster's name (src/store/clubs/club-recruiting.ts); a name of a tracked player's is never looked up.
  // Since DESIGN §47 she is also a club person of the registry: what her own pages give (her high school, her pages,
  // her commitment) is found by her roster and name in the club people's index (src/store/clubs/club-player-index.ts),
  // first.
  const ages = events.flatMap(({ entry, team: t }) => t.rows.flatMap((r) => entry.file.ageGroups.find((a) => a.id === r.ageGroupId)?.ages ?? []));
  const found = recruitingOf(recruiting, team.clubSlug, classesOfTeam(season, ages), roster.players.map((p) => p.name));
  const rows = [
    ...tracked.map((t, i) => ({
      sort: t.sort,
      number: rowOf[i] >= 0 ? roster.players[rowOf[i]].number : null,
      row: { key: t.row.key, name: t.row.name, player: t.row, commitment: t.commitment, profiles: t.profiles, school: null },
    })),
    ...roster.players.flatMap((p, i) => {
      if (taken.has(i)) return [];
      const hers = found.get(nameKey(p.name));
      // The club person the row is (DESIGN §47): her school, commitment and pages as her own pages give them.
      const person = p.urls.map((url) => people.of(url, p.name)).find((x) => x !== null) ?? null;
      const college = person?.commitment ?? hers?.commitment ?? null;
      const pages = [
        ...(person?.accounts ?? []),
        ...(hers && !(person?.accounts ?? []).some((a) => a.url === hers.url) ? [{ platform: 'sportsrecruits', url: hers.url }] : []),
      ];
      return [
        {
          sort: [p.lastName || p.name, p.name, ''] as const,
          number: p.number,
          row: {
            key: `roster-${i}`,
            // A nickname the roster types in quotes, in the site's parentheses (src/domain/names/nickname-quotes.ts).
            name: nicknameInQuotes(p.name),
            player: null,
            commitment: college === null ? null : { label: 'Committed', srLabel: 'college commitment', college: { name: college, href: null }, sport: null },
            profiles: profileLinks(pages.map((a) => ({ platform: a.platform as ProfilePlatform, url: a.url, classOf: null, note: null }))),
            school: pageSchool(person),
          },
        },
      ];
    }),
  ]
    .sort((x, y) => (x.number ?? Number.POSITIVE_INFINITY) - (y.number ?? Number.POSITIVE_INFINITY) || bySortKeys(x, y))
    .map((x): TeamRosterRowView => ({ ...x.row, number: x.number === null ? null : String(x.number) }));
  const source = 'the NCVA’s team roster on TM2Sign';
  return {
    rows,
    withSchool: tracked.length,
    withPageSchool: rows.filter((r) => r.school !== null).length,
    recruiting: rows.some((r) => r.commitment !== null || r.profiles.length > 0),
    numberChars: Math.max(0, ...rows.map((r) => r.number?.length ?? 0)),
    kept: roster.kept,
    stamp:
      !roster.kept || rosters.fetchedAt === null
        ? null
        : roster.lastListed !== null
          ? `Roster as ${source} last listed it, on ${rosterDay(roster.lastListed)}; on ${rosterDay(rosters.fetchedAt)} it listed no player.`
          : `Roster as of ${rosterDay(rosters.fetchedAt)}, from ${source}.`,
  };
}

/** A club person's school as her row shows it: a covered school by its page, any other by name and place. */
function pageSchool(person: ClubPersonView | null): TeamRowSchoolView | null {
  const school = person?.school ?? null;
  if (school === null) return null;
  const classOf = person?.classOf ?? null;
  if (school.team !== null) return { name: schoolName(school.team), href: `/teams/${school.team}`, slug: school.team, place: null, classOf };
  const place = [school.city, school.state].filter((x) => x !== null).join(', ');
  return { name: school.name, href: null, slug: null, place: place === '' ? null : place, classOf };
}
