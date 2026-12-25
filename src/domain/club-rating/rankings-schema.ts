/**
 * The Zod contract of data/field-hockey/club-rankings.json (DESIGN §78): what /rankings shows of the latest season's club
 * rating, one line a club, with each club's place overall, at high school ages and at each age group, and where it is on
 * the map; and the clubs ranked last season that are not yet ranked in this one (`waiting`). Written by `pnpm
 * build-club-rating` alone, beside that season's rating file (src/ingest/club-rating/rankings.ts), because the overall
 * ranges are read from the same draws as the age groups' and no file keeps the draws. Read by
 * src/store/tournaments/club-rankings.ts.
 *
 * A place is a rank among the clubs that have one in the view, 1 the best, with no gap and no tie. An overall place has no
 * goals: its figure is measured from another zero than the age groups' (§78). Whether a club has a page is not here: that
 * hangs on the live events' files, which change on days the rating does not.
 */

import { z } from 'zod';

import { calendarDateKey, slugId } from '../../core/schema-primitives';
import { RATING_AGES } from './rated-event';
import { US_MAP } from './us-projection';
import { isHomeCode } from '../../core/us-states';

/** The page's five lists: every age group, U-16 and U-19 alone, and each age group. */
export const RANKING_VIEWS = ['overall', 'hs', 'u14', 'u16', 'u19'] as const;
export type RankingView = (typeof RANKING_VIEWS)[number];

const text = z.string().min(1);
const rank = z.number().int().min(1);
const count = z.number().int().min(0);
const homeCode = z.string().refine(isHomeCode, 'not the postal code of a state or a province');
const season = z.string().regex(/^\d{4}-\d{2}$/);

const ClubStandingSchema = z.strictObject({
  rank,
  /** The likely places: the middle 80% of the rating's draws, widened to hold `rank` where a percentile leaves it out. */
  range: z.tuple([rank, rank]),
});

const AgeStandingSchema = ClubStandingSchema.extend({
  /** Goals a game better than an average team of the age group. */
  goals: z.number().finite(),
  /** The events it played at this age group this season. */
  events: z.number().int().min(1),
});

const AbsentSchema = z.enum(['not-yet', 'no-games']);

const placeOnMap = z.tuple([z.number().min(0).max(US_MAP.width), z.number().min(US_MAP.top).max(US_MAP.height)]);

/** The nearest other club of the file, ranked or waiting, by whichever of their spots are nearest, in whole miles as the crow flies: 0 is under half a mile, most often one town. */
const NearSchema = z.strictObject({ slug: slugId, miles: count });

/** A squad's other spot: one of the clubs it is made of, in another town than its own. */
const OtherSpotSchema = z.strictObject({ slug: slugId, name: text, place: text, at: placeOnMap });

/** Who a club is and where: ranked or waiting. */
const card = {
  /** The national club registry's slug and `name` (data/field-hockey/national-clubs.json). */
  slug: slugId,
  name: text,
  /** What the map writes: `name` without a bracket and its "Field Hockey Club", or whole where two clubs would share one. */
  short: text,
  /** The other names the search finds it by, a joint squad's clubs' too: those with a word `name` has not. */
  find: z.array(text),
  /**
   * The postal code of the state, or the province of Canada, it is counted in: data/field-hockey/club-places.json's where that
   * has one, else the registry's. Null for a club from no known state, and for a Canadian one whose province is not known.
   */
  state: homeCode.nullable(),
  /** Where it is, as printed: its town, the area its page names, its state, or "State not known"; a joint squad's clubs and their towns. */
  place: text,
  /** Its spot on the map (us-projection.ts), or null. */
  at: placeOnMap.nullable(),
  /** What `at` is: the club's town, or a spot in the area `place` names. `state` and `none` have no spot. */
  precision: z.enum(['town', 'area', 'state', 'none']),
  /** A joint squad's other spots (§52.2 `joint.together`): the towns of its clubs that are not `at`. */
  also: z.array(OtherSpotSchema).min(1).optional(),
  /** Last season's rank in each view it had one in, ranked there this season or not, out of `lastCounts`. */
  last: z.strictObject({ overall: rank.optional(), hs: rank.optional(), u14: rank.optional(), u16: rank.optional(), u19: rank.optional() }),
};

export const RankingsClubSchema = z.strictObject({
  ...card,
  /** Every game this season and last was indoors, or every one so far this season. */
  kinds: z.array(z.enum(['indoor-only', 'indoor-so-far'])).max(1),
  /** Its places: a view it has none in is left out. */
  views: z.strictObject({
    overall: ClubStandingSchema.optional(),
    hs: ClubStandingSchema.optional(),
    u14: AgeStandingSchema.optional(),
    u16: AgeStandingSchema.optional(),
    u19: AgeStandingSchema.optional(),
  }),
  /**
   * Each age group it has no rank in: `not-yet`, it has played there this season or last; `no-games`, it has not, in any
   * kind of game.
   */
  absent: z.strictObject({ u14: AbsentSchema.optional(), u16: AbsentSchema.optional(), u19: AbsentSchema.optional() }),
  /**
   * `canada`: a Canadian club, whose games at home are not counted (§79). The rest are the rating's own flags: few games tie
   * the West to the rest (§51.6); a rank that rests mostly on 7v7 games (§70.2).
   */
  notes: z.array(z.enum(['canada', 'west', '7v7-u14', '7v7-u16', '7v7-u19'])),
  near: NearSchema.nullable(),
});

