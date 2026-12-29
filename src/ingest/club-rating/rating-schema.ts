/**
 * The Zod contract of a national club rating (DESIGN §52): the rating a season's games make
 * (data/field-hockey/club-rating/<season>.json, written by `pnpm build-club-rating`).
 *
 * Which club a team plays for is the national club registry's (data/field-hockey/national-clubs.json, its contract
 * src/domain/tournaments/national-clubs-schema.ts, DESIGN §56): a club lists lower-case `match` prefixes, and a team joins the club whose
 * prefix is the longest one its name starts with (at a word boundary, after a leading age token). The registry's
 * `teams` settles a name no prefix can: a team tied by a page to a club, or left out (`club: null`) because none ties
 * it. A team no prefix or entry ties is rated on its own and never ranked (src/ingest/club-rating/identity.ts). A
 * club's games as a program of another (`programOf`) are the parent's, and a **joint squad** (§51.3) with
 * `joint.together` takes its members' teams as its sides.
 */

import { z } from 'zod';

import { calendarDateKey, slugId } from '../../core/schema-primitives';
import type { NationalClubsFile } from '../../domain/tournaments/national-clubs-schema';

const text = z.string().min(1);

export const RATING_AGE_KEYS = ['u14', 'u16', 'u19'] as const;

/** The club identity a rating is built from: the national club registry. */
export type RatingIdentity = NationalClubsFile;

// ---------------------------------------------------------------------------------------------------------------
// The rating file.

const rating = z.number().finite();
const rank = z.number().int().min(1);

/**
 * `west`: a club of a western state, tied to the rest by few games (§51.6); `one-event`: seen at one event this season;
 * `state-unknown`: not in USA Field Hockey's rankings, so its state is not known here; `7v7`: ranked on its 7v7 games, with
 * fewer than `minGames` others this season (§70.2).
 */
export const RATING_FLAGS = ['west', 'one-event', 'state-unknown', '7v7'] as const;

export const RatedSideSchema = z.object({
  /** The event the side played (a showcase or an indoor event), or null for the club's championship side across its RCC and NCC. */
  event: slugId.nullable(),
  /** `small` for a 7v7 (or 6v6) side, girls' or co-ed, `coed` for one in a co-ed indoor division; absent for every other (§70). */
  kind: z.enum(['small', 'coed']).optional(),
  /** The team's names as printed. */
  teams: z.array(text).min(1),
  rating,
  games: z.number().int().min(1),
});

export const RatedClubSchema = z.object({
  rank,
  club: slugId,
  name: text,
  state: text.nullable(),
  /**
   * Goals a game better than an average team of the age group, for the club's championship side: as it played, or,
   * before it has, as expected of it: `effect` + the lift of `depth` teams (§60) + part of how far the club's best named
   * team stands above it (§76.3) + what last season's championships carry over (§76.4). The last two are not in the file.
   */
  rating,
  /**
   * The club's own level at the age group, its sides' deviations left out (program + age-group effect, §53.3): what
   * predicts a showcase or indoor game, where the club need not bring its best (§53.4).
   */
  effect: rating,
  /**
   * The club's depth in outdoor teams (§60, §64.2, §66): the average of its `deepest` two events, an indoor team counting
   * `indoorTeam` of an outdoor one, and a second event not played counting as one team.
   */
  depth: z.number().min(1),
  /** The one or two events that show depth (§81.2) at which the club fielded the most teams this season, championships apart, deepest first. */
  deepest: z.array(z.object({ event: slugId, teams: z.number().int().min(1) })).max(2),
  /**
   * Where the club stands today: the middle 80% of its rank, [10th percentile, 90th], over draws of every club's rating
   * as unsure as the season's games and last season's leave it (§64.3). Not a forecast of its championship side, which
   * may do better or worse than the club's depth expects (§65).
   */
  range: z.tuple([rank, rank]),
  /** The share of those draws that put the club in the first `topSize`. */
  pTop: z.number().min(0).max(1),
  /** Its games in the age group, its 7v7 and co-ed teams' apart. `minGames` counts these and `smallGames`. */
  games: z.number().int().min(0),
  /** Its open teams' games (the Winter Escape's, §68.2, and 7v7 ones), which count half toward its U-16 and half toward its U-19; 0 at U-14. */
  openGames: z.number().int().min(0),
  /** Its 7v7 teams' games, which count as an 11v11 team's do, and its co-ed indoor teams', which count as a festival's (§70). */
  smallGames: z.number().int().min(0),
  coedGames: z.number().int().min(0),
  events: z.array(slugId).min(1),
  flags: z.array(z.enum(RATING_FLAGS)),
  sides: z.array(RatedSideSchema).min(1),
});

