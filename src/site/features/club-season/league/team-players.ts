/**
 * The players a club team's pages list with a school: those on this site's varsity rosters and JV lists (the rule
 * /clubs/<slug> names players by, src/store/clubs/clubs.ts) whose club link cites one of the team's rows on the
 * league's roster (`playersOf`, src/domain/clubs/club-teams.ts). Each is shown by her high school roster's own
 * spelling, with the school, the grade and position on its roster, a link to the row on the school's team page, and the
 * sources.
 *
 * The team's season page and the club's page list the same players by the same function (`teamSeasonPlayers`). Held by
 * tests/site/features/club-season/{club-league-states,club-team-roster,club-page-league}.test.ts.
 */
import type { NcvaEventEntry } from '../../../../domain/club-season/ncva-event-files';
import type { NcvaTeam } from '../../../../domain/club-season/ncva-event-schema';
import { joinClubTeams } from '../../../../domain/clubs/club-teams';
import type { ClubAffiliation } from '../../../../domain/clubs/clubs-schema';
import { ncvaEvents } from '../../../../store/club-season/ncva';
import {
  getAffiliatedPlayer,
  getClub,
  getJvClubAffiliations,
  getVarsityClubAffiliations,
} from '../../../../store/clubs/clubs';
import { clubDisplayName } from '../../../../domain/clubs/clubs-schema';
import { getEnrichedTeamRoster } from '../../../../store/players/rosters';
import { playerCommitLine } from '../../../shared/players/commit-line';
import type { RosterCommitLine } from '../../../shared/players/commit-line';
import { playerAnchors, rowPositionWords } from '../../../shared/players/player-anchors';
import type { RosterProfileLink } from '../../../shared/players/profile-links';
import { profileLinks } from '../../../shared/players/profile-links';
import { gradeWord } from '../../../words/grade-word';
import { numbered, schoolName } from '../../../words/source-hosts';
import { sourceLabel } from '../../../shared/clubs/source-words';
import { statusWords } from '../../../shared/clubs/tie-words';
import { teamInSeason, type TeamInEvent } from './entries';

export interface TeamPlayerView {
  key: string;
  name: string;
  school: { name: string; href: string; slug: string };
  facts: string[];
  status: string;
  sources: { url: string }[];
}

/** A college commitment on a roster line. */
export interface TeamCommitView {
  /** 'Committed' or 'Signed'. */
  label: string;
  /** What a screen reader hears before the college ("college commitment"). */
  srLabel: string;
  /** The college; `href` is a tracked player's row on /commits, null for a player of no tracked roster (plain text). */
  college: { name: string; href: string | null };
  /** Another sport than this build's, in words; null otherwise. */
  sport: string | null;
}

/**
 * The order of a tie's status, the strongest first: src/domain/clubs/club-teams.ts `STATUS_RANK`, which is not
 * exported.
 */
const STATUS_ORDER: Record<ClubAffiliation['status'], number> = { current: 0, unknown: 1, past: 2 };

let joinCache: { entries: readonly NcvaEventEntry[]; join: ReturnType<typeof joinClubTeams> } | null = null;

/** The varsity and JV ties the pages list, each marked: what /clubs/<slug> names players by. */
function listedTies(): { a: ClubAffiliation; jv: boolean }[] {
  return [...getVarsityClubAffiliations().map((a) => ({ a, jv: false })), ...getJvClubAffiliations().map((a) => ({ a, jv: true }))];
}

function clubTeamJoin(entries: readonly NcvaEventEntry[]) {
  if (joinCache?.entries !== entries) joinCache = { entries, join: joinClubTeams(entries, listedTies().map((t) => t.a)) };
  return joinCache.join;
}

/**
 * The players the team page lists: those `playersOf` gives for the team, each by every listed tie of hers that cites
 * one of the team's rows on a league roster. By last name, then name, then school.
 */
export function teamPlayers(entry: NcvaEventEntry, team: NcvaTeam): TeamPlayerView[] {
  return seasonPlayers([{ entry, team }]);
}

/**
 * The players of a team across the events of its season (`teamInSeason`): the union of `playersOf` over them, each
 * player once a school, by every listed tie citing a row of the team in any of the events.
 */
export function seasonPlayers(events: readonly TeamInEvent[]): TeamPlayerView[] {
  return trackedPlayers(events).map((x) => x.row);
}

/**
 * `seasonPlayers`' rows, each with the names the team's league roster may list her under, her place among them by
 * name, and what her school's roster shows of her recruiting: her own pages and her commitment.
 */