/** A club ranked at an age group last season and at none yet this season: on the page and the map, without a number. */
export const WaitingClubSchema = z.strictObject({
  ...card,
  /** Its games so far this season toward a rank, at the age group it has most at: none, or fewer than `minGames`. */
  games: count,
  /** It has played this season, but only in open divisions or co-ed ones, whose games are not counted in `games` (§70.2, §73). */
  uncounted: z.literal(true).optional(),
  near: NearSchema.optional(),
});

const countsOf = z.strictObject({ overall: count, hs: count, u14: count, u16: count, u19: count });

const ClubRankingsObject = z.strictObject({
  season,
  /** The last day of play counted. */
  asOf: calendarDateKey,
  /** Whether a championship of the season has been played: false is provisional. */
  championships: z.boolean(),
  lastSeason: season,
  /** How many clubs have a place in each view, now and last season (what `last` is out of). */
  counts: countsOf,
  lastCounts: countsOf,
  /** The games a club needs at an age group to be ranked there (the rating's `minGames`). */
  minGames: z.number().int().min(1),
  /** Overall places first, best first; then the other clubs, by name. */
  clubs: z.array(RankingsClubSchema).min(1),
  /** Best overall place last season first; then by the best place at an age group, then by name. */
  waiting: z.array(WaitingClubSchema),
});

type Ctx = z.RefinementCtx;
const issue = (ctx: Ctx, path: Array<string | number>, message: string) => ctx.addIssue({ code: 'custom', path, message });

/** What one club's entry cannot show on its own: places without gaps, names apart, neighbours that are in the file. */
function checkRankings(f: z.infer<typeof ClubRankingsObject>, ctx: Ctx): void {
  const everyone = [...f.clubs, ...f.waiting];
  const slugs = new Set(everyone.map((c) => c.slug));
  if (slugs.size !== everyone.length) issue(ctx, ['clubs'], 'a club is listed twice');
  for (const view of RANKING_VIEWS) {
    const placed = f.clubs.flatMap((c) => c.views[view] ?? []);
    if (placed.length !== f.counts[view]) issue(ctx, ['counts', view], `${placed.length} clubs have a place, not ${f.counts[view]}`);
    const ranks = placed.map((s) => s.rank).sort((a, b) => a - b);
    if (ranks.some((r, i) => r !== i + 1)) issue(ctx, ['clubs'], `the ${view} places are not 1 to ${ranks.length}`);
    if (placed.some((s) => s.range[0] > s.range[1] || s.range[1] > placed.length)) {
      issue(ctx, ['clubs'], `a range ${view} is not within 1 to ${placed.length}, lowest first`);
    }
    const last = everyone.flatMap((c) => c.last[view] ?? []);
    if (new Set(last).size !== last.length || last.some((r) => r > f.lastCounts[view])) {
      issue(ctx, ['clubs'], `last season's places ${view} repeat, or pass ${f.lastCounts[view]}`);
    }
  }
  const shorts = new Map<string, string>();
  const checkCard = (c: RankingsClub | WaitingClub, at: (path: string, message: string) => void) => {
    const same = shorts.get(c.short);
    if (same !== undefined) at('short', `${same} is also ${c.short}`);
    shorts.set(c.short, c.slug);
    if ((c.at !== null) !== (c.precision === 'town' || c.precision === 'area')) at('at', `a spot that is not a town's or an area's`);
    if ((c.state === null) !== (c.precision === 'none')) at('state', 'a club has no state exactly when nothing says where it is');
    if (c.also && c.at === null) at('also', 'other spots, and none of its own');
    if (Boolean(c.near) !== (c.at !== null)) at('near', 'a club with a spot has a nearest club, and no other does');
    if (c.near && (c.near.slug === c.slug || !slugs.has(c.near.slug))) at('near', `${c.near.slug} is not another club of the file`);
  };
  f.clubs.forEach((c, i) => {
    const at = (path: string, message: string) => issue(ctx, ['clubs', i, path], `${c.slug}: ${message}`);
    checkCard(c, at);
    if (RATING_AGES.some((age) => (c.views[age] === undefined) !== (c.absent[age] !== undefined))) at('absent', 'not the age groups it has no rank in');
    if (RATING_AGES.every((age) => c.views[age] === undefined)) at('views', 'ranked at no age group');
    if (c.kinds.includes('indoor-only') && (c.views.overall ?? c.views.hs)) at('kinds', 'indoor games alone make no overall place');
  });
  f.waiting.forEach((c, i) => {
    const at = (path: string, message: string) => issue(ctx, ['waiting', i, path], `${c.slug}: ${message}`);
    checkCard(c, at);
    if (RATING_AGES.every((age) => c.last[age] === undefined)) at('last', 'ranked at no age group last season');
    if (c.games >= f.minGames) at('games', `${c.games} games, which would rank it`);
    if (c.uncounted && c.games > 0) at('uncounted', 'it has games toward a rank');
  });
}

export const ClubRankingsSchema = ClubRankingsObject.superRefine(checkRankings);

/** A club's place in a view. */
export type ClubStanding = z.infer<typeof ClubStandingSchema>;
/** Its place at an age group. */
export type AgeStanding = z.infer<typeof AgeStandingSchema>;
export type RankingsClub = z.infer<typeof RankingsClubSchema>;
export type WaitingClub = z.infer<typeof WaitingClubSchema>;
export type ClubRankings = z.infer<typeof ClubRankingsSchema>;
