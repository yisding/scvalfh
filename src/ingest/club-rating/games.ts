/**
 * The games a national club rating reads (DESIGN §52): every scored game of every division RATED_EVENTS names, as one
 * flat list. For scripts and tests (node:fs); no page imports it.
 *
 * - A game counts only with a score and two teams. A level score is a draw, whatever shoot-out followed (§50, §51.4).
 * - A live file must hold the tournament its entry names, so next year's festival never stands in for this year's.
 * - A game TourneyMachine marks an exhibition counts: it is a played game that only the standings leave out, and an
 *   archived event's pages mark one with no more than a star on a name (§69.2). A league's friendly does not count (§68.3).
 */

import { readFileSync } from 'node:fs';
import path from 'node:path';

import { FestivalFileSchema } from '../../domain/tournaments/event-file-schema';
import {
  PastEditionSchema,
  type PastEdition,
  RANKING_RESULTS_DIR,
} from '../../domain/tournaments/past-results-schema';
import { RATED_EVENTS, seasonOf } from '../../domain/club-rating/rated-events';
import { type GameRole, type RatedEvent, type GameAge } from '../../domain/club-rating/rated-event';

export interface RatedGame {
  event: string;
  /** Its event's role, or its division's kind where that is 7v7 or co-ed (§70). */
  role: GameRole;
  season: string;
  /** Its age group, or `open` (src/domain/club-rating/rated-event.ts GAME_AGES, §68.2). */
  age: GameAge;
  /** YYYY-MM-DD. */
  date: string;
  /** The two teams' names as the source prints them, with the division after a name two squads share (`separateDivisions`). */
  teams: [string, string];
  score: [number, number];
  /** Its division, at an event whose divisions are separate: what `teams` has after a name two squads share. */
  division?: string;
  /** Its event's pools were drawn by strength (RatedEvent.seededPools, §72.2). */
  seeded?: true;
  /** Its event shows no depth (RatedEvent.noDepth, §81.2). */
  noDepth?: true;
  /** Its division's flight, at an event that has them in the game's age group (RatedEvent.topFlights, §81.8). */
  flight?: 'top' | 'lower';
}

export const REPO_ROOT = path.resolve(import.meta.dirname, '..', '..', '..');

function readArchived(root: string, folder: string, ev: RatedEvent): PastEdition {
  const file = path.join(root, folder, `${ev.id}.json`);
  const edition = PastEditionSchema.parse(JSON.parse(readFileSync(file, 'utf8')));
  if (edition.id !== ev.id) throw new Error(`club rating: ${file} holds ${edition.id}`);
  return edition;
}

/** What an event says of its every game. */
const flags = (ev: RatedEvent) => ({ ...(ev.seededPools ? { seeded: true as const } : {}), ...(ev.noDepth ? { noDepth: true as const } : {}) });

/** The flight of an event's division: none where the organizer made no top flight in its age group. */
function flightOf(ev: RatedEvent, division: string): Pick<RatedGame, 'flight'> {
  const tops = ev.topFlights ?? [];
  if (tops.includes(division)) return { flight: 'top' };
  return tops.some((d) => ev.divisions[d] === ev.divisions[division]) ? { flight: 'lower' } : {};
}

const inDivision = (name: string, division: string) => `${name} (${division})`;

/** A team's name as the source prints it, the division readRatedGames put after it taken off. */
export function printedName(game: RatedGame, team: string): string {
  const added = game.division === undefined ? '' : inDivision('', game.division);
  return added !== '' && team.endsWith(added) ? team.slice(0, -added.length) : team;
}

