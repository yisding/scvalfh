/**
 * The Zod contracts of a national club rating (DESIGN §52): the club identity file written by hand
 * (data/field-hockey/club-rating/club-identity.json) and the rating a season's games make
 * (data/field-hockey/club-rating/<season>.json, written by `pnpm build-club-rating`).
 *
 * **Identity.** TourneyMachine names teams, not clubs, so which club a team plays for is research, kept as
 * data/field-hockey/festival-clubs.json keeps it (§35): a club lists lower-case `match` prefixes, and a team joins the
 * club whose prefix is the longest one its name starts with (at a word boundary, after a leading age token). `teams`
 * settles a name no prefix can: a team tied by a page to a club, or left out (`club: null`) because none ties it. A
 * team no prefix or entry ties is rated on its own and never ranked (scripts/lib/club-rating/identity.ts).
 *
 * A club is `state` as USA Field Hockey's December 2026 rankings list it (`usafh`, its names there), `null` where they
 * do not. A **joint squad** (§51.3) is a club of its own with `joint.members`; with `together` its members' teams are
 * the joint squad's sides and the members are not ranked apart.
 *
 * Invariants (file-level `superRefine`):
 *   1. club slugs are unique; a prefix is lower case, trimmed and single-spaced, and belongs to one club;
 *   2. a joint squad's members are clubs of the file, not joint squads, and in at most one joint squad each;
 *   3. a `teams` name is listed once, and its club is a club of the file;
 *   4. a USA Field Hockey name belongs to one club.
 */

import { z } from 'zod';

import { calendarDateKey, httpsUrl, slugId } from '../schema-primitives';

const text = z.string().min(1);

export const RATING_AGE_KEYS = ['u14', 'u16', 'u19'] as const;

export const RatingClubSchema = z.object({
  slug: slugId,
  name: text,
  /** A US state's postal code, or a country ('Canada'), as USA Field Hockey's rankings list the club; null where they do not. */
  state: text.nullable(),
  match: z.array(text).min(1),
  /** The club's names in USA Field Hockey's December 2026 rankings (any age group); empty when it is not there. */
  usafh: z.array(text),
  note: text.optional(),
  joint: z
    .object({
      members: z.array(slugId).min(2),
      /** Ranked as one line: the members' own teams count as the joint squad's sides. */
      together: z.boolean(),
      note: text,
    })
    .optional(),
});

export const RatingTeamSchema = z.object({
  /** The team's name exactly as its event prints it, with no space around it (the resolver trims what it looks up). */
  name: text.refine((n) => n === n.trim(), 'a team name has no space before or after it'),
  club: slugId.nullable(),
  note: text.optional(),
});

const IdentityObject = z.object({
  checkedOn: calendarDateKey,
  sources: z.array(z.object({ url: httpsUrl, what: text })).min(1),
  clubs: z.array(RatingClubSchema).min(1),
  teams: z.array(RatingTeamSchema),
});

type Ctx = z.RefinementCtx;
const issue = (ctx: Ctx, path: Array<string | number>, message: string) => ctx.addIssue({ code: 'custom', path, message });

