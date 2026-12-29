import { divisionHref, type EventModel } from './model/event-model';
import { placementPath, type PlacementPathModel } from './model/placement-path';
import { poolTable, type PoolTableModel } from './model/pools';
import { teamGames, type TeamGameModel } from './model/team-games';
import { type TeamCardModel } from './model/team-card';
import { clubProfile, type ClubProfileModel } from './club-profile';
import { cardOf } from './qualify-view';
import { eventClubLogo, siteClubInfo, type SiteClubLookup } from './site-clubs';

/**
 * A team's page at an event (DESIGN §35 §6): its record and place, every game it plays (pool games, and a
 * placement game once TourneyMachine names it or its finished pool puts it alone at the place: gamesOfTeam), its
 * pool table with the team marked, and where each final pool place sends it.
 */
export interface TeamViewModel {
  card: TeamCardModel;
  /** 'U-16 Girls 11v11'. */
  divisionName: string;
  divisionHref: string;
  games: TeamGameModel[];
  pool: PoolTableModel;
  path: PlacementPathModel;
  /** TourneyMachine's results page (the feed has no per-team page). */
  resultsUrl: string;
  /** The team's club: its hometown, description and website, as on the club's own page. */
  club: ClubProfileModel;
  /** The club's logo (eventClubLogo), or null. */
  logo: string | null;
}

export function buildTeamView(slug: string, m: EventModel, site: SiteClubLookup = siteClubInfo): TeamViewModel | null {
  const team = m.teamBySlug.get(slug);
  if (!team) return null;
  const division = m.divisionByKey.get(team.divisionKey)!;
  const club = m.clubBySlug.get(m.clubOfTeam.get(team.id)!)!;
  return {
    card: cardOf(m, team.id),
    divisionName: division.name,
    divisionHref: divisionHref(division.slug, m.base),
    games: teamGames(m, team.id),
    pool: poolTable(m, team.poolId, [team.id]),
    path: placementPath(m, team.id),
    resultsUrl: m.file.tournament.resultsUrl,
    club: clubProfile(club, club.siteClub ? site(club.siteClub) : null),
    logo: eventClubLogo(club),
  };
}