/** An edition's rated games: the scored ones, or, when `scheduled`, those with two teams and no score yet (each read as 0-0). */
function archivedGames(edition: PastEdition, ev: RatedEvent, scheduled = false): RatedGame[] {
  const out: RatedGame[] = [];
  const seen = new Set<string>();
  // The names two squads of one age group share, in an event whose divisions are separate competitions.
  const nameKey = (age: GameAge, name: string) => `${age}|${name.trim().toLowerCase()}`;
  const fielded = new Map<string, number>();
  if (ev.separateDivisions) {
    for (const d of edition.divisions) {
      const age = ev.divisions[d.name];
      if (age) for (const key of new Set(d.teams.map((t) => nameKey(age, t.name)))) fielded.set(key, (fielded.get(key) ?? 0) + 1);
    }
  }
  for (const division of edition.divisions) {
    const age = ev.divisions[division.name];
    if (!age) continue;
    seen.add(division.name);
    const names = new Map(division.teams.map((t) => [t.key, (fielded.get(nameKey(age, t.name)) ?? 1) > 1 ? inDivision(t.name, division.name) : t.name]));
    for (const g of division.games) {
      const [a, b] = g.sides;
      if ((g.score === null) !== scheduled || !a.team || !b.team || g.label === 'Friendly') continue;
      const score = g.score ?? [0, 0];
      const date = g.date ?? edition.start;
      out.push({
        event: ev.id,
        role: ev.kinds?.[division.name] ?? ev.role,
        season: seasonOf(date),
        age,
        date,
        teams: [names.get(a.team)!, names.get(b.team)!],
        score: [score[0], score[1]],
        ...flags(ev),
        ...(ev.separateDivisions ? { division: division.name } : {}),
        ...flightOf(ev, division.name),
      });
    }
  }
  checkDivisions(ev, seen);
  return out;
}

/** As archivedGames, of a file the festival pipeline refreshes. */
function liveGames(root: string, ev: RatedEvent, scheduled = false): RatedGame[] {
  const live = ev.live!;
  const file = FestivalFileSchema.parse(JSON.parse(readFileSync(path.join(root, 'data/field-hockey', live.file), 'utf8')));
  if (file.tournament.id !== live.tournamentId) {
    throw new Error(`club rating: ${live.file} holds tournament ${file.tournament.id}, not ${ev.id}'s ${live.tournamentId}`);
  }
  const rated = new Map<number, { age: GameAge; role: GameRole }>();
  const seen = new Set<string>();
  for (const d of file.divisions) {
    const age = ev.divisions[d.name];
    if (age) {
      rated.set(d.key, { age, role: ev.kinds?.[d.name] ?? ev.role });
      seen.add(d.name);
    }
  }
  checkDivisions(ev, seen);
  const names = new Map(file.teams.map((t) => [t.id, t.name]));
  const out: RatedGame[] = [];
  for (const g of file.games) {
    const division = rated.get(g.divisionKey);
    const [a, b] = g.sides;
    if (!division || !a.teamId || !b.teamId || (scheduled ? g.status !== 'scheduled' : g.status !== 'final' || !g.score)) continue;
    const score = scheduled ? [0, 0] : g.score!;
    const date = g.start.slice(0, 10);
    out.push({
      event: ev.id,
      role: division.role,
      season: seasonOf(date),
      age: division.age,
      date,
      teams: [names.get(a.teamId)!, names.get(b.teamId)!],
      score: [score[0]!, score[1]!],
      ...flags(ev),
    });
  }
  return out;
}

function checkDivisions(ev: RatedEvent, seen: Set<string>): void {
  const missing = Object.keys(ev.divisions).filter((d) => !seen.has(d));
  if (missing.length > 0) throw new Error(`club rating: ${ev.id} has no division ${missing.join(', ')}`);
  const unrated = Object.keys(ev.kinds ?? {}).filter((d) => !(d in ev.divisions));
  if (unrated.length > 0) throw new Error(`club rating: ${ev.id} names a kind for ${unrated.join(', ')}, which it does not rate`);
  const flights = (ev.topFlights ?? []).filter((d) => !(d in ev.divisions));
  if (flights.length > 0) throw new Error(`club rating: ${ev.id} names a top flight ${flights.join(', ')}, which it does not rate`);
}

/** Every rated game, in event-list order. Throws on a missing file, division or tournament. */
export function readRatedGames(root: string = REPO_ROOT, events: readonly RatedEvent[] = RATED_EVENTS): RatedGame[] {
  return events.flatMap((ev) => readEvent(root, ev, false));
}

/** The games of an event's committed file that are still to play, both teams named, each with a score of 0-0 that means nothing. */
export function readScheduledGames(ev: RatedEvent, root: string = REPO_ROOT): RatedGame[] {
  return readEvent(root, ev, true);
}

function readEvent(root: string, ev: RatedEvent, scheduled: boolean): RatedGame[] {
  if (ev.source === 'live') return liveGames(root, ev, scheduled);
  const folder = ev.source === 'archive' ? 'data/field-hockey/past-results' : RANKING_RESULTS_DIR;
  return archivedGames(readArchived(root, folder, ev), ev, scheduled);
}
