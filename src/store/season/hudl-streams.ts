/**
 * data/<sport>/hudl-streams.json — the Hudl TV broadcast of a game, where a covered school streams it on Hudl's fan
 * site (fan.hudl.com), keyed by the game's contest id. Game pages, a team's Next card, the home page's next-game card
 * and the bracket cells link it beside the NFHS Network stream MaxPreps carries.
 *
 * MaxPreps' schedule rows carry the NFHS Network stream and GoFan tickets but never a Hudl broadcast, so the link
 * comes from Hudl: each covered school's fan.hudl.com page lists its past livestreams and its schedule, and a
 * scheduled event that Hudl will stream carries `broadcastStatus: "Upcoming"`. Each broadcast was matched to a
 * game on the sport, the varsity level, the Pacific date and the opponent (the file's `notes` say how). One
 * link per game: the home school's broadcast where both schools stream it.
 *
 * `url` is the broadcast's watch page (`…/watch?b=<base64 "Broadcast<id>">`); the same page carries the live
 * stream and, after the game, the replay. Hudl sells some broadcasts (pay-per-view or a Hudl TV pass, `access`
 * 'paid'); the link is the same either way.
 *
 * Research, written by a script run by hand (`builtBy`); the twice-daily data job does not rewrite it. A game
 * with no record had no Hudl broadcast on a covered school's page when the file was captured; that is not a
 * claim that none exists (a school outside the site, or one added later, may stream it).
 *
 * Applied where the site reads the snapshot (src/store/season/snapshot.ts), not stored in it, so the stored snapshot stays what
 * MaxPreps said and a data refresh keeps the links. A record whose game has left the snapshot is ignored.
 *
 * Checked once at module scope (src/domain/links/hudl-streams.ts), so a bad file fails at import.
 */

import type { HudlStreamsFile } from '../../domain/links/hudl-streams';
import { loadHudlStreams } from '../../domain/links/hudl-streams';
import { bundledHudlStreams } from '../bundled/hudl-streams';

const FILE: HudlStreamsFile = loadHudlStreams(bundledHudlStreams);

export function getHudlStreamsFile(): HudlStreamsFile {
  return FILE;
}
