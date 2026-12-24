/**
 * The join of a player's club ties to the club teams of the NCVA event files (docs/MULTI-SPORT.md, "Club volleyball on
 * the volleyball build", "Players between school and club", and "Ready to build", item 4). A pure function of two inputs
 * the caller hands it, so a test can feed it files built in memory and the pages call it once with `ncvaEvents()` and the
 * ties they already read (`getVarsityClubAffiliations()` and `getJvClubAffiliations()`, src/store/clubs/clubs.ts: the ties
 * `/clubs/<slug>` names players by, varsity and JV rows):
 *
 *   - `byPlayer`: playerId → the club teams her ties cite (`ClubTeamLink`), the link a school's roster row, `/recruiting`
 *     and a school's summary give: `/clubs/<clubSlug>/<season>/<teamSlug>`.
 *   - `playersOf(eventKey, season, teamSlug)`: the players whose ties cite any row of the team, in playerId order, for the
 *     team's page ("Players from tracked high school rosters").
 *   - `tiedTeams`: every team with a tied player, per event: the pages that exist whatever the team's club ("A team with a
 *     tied player gets a page whatever its club").
 *   - `clubEvents(clubSlug)`: the second level, "does this club play this event, and with which teams", from the teams'
 *     `clubSlug` in the file, with no roster and no tie needed.
 *   - `citations`: every league-roster citation of every tie and what became of it (`CitationOutcome`), the check's input
 *     (tests/domain/clubs/club-teams.test.ts) and the weekly numbers' source.
 *
 * THE KEY. A tie made from a league roster cites `…/scheduler-teams/<id>/roster` (source kind `league-roster`), and `<id>` is
 * a team row's id in the event's feed (`rosterTeamId`, src/domain/clubs/tm2-roster-address.ts: one reader of the address). A team
 * of an event file keeps every row id it is entered under (a 17s or 18s team has two or three in one league), so any of them
 * finds the team. The free-text `clubTeam` ("Vision 17 Blue") is never read: the same name is another team a season later.
 *
 * WHICH EVENT. The address carries a row id and nothing else, so the source's `sourceDate` says the season: the league
 * roster's club season ('2025-26'), as `findMovedTies` takes it (src/ingest/club-rosters/moved-ties.ts). A citation is looked up in the
 * entries of that season only; a source with no `sourceDate` is looked up in every entry. Row ids are TM2Sign's own table
 * ids, so one is on one event; were a season to hold two events that listed one, the first in registry order would win.
 * "One link per season": a tie's 2026 roster finds last season's team, its 2027 roster this season's, and a season with no
 * file (the 2027 league's until it is registered, a 2024 roster behind a past tie) finds nothing and is no error.
 *
 * WHAT THE FILE KEEPS. An event file holds the age groups its registry entry keeps, so a row of another age group is
 * `not-in-file`, as is a row of a kept one that is missing from the file; the module cannot tell them apart and does not try:
 * tests/domain/clubs/club-teams.test.ts holds every citation of a season that has a file to a team of it, with no exemption.
 *
 * THE CLUB. A team's page is under its club's record, so a link goes under the tie's club (`tieClub`), which the check holds
 * equal to the team's `clubSlug` (`clubAgrees`). A team whose `clubSlug` is null or is not the tie's club has no address; it
 * is in `tiedTeams` and fails the check, for a person to settle (docs/MULTI-SPORT.md, item 4).
 *
 * Pure and import-light (types only from the event file's schema), so the pages may load it. It rests on the entries it is
 * given: `ncvaEvents()` is [] outside the volleyball build and on the Worker, so every result is then empty.
 */

import type { NcvaTeam } from '../club-season/ncva-event-schema';
import type { NcvaEventEntry } from '../club-season/ncva-event-files';
import type { ClubSourceKind } from './clubs-schema';
import { rosterTeamId } from './tm2-roster-address';

const LEAGUE_ROSTER = 'league-roster' satisfies ClubSourceKind;

/** What the join reads of a tie: the pages' `ClubAffiliation` has all of it, and so does a membership of clubs.json. */
export interface TieToJoin {
  playerId: string;
  /** The club's slug: the record the tie names. */
  club: string;
  status: 'current' | 'past' | 'unknown';
  sources: ReadonlyArray<{ url: string; kind: string; sourceDate: string | null }>;
}

/**
 * One club team a player's tie cites. A link is one team of one event; the team's page is one per club, season and slug
 * (`/clubs/<clubSlug>/<season>/<teamSlug>`), whatever the event: a code found in two events of one season is one team (the
 * plan joins the league and the tournaments by code), so two links of one player that differ only by event name one page.
 */
