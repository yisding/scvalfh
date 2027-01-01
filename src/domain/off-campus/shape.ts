/**
 * The shape of the off-campus table: the games a school hosts somewhere other than its own campus. No source gives
 * such a game an address, so src/store/season/venue.ts would show the host's campus; this table, kept by hand, says
 * where the game is. The host, the sides and the league stay as the sources have them: a game played at a neutral site
 * or hosted by the other school is the corrections ledger's (src/domain/corrections/).
 */

import type { ContestId, TeamSlug } from '../../model/ids';
import type { FixtureCitation } from '../corrections/shape';

/**
 * Where a game is played: a school of the sport's registry, by slug, whose campus address the game then has; another
 * place, by its name, with no address; or null, where all that is known is that it is not the host's campus (an event
 * at another school, or a note another source contradicts).
 */
export type OffCampusSite = TeamSlug | { place: string } | null;

export interface OffCampusTable {
  /**
   * By host, then by MaxPreps' location note as `noteKey` (./off-campus.ts) writes it: the notes that name another
   * place. A note is free text ("Senior Night", "White Uniforms"), often the host's own campus under another name and
   * now and then the visitor's, so each is read by hand and never resolved by a rule. The host itself is the reading of
   * a note that is its own campus and does not look it. A note that is not here changes nothing: `pnpm off-campus`
   * lists the ones that seem to name another place.
   */
  notes: Readonly<Record<TeamSlug, Readonly<Record<string, OffCampusSite>>>>;
  /**
   * A team that plays its home games of one season at another school, at every level. It holds for that season alone,
   * and for the games whose note names no place: a note in `notes` or a game in `games` says otherwise for its own.
   */
  seasons: Readonly<Record<TeamSlug, FixtureCitation & { season: string; at: TeamSlug }>>;
  /** A single game no note places, or that is not where its host's other games are. */
  games: Readonly<Record<ContestId, FixtureCitation & { at: OffCampusSite }>>;
  /**
   * A game at its host's campus whose location note names the visitor's school. The page prints the citation in the
   * note's place. `host` is the school the citation names and `note` the note, as `notes` keys one: once the sources
   * have another host or another note, the entry does nothing.
   */
  mistakenNotes: Readonly<Record<ContestId, FixtureCitation & { host: TeamSlug; note: string }>>;
}
