/**
 * The Zod contract for data/field-hockey/past-results/<edition>.json: one finished edition of a club tournament,
 * league or national event, its results as its organizer published them (DESIGN §43, DATA-SOURCES §1.16c).
 *
 * One shape for every source, because last season's results were published every way there is: TourneyMachine's
 * pages for the national events (captured by scripts/fetch-past-results.ts), and for the Northern California
 * tournaments a tournament site, a club's page, a shared sheet or a write-up of the champions, read by hand. So
 * almost every field is optional or nullable: an edition holds what its source states and nothing else. A
 * write-up that names only the champions is still an edition, with teams and placements and no games.
 *
 * - **Teams** are per division, keyed by `key` (a slug of the name as printed, unique in the division; the page's
 *   anchor). `club` is a club of data/field-hockey/clubs.json, set only when a source ties the team to it
 *   (lib/past-results/past-results.ts checks the slug; the edition's `clubNote` says how teams were placed).
 * - **Pools** keep the source's order, which is its ranking, and its columns: a column the source does not print
 *   is null, never computed.
 * - **Games** carry the source's number, day, time and field when printed; `stage` is what the source makes the
 *   game ("pool", a "crossover" between pools, a "bracket" game, a "final" or "placement" game it names), `label`
 *   its words for it ("3rd place"). `winner` is the side the source marks as winning, so a level game decided by a
 *   shoot-out still says who went through.
 * - **Placements** are only places a source states (TourneyMachine's "Champion", a write-up's "runner-up").
 * - **No players.** A source that prints a team's players is still read for its teams alone: the teams are youth
 *   club teams, mostly children's, and the site names only players already on the tracked high school rosters
 *   (DESIGN §17.2, §43.5). There is no field for a player, so none can be added by accident.
 *
 * Invariants (file-level `superRefine`): division slugs unique; team keys unique in a division; every team a pool
 * row, game side or placement names is one of the division's teams; a pool row's team appears once in the
 * division's pools; a winner index points at a side with a team; `end` is not before `start`.
 */

import { z } from 'zod';

import { calendarDateKey, httpsUrl, slugId } from '../schema-primitives';

export const PAST_REGIONS = ['norcal', 'socal', 'national'] as const;
export type PastRegion = (typeof PAST_REGIONS)[number];

export const PAST_STAGES = ['pool', 'crossover', 'bracket', 'final', 'placement', 'league', 'other'] as const;
export type PastStage = (typeof PAST_STAGES)[number];

const count = z.number().int().min(0);
const signed = z.number().int();

export const PastSourceSchema = z.object({
  url: httpsUrl,
  /** What the page is: "TourneyMachine's results for the 2026 Sunshine Showcase". */
  what: z.string().min(1),
  /** The page's own words, verbatim, backing what is printed from it. */
  quote: z.string().min(1),
});

export const PastTeamSchema = z.object({
  key: slugId,
  /** As the source prints it. */
  name: z.string().min(1),
  /** A club of data/field-hockey/clubs.json, only when a source ties the team to it. */
  club: slugId.nullable(),
});

export const PastPoolRowSchema = z.object({
  team: slugId,
  w: count.nullable(),
  l: count.nullable(),
  t: count.nullable(),
  pts: signed.nullable(),
  gd: signed.nullable(),
  gf: count.nullable(),
  ga: count.nullable(),
});

export const PastPoolSchema = z.object({
  name: z.string().min(1),
  /** In the source's order: its ranking. */
  rows: z.array(PastPoolRowSchema).min(1),
});

export const PastSideSchema = z.object({
  /** Null for a side the source never filled. */
  team: slugId.nullable(),
  /** The side as printed: the team's name, or a slot ("Pool A 1st"). */
  label: z.string().min(1),
  seed: z.number().int().min(1).nullable(),
});

export const PastGameSchema = z.object({
  /** The source's game number ("P1", "B7"), when it prints one. */
  number: z.string().min(1).nullable(),
  date: calendarDateKey.nullable(),
  /** The venue's clock, HH:MM. */
  time: z
    .string()
    .regex(/^([01]\d|2[0-3]):[0-5]\d$/)
    .nullable(),
  field: z.string().min(1).nullable(),
  stage: z.enum(PAST_STAGES),
  /** The source's words for the game, when it names it ("Final", "3rd place"). */
  label: z.string().min(1).nullable(),
  /** The pool of a pool game; "Pool A v Pool B" style text is the label's. */
  pool: z.string().min(1).nullable(),
  sides: z.tuple([PastSideSchema, PastSideSchema]),
  score: z.tuple([count, count]).nullable(),
  /** The side the source marks as the winner; null for a draw or no result. */
  winner: z.union([z.literal(0), z.literal(1)]).nullable(),
});

export const PastPlacementSchema = z.object({
  place: z.number().int().min(1),
  team: slugId,
});

export const PastDivisionSchema = z.object({
  slug: slugId,
  /** As the source names it. */
  name: z.string().min(1),
  /** "11v11", "7v7", "6v6", "indoor": as a source states it; null when none does. */
  format: z.string().min(1).nullable(),
  teams: z.array(PastTeamSchema),
  pools: z.array(PastPoolSchema),
  games: z.array(PastGameSchema),
  placements: z.array(PastPlacementSchema),
  /** A sentence the division page prints about how it was decided, from the source. */
  note: z.string().min(1).nullable(),
});

