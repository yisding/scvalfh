/**
 * The shape of the corrections ledger: this site's own record of a game its sources have wrong, and where each source
 * has it. One `CanonicalFixture` per game states its day, host and visitor, and `sources` names the row of each source
 * that is that game. The sources are merged into the fixture (./ledger.ts), never the other way round, and a fact is
 * never stated twice. A game with no fixture is published as the sources have it.
 *
 * The words, which mean other things elsewhere in this repo:
 *  - ledger: this one, kept by hand. ./{basketball,field-hockey,soccer,volleyball}.ts hold its entries and the site
 *    cites it. What a refresh records about itself is a run ledger (src/ingest/pipeline/run-ledger.ts).
 *  - fixture: here, an entry of this ledger. A league fixture (`OfficialFixture`) is a game on a league's own schedule,
 *    and a claims fixture (src/ingest/claims/types.ts) is any game a run has a claim about.
 *  - claim: what one source says of a game, in the pipeline only. Each entry here is read as the editor's claim
 *    (src/ingest/claims/editor.ts).
 */

import type { AddedGame, ResultCorrection } from '../../model/game';
import type { ContestId, TeamSlug } from '../../model/ids';

/** A citation: the source and what it says, one sentence without a final period, and its page where it has one. */
export interface FixtureCitation {
  source: string;
  url: string | null;
}

/**
 * What the citing source says of a game no feed lists (src/model/game.ts AddedGame, without the day, the sides and
 * the league fixture, which are the fixture's own).
 */
export type FixtureListing = Omit<AddedGame, 'dateKey' | 'home' | 'away' | 'official'>;

export interface CanonicalFixture {
  /** The day the game was played (YYYY-MM-DD), as this site records it. */
  dateKey: string;
  /**
   * The school that hosted, by slug; at a neutral site, the side the sources list first. With `host` or `neutral`, one
   * of the two sides may be a school outside the registry, by the name the game's slug gives it.
   */
  home: TeamSlug;
  away: TeamSlug;
  /** Where each source has this game. At least one of `maxpreps`, `official` or the fixture's `listing`. */
  sources: {
    /**
     * The MaxPreps contest that is this game. It supplies everything the fixture does not state (the start time, the
     * score, the links); where it disagrees with a fact the fixture cites (`date`, `host`, `result`), the fixture's is
     * published and MaxPreps' version is kept in the game's provenance, which the game page prints.
     */
    maxpreps?: ContestId;
    /**
     * Other MaxPreps contests that are this same game (a second row, a stale earlier date): each is dropped, with why,
     * while MaxPreps lists the contest above.
     */
    maxprepsDuplicates?: Readonly<Record<ContestId, string>>;
    /**
     * The league fixture (`division:date:away@home`) that is this game, where it was played on another day, and
     * maybe at the other school, than the league's document says, and MaxPreps has no contest for it. With a
     * `listing`, the league fixture the listed game is, on the league's day or another. The league's schedule,
     * si.com's score for it and the JV game that goes with it are looked for on this fixture's day and at its host.
     */
    official?: string;
  };
  /**
   * Cited where `dateKey` is not the day the linked source gives, or where its start time is wrong. `time` ('HH:MM',
   * Pacific) is the start `source` gives or shows; with none, no time is invented and the game reads "time TBA".
   * `source` names the source, what it says, and what MaxPreps says. `from` ('YYYY-MM-DDTHH:MM', Pacific) is the start
   * MaxPreps had when the entry was written: with it, the entry holds only while MaxPreps still has that start, so a
   * game MaxPreps moves again is shown where MaxPreps has it. A game still to be played needs one.
   */
  date?: { source: string; time?: string; from?: string };
  /** Cited where `home` is the school MaxPreps lists as the visitor, or where MaxPreps has the game at a neutral site. */
  host?: FixtureCitation;
  /**
   * Cited where the game was played at neither school though MaxPreps lists a host (a tournament game at a third
   * school's field): the game is published at a neutral site, `home` the side MaxPreps lists as host. Never with
   * `host`.
   */
  neutral?: FixtureCitation;
  /**
   * The result as a better source than the feed records it: the goals in play, the overtime periods, the tiebreak
   * tally; the team that forfeited; or, with `goals` null, the winner alone. Where MaxPreps has another result, it is
   * kept on the game.
   */
  result?: ResultCorrection;
  /**
   * The citing source's account of a game no feed lists (start, site, result): the game is on the schedule from it
   * until a feed lists the pair on that day. Never with `sources.maxpreps`.
   */
  listing?: FixtureListing;
}

export interface FixtureLedger {
  /** In the order they were recorded; a contest, a league fixture and a (day, pair) each appear in at most one. */
  fixtures: readonly CanonicalFixture[];
  /**
   * MaxPreps contests that are no game at all (a scrimmage, a row for a game never played), with why: dropped, and
   * never a fixture.
   */
  rejected: Readonly<Record<ContestId, string>>;
  /**
   * MaxPreps contests that hold a place for a game, with why: against one of its stand-ins for a team it is not told
   * (src/domain/games/cross-level.ts), where a listing above has the game or nothing says which it is. Dropped only
   * while a side is a stand-in; once MaxPreps names both schools the row is the game, and a listing gives way to it.
   */
  standIns?: Readonly<Record<ContestId, string>>;
}
