/**
 * The Zod contract of a volleyball club rating (docs/design/volleyball-rating.md): what a season's matches make of
 * Northern California's clubs (data/volleyball/club-rating/<season>.json, written by `pnpm build-volleyball-rating`).
 */

import { z } from 'zod';

import { calendarDateKey, slugId } from '../../core/schema-primitives';

/** The age groups rated, by the age USA Volleyball's team codes start with. */
export const RATING_AGES = [12, 13, 14, 15, 16, 17, 18] as const;
export type RatingAge = (typeof RATING_AGES)[number];

const text = z.string().min(1);
const count = z.number().int().min(0);
const rank = z.number().int().min(1);

const ClubFacts = {
  /** The club's USA Volleyball code and region, `RROCK-NC`, or ./home-clubs.ts's own name for a club with no code. */
  club: z.string().regex(/^([A-Z0-9]{5}-[A-Z]{2}|[a-z]+(-[a-z]+)*)$/),
  /** Its name as most often printed in its latest season. */
  name: text,
  /** Its record in data/volleyball/clubs.json, or null when it has none. */
  slug: slugId.nullable(),
};

export const RatedVolleyballTeamSchema = z.object({
  code: z.string().optional(),
  name: text,
  rating: z.number().finite(),
  won: count,
  lost: count,
  /** Matches played, those level in sets with them. */
  matches: z.number().int().min(1),
});

export const RatedVolleyballClubSchema = z.object({
  rank,
  ...ClubFacts,
  /** Points a set better than the average of the age group's ranked clubs, each by its best team. */
  rating: z.number().finite(),
  /** The places it holds in 80 of 100 draws of every club's strength. */
  range: z.tuple([rank, rank]),
  /** The share of draws that put it in the first `topSize` places. */
  pTop: z.number().min(0).max(1),
  /** How many events its teams of the age group played. */
  events: z.number().int().min(1),
  /** Its teams of the age group, best first. */
  teams: z.array(RatedVolleyballTeamSchema).min(1),
});
export type RatedVolleyballClub = z.infer<typeof RatedVolleyballClubSchema>;

const AgeGroupSchema = z.object({
  /** Matches with one of the region's teams of the age group in them. */
  matches: count,
  clubs: z.array(RatedVolleyballClubSchema),
  /** Clubs seen too little to rank, by name. */
  unranked: z.array(z.object({ ...ClubFacts, matches: count })),
});

export const VolleyballRatingSchema = z
  .object({
    season: z.string().regex(/^\d{4}-\d{2}$/),
    /** The last day played. */
    asOf: calendarDateKey,
    topSize: z.number().int().min(1),
    priorSeason: z.string().nullable(),
    events: z.array(slugId).min(1),
    method: z.object({
      cap: z.number(),
      pull: z.object({ team: z.number(), club: z.number(), clubAge: z.number() }),
      sharedPull: z.number(),
      carry: z.object({ club: z.number(), clubAge: z.number(), team: z.number() }),
      nextTeam: z.number(),
      noClub: z.number(),
      steepness: z.number(),
      doubt: z.number(),
      matchVar: z.number(),
      minMatches: z.number().int(),
      draws: z.number().int().min(1),
      seed: z.number().int(),
    }),
    ages: z.object(Object.fromEntries(RATING_AGES.map((a) => [`u${a}`, AgeGroupSchema])) as Record<`u${RatingAge}`, typeof AgeGroupSchema>),
  })
  .superRefine((file, ctx) => {
    for (const [age, group] of Object.entries(file.ages)) {
      group.clubs.forEach((c, i) => {
        const problem = (message: string) => ctx.addIssue({ code: 'custom', message, path: ['ages', age, 'clubs', i] });
        if (c.rank !== i + 1) problem(`rank ${c.rank} in place ${i + 1}`);
        if (i > 0 && c.rating > group.clubs[i - 1]!.rating) problem('a better rating than the club above it');
        if (c.range[0] > c.range[1]) problem('a range that ends before it starts');
      });
    }
  });
export type VolleyballRating = z.infer<typeof VolleyballRatingSchema>;