function checkIdentity(f: z.infer<typeof IdentityObject>, ctx: Ctx): void {
  const slugs = new Map(f.clubs.map((c) => [c.slug, c]));
  if (slugs.size !== f.clubs.length) issue(ctx, ['clubs'], 'club slugs are not unique');
  const prefixOwner = new Map<string, string>();
  const usafhOwner = new Map<string, string>();
  const memberOf = new Map<string, string>();
  f.clubs.forEach((c, i) => {
    c.match.forEach((m, j) => {
      if (m !== m.trim().replace(/\s+/g, ' ').toLowerCase()) issue(ctx, ['clubs', i, 'match', j], `${m} is not a lower-case, single-spaced prefix`);
      const other = prefixOwner.get(m);
      if (other !== undefined) issue(ctx, ['clubs', i, 'match', j], `${m} is also ${other}'s prefix`);
      prefixOwner.set(m, c.slug);
    });
    c.usafh.forEach((n, j) => {
      const other = usafhOwner.get(n);
      if (other !== undefined) issue(ctx, ['clubs', i, 'usafh', j], `${n} is also ${other}'s`);
      usafhOwner.set(n, c.slug);
    });
    c.joint?.members.forEach((m, j) => {
      const member = slugs.get(m);
      if (!member) issue(ctx, ['clubs', i, 'joint', 'members', j], `${m} is not a club`);
      else if (member.joint) issue(ctx, ['clubs', i, 'joint', 'members', j], `${m} is itself a joint squad`);
      const other = memberOf.get(m);
      if (other !== undefined) issue(ctx, ['clubs', i, 'joint', 'members', j], `${m} is also in ${other}`);
      memberOf.set(m, c.slug);
    });
  });
  const names = new Set<string>();
  f.teams.forEach((t, i) => {
    if (names.has(t.name)) issue(ctx, ['teams', i, 'name'], `${t.name} is listed twice`);
    names.add(t.name);
    if (t.club !== null && !slugs.has(t.club)) issue(ctx, ['teams', i, 'club'], `${t.club} is not a club`);
  });
}

export const RatingIdentitySchema = IdentityObject.superRefine(checkIdentity);

export type RatingClub = z.infer<typeof RatingClubSchema>;
export type RatingIdentity = z.infer<typeof RatingIdentitySchema>;

// ---------------------------------------------------------------------------------------------------------------
// The rating file.

const rating = z.number().finite();
const rank = z.number().int().min(1);

/**
 * `west`: a club of a western state, tied to the rest by few games (§51.6); `one-event`: seen at one event this season;
 * `state-unknown`: not in USA Field Hockey's rankings, so its state is not known here.
 */
export const RATING_FLAGS = ['west', 'one-event', 'state-unknown'] as const;

export const RatedSideSchema = z.object({
  /** The event the side played (a showcase or an indoor event), or null for the club's championship side across its RCC and NCC. */
  event: slugId.nullable(),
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
  /** Goals a game better than an average team of the age group, for the club's best side. */
  rating,
  /**
   * The club's own level at the age group, its sides' deviations left out (program + age-group effect, §53.3): what
   * predicts a showcase or indoor game, where the club need not bring its best (§53.4).
   */
  effect: rating,
  /** The middle 80% of the club's rank over resampled games: [10th percentile, 90th]. */
  range: z.tuple([rank, rank]),
  /** The share of resamplings that put the club in the published top. */
  pTop: z.number().min(0).max(1),
  games: z.number().int().min(1),
  events: z.array(slugId).min(1),
  flags: z.array(z.enum(RATING_FLAGS)),
  sides: z.array(RatedSideSchema).min(1),
});

export const RatedAgeSchema = z.object({
  games: z.number().int().min(0),
  /**
   * Clubs ranked: tied to a club of club-identity.json, in the United States (or of unknown state), with `minGames` games this
   * season. Unattached teams and clubs from abroad are rated (their games count) and never ranked.
   */
  ranked: z.number().int().min(0),
  top: z.array(RatedClubSchema),
  /** Clubs below the top whose range reaches into it, best first. */
  contenders: z.array(RatedClubSchema),
  /** Unattached teams (no club in club-identity.json) rated above the last club of the top: they need a club before publishing. */
  unattachedAbove: z.array(z.object({ event: slugId, team: text, rating })),
});

export const RatingFileSchema = z.object({
  season: z.string().regex(/^\d{4}-\d{2}$/),
  /** The last day of play counted. */
  asOf: calendarDateKey,
  /** How many clubs are published per age group. */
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
    resamples: z.number().int().min(1),
    seed: z.number().int(),
  }),
  ages: z.object({ u14: RatedAgeSchema, u16: RatedAgeSchema, u19: RatedAgeSchema }),
});

export type RatedSide = z.infer<typeof RatedSideSchema>;
export type RatedClub = z.infer<typeof RatedClubSchema>;
export type RatedAge = z.infer<typeof RatedAgeSchema>;
export type RatingFile = z.infer<typeof RatingFileSchema>;
