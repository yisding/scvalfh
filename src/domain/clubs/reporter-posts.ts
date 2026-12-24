/**
 * The one social-media page a roster put together here may cite: a named reporter's own post about a game (owner
 * decision, 2026-12-22: "John Devine is a journalist. Let's add an exception").
 *
 * Social media is otherwise never a source on this site (BANNED_HOSTS, src/domain/clubs/clubs-schema.ts). A sports reporter
 * often posts a game's scorers and nothing else publishes them, so such a post may place a player on a team, on a list
 * this site put together (`otherRosters` listed with `assembledHere`, src/store/players/rosters.ts). A game's result in the
 * fixture ledger (src/domain/corrections/), which already cites teams' own accounts, may cite one too (the owner's word the same
 * day, for three of Santa Catalina's). A club tie, a commitment and a club's website keep their own rules. Each reporter
 * is added by name, on the owner's word, and only a post's own address counts, never the account's page.
 */

import { isBannedHost } from './clubs-schema';

export interface Reporter {
  /** The account's X handle, as X writes it; compared without case, as X does. */
  handle: string;
  name: string;
  outlet: string;
}

export const REPORTERS: readonly Reporter[] = [{ handle: 'JohnJDevine', name: 'John Devine', outlet: 'Monterey Herald' }];

/** The reporter whose post `url` is ("https://x.com/JohnJDevine/status/2107679848768688542"), or null for any other page. */
export function reporterPost(url: string): Reporter | null {
  const m = /^https:\/\/(?:www\.)?x\.com\/([A-Za-z0-9_]+)\/status\/\d+$/.exec(url);
  if (!m) return null;
  return REPORTERS.find((r) => r.handle.toLowerCase() === m[1].toLowerCase()) ?? null;
}

/** Whether a list put together here may not cite `url`: social media that is not a named reporter's post. */
export function isRefusedPlacement(url: string): boolean {
  return isBannedHost(url) && reporterPost(url) === null;
}