/**
 * Why a club seen this season has no rank (§73): `abroad`, a club of a country other than the United States and Canada
 * (§79); `few-games`, fewer than `minGames` games of its own in the age group, 7v7 ones counted and open and co-ed ones not.
 */
export const UNRANKED_REASONS = ['abroad', 'few-games'] as const;

export const UnrankedClubSchema = z.object({
  club: slugId,
  name: text,
  state: text.nullable(),
  why: z.enum(UNRANKED_REASONS),
  /** Its games, counted as a ranked club's are. */
  games: z.number().int().min(0),
  openGames: z.number().int().min(0),
  smallGames: z.number().int().min(0),
  coedGames: z.number().int().min(0),
});

export const RatedAgeSchema = z.object({
  /** The age group's rated games, its 7v7 and co-ed divisions' apart. */
  games: z.number().int().min(0),
  smallGames: z.number().int().min(0),
  coedGames: z.number().int().min(0),
  /**
   * Every club ranked, best first (§73): tied to a club of national-clubs.json, in the United States or Canada (or of unknown state),
   * with `minGames` games this season. Unattached teams and clubs from farther abroad are rated (their games count) and never ranked.
   */
  clubs: z.array(RatedClubSchema),
  /** Every other club seen this season, by name, with why it has no rank. */
  unranked: z.array(UnrankedClubSchema),
  /** Unattached teams (no club in national-clubs.json) rated above the `topSize`th club: they need a club before publishing. */
  unattachedAbove: z.array(z.object({ event: slugId, team: text, rating })),
});

export const RatingFileSchema = z.object({
  season: z.string().regex(/^\d{4}-\d{2}$/),
  /** The last day of play counted. */
  asOf: calendarDateKey,
  /** How many places the top is, for `pTop` and `unattachedAbove`: every ranked club is listed, in it or not (§73). */
  topSize: z.number().int().min(1),
  /** Whether a Regional or National Club Championship of the season has been played (§51.5): false is provisional. */
  championships: z.boolean(),
  events: z.array(slugId).min(1),
  priorSeason: z.string().nullable(),
  method: z.object({
    cap: z.number(),
    lambdaProgram: z.number(),
    lambdaClub: z.number(),
    lambdaSide: z.number(),
    indoorWeight: z.number(),
    festivalWeight: z.number(),
    priorShrink: z.record(z.enum(RATING_AGE_KEYS), z.number()),
    minGames: z.number().int(),
    depthSpread: z.number(),
    indoorTeam: z.number(),
    secondEvent: z.number(),
    lambdaTeam: z.number(),
    reserve: z.number(),
    lowerFlight: z.number(),
    seededMargin: z.number(),
    strengthVar: z.number(),
    gameVar: z.object({ outdoor: z.number(), indoor: z.number(), festival: z.number(), small: z.number() }),
    drawMargin: z.number(),
    lambdaLabel: z.number(),
    lambdaMark: z.number(),
    bestTeam: z.number(),
    surplusCarry: z.number(),
    draws: z.number().int().min(1),
    seed: z.number().int(),
  }),
  ages: z.object({ u14: RatedAgeSchema, u16: RatedAgeSchema, u19: RatedAgeSchema }),
});

export type RatedSide = z.infer<typeof RatedSideSchema>;
export type RatedClub = z.infer<typeof RatedClubSchema>;
export type UnrankedClub = z.infer<typeof UnrankedClubSchema>;
export type RatedAge = z.infer<typeof RatedAgeSchema>;
export type RatingFile = z.infer<typeof RatingFileSchema>;
