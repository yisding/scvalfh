/**
 * One index over a live event's file and its resolved clubs, and what every page names from it: an event's addresses, a
 * team, a field (DESIGN §35). The same model serves the four live events (src/domain/tournaments/live-events.ts); what
 * differs between them is read from `event`, never from a name.
 *
 * Everything comes from the file passed in and the day the data was read, never from the clock. Words kept from the
 * feed: team, pool and division names, and the placement games' sources.
 */
import type {
  FestivalDivision,
  FestivalField,
  FestivalFile,
  FestivalGame,
  FestivalPool,
  FestivalTeam,
} from '../../../../../domain/tournaments/event-file-schema';
import type { FestivalEventId, FestivalEventInfo } from '../../../../../domain/tournaments/live-events';
import type { FestivalClub } from '../../../../../domain/tournaments/event-clubs';
import { editionAnchor } from '../../../../../domain/tournaments/editions';
import { clubPagePath } from '../../../../../store/tournaments/national-club-directory';

export interface EventModel {
  /** The event (src/domain/tournaments/live-events.ts): its URL base, names and refresh facts. */
  event: FestivalEventInfo;
  /**
   * The event's URL base, its edition's address ('/tournaments/festival/2026'): every href the views build starts with
   * it.
   */
  base: string;
  file: FestivalFile;
  /** No game is to come (event-slots.ts isOver): one with no score has none posted. */
  over: boolean;
  divisionByKey: ReadonlyMap<number, FestivalDivision>;
  divisionBySlug: ReadonlyMap<string, FestivalDivision>;
  poolById: ReadonlyMap<string, FestivalPool>;
  divisionOfPool: ReadonlyMap<string, FestivalDivision>;
  teamById: ReadonlyMap<string, FestivalTeam>;
  teamBySlug: ReadonlyMap<string, FestivalTeam>;
  fieldById: ReadonlyMap<string, FestivalField>;
  /**
   * Every game a team plays, in file order: its pool games, and a placement game once TourneyMachine names it in a
   * side or once a side's source pool has finished with the team alone at that place (`pool-complete`, sideAt).
   * TourneyMachine may leave a side unfilled through Saturday (it was never seen filling one; DESIGN §35.5), and
   * the team's own pages must still carry that game and its result.
   */
  gamesOfTeam: ReadonlyMap<string, readonly FestivalGame[]>;
  /** A pool's own games. */
  gamesOfPool: ReadonlyMap<string, readonly FestivalGame[]>;
  /** A division's placement games, in file order. */
  placementOfDivision: ReadonlyMap<number, readonly FestivalGame[]>;
  /** A placement game by `${divisionKey}/${number}`: what a side's `from` names (FestivalSide.from). */
  placementByNumber: ReadonlyMap<string, FestivalGame>;
  clubs: readonly FestivalClub[];
  clubBySlug: ReadonlyMap<string, FestivalClub>;
  clubOfTeam: ReadonlyMap<string, string>;
}

/** An event's pages, under its base (EventModel.base). */
export const divisionHref = (slug: string, base: string) => `${base}/${slug}`;

export const teamHref = (slug: string, base: string) => `${base}/teams/${slug}`;

/**
 * A club's one page, at this event (DESIGN §74.1, §75.1); null for a club made from a team name, which has none and
 * prints as plain text.
 */
export const clubHref = (club: Pick<FestivalClub, 'page'>, base: string): string | null =>
  club.page === null ? null : `${clubPagePath(club.page)}#${editionAnchor(base)}`;

/** A placement game's anchor on its division page: 'game-b3' (game numbers are unique within a division). */
export const gameAnchor = (number: string) => `game-${number.toLowerCase()}`;

/** A team as every page names it. */
export interface TeamRef {
  /** The event the team plays at: its Follow control writes that event's list. */
  event: FestivalEventId;
  id: string;
  slug: string;
  name: string;
  href: string;
  divisionSlug: string;
  /** The division's page. */
  divisionHref: string;
  /** 'U19', 'U14 Co-Ed'. */
  divisionShort: string;
  poolName: string;
  clubName: string;
  /** Its club's page (clubHref), or null. */
  clubHref: string | null;
}

export function teamRef(m: EventModel, teamId: string): TeamRef {
  const team = m.teamById.get(teamId);
  if (!team) throw new Error(`event-model: no team ${teamId}`);
  const division = m.divisionByKey.get(team.divisionKey)!;
  const clubSlug = m.clubOfTeam.get(team.id)!;
  const club = m.clubBySlug.get(clubSlug)!;
  return {
    event: m.event.id,
    id: team.id,
    slug: team.slug,
    name: team.name,
    href: teamHref(team.slug, m.base),
    divisionSlug: division.slug,
    divisionHref: divisionHref(division.slug, m.base),
    divisionShort: division.short,
    poolName: m.poolById.get(team.poolId)!.name,
    clubName: club.name,
    clubHref: clubHref(club, m.base),
  };
}

/** 'Field 7'; 'Glover Park Field 22' when the event has more than one complex (the field's `site`). */
export function fieldName(m: EventModel, fieldId: string): string {
  const field = m.fieldById.get(fieldId);
  if (!field) return 'Field to be announced';
  return field.site ? `${field.site} ${field.name}` : field.name;
}
