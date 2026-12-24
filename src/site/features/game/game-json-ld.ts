import { dateTimeAttr } from '../../words/game-when';
import { gameAddress, offCampusPlace } from '../../../store/season/venue';
import {
  CONTEXT,
  GENDER,
  type JsonLdNode,
  SPORT_NAME,
  absolute,
  cityAddress,
  teamNodeId,
} from '../../metadata/structured-data';
import type { GameModel } from './game-view';
import { gameDescription, gameTitle } from './game-sentences';

/** One side of a game: a registry team by its `@id` and page, anyone else by name only (DESIGN §8). */
function sideNode(side: GameModel['home']): JsonLdNode {
  return side.team
    ? {
        '@type': 'SportsTeam',
        '@id': teamNodeId(side.team.slug),
        name: side.name,
        url: absolute(`/teams/${side.team.slug}`),
        sport: SPORT_NAME,
        gender: GENDER,
      }
    : { '@type': 'SportsTeam', name: side.name, sport: SPORT_NAME, gender: GENDER };
}

/**
 * Where the game is, exactly as the DETAILS card says it (see the header); null on a neutral site, and for a game its
 * host plays off campus where nobody says.
 */
function locationNode(model: GameModel): JsonLdNode | null {
  const { game, home } = model;
  const where = gameAddress(game);
  const address = where?.address;
  const street: JsonLdNode | null = address
    ? {
        '@type': 'PostalAddress',
        streetAddress: address.street,
        addressLocality: address.city,
        addressRegion: address.region,
        postalCode: address.postalCode,
        addressCountry: 'US',
      }
    : null;
  if (game.venue.name) return { '@type': 'Place', name: game.venue.name, ...(street ? { address: street } : {}) };
  if (where?.source === 'final-site' && where.school && where.school.slug !== home.team?.slug) {
    return { '@type': 'Place', name: where.school.name, ...(street ? { address: street } : {}) };
  }
  if (game.site === 'neutral') return null;
  const elsewhere = offCampusPlace(game);
  if (elsewhere) {
    const name = elsewhere.school?.name ?? elsewhere.place;
    return name === null ? null : { '@type': 'Place', name, ...(street ? { address: street } : {}) };
  }
  const city = home.team ? cityAddress(home.team.city) : null;
  const place = street ?? city;
  return { '@type': 'Place', name: home.name, ...(place ? { address: place } : {}) };
}

/** `/game/[id]`: the contest, its two sides, when and where, and whether it moved. */
export function gameJsonLd(model: GameModel): JsonLdNode {
  const { game } = model;
  const movedFrom =
    game.official && game.official.scheduledDate !== game.dateKey ? game.official.scheduledDate : null;
  const eventStatus =
    game.status === 'postponed'
      ? 'https://schema.org/EventPostponed'
      : movedFrom
        ? 'https://schema.org/EventRescheduled'
        : 'https://schema.org/EventScheduled';
  const location = locationNode(model);
  return {
    '@context': CONTEXT,
    '@type': 'SportsEvent',
    name: gameTitle(model),
    description: gameDescription(model),
    url: absolute(model.canonical),
    sport: SPORT_NAME,
    // The <time datetime> the page prints: the UTC instant, or the date alone when the time is TBA.
    // A game whose date is TBA has no start to state.
    ...(game.isDateTba ? {} : { startDate: dateTimeAttr(game) }),
    eventStatus,
    ...(movedFrom ? { previousStartDate: movedFrom } : {}),
    eventAttendanceMode: 'https://schema.org/OfflineEventAttendanceMode',
    homeTeam: sideNode(model.home),
    awayTeam: sideNode(model.away),
    ...(location ? { location } : {}),
  };
}