export function trackedPlayers(
  events: readonly TeamInEvent[],
): { row: TeamPlayerView; sort: readonly [string, string, string]; listedAs: string[]; profiles: RosterProfileLink[]; commitment: TeamCommitView | null }[] {
  const join = clubTeamJoin(ncvaEvents());
  const ids = new Set(events.flatMap(({ entry, team }) => join.playersOf(entry.info.key, entry.season, team.slug)));
  if (ids.size === 0) return [];
  const team = events[0].team;
  // A tie cites the team when the join read one of its league-roster sources as this team, in one of these events: by
  // the source's own season, not by the row id alone (a tie whose roster is of a season with no file cites no team).
  const here = new Set(events.map(({ entry, team: t }) => `${entry.info.key}\n${entry.season}\n${t.slug}`));
  const citeKey = (playerId: string, club: string, url: string, sourceDate: string | null) => `${playerId}\n${club}\n${url}\n${sourceDate ?? ''}`;
  const resolved = new Set(
    join.citations
      .filter((c) => c.result.kind === 'team' && here.has(`${c.result.eventKey}\n${c.result.season}\n${c.result.teamSlug}`))
      .map((c) => citeKey(c.playerId, c.tieClub, c.url, c.sourceDate)),
  );
  const citing = (a: ClubAffiliation) =>
    a.sources.filter((s) => s.kind === 'league-roster' && resolved.has(citeKey(a.playerId, a.club, s.url, s.sourceDate ?? null)));
  const cites = (a: ClubAffiliation) => citing(a).length > 0;
  const anchors = new Map<string, ReadonlyMap<string, string>>();
  const anchorOf = (school: ClubAffiliation['teamSlug'], key: string) => {
    if (!anchors.has(school)) anchors.set(school, playerAnchors(getEnrichedTeamRoster(school)?.players ?? []));
    return anchors.get(school)!.get(key);
  };
  // One row a player and school. Of her ties that cite the team (two clubs can both cite it), the row's status and club
  // are the strongest tie's, in the join's order (src/domain/clubs/club-teams.ts: current, then unknown, then past;
  // then the smaller club slug); its sources are every such tie's, the strongest tie's first, a URL once, each worded
  // as its own tie's club page words it (`sourceLabel`: a league roster reads "league team roster", with no club's
  // name).
  const groups = new Map<string, { a: ClubAffiliation; jv: boolean }[]>();
  for (const t of listedTies()) {
    if (!ids.has(t.a.playerId) || !cites(t.a)) continue;
    const k = `${t.a.teamSlug}\n${t.a.playerId}`;
    (groups.get(k) ?? groups.set(k, []).get(k)!).push(t);
  }
  return [...groups.values()]
    .map((ties) => {
      const t = [...ties].sort((x, y) => STATUS_ORDER[x.a.status] - STATUS_ORDER[y.a.status] || (x.a.club < y.a.club ? -1 : x.a.club > y.a.club ? 1 : 0))[0];
      const p = getAffiliatedPlayer(t.a);
      const club = getClub(t.a.club)!;
      const anchor = t.jv ? 'jv-roster' : (anchorOf(t.a.teamSlug, p.key) ?? 'roster');
      const urls = new Set<string>();
      const sources = [t, ...ties.filter((x) => x !== t)].flatMap((x) =>
        x.a.sources.filter((s) => (urls.has(s.url) ? false : (urls.add(s.url), true))).map((s) => ({ s, club: getClub(x.a.club)! })),
      );
      return {
        sort: [p.lastName ?? p.fullName, p.fullName, schoolName(t.a.teamSlug)] as const,
        // The name the roster lists her under: the one a citing source gives (`rosterName`), else her row's own.
        listedAs: [...new Set([...ties.flatMap((x) => citing(x.a).map((s) => s.rosterName ?? x.a.fullName)), p.fullName])],
        // What her school's roster shows under her name (src/site/shared/players/profile-links.ts), by the same two
        // calls.
        profiles: profileLinks(p.profiles),
        commitment: commitView(playerCommitLine(t.a.teamSlug, t.a.playerId)),
        row: {
          key: `${t.jv ? 'jv-' : ''}${t.a.teamSlug}-${t.a.playerId}`,
          name: p.shownName,
          school: { name: schoolName(t.a.teamSlug), href: `/teams/${t.a.teamSlug}#${anchor}`, slug: t.a.teamSlug },
          facts: [
            t.jv ? 'JV' : null,
            p.grade !== null ? gradeWord(p.grade) : null,
            // Her position on her high school roster, in the words the school's team page gives it (DESIGN §43.5).
            rowPositionWords(p),
            t.a.club !== team.clubSlug ? `Listed with ${clubDisplayName(club)}` : null,
          ].filter((f): f is string => f !== null),
          status: statusWords(t.a, club),
          sources: numbered(sources.map(({ s, club: c }) => ({ label: sourceLabel(s, c), url: s.url }))),
        },
      };
    })
    .sort(bySortKeys);
}

function commitView(line: RosterCommitLine | null): TeamCommitView | null {
  return line === null ? null : { label: line.label, srLabel: line.srLabel, college: { name: line.college.name, href: line.college.href }, sport: line.sport };
}

export const bySortKeys = (x: { sort: readonly [string, string, string] }, y: { sort: readonly [string, string, string] }): number =>
  x.sort[0].localeCompare(y.sort[0]) || x.sort[1].localeCompare(y.sort[1]) || x.sort[2].localeCompare(y.sort[2]);

/** The players a team season page lists, by its address. */
export function teamSeasonPlayers(clubSlug: string, season: string, teamSlug: string): TeamPlayerView[] {
  const events = teamInSeason(clubSlug, season, teamSlug);
  return events.length === 0 ? [] : seasonPlayers(events);
}
