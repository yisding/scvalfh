import type { FestivalClub } from '../../../../store/tournaments/live-event-files';
import { plural } from '../../../../core/words';
import { recordString } from '../../../../domain/games/record-words';
import { clubHref, teamRef, type FestivalModel, type TeamRef } from './event-model';
import { siblingClubs, type ClubSiblingModel } from './event-club-view';
import { siteClubInfo, squadSiteClubs, type SiteClubLookup, type SquadLookup } from './site-clubs';
import type { TeamTie } from '../archive/past-results-view';

/**
 * /festival/clubs (DESIGN §35 §6): every club with a team at the festival, A–Z, the California clubs first in
 * their own section (Northern, then Southern). A club is one of the festival's clubs in
 * data/field-hockey/national-clubs.json or, for a team no curated club matches, one named from the team (src/store/tournaments/live-event-files.ts).
 */
export interface ClubRowModel {
  slug: string;
  href: string;
  name: string;
  /**
   * 'San Francisco' (this site's club region) for a California club, else the curated hometown ('Madison, Conn.')
   * or none.
   * This site's club pages are California's, so their region never names a club from elsewhere: HTC's East Coast
   * team shares /clubs/htc (San Diego) with HTC CA but plays out of Connecticut.
   */
  region: string | null;
  teams: TeamRef[];
  /** '3 teams'. */
  teamsWord: string;
  /** The teams' pool records added up: '7-3-1'; null before any of them has played. */
  record: string | null;
  /**
   * The win rate of that record, ties as half a win: (W + ½T) ÷ games played, 0 to 1; null before any game. The
   * clubs list's "Win rate" order (ClubSort) and the '68% win rate' beside the record.
   */
  winRate: number | null;
  /** '68% win rate'; null with no game played. */
  winRateWords: string | null;
  /** Pool games played (W + L + T): the win-rate order's first tie-break, more games first. */
  played: number;
  /** The row's place in its group in the win-rate order (0-based); the A–Z place is its place in `clubs`. */
  winRank: number;
  /** The row's place in its group in the team-count order (0-based): most teams first, then A–Z. */
  teamsRank: number;
  site: { name: string; href: string } | null;
  /** A California joint squad of clubs on this site (DESIGN §59.4): its clubs, each linked; absent for any other club. */
  squad?: TeamTie;
  /** The other festival clubs that are the same club on this site (HTC and HTC CA), each row linking the other. */
  siblings: ClubSiblingModel[];
}

export interface ClubIndexGroupModel {
  id: 'norcal' | 'socal' | 'all';
  heading: string;
  clubs: ClubRowModel[];
}

export interface ClubIndexViewModel {
  /** California clubs (Northern, then Southern), then every other club A–Z. */
  groups: ClubIndexGroupModel[];
  clubs: number;
  teams: number;
}

export function clubRow(m: FestivalModel, club: FestivalClub, site: SiteClubLookup = siteClubInfo, squads: SquadLookup = squadSiteClubs): ClubRowModel {
  const info = club.siteClub ? site(club.siteClub) : null;
  const squad = !info && club.california ? squads(club.slug) : null;
  const total = { w: 0, l: 0, t: 0 };
  // TourneyMachine's pool records (crossovers and placement games are in neither), as the row's record.
  for (const id of club.teamIds) {
    const r = m.teamById.get(id)!.record;
    total.w += r.w;
    total.l += r.l;
    total.t += r.t;
  }
  return {
    slug: club.slug,
    href: clubHref(club.slug, m.base),
    name: club.name,
    region: club.california ? (info?.regionLabel ?? club.region) : club.region,
    teams: club.teamIds.map((id) => teamRef(m, id)),
    teamsWord: plural(club.teamIds.length, 'team'),
    record: total.w + total.l + total.t > 0 ? recordString(total) : null,
    ...winRateOf(total),
    winRank: 0,
    teamsRank: 0,
    site: info ? { name: info.name, href: info.href } : null,
    ...(squad ? { squad } : {}),
    siblings: info ? siblingClubs(m, club) : [],
  };
}

/** (W + ½T) ÷ games played, its words ('68% win rate') and the games played. */
export function winRateOf(r: { w: number; l: number; t: number }): Pick<ClubRowModel, 'winRate' | 'winRateWords' | 'played'> {
  const played = r.w + r.l + r.t;
  if (played === 0) return { winRate: null, winRateWords: null, played };
  const winRate = (r.w + r.t / 2) / played;
  return { winRate, winRateWords: `${Math.round(winRate * 100)}% win rate`, played };
}

/**
 * Each row's place in the win-rate order of its group: highest rate first, then more games played, then A–Z;
 * clubs that have not played last, A–Z. Sets `winRank` and returns the rows in that order (the input is left A–Z).
 */
export function byWinRate(rows: ClubRowModel[]): ClubRowModel[] {
  const ordered = rows
    .map((row, az) => ({ row, az }))
    .sort((a, b) => {
      const [x, y] = [a.row.winRate, b.row.winRate];
      if (x === null || y === null) return (x === null ? 1 : 0) - (y === null ? 1 : 0) || a.az - b.az;
      return y - x || b.row.played - a.row.played || a.az - b.az;
    })
    .map((e) => e.row);
  ordered.forEach((row, i) => (row.winRank = i));
  return ordered;
}

/**
 * Each row's place in the team-count order of its group: most teams first, then A–Z (the input's order). Sets
 * `teamsRank` and returns the rows in that order (the input is left A–Z).
 */
export function byTeams(rows: ClubRowModel[]): ClubRowModel[] {
  const ordered = rows
    .map((row, az) => ({ row, az }))
    .sort((a, b) => b.row.teams.length - a.row.teams.length || a.az - b.az)
    .map((e) => e.row);
  ordered.forEach((row, i) => (row.teamsRank = i));
  return ordered;
}

export function buildClubIndexView(m: FestivalModel, site: SiteClubLookup = siteClubInfo, squads: SquadLookup = squadSiteClubs): ClubIndexViewModel {
  const norcal: ClubRowModel[] = [];
  const socal: ClubRowModel[] = [];
  const rest: ClubRowModel[] = [];
  for (const club of m.clubs) {
    const row = clubRow(m, club, site, squads);
    if (!club.california) rest.push(row);
    else {
      const half = (club.siteClub ? site(club.siteClub)?.siteRegion : null) ?? (club.norCal ? 'norcal' : 'socal');
      (half === 'norcal' ? norcal : socal).push(row);
    }
  }
  const groups: ClubIndexGroupModel[] = [
    { id: 'norcal' as const, heading: 'Northern California', clubs: norcal },
    { id: 'socal' as const, heading: 'Southern California', clubs: socal },
    { id: 'all' as const, heading: norcal.length + socal.length > 0 ? 'Every other club' : 'Every club', clubs: rest },
  ].filter((g) => g.clubs.length > 0);
  for (const g of groups) {
    byWinRate(g.clubs);
    byTeams(g.clubs);
  }
  return { groups, clubs: m.clubs.length, teams: m.file.teams.length };
}