export interface ClubTeamLink {
  /** The event's key ('power-league') and the season's years ('2025-26'): `/clubs/<clubSlug>/<season>/<teamSlug>`. */
  eventKey: string;
  season: string;
  /** The team's slug in the event file: its code in lower case, or `<key>-<row id>`. */
  teamSlug: string;
  /** The team's club record in the event file, or null for none. */
  clubSlug: string | null;
  /** The club the tie names. */
  tieClub: string;
  /** Whether the team's club is the tie's (`clubSlug === tieClub`). */
  clubAgrees: boolean;
  /** The tie's currency: a past tie is a fact about an earlier club season. */
  status: TieToJoin['status'];
  /** The row id the tie cites (one of the team's rows). */
  rowId: number;
}

/** What became of one league-roster citation. */
export type CitationResult =
  /** A row of a team of an event file. */
  | { kind: 'team'; eventKey: string; season: string; teamSlug: string; clubSlug: string | null; clubAgrees: boolean }
  /** No registered event has a file for the citation's season: nothing to link, no error. */
  | { kind: 'no-event' }
  /** An event of the season has a file and none of its teams has the row. */
  | { kind: 'not-in-file' };

export interface CitationOutcome {
  playerId: string;
  tieClub: string;
  status: TieToJoin['status'];
  url: string;
  rowId: number;
  /** The source's `sourceDate` (a club season), or null for none. */
  sourceDate: string | null;
  result: CitationResult;
}

/** A team with at least one tied player. */
export interface TiedTeam {
  eventKey: string;
  season: string;
  teamSlug: string;
  /** The team's club record, or null: such a team has a page whatever its club, at an address the plan does not give. */
  clubSlug: string | null;
  /** The clubs of the ties that cite it, sorted: more than one, or one other than `clubSlug`, is a disagreement. */
  tieClubs: readonly string[];
  /** The players whose ties cite it, in playerId order. */
  playerIds: readonly string[];
}

/** A club's teams in one event: it plays the event. */
export interface ClubEventPlay {
  eventKey: string;
  season: string;
  /** The event as a page names it ('Girls Power League'). */
  title: string;
  /** The club's teams of the event file, in the file's (slug) order. */
  teams: readonly NcvaTeam[];
}

export interface ClubTeamJoin {
  /** playerId → her club teams: newest season first, then current, unknown, past, then event key and team slug. */
  byPlayer: ReadonlyMap<string, readonly ClubTeamLink[]>;
  /** The players whose ties cite any row of the team, in playerId order; [] for a team no tie cites or an event with no file. */
  playersOf(eventKey: string, season: string, teamSlug: string): readonly string[];
  /** Every team with a tied player: events in entry order, teams in slug order. */
  tiedTeams: readonly TiedTeam[];
  /** The slugs of one event's teams with a tied player; an empty set for an event with no file. */
  tiedTeamSlugs(eventKey: string, season: string): ReadonlySet<string>;
  /** The events a club plays: the team's `clubSlug` is the club's; [] for a club with no team in any file. Entry order. */
  clubEvents(clubSlug: string): readonly ClubEventPlay[];
  /** Every league-roster citation of every tie, in tie order, with what it found. */
  citations: readonly CitationOutcome[];
  /**
   * The league-roster sources whose address is not a TM2Sign roster's (no row id can be read from it), in tie order: they are
   * in no other list, so a mistyped address is seen here and nowhere else. The check holds the committed ties to none.
   */
  unread: readonly UnreadCitation[];
}

/** A league-roster source the join could not read a row id from. */
export interface UnreadCitation {
  playerId: string;
  tieClub: string;
  url: string;
  sourceDate: string | null;
}

const STATUS_RANK: Record<TieToJoin['status'], number> = { current: 0, unknown: 1, past: 2 };
const compare = (a: string, b: string): number => (a < b ? -1 : a > b ? 1 : 0);

/**
 * Join `ties` to the teams of `entries`. A person on one squad has her ties once, so a tie list is the pages' varsity and JV
 * ties together; a player has one link per team of an event and season, however many ties and rows cite it.
 */
