/**
 * Builds an event's model (event-model.ts): from any file and clubs, or once per tournament from the committed ones.
 */
import type {
  FestivalDivision,
  FestivalFile,
  FestivalGame,
  FestivalPool,
} from '../../../../../domain/tournaments/event-file-schema';
import type { FestivalEventInfo } from '../../../../../domain/tournaments/live-events';
import { FESTIVAL_EVENTS } from '../../../../../domain/tournaments/live-events';
import type { FestivalClub } from '../../../../../domain/tournaments/event-clubs';
import type { FestivalKey } from '../../../../../domain/tournaments/event-keys';
import { isOver } from '../../../../../domain/tournaments/event-slots';
import { tournamentDataDay } from '../../../../../store/tournaments/data-day';
import {
  festivalClubOfTeam,
  festivalClubs,
  festivalInfo,
  getFestival,
} from '../../../../../store/tournaments/live-event-files';
import type { EventModel } from './event-model';
import { push } from './push';
import { playingTeamIds } from './sides';

export interface ResolvedClubsInput {
  clubs: readonly FestivalClub[];
  clubOfTeam: ReadonlyMap<string, string>;
}

export function buildEventModel(
  file: FestivalFile,
  clubs: ResolvedClubsInput,
  event: FestivalEventInfo = FESTIVAL_EVENTS.festival,
  day: string = file.tournament.startDate,
): EventModel {
  const divisionOfPool = new Map<string, FestivalDivision>();
  const poolById = new Map<string, FestivalPool>();
  for (const d of file.divisions) {
    for (const p of d.pools) {
      poolById.set(p.id, p);
      divisionOfPool.set(p.id, d);
    }
  }
  const gamesOfTeam = new Map<string, FestivalGame[]>();
  const gamesOfPool = new Map<string, FestivalGame[]>();
  const placementOfDivision = new Map<number, FestivalGame[]>();
  for (const g of file.games) {
    if (g.kind === 'pool' && g.poolId) push(gamesOfPool, g.poolId, g);
    if (g.kind === 'placement') push(placementOfDivision, g.divisionKey, g);
  }
  const m: EventModel = {
    event,
    base: event.base,
    file,
    over: isOver(file, day),
    divisionByKey: new Map(file.divisions.map((d) => [d.key, d])),
    divisionBySlug: new Map(file.divisions.map((d) => [d.slug, d])),
    poolById,
    divisionOfPool,
    teamById: new Map(file.teams.map((t) => [t.id, t])),
    teamBySlug: new Map(file.teams.map((t) => [t.slug, t])),
    fieldById: new Map(file.fields.map((f) => [f.id, f])),
    gamesOfTeam,
    gamesOfPool,
    placementOfDivision,
    placementByNumber: new Map(file.games.filter((g) => g.kind === 'placement').map((g) => [`${g.divisionKey}/${g.number}`, g])),
    clubs: clubs.clubs,
    clubBySlug: new Map(clubs.clubs.map((c) => [c.slug, c])),
    clubOfTeam: clubs.clubOfTeam,
  };
  // A second pass, once the pools' games are indexed: a placement side resolves from its source pool (sideAt), so
  // a game is listed under the team that plays it, named by TourneyMachine or settled by a final pool table.
  for (const g of file.games) {
    for (const id of new Set(playingTeamIds(m, g))) push(gamesOfTeam, id, g);
  }
  return m;
}

const committed = new Map<FestivalKey, EventModel>();

/** The model of a tournament's committed files (an event's, or one NITQ site's), built once per tournament. */
export function eventModel(key: FestivalKey): EventModel {
  let m = committed.get(key);
  if (!m) {
    m = buildEventModel(getFestival(key), { clubs: festivalClubs(key), clubOfTeam: festivalClubOfTeam(key) }, festivalInfo(key), tournamentDataDay());
    committed.set(key, m);
  }
  return m;
}
