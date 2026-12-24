/**
 * The schema.org JSON-LD the pages carry (rendered by src/site/metadata/JsonLd.tsx): a `WebSite` on
 * `/`, a `SportsTeam` on each team page and a `SportsEvent` on each game page. Nothing here renders.
 * Server-only: it reads the site constants and the league config.
 *
 * Every property is something the page itself shows, because Google's structured-data guidelines
 * require markup to describe the visible content, and this site's copy rules (scripts/checks/assert-copy.ts,
 * DESIGN §22.5) apply to it as much as to the prose. So:
 *
 * - No score property. schema.org has none for a SportsEvent, and an invented `homeScore` would be
 *   noise; the score is already in the event's `name` (gameTitle) and `description`.
 * - `location` is only what the DETAILS card prints (src/site/features/game/GameDetails.tsx): the venue's name when the
 *   school's calendar gave one, a league final's fixed site, the place of a game its host plays off campus, or the host
 *   school, each with src/store/season/venue.ts `gameAddress`'s street address (a school's campus from
 *   src/catalog/schools/table) when there is one, else the host's city where the game is at the host's; nothing on a
 *   neutral site, whose venue is not published. `venue.text` is MaxPreps' NOTE field ("Senior Night"), never a place as
 *   it stands.
 * - `eventStatus` is never EventCancelled: the data has no cancelled state (a deleted MaxPreps row is
 *   dropped, src/model/game.ts GameStatus). A game the official schedule has on another day is
 *   EventRescheduled with that day as `previousStartDate`, the "Moved —" line the page prints.
 * - No roster `athlete` entries: the players are minors, and the visible roster is enough.
 * - A group of independents is not a league (DESIGN §24.9), so its teams carry no `memberOf`.
 *
 * Rich results are not the aim (there is no SportsTeam result, and the street address is the
 * school's campus, which may not be the field). The point is entity understanding: which school,
 * which league, which sport, which day.
 *
 * `metadataBase` does not reach inside JSON-LD, so every URL is built absolute from SITE_URL, and a
 * team's `@id` is the same IRI on its own page and in every game that names it.
 */

import type { LeagueConfig } from '../../catalog/leagues/config/shape';
import { isIndependentLeague } from '../../catalog/leagues/leagues';
import { SPORT, SPORT_SEASON } from '../../catalog/sports/current';
import type { Team } from '../../model/team';
import { SITE_DESCRIPTION, SITE_NAME, SITE_SHORT_NAME, SITE_URL, SITE_WORDMARK } from './site';

/** A JSON-LD node: plain JSON, nothing a `JSON.stringify` would drop. */
export type JsonLdNode = { [key: string]: JsonLdValue };

type JsonLdValue = string | number | boolean | JsonLdNode | JsonLdValue[];

export const CONTEXT = 'https://schema.org';

export const SPORT_NAME = SPORT.schemaOrgSport;

/** Every team the site covers is of one program (SEASON_LABEL): a girls varsity team, today. */
export const GENDER = SPORT_SEASON.gender === 'girls' ? 'https://schema.org/Female' : 'https://schema.org/Male';

export const absolute = (path: string) => `${SITE_URL}${path}`;

/** The `@id` of a team, shared by its page and every game that names it. */
export function teamNodeId(slug: string): string {
  return absolute(`/teams/${slug}#team`);
}

/**
 * `/`: the site's name, which feeds the site name a search result shows. No SearchAction: Google retired the sitelinks
 * search box.
 */
export function websiteJsonLd(): JsonLdNode {
  return {
    '@context': CONTEXT,
    '@type': 'WebSite',
    '@id': absolute('/#website'),
    name: SITE_NAME,
    alternateName: [SITE_WORDMARK, SITE_SHORT_NAME],
    url: absolute('/'),
    description: SITE_DESCRIPTION,
    inLanguage: 'en-US',
  };
}

/** The league as an organization, for a team's `memberOf`; null for a group of independents. */
function leagueNode(league: LeagueConfig): JsonLdNode | null {
  if (isIndependentLeague(league.id)) return null;
  return {
    '@type': 'SportsOrganization',
    name: league.name,
    alternateName: league.shortName,
    // The league's own site, which the footer links on every page (src/site/shell/Attribution.tsx).
    url: league.officialUrl,
    sport: SPORT_NAME,
  };
}

/** A US city in California, the only state the site covers. */
export function cityAddress(city: string): JsonLdNode {
  return { '@type': 'PostalAddress', addressLocality: city, addressRegion: 'CA', addressCountry: 'US' };
}

/** `/teams/[slug]`: the team, its city, its league and its MaxPreps page (the page's Elsewhere row links it). */
export function teamJsonLd(team: Team, league: LeagueConfig): JsonLdNode {
  const memberOf = leagueNode(league);
  const sameAs = team.external.maxprepsTeamUrl;
  // "Los Altos Eagles" and "Mitty": the names the identity card and the rows use besides `name`.
  const alternateName = [...new Set([`${team.name} ${team.mascot}`, team.shortName])].filter((n) => n !== team.name);
  return {
    '@context': CONTEXT,
    '@type': 'SportsTeam',
    '@id': teamNodeId(team.slug),
    name: team.name,
    ...(alternateName.length > 0 ? { alternateName } : {}),
    url: absolute(`/teams/${team.slug}`),
    sport: SPORT_NAME,
    gender: GENDER,
    location: { '@type': 'Place', address: cityAddress(team.city) },
    ...(memberOf ? { memberOf } : {}),
    ...(sameAs ? { sameAs: [sameAs] } : {}),
  };
}
