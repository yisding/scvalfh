/**
 * TourneyMachine's addresses: the tournament feed (JSON), the short answer that changes whenever it does, and the
 * public results pages of a tournament and of a division.
 */

import { FESTIVAL_EVENTS } from '../../../domain/tournaments/live-events';

/**
 * The 2026 National Hockey Festival: TourneyMachine's tournament id and USA Field Hockey's event page. Every event's
 * are in src/domain/tournaments/live-events.ts (Shooting Star Thanksgiving's too); these name the festival's, the default.
 */
export const FESTIVAL_TOURNAMENT_ID = FESTIVAL_EVENTS.festival.tournamentId;

export const FESTIVAL_INFO_URL = FESTIVAL_EVENTS.festival.infoUrl;

const TM = 'https://tourneymachine.com';

/** The whole tournament as JSON (~275 KB; served from Cloudflare's cache, max-age 30). */
export function tournamentResultsUrl(id: string): string {
  return `${TM}/Public/Service/JSON/TournamentResults.aspx?IDTournament=${encodeURIComponent(id)}&nofile=true`;
}

/** A ~30-byte JSON string that changes whenever the tournament does: TourneyMachine's own web app polls it. */
export function lastUpdatedUrl(id: string): string {
  return `${TM}/Public/Service/JSON/TournamentResultsLastUpdated.aspx?IDTournament=${encodeURIComponent(id)}`;
}

/** The tournament's public results page. */
export function tmTournamentPageUrl(id: string): string {
  return `${TM}/Public/Results/Tournament.aspx?IDTournament=${encodeURIComponent(id)}`;
}

/** A division's public page: its champion, pool tables and every game. */
export function tmDivisionPageUrl(id: string, divisionId: string): string {
  return `${TM}/Public/Results/Division.aspx?IDTournament=${encodeURIComponent(id)}&IDDivision=${encodeURIComponent(divisionId)}`;
}
