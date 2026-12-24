/**
 * How the live tournaments' files and pages are named: one key per tournament that has a file, whichever event it is
 * of.
 */

import type { FestivalEventId } from './live-events';
import type { TournamentEdition } from './editions';

/**
 * What the pages of one tournament are built from: the festival's and Shooting Star's own files, or one National
 * Indoor Tournament Qualifier site of the season, 'nitq/brighton' (DESIGN §49.8), whose pages are /nitq/brighton/….
 * The NITQ itself is no one tournament: its season hub (/nitq) reads every site.
 */
export type NitqSiteKey = `nitq/${string}`;

export type FestivalKey = Exclude<FestivalEventId, 'nitq'> | NitqSiteKey;

/** The key of a site's pages. */
export const nitqSiteKey = (slug: string): NitqSiteKey => `nitq/${slug}`;

/** The family a tournament's pages belong to: its follow list, notice and copy. */
export function festivalEventOf(key: FestivalKey): FestivalEventId {
  return key.startsWith('nitq/') ? 'nitq' : (key as FestivalEventId);
}

/** An edition with the festival family's pages (hub, schedule, clubs, teams, divisions) and its file's key. */
export type LiveEdition = TournamentEdition & { festivalKey: FestivalKey };
