import type { FestivalClub } from '../../../../store/tournaments/live-event-files';
import type { FestivalGame } from '../../../../domain/tournaments/event-file-schema';
import { listWords, plural } from '../../../../core/words';
import { byDayAndSlot, type DayModel } from './model/game-rows';
import { clubHref, type EventModel } from './model/event-model';
import { placementPath, type PlacementPathModel } from './model/placement-path';
import { playingTeamIds } from './model/sides';
import { poolTable, type PoolTableModel } from './model/pools';
import { teamGame, teamGames, type TeamGameModel } from './model/team-games';
import { type TeamCardModel } from './model/team-card';
import { nationalClubInstagramUrl } from '../../../../store/links/instagram';
import { cardOf } from './qualify-view';
import { siteClubInfo, type SiteClubInfo, type SiteClubLookup } from './site-clubs';

/**
 * A club's page at an event (DESIGN §35 §6): everything a parent following one club needs. The club's teams in one
 * summary table; every game of every one of them merged by day and time (one club often has teams on three
 * fields at once); then each team's own section: its games, its pool table with the team marked, and its
 * placement path.
 */
export interface ClubTeamSectionModel {
  card: TeamCardModel;
  /** 'team-u16-agh-1': the section's anchor. */
  anchor: string;
  games: TeamGameModel[];
  pool: PoolTableModel;
  path: PlacementPathModel;
}

export interface ClubSiblingModel {
  slug: string;
  name: string;
  href: string;
  /** 'U19', 'U12, U14 11v11 and U16'. */
  divisions: string;
}

export interface ClubViewModel {
  slug: string;
  name: string;
  /** Its hometown ('Fremont, Calif.'), else this site's region for it ('San Francisco'). */
  region: string | null;
  /** One sentence on the club: the event's (national-clubs.json), else its page's on this site. */
  description: string | null;
  /** Its own website: the event's (national-clubs.json), else its page's on this site. */
  website: string | null;
  /** Its official Instagram account's address (data/field-hockey/instagram.json). */
  instagram: string | null;
  california: boolean;
  curated: boolean;
  site: { name: string; href: string } | null;
  /**
   * The event's other clubs that are the same club on this site (spec §3: USA Field Hockey lists HTC's East Coast
   * U16 team and its California U19 team as two clubs, "HTC" and "HTC CA", and so does national-clubs.json). Each
   * page links the other, California first, with the divisions so a reader can tell them apart.
   */
  siblings: ClubSiblingModel[];
  /** '7 teams', 'U12, U14 11v11, U16 and U19'. */
  meta: string[];
  teams: ClubTeamSectionModel[];
  /** Every team slug: the "Follow all" control's list. */
  slugs: string[];
  /** Every game of the club's teams, once each, by venue day and start time. */
  schedule: DayModel<TeamGameModel>[];
  games: number;
  finals: number;
}

/** What an event's page says about a club: hometown, one-sentence description, website and Instagram account. */
export interface ClubProfileModel {
  /** 'San Francisco, Calif.', or null when nothing confirms one. */
  region: string | null;
  description: string | null;
  website: string | null;
  instagram: string | null;
}

/**
 * A club's profile, shared by its club page and each of its team pages: the curated
 * event entry's own fields first (national-clubs.json, each with evidence), then the club's page on this site
 * (data/field-hockey/clubs.json) for a site club.
 */
export function clubProfile(club: FestivalClub, info: SiteClubInfo | null): ClubProfileModel {
  return {
    region: club.region ?? info?.regionLabel ?? null,
    description: club.description ?? info?.description ?? null,
    website: club.website ?? info?.website ?? null,
    instagram: nationalClubInstagramUrl(club.slug, club.siteClub),
  };
}

/** The divisions of a club's teams, in team order, each once: ['U12', 'U16']. */
function divisionsOf(m: EventModel, teamIds: readonly string[]): string[] {
  return [...new Set(teamIds.map((id) => m.divisionByKey.get(m.teamById.get(id)!.divisionKey)!.short))];
}

/**
 * The event's other clubs that are the same club on this site (HTC and HTC CA), California first, each with its
 * divisions so a reader can tell them apart. Shared by a club's page and its row on the clubs page.
 */
export function siblingClubs(m: EventModel, club: FestivalClub): ClubSiblingModel[] {
  if (!club.siteClub) return [];
  return m.clubs
    .filter((c) => c.slug !== club.slug && c.siteClub === club.siteClub)
    .sort((a, b) => Number(b.california) - Number(a.california))
    .map((c) => ({ slug: c.slug, name: c.name, href: clubHref(c.slug, m.base), divisions: listWords(divisionsOf(m, c.teamIds)) }));
}

export function buildClubView(slug: string, m: EventModel, site: SiteClubLookup = siteClubInfo): ClubViewModel | null {
  const club = m.clubBySlug.get(slug);
  if (!club) return null;
  const info = club.siteClub ? site(club.siteClub) : null;
  const ids = new Set(club.teamIds);
  const divisions = divisionsOf(m, club.teamIds);
  // A game between two of the club's teams appears once, read from the side TourneyMachine lists first. Sides as
  // they resolve (playingTeamIds), so a placement game a final pool table settled is the club's before
  // TourneyMachine fills it in, with its score and chip.
  const clubTeamOf = (g: FestivalGame) => playingTeamIds(m, g).find((id) => ids.has(id));
  const games = m.file.games.filter((g) => clubTeamOf(g) !== undefined);
  const schedule = byDayAndSlot(games, (g) => teamGame(m, g, clubTeamOf(g)!));
  return {
    slug,
    name: club.name,
    ...clubProfile(club, info),
    california: club.california,
    curated: club.curated,
    site: info ? { name: info.name, href: info.href } : null,
    siblings: info ? siblingClubs(m, club) : [],
    meta: [plural(club.teamIds.length, 'team'), listWords(divisions)],
    teams: club.teamIds.map((id) => {
      const team = m.teamById.get(id)!;
      return {
        card: cardOf(m, id),
        anchor: `team-${team.slug}`,
        games: teamGames(m, id),
        pool: poolTable(m, team.poolId, club.teamIds),
        path: placementPath(m, id),
      };
    }),
    slugs: club.teamIds.map((id) => m.teamById.get(id)!.slug),
    schedule,
    games: games.length,
    finals: games.filter((g) => g.status === 'final').length,
  };
}
