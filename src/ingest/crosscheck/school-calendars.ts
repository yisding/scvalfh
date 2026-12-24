/**
 * What the two schools' calendars (src/ingest/sources/vnn-ics.ts) add to a published game: a venue name where it has
 * none, and a start time confirmed. A time is never rewritten: one that differs, or that MaxPreps leaves to be
 * announced, is only a warning, since filling it would put an unsourced time in the field every page prints. A calendar
 * that could not be read keeps what it gave last time. Held by tests/ingest/crosscheck/school-calendars.test.ts.
 */

import { sideJoinKey, unorderedPairKey } from '../../catalog/teams/team-keys';
import type { Game, StreetAddress } from '../../model/game';
import type { TeamSlug } from '../../model/ids';
import type { VnnEvent } from '../sources/vnn-ics';

/** What a school calendar adds to one game: the venue name MaxPreps lacks, and/or a confirmed start time. */
export interface VnnDecision {
  venueName?: string;
  timeConfirmed?: true;
}

export interface VnnDecisions {
  /** By contest id; a game the calendars add nothing to has no entry and is left as it is. */
  decisions: Map<string, VnnDecision>;
  venuesAdded: number;
  timesConfirmed: number;
  unmatched: number;
  warnings: string[];
}

/** One decision applied to the game it is for; the start time is only ever confirmed, never rewritten. */
export function applyVnnDecision(game: Game, decision: VnnDecision): Game {
  return {
    ...game,
    ...(decision.timeConfirmed ? { timeConfirmed: true } : {}),
    ...(decision.venueName !== undefined ? { venue: { ...game.venue, name: decision.venueName } } : {}),
  };
}

/**
 * Decide which games gain `venue.name` and `timeConfirmed`, and what the calendars and MaxPreps disagree on.
 *
 * Varsity only (the snapshot is a varsity season). The start time is CONFIRMED, never rewritten:
 * `dateLocal` stays MaxPreps'. When MaxPreps says the time is TBA the calendar's time is reported as
 * a warning rather than written in, because filling it would put an unsourced timestamp in the field
 * the whole site formats from.
 */
export function decideVnn(games: readonly Game[], events: readonly VnnEvent[]): VnnDecisions {
  const warnings: string[] = [];
  const byKey = new Map<string, VnnEvent>();
  for (const e of events) {
    if (e.level !== 'Varsity') continue;
    if (!e.opponentSlug) {
      // A non-SCVAL opponent is still matchable by name, through the same normalization.
      byKey.set(`${e.dateKey}|${unorderedPairKey(e.schoolSlug, sideJoinKey({ slug: null, name: e.opponentName }))}`, e);
      continue;
    }
    byKey.set(`${e.dateKey}|${unorderedPairKey(e.schoolSlug, e.opponentSlug)}`, e);
  }

  let venuesAdded = 0;
  let timesConfirmed = 0;
  const matched = new Set<string>();
  const decisions = new Map<string, VnnDecision>();

  for (const game of games) {
    const key = `${game.dateKey}|${unorderedPairKey(sideJoinKey(game.home), sideJoinKey(game.away))}`;
    const event = byKey.get(key);
    if (!event) continue;
    matched.add(key);

    const wantVenue = !game.venue.name && !!event.venue;
    const icsTime = event.startLocal.slice(11, 16);
    const mpTime = game.dateLocal.slice(11, 16);
    const timeAgrees = !game.isTimeTba && icsTime === mpTime;
    if (game.isTimeTba) {
      warnings.push(
        `${game.contestId} (${game.dateKey} ${game.away.name} at ${game.home.name}): ` +
          `MaxPreps time is TBA; ${event.schoolSlug}'s calendar says ${icsTime} PT`,
      );
    } else if (!timeAgrees) {
      warnings.push(
        `${game.contestId} (${game.dateKey}): MaxPreps ${mpTime} PT, ` +
          `${event.schoolSlug}'s calendar ${icsTime} PT`,
      );
    }
    if (!wantVenue && !timeAgrees) continue;
    if (wantVenue) venuesAdded += 1;
    if (timeAgrees) timesConfirmed += 1;
    decisions.set(game.contestId, {
      ...(wantVenue ? { venueName: event.venue as string } : {}),
      ...(timeAgrees ? { timeConfirmed: true as const } : {}),
    });
  }

  const varsity = events.filter((e) => e.level === 'Varsity').length;
  return { decisions, venuesAdded, timesConfirmed, unmatched: Math.max(0, varsity - matched.size), warnings };
}

/** What a game showed from the school calendars the last time it was published: the per-site carry's input. */
export interface VnnPublished {
  venueName?: string;
  venueAddress?: StreetAddress;
  timeConfirmed?: true;
}

/** The venue name, its address and the confirmed start time a published game shows; undefined when it shows none. */
export function vnnPublishedOf(game: Pick<Game, 'venue' | 'timeConfirmed'>): VnnPublished | undefined {
  const out: VnnPublished = {
    ...(game.venue.name ? { venueName: game.venue.name, ...(game.venue.address ? { venueAddress: game.venue.address } : {}) } : {}),
    ...(game.timeConfirmed ? { timeConfirmed: true as const } : {}),
  };
  return Object.keys(out).length > 0 ? out : undefined;
}

/**
 * What the per-site carry puts back on each game, by contest id: the holes `publishedOf` can fill (a venue name with
 * its address, a confirmed start time) on a game of a school in `missing`. A game with nothing to fill has no entry.
 */
export function decideVnnCarry(
  missing: readonly TeamSlug[],
  games: readonly Game[],
  publishedOf: (contestId: string) => VnnPublished | undefined,
): Map<string, VnnPublished> {
  const wanted = new Set<string>(missing);
  const out = new Map<string, VnnPublished>();
  if (wanted.size === 0) return out;
  for (const game of games) {
    const touches =
      (game.home.slug !== null && wanted.has(game.home.slug)) ||
      (game.away.slug !== null && wanted.has(game.away.slug));
    if (!touches) continue;
    const prev = publishedOf(game.contestId);
    if (!prev) continue;
    const fill: VnnPublished = {
      ...(prev.venueName && !game.venue.name ? { venueName: prev.venueName, ...(prev.venueAddress ? { venueAddress: prev.venueAddress } : {}) } : {}),
      ...(prev.timeConfirmed && !game.timeConfirmed ? { timeConfirmed: true as const } : {}),
    };
    if (Object.keys(fill).length > 0) out.set(game.contestId, fill);
  }
  return out;
}

/** One carry decision applied to its game: the venue name (and its address) and the confirmed start time put back. */
export function applyVnnCarry(game: Game, carried: VnnPublished): Game {
  return {
    ...game,
    ...(carried.venueName
      ? { venue: { ...game.venue, name: carried.venueName, ...(carried.venueAddress ? { address: carried.venueAddress } : {}) } }
      : {}),
    ...(carried.timeConfirmed ? { timeConfirmed: true } : {}),
  };
}

/** What the calendars' stage decided for one game: this run's events, then the per-site carry over them. */
export interface VnnStageDecision {
  events?: VnnDecision;
  carried?: VnnPublished;
}

/** The stage's decision applied to its game: the events' first, then the carry's. */
export function applyVnnStageDecision(game: Game, d: VnnStageDecision | undefined): Game {
  if (!d) return game;
  const withEvents = d.events ? applyVnnDecision(game, d.events) : game;
  return d.carried ? applyVnnCarry(withEvents, d.carried) : withEvents;
}
