/**
 * The club team a school's roster row links (docs/MULTI-SPORT.md, "Club volleyball on the volleyball build", "Players
 * between school and club" and "Ready to build", item 7; DESIGN §17.4): for one tie of a player to a club, the teams of
 * the build's NCVA event files the tie's league rosters cite, each as the link a roster row's club line prints.
 *
 * Read from the join (src/domain/clubs/club-teams.ts `joinClubTeams`), over the ties the pages list (varsity and JV, as
 * src/site/features/club-season/league/team-players.ts feeds it) and `clubs.json`, never `club-rosters.json`. A link is given only when
 * the team's page exists: the cited team has a club record in its event file and that club is the tie's
 * (`clubAgrees`), so `teamPath` gives an address, and `teamParams` (src/site/features/club-season/league/entries.ts) lists it. A
 * tie with no such team has no link, and its club line is what it was.
 *
 * The tie is looked up through the join's citations (one per league-roster source of a tie), not `byPlayer`: `byPlayer`
 * keeps one link per team per player, with the strongest tie's club, so a player with ties to two clubs that cite one
 * team would lose the agreeing tie's link. Both are the join's output; the citation names the tie.
 *
 * Gated by `clubTeamGroups` (src/catalog/sports/current.ts), the switch of the grouping this is the school's side of, and by the
 * event files themselves: `ncvaEvents()` is [] outside the volleyball build, so no other build links a team. Read at
 * build time inside a render, never at a module's top.
 *
 * This module is a leaf of src/site/features/club-season/league/team-players.ts on purpose: it imports no page module, because
 * team-players imports club-view (which imports this). It keeps its own join, over the same inputs, so the cache is not
 * shared; the join over ~540 ties is milliseconds.
 */
import { getClub, getJvClubAffiliations, getVarsityClubAffiliations } from '../../../store/clubs/clubs';
import { type ClubAffiliation } from '../../../domain/clubs/clubs-schema';
import { joinClubTeams, type ClubTeamJoin } from '../../../domain/clubs/club-teams';
import type { ClubTeamRef } from '../../../domain/clubs/club-team-summary';
import { teamPath, teamTitleAmong } from '../../../domain/club-season/club-season';
import { ncvaEvents } from '../../../store/club-season/ncva';
import { type NcvaEventEntry } from '../../../domain/club-season/ncva-event-files';
import { HAS_CLUB_LEAGUE, HAS_CLUB_TEAM_GROUPS } from '../../../catalog/sports/features';

interface Index {
  entries: readonly NcvaEventEntry[];
  join: ClubTeamJoin;
  /** `<playerId>\n<club>` → the join's team citations of that tie. */
  byTie: Map<string, ClubTeamJoin['citations'][number][]>;
}

let cache: Index | null = null;

function index(): Index | null {
  if (!HAS_CLUB_TEAM_GROUPS || !HAS_CLUB_LEAGUE) return null;
  const entries = ncvaEvents();
  if (entries.length === 0) return null;
  if (cache?.entries === entries) return cache;
  const join = joinClubTeams(entries, [...getVarsityClubAffiliations(), ...getJvClubAffiliations()]);
  const byTie = new Map<string, ClubTeamJoin['citations'][number][]>();
  for (const c of join.citations) {
    if (c.result.kind !== 'team') continue;
    const k = `${c.playerId}\n${c.tieClub}`;
    byTie.set(k, [...(byTie.get(k) ?? []), c]);
  }
  cache = { entries, join, byTie };
  return cache;
}

/**
 * The teams a tie cites that have a page, newest season first, then by name: one per team (a tie citing two rows of one
 * team, or a team in two events of a season, is one link, as a team has one page a season). [] when the build has no
 * league, or the tie cites no team with a page.
 */
export function clubTeamRefs(tie: Pick<ClubAffiliation, 'playerId' | 'club'>): ClubTeamRef[] {
  const idx = index();
  if (idx === null) return [];
  const out = new Map<string, ClubTeamRef>();
  for (const c of idx.byTie.get(`${tie.playerId}\n${tie.club}`) ?? []) {
    if (c.result.kind !== 'team' || !c.result.clubAgrees || c.result.clubSlug === null) continue;
    const { eventKey, season, teamSlug, clubSlug } = c.result;
    const href = teamPath(season, { slug: teamSlug, clubSlug }, (club) => getClub(club) !== undefined);
    if (href === null || out.has(href)) continue;
    const team = idx.entries.find((e) => e.info.key === eventKey && e.season === season)?.file.teams.find((t) => t.slug === teamSlug);
    if (team === undefined) continue;
    out.set(href, { season, teamSlug, name: teamTitleAmong(idx.entries, season, team), href });
  }
  return [...out.values()].sort((a, b) => (a.season < b.season ? 1 : a.season > b.season ? -1 : a.name.localeCompare(b.name)));
}