export const PastEditionSchema = z
  .object({
    /** The edition: "sunshine-showcase-2026". The URL is /club-results/<id>. */
    id: slugId,
    /** The event across years: "sunshine-showcase". */
    series: slugId,
    name: z.string().min(1),
    organizer: z.string().min(1),
    kind: z.enum(['tournament', 'national-event', 'league', 'indoor-tournament']),
    region: z.enum(PAST_REGIONS),
    start: calendarDateKey,
    end: calendarDateKey.nullable(),
    venue: z.string().min(1).nullable(),
    /** In the site's style: "Kissimmee, Fla.", "Davis, Calif.". */
    place: z.string().min(1).nullable(),
    /** The club calendar's entry for this edition itself, when the calendar lists it among its earlier events. */
    calendarId: slugId.nullable(),
    /** Where the next edition is on this site: the club calendar's entry, or the event's own page. */
    next: z.object({
      calendarId: slugId.nullable(),
      href: z
        .string()
        .regex(/^\/[a-z0-9/-]*$/)
        .nullable(),
    }),
    /** The results as published, for "Open the results". */
    resultsUrl: httpsUrl.nullable(),
    /** The day the results were read. */
    capturedOn: calendarDateKey,
    /** How teams were tied to clubs, a sentence; null when no team is. */
    clubNote: z.string().min(1).nullable(),
    /** Sentences the page prints under "About these results". */
    notes: z.array(z.string().min(1)),
    sources: z.array(PastSourceSchema).min(1),
    divisions: z.array(PastDivisionSchema).min(1),
  })
  .superRefine((file, ctx) => {
    const issue = (message: string, path: PropertyKey[]) => ctx.addIssue({ code: 'custom', message, path });
    if (file.end && file.end < file.start) issue('end is before start', ['end']);
    const slugs = new Set<string>();
    file.divisions.forEach((d, di) => {
      const at = ['divisions', di];
      if (slugs.has(d.slug)) issue(`duplicate division slug ${d.slug}`, [...at, 'slug']);
      slugs.add(d.slug);
      const keys = new Set<string>();
      d.teams.forEach((t, ti) => {
        if (keys.has(t.key)) issue(`duplicate team key ${t.key}`, [...at, 'teams', ti]);
        keys.add(t.key);
      });
      const known = (key: string | null, path: PropertyKey[]) => {
        if (key !== null && !keys.has(key)) issue(`unknown team ${key}`, path);
      };
      const pooled = new Set<string>();
      d.pools.forEach((p, pi) =>
        p.rows.forEach((r, ri) => {
          known(r.team, [...at, 'pools', pi, 'rows', ri]);
          if (pooled.has(r.team)) issue(`${r.team} is in two pool rows`, [...at, 'pools', pi, 'rows', ri]);
          pooled.add(r.team);
        }),
      );
      d.games.forEach((g, gi) => {
        g.sides.forEach((s, si) => known(s.team, [...at, 'games', gi, 'sides', si]));
        if (g.winner !== null && g.sides[g.winner].team === null) issue('winner side has no team', [...at, 'games', gi]);
        if (g.winner !== null && g.score && g.score[g.winner] < g.score[1 - g.winner]) {
          issue('winner scored fewer', [...at, 'games', gi]);
        }
      });
      d.placements.forEach((p, pi) => known(p.team, [...at, 'placements', pi]));
    });
  });

export type PastSource = z.infer<typeof PastSourceSchema>;
export type PastTeam = z.infer<typeof PastTeamSchema>;
export type PastPoolRow = z.infer<typeof PastPoolRowSchema>;
export type PastPool = z.infer<typeof PastPoolSchema>;
export type PastSide = z.infer<typeof PastSideSchema>;
export type PastGame = z.infer<typeof PastGameSchema>;
export type PastPlacement = z.infer<typeof PastPlacementSchema>;
export type PastDivision = z.infer<typeof PastDivisionSchema>;
export type PastEdition = z.infer<typeof PastEditionSchema>;

/**
 * data/field-hockey/past-results-missing.json: the events whose last edition we looked for and found no public
 * results of, each with the pages read, so the hub can say so instead of leaving the event out (DESIGN §8, §43).
 */
export const PastMissingEventSchema = z.object({
  /** The event across years, as an edition's `series` would be. */
  series: slugId,
  /** The last edition: "UC Davis 7s, April 2026". */
  name: z.string().min(1),
  region: z.enum(PAST_REGIONS),
  /** The last edition's first day, when a source gives it. */
  lastHeld: calendarDateKey.nullable(),
  /** The club calendar's entry for the next edition, when it lists one. */
  calendarId: slugId.nullable(),
  /** One sentence: what the pages said, if anything (a champion named without a table is an edition, not this). */
  note: z.string().min(1),
  /** The pages read. */
  looked: z.array(z.object({ url: httpsUrl, what: z.string().min(1) })).min(1),
});

export const PastMissingFileSchema = z
  .object({
    checkedOn: calendarDateKey,
    events: z.array(PastMissingEventSchema),
  })
  .superRefine((file, ctx) => {
    const seen = new Set<string>();
    file.events.forEach((e, i) => {
      if (seen.has(e.series)) ctx.addIssue({ code: 'custom', message: `duplicate series ${e.series}`, path: ['events', i] });
      seen.add(e.series);
    });
  });

export type PastMissingEvent = z.infer<typeof PastMissingEventSchema>;
export type PastMissingFile = z.infer<typeof PastMissingFileSchema>;
