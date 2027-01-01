/**
 * Where a game its host plays away from its own campus is, by the off-campus table (./shape.ts): the lookup, and the
 * table checked against the games. Which address a page prints is src/store/season/venue.ts'.
 */

import { bySport } from '../../catalog/sports/current';
import { SEASON_YEAR } from '../../catalog/sports/current-season';
import type { Game } from '../../model/game';
import { BASKETBALL_OFF_CAMPUS } from './basketball';
import { FIELD_HOCKEY_OFF_CAMPUS } from './field-hockey';
import type { OffCampusSite, OffCampusTable } from './shape';
import { SOCCER_OFF_CAMPUS } from './soccer';
import { VOLLEYBALL_OFF_CAMPUS } from './volleyball';

const EMPTY: OffCampusTable = { notes: {}, seasons: {}, games: {}, mistakenNotes: {} };

/** This build's sport's table (src/catalog/sports/current.ts). */
export const OFF_CAMPUS: OffCampusTable = bySport<OffCampusTable>({
  'field-hockey': FIELD_HOCKEY_OFF_CAMPUS,
  soccer: SOCCER_OFF_CAMPUS,
  basketball: BASKETBALL_OFF_CAMPUS,
  volleyball: VOLLEYBALL_OFF_CAMPUS,
  'val-soccer': EMPTY,
});

type Hosted = Pick<Game, 'contestId'> & { home: Pick<Game['home'], 'slug'>; venue: Pick<Game['venue'], 'text'> };

/** A location note as the table's keys are written: lower case, single spaces, straight apostrophes. */
export function noteKey(note: string): string {
  return note.trim().toLowerCase().replace(/\s+/g, ' ').replace(/[‘’]/g, "'");
}

/** A note that names a place, whichever it is: "@ Gunn HS", "at Los Altos", "Kezar Pavilion". */
const NAMES_A_PLACE = /^(@|at )|\b(hs|school|university|college|gym|pavilion|park|complex|center|fields?|stadium|playground)\b/;

/**
 * Where the table has a game, and, for one placed by a citation and not by the note the page prints, the citation; null
 * for a game the table does not place. A game of its own comes first, then its note, then its host's season, which
 * gives no place to a game whose note names one the table does not know. A note read as the host's own campus leaves
 * the game there.
 */
export function offCampusSite(
  game: Hosted,
  table: OffCampusTable = OFF_CAMPUS,
  season: string = SEASON_YEAR,
): { at: OffCampusSite; source: string | null } | null {
  const single = table.games[game.contestId];
  if (single) return { at: single.at, source: single.source };
  const host = game.home.slug;
  if (host === null) return null;
  const note = noteKey(game.venue.text ?? '');
  const noted = table.notes[host]?.[note];
  if (noted === host) return null;
  if (noted !== undefined) return { at: noted, source: null };
  const home = table.seasons[host];
  if (!home || home.season !== season) return null;
  return NAMES_A_PLACE.test(note) ? { at: null, source: null } : { at: home.at, source: home.source };
}

/** The citation a page prints in place of a location note that names the wrong school; null for every other note. */
export function mistakenNote(game: Hosted, table: OffCampusTable = OFF_CAMPUS): string | null {
  const entry = table.mistakenNotes[game.contestId];
  return entry && noteKey(game.venue.text ?? '') === entry.note && game.home.slug === entry.host ? entry.source : null;
}

/** Words in the names of many schools: two that share one are not the same school by it. */
const COMMON_WORDS = new Set(['the', 'san', 'santa', 'saint', 'los', 'high', 'school', 'college', 'prep']);
const tellingWords = (text: string) => (noteKey(text).match(/[a-z]{3,}/g) ?? []).filter((word) => !COMMON_WORDS.has(word));

/**
 * The notes for a person to read into the table: each names a place and has no word of its host's name, and the table
 * says nothing of it, so the page shows the host's campus. A tournament's name is not among them, though its games can be
 * at another school: no rule tells it from a theme night's.
 */
export function unreadNotes(
  games: ReadonlyArray<Hosted & Pick<Game, 'site' | 'dateKey'> & { home: Pick<Game['home'], 'name'> }>,
  table: OffCampusTable = OFF_CAMPUS,
): string[] {
  const dates = new Map<string, string[]>();
  for (const g of games) {
    const host = g.home.slug;
    const note = noteKey(g.venue.text ?? '');
    if (host === null || g.site === 'neutral' || !NAMES_A_PLACE.test(note)) continue;
    if (table.games[g.contestId] || table.notes[host]?.[note] !== undefined || mistakenNote(g, table) !== null) continue;
    const hosts = new Set(tellingWords(`${host} ${g.home.name}`));
    if (tellingWords(note).some((word) => hosts.has(word))) continue;
    const key = `${host}: "${note}"`;
    dates.set(key, [...(dates.get(key) ?? []), g.dateKey]);
  }
  return [...dates].map(([key, on]) => `${key} (${on.sort().join(', ')})`).sort();
}

/**
 * The entries no game answers to: a note MaxPreps no longer has, a contest that is gone or has another host or note, a
 * season that is over. A neutral game answers to none: its page says so and prints no school. `games` is every level's. Not a failure (a refresh makes them): `pnpm off-campus` prints them.
 */
export function offCampusProblems(
  games: ReadonlyArray<Hosted & Pick<Game, 'site'>>,
  table: OffCampusTable = OFF_CAMPUS,
  season: string = SEASON_YEAR,
): string[] {
  const hosted = games.filter((g) => g.site !== 'neutral');
  const noted = new Set(hosted.map((g) => `${g.home.slug}|${noteKey(g.venue.text ?? '')}`));
  const byId = new Map(hosted.map((g) => [g.contestId, g]));
  const problems: string[] = [];
  for (const [host, notes] of Object.entries(table.notes)) {
    for (const note of Object.keys(notes)) if (!noted.has(`${host}|${note}`)) problems.push(`notes: no ${host} home game has the note "${note}"`);
  }
  for (const [host, entry] of Object.entries(table.seasons)) if (entry.season !== season) problems.push(`seasons: ${host} is for ${entry.season}, not ${season}`);
  for (const id of Object.keys(table.games)) if (!byId.has(id)) problems.push(`games: no game ${id}`);
  for (const id of Object.keys(table.mistakenNotes)) {
    const g = byId.get(id);
    if (!g || mistakenNote(g, table) === null) problems.push(`mistakenNotes: ${g ? `${id} has another host or note` : `no game ${id}`}`);
  }
  return problems;
}
