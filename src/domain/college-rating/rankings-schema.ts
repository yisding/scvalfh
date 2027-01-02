/**
 * The Zod contract of data/field-hockey/college-rankings.json, which `pnpm build-college-rating` writes and /college-rankings
 * shows (DESIGN §83): every NCAA field hockey team of the season in one order and in its division's.
 *
 * No person is in it, and nothing of the NCAA's but names and scores added up.
 */

import { z } from 'zod';

import { calendarDateKey, slugId } from '../../core/schema-primitives';
import { US_MAP } from '../club-rating/us-projection';
import { DIVISIONS, type Division } from './divisions';

/** What the list can be ranked by: all teams together, or one division's. */
export const COLLEGE_VIEWS = ['overall', ...DIVISIONS] as const;
export type CollegeView = (typeof COLLEGE_VIEWS)[number];

const text = z.string().min(1);
const count = z.number().int().min(0);
const rank = z.number().int().min(1);

/** A place, and the likely ones: the middle 80% of where draws of the rating put the team. */
const StandingSchema = z.strictObject({ rank, range: z.tuple([rank, rank]) });

const CountsSchema = z.strictObject({ overall: count, d1: count, d2: count, d3: count });

const TeamSchema = z.strictObject({
  slug: slugId,
  name: text,
  /** Its name on the map. */
  short: text,
  /** Other names a search finds it by. */
  find: z.array(text),
  state: z.string().regex(/^[A-Z]{2}$/),
  place: text,
  /** On the map of us-projection.ts. */
  at: z.tuple([z.number().min(0).max(US_MAP.width), z.number().min(US_MAP.top).max(US_MAP.height)]),
  division: z.enum(DIVISIONS),
  /** Null for an independent. */
  conference: text.nullable(),
  /** Won, lost and tied this season, games against schools outside the NCAA's three divisions left out. */
  record: z.tuple([count, count, count]),
  /** 1500 is the average of every team of the season, with a place or without. */
  elo: z.number().int(),
  /** Goals a game better than the average of its division's teams, with a place or without. */
  goals: z.number(),
  /** Its places: none before `minGames` games this season. */
  views: z.strictObject({ overall: StandingSchema.optional(), d1: StandingSchema.optional(), d2: StandingSchema.optional(), d3: StandingSchema.optional() }),
  /** Last season's, among the teams ranked then; null where it had none. */
  last: z.strictObject({ overall: rank, division: z.enum(DIVISIONS), rank }).nullable(),
});

export const CollegeRankingsSchema = z
  .strictObject({
    /** The year of the fall. */
    season: z.number().int().min(2021),
    /** The last day with a game counted. */
    through: calendarDateKey,
    /** Every division's national final has been played. */
    complete: z.boolean(),
    /** The earliest season in the rating. */
    since: z.number().int().min(2021),
    /** Games in the rating, this season's and every season's, and how many were between two divisions. */
    games: z.strictObject({ season: count, all: count }),
    crossovers: z.strictObject({ season: count, all: count }),
    /** In goals: what playing at home is worth, and how much better an average team of one division is than one of the next. */
    homeEdge: z.number(),
    gaps: z.strictObject({ d1d2: z.number(), d2d3: z.number() }),
    /** Elo points a goal. */
    eloPerGoal: z.number().int().positive(),
    minGames: z.number().int().min(1),
    counts: CountsSchema,
    lastCounts: CountsSchema,
    /** Best first; those without a place by name after them. */
    teams: z.array(TeamSchema).min(1),
  })
  .superRefine((f, ctx) => {
    const problem = (message: string, path: (string | number)[]) => ctx.addIssue({ code: 'custom', message, path });
    if (new Set(f.teams.map((t) => t.slug)).size !== f.teams.length) problem('a team is listed twice', ['teams']);
    for (const view of COLLEGE_VIEWS) {
      const placed = f.teams.flatMap((t) => t.views[view] ?? []);
      if (placed.length !== f.counts[view]) problem(`${placed.length} teams have a place, not ${f.counts[view]}`, ['counts', view]);
      placed.forEach((s, i) => {
        if (s.rank !== i + 1) problem(`the ${i + 1}. team of ${view} is ranked ${s.rank}`, ['teams']);
        if (s.range[0] > s.rank || s.range[1] < s.rank || s.range[1] > placed.length) problem(`a range of ${view} leaves out its own place, or the list`, ['teams']);
      });
    }
    f.teams.forEach((t, i) => {
      const own = DIVISIONS.filter((d: Division) => t.views[d]);
      if (own.some((d) => d !== t.division)) problem('a place in another division', ['teams', i, 'views']);
      if (own.length !== (t.views.overall ? 1 : 0)) problem('a place in one of its two lists and not in the other', ['teams', i, 'views']);
      const before = f.teams[i - 1];
      if (before?.views.overall && t.views.overall && before.elo < t.elo) problem('a team is above one with a higher rating', ['teams', i, 'elo']);
    });
  });

export type CollegeRankings = z.infer<typeof CollegeRankingsSchema>;
export type CollegeTeam = CollegeRankings['teams'][number];
export type CollegeStanding = z.infer<typeof StandingSchema>;
