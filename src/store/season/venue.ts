/**
 * Where a game is, as a street address: the one answer the game page's WHERE line, every Directions link
 * (the game page, an expanded game row, a team's and the home page's Next card) and the game's JSON-LD
 * `location` share, so no two of them can disagree.
 *
 * MaxPreps gives a game no address in the sweep (`venue.address` is a lazy game-page fetch; 0 of 945 games
 * carry one on 2026-11-03), but the registry knows where every school is (src/catalog/schools/table). In order:
 *
 * 1. `game`: the game's own address, when a source gave one.
 * 2. `final-site`: a league tournament's final at its fixed site (the MCAL final at Tamalpais), the site
 *    school's address: the league says where the final is, whoever MaxPreps lists as home.
 * 3. `venue-school`: a named venue that is a registry school ("Archbishop Mitty High School", from a
 *    school's calendar), that school's address. A named venue that is not a registry school has no
 *    address here: the host's would be the wrong place.
 * 4. None on a neutral site (nobody hosts), and none when the sources disagree about the host
 *    (`provenance.hostConflict`): the page prints that disagreement, and a Directions link to one of the two
 *    schools would settle it.
 * 5. `off-campus`: a game its host plays elsewhere, by the off-campus table (src/domain/off-campus/, from
 *    MaxPreps' location notes and a team's season away from its own gym), at the school the table names. A place
 *    that is no registry school has no address here.
 * 6. `host-school`: otherwise the home team's school, when it is a registry team.
 *
 * 2, 3, 5 and 6 are a school's campus, not necessarily the field: a page that prints one says whose address it is,
 * and for a game of step 5 whose it is or what the place is called (`offCampusPlace`), never the host's.
 * Server-only: step 2 reads the tournament through src/store/season/postseason.
 */

import { getLeague } from '../../catalog/leagues/leagues';
import { schoolAddress } from '../../catalog/schools/schools';
import { resolveTeam } from '../../catalog/teams/resolve-team';
import { getTeamBySlug, teamOfSide } from '../../catalog/teams/teams';
import { offCampusSite } from '../../domain/off-campus/off-campus';
import type { Game, StreetAddress } from '../../model/game';
import type { Team } from '../../model/team';
import { getLeagueTournament } from './postseason';

export interface GameAddress {
  address: StreetAddress;
  source: 'game' | 'final-site' | 'venue-school' | 'off-campus' | 'host-school';
  /** The school whose campus `address` is; null for the game's own address. */
  school: Team | null;
}

/** Where a game its host plays away from its own campus is, as far as anyone says. */
export interface OffCampusPlace {
  /** The registry school it is at. */
  school: Team | null;
  /** The name of a place that is no registry school. Null with `school` null too: all that is known is where it is not. */
  place: string | null;
  /** The citation, one sentence without a final period, where the game's own location note does not say it. */
  source: string | null;
}

/** The league's fixed final site, when `game` is that final (config `finalSite.slug`). */
function fixedFinalSite(game: Game): Team | null {
  if (game.postseason?.kind !== 'mcal-tournament' || !game.postseason.leagueId) return null;
  const league = getLeague(game.postseason.leagueId);
  if (league.postseason.kind !== 'league-tournament') return null;
  const final = getLeagueTournament(league.id).games.find((tg) => tg.round === 'final');
  if (final?.game?.contestId !== game.contestId) return null;
  const site = league.postseason.finalSite;
  return site === null ? null : (getTeamBySlug(site.slug) ?? null);
}

/**
 * The place of a game its host plays off campus (src/domain/off-campus/); null for any other game, and for one whose
 * place is already told: by its own address or venue, as a league final's fixed site, as neutral, or as disputed.
 */
export function offCampusPlace(game: Game): OffCampusPlace | null {
  if (game.venue.address || game.venue.name || game.site === 'neutral' || game.provenance.hostConflict) return null;
  const found = offCampusSite(game);
  if (!found || fixedFinalSite(game)) return null;
  const { at, source } = found;
  if (at === null) return { school: null, place: null, source };
  return typeof at === 'string' ? { school: getTeamBySlug(at) ?? null, place: null, source } : { school: null, place: at.place, source };
}

export function gameAddress(game: Game): GameAddress | null {
  if (game.venue.address) return { address: game.venue.address, source: 'game', school: null };
  const site = fixedFinalSite(game);
  if (site) return { address: schoolAddress(site.slug), source: 'final-site', school: site };
  if (game.venue.name) {
    const venue = resolveTeam(game.venue.name);
    return venue ? { address: schoolAddress(venue.slug), source: 'venue-school', school: venue } : null;
  }
  if (game.site === 'neutral' || game.provenance.hostConflict) return null;
  const elsewhere = offCampusPlace(game);
  if (elsewhere) {
    const { school } = elsewhere;
    return school ? { address: schoolAddress(school.slug), source: 'off-campus', school } : null;
  }
  const host = teamOfSide(game.home);
  return host ? { address: schoolAddress(host.slug), source: 'host-school', school: host } : null;
}