export function joinClubTeams(entries: readonly NcvaEventEntry[], ties: readonly TieToJoin[]): ClubTeamJoin {
  // Row id → its team, per season (a source gives a season) and over every entry (a source that gives none).
  type Hit = { entry: NcvaEventEntry; team: NcvaTeam };
  const rowsOfSeason = new Map<string, Map<number, Hit>>();
  const rowsOfAll = new Map<number, Hit>();
  for (const entry of entries) {
    const rows = rowsOfSeason.get(entry.season) ?? new Map<number, Hit>();
    rowsOfSeason.set(entry.season, rows);
    for (const team of entry.file.teams) {
      for (const row of team.rows) {
        if (!rows.has(row.id)) rows.set(row.id, { entry, team });
        if (!rowsOfAll.has(row.id)) rowsOfAll.set(row.id, { entry, team });
      }
    }
  }

  const citations: CitationOutcome[] = [];
  const unread: UnreadCitation[] = [];
  const links = new Map<string, Map<string, ClubTeamLink>>();
  const teamKey = (eventKey: string, season: string, teamSlug: string) => `${eventKey}\n${season}\n${teamSlug}`;
  const tied = new Map<string, { entry: NcvaEventEntry; team: NcvaTeam; clubs: Set<string>; players: Set<string> }>();

  for (const tie of ties) {
    for (const source of tie.sources) {
      if (source.kind !== LEAGUE_ROSTER) continue;
      const rowId = rosterTeamId(source.url);
      if (rowId === null) {
        unread.push({ playerId: tie.playerId, tieClub: tie.club, url: source.url, sourceDate: source.sourceDate });
        continue;
      }
      const base = { playerId: tie.playerId, tieClub: tie.club, status: tie.status, url: source.url, rowId, sourceDate: source.sourceDate };
      const seasonHasFile = source.sourceDate === null ? entries.length > 0 : rowsOfSeason.has(source.sourceDate);
      const hit = (source.sourceDate === null ? rowsOfAll : rowsOfSeason.get(source.sourceDate))?.get(rowId);
      if (hit === undefined) {
        citations.push({ ...base, result: { kind: seasonHasFile ? 'not-in-file' : 'no-event' } });
        continue;
      }
      const { entry, team } = hit;
      const { key: eventKey } = entry.info;
      const clubAgrees = team.clubSlug === tie.club;
      citations.push({ ...base, result: { kind: 'team', eventKey, season: entry.season, teamSlug: team.slug, clubSlug: team.clubSlug, clubAgrees } });

      const link: ClubTeamLink = { eventKey, season: entry.season, teamSlug: team.slug, clubSlug: team.clubSlug, tieClub: tie.club, clubAgrees, status: tie.status, rowId };
      const mine = links.get(tie.playerId) ?? new Map<string, ClubTeamLink>();
      links.set(tie.playerId, mine);
      // One link per team of an event and season: the strongest status wins (then the smaller club slug), its tie's club,
      // and the lowest row id any of her ties cites.
      const linkKey = teamKey(eventKey, entry.season, team.slug);
      const had = mine.get(linkKey);
      if (had === undefined) mine.set(linkKey, link);
      else {
        const better = STATUS_RANK[link.status] - STATUS_RANK[had.status] || compare(link.tieClub, had.tieClub);
        mine.set(linkKey, { ...(better < 0 ? link : had), rowId: Math.min(had.rowId, rowId) });
      }

      const tk = teamKey(eventKey, entry.season, team.slug);
      const t = tied.get(tk) ?? { entry, team, clubs: new Set<string>(), players: new Set<string>() };
      tied.set(tk, t);
      t.clubs.add(tie.club);
      t.players.add(tie.playerId);
    }
  }

  const byPlayer = new Map<string, readonly ClubTeamLink[]>();
  for (const [playerId, mine] of links) {
    byPlayer.set(
      playerId,
      [...mine.values()].sort(
        (a, b) =>
          compare(b.season, a.season) ||
          STATUS_RANK[a.status] - STATUS_RANK[b.status] ||
          compare(a.eventKey, b.eventKey) ||
          compare(a.teamSlug, b.teamSlug) ||
          compare(a.tieClub, b.tieClub),
      ),
    );
  }

  const entryOrder = new Map(entries.map((e, i) => [e, i] as const));
  const tiedTeams: TiedTeam[] = [...tied.values()]
    .sort((a, b) => entryOrder.get(a.entry)! - entryOrder.get(b.entry)! || compare(a.team.slug, b.team.slug))
    .map(({ entry, team, clubs, players }) => ({
      eventKey: entry.info.key,
      season: entry.season,
      teamSlug: team.slug,
      clubSlug: team.clubSlug,
      tieClubs: [...clubs].sort(compare),
      playerIds: [...players].sort(compare),
    }));
  const tiedByKey = new Map(tiedTeams.map((t) => [teamKey(t.eventKey, t.season, t.teamSlug), t] as const));

  const playsByClub = new Map<string, ClubEventPlay[]>();
  for (const entry of entries) {
    const byClub = new Map<string, NcvaTeam[]>();
    for (const team of entry.file.teams) {
      if (team.clubSlug === null) continue;
      const list = byClub.get(team.clubSlug) ?? [];
      byClub.set(team.clubSlug, list);
      list.push(team);
    }
    for (const [clubSlug, teams] of byClub) {
      const plays = playsByClub.get(clubSlug) ?? [];
      playsByClub.set(clubSlug, plays);
      plays.push({ eventKey: entry.info.key, season: entry.season, title: entry.info.title, teams });
    }
  }

  const NONE: readonly never[] = [];
  return {
    byPlayer,
    playersOf: (eventKey, season, teamSlug) => tiedByKey.get(teamKey(eventKey, season, teamSlug))?.playerIds ?? NONE,
    tiedTeams,
    tiedTeamSlugs: (eventKey, season) => new Set(tiedTeams.filter((t) => t.eventKey === eventKey && t.season === season).map((t) => t.teamSlug)),
    clubEvents: (clubSlug) => playsByClub.get(clubSlug) ?? NONE,
    citations,
    unread,
  };
}
