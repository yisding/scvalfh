/**
 * The Zod contract for data/field-hockey/past-results/<edition>.json: one finished edition of a club tournament,
 * league or national event, its results as its organizer published them (DESIGN §44, DATA-SOURCES §1.16c).
 *
 * One shape for every source, because last season's results were published every way there is: TourneyMachine's
 * pages for the national events (captured by scripts/by-hand/fetch-past-results.ts), and for the Northern California
 * tournaments a tournament site, a club's page, a shared sheet or a write-up of the champions, read by hand. So
 * almost every field is optional or nullable: an edition holds what its source states and nothing else. A
 * write-up that names only the champions is still an edition, with teams and placements and no games.
 *
 * - **Teams** are per division, keyed by `key` (a slug of the name as printed, unique in the division; the page's
 *   anchor). `club` is a club of data/field-hockey/clubs.json, set only when a source ties the team to it
 *   (src/store/tournaments/past-results.ts checks the slug; the edition's `clubNote` says how teams were placed). A
 *   joint squad of two or more clubs on this site (Rush Devils: RUSH and VCRD, DESIGN §51.3) has `club` null and the
 *   clubs in `joint`; the pages list it with each of them. It ties a team's results, never a player, to those clubs.
 * - **Pools** keep the source's order, which is its ranking, and its columns: a column the source does not print
 *   is null, never computed.
 * - **Games** carry the source's number, day, time and field when printed; `stage` is what the source makes the
 *   game ("pool", a "crossover" between pools, a "bracket" game, a "final" or "placement" game it names), `label`
 *   its words for it ("3rd place"). `winner` is the side that scored more, or, in a level game, the one a source
 *   names as winning the shoot-out (the Cal Cup's and Junior Premier Hockey's do, and TourneyMachine's scorers in a
 *   note). TourneyMachine's mark is never one: it sets it on the first side of every level game (DATA-SOURCES §1.16c),
 *   so a game it prints level has a null winner.
 * - **Placements** are only places a source states (TourneyMachine's "Champion", a write-up's "runner-up").
 * - **Rosters** (DESIGN §45): a team's players, only as an organizer, a club or a report published them, and only
 *   in a division of high school age or older. A division with a roster states its `age`; the check below refuses
 *   a roster in any other (U12 and younger, or no age given). A player is a name and the shirt number the source
 *   prints, nothing else (`.strict()`): no grade, class, school, position or contact. Each roster links the page it
 *   is printed on.
 *
 * Invariants (file-level `superRefine`): division slugs unique; team keys unique in a division; a team with `joint`
 * has `club` null and names each club once; every team a pool
 * row, game side or placement names is one of the division's teams; a pool row's team appears once in the
 * division's pools; a winner index points at a side with a team; `end` is not before `start`; a roster names a
 * team of its division once and is in a division whose `age` is in `ROSTER_AGES`.
 */

import { z } from 'zod';

import { calendarDateKey, httpsUrl, slugId } from '../../core/schema-primitives';
import { validateData } from '../../core/schema-primitives';

export const PAST_REGIONS = ['norcal', 'socal', 'national'] as const;
export type PastRegion = (typeof PAST_REGIONS)[number];

export const PAST_STAGES = ['pool', 'crossover', 'bracket', 'final', 'placement', 'league', 'other'] as const;
export type PastStage = (typeof PAST_STAGES)[number];

/**
 * A division's age group, as its name gives it: `open` (any age, adults' teams and youth teams' alike), `adult`
 * (a men's, women's, masters' or super division), or the USA Field Hockey youth groups.
 */
export const PAST_AGES = ['open', 'adult', 'u19', 'u18', 'u16', 'u14', 'u12', 'u10', 'u8'] as const;
export type PastAge = (typeof PAST_AGES)[number];

/**
 * The age groups whose rosters the site may name (DESIGN §45): high school age and older. U14 is the youngest: its
 * players are in the eighth and ninth grades. U12 and younger never.
 */
export const ROSTER_AGES: readonly PastAge[] = ['open', 'adult', 'u19', 'u18', 'u16', 'u14'];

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
  /** A joint squad's clubs of data/field-hockey/clubs.json, two or more, only with `club` null (DESIGN §51.3). */
  joint: z.array(slugId).min(2).optional(),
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
  /** The side that won; null for no result and for a level game whose shoot-out winner no source names. */
  winner: z.union([z.literal(0), z.literal(1)]).nullable(),
});

export const PastPlacementSchema = z.object({
  place: z.number().int().min(1),
  team: slugId,
});

export const PastRosterPlayerSchema = z
  .object({
    /**
     * As the source prints it; a "SURNAME Given" listing is put in "Given SURNAME" order, its letters unchanged. No
     * parenthesis: a source's "(GK)" or "(C)" is a position or a role, which a roster does not carry.
     */
    name: z
      .string()
      .min(1)
      .regex(/^[^()]+$/, 'a roster name carries no "(GK)", "(C)" or other parenthesis'),
    /** The shirt number, when the source prints one (a list's running count is not). */
    number: z.number().int().min(0).max(999).nullable(),
  })
  .strict();

export const PastRosterSchema = z
  .object({
    /** The team's key in the division. */
    team: slugId,
    /** The page the roster is printed on: a team's page, a club's page, a sheet or a report. */
    url: httpsUrl,
    /** In the source's order. */
    players: z.array(PastRosterPlayerSchema).min(1),
  })
  .strict();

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
  /** The age group, as the division's name gives it; required for `rosters`. */
  age: z.enum(PAST_AGES).nullable().optional(),
  /** Teams' published rosters (DESIGN §45), only in a division of `ROSTER_AGES`. */
  rosters: z.array(PastRosterSchema).optional(),
});

export const PastEditionSchema = z
  .object({
    /**
     * The edition: "sunshine-showcase-2026". Its pages are /tournaments/<series>/<id without "<series>-"> (DESIGN §58).
     */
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
    /**
     * Where the next edition is on this site: the club calendar's entry, or the event's own page by its series' short
     * address ('/festival', src/domain/tournaments/editions.ts `shortPath`), which always stands for the series'
     * current edition (DESIGN §57.4).
     */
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
        if (t.joint && t.club !== null) issue(`${t.key} has a club and a joint squad's clubs: one or the other`, [...at, 'teams', ti, 'joint']);
        if (t.joint && new Set(t.joint).size !== t.joint.length) issue(`${t.key} names a joint squad's club twice`, [...at, 'teams', ti, 'joint']);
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
      const rostered = new Set<string>();
      (d.rosters ?? []).forEach((r, ri) => {
        const path = [...at, 'rosters', ri];
        known(r.team, path);
        if (rostered.has(r.team)) issue(`${r.team} has two rosters`, path);
        rostered.add(r.team);
        if (!d.age || !ROSTER_AGES.includes(d.age)) issue(`a roster in a division of age ${d.age ?? 'not given'}: only ${ROSTER_AGES.join(', ')}`, path);
      });
    });
  });

/** The clubs on this site a team is tied to: its `club`, or a joint squad's clubs (DESIGN §51.3); [] for neither. */
export function teamClubSlugs(t: { club: string | null; joint?: readonly string[] }): string[] {
  return t.club !== null ? [t.club] : [...(t.joint ?? [])];
}

export type PastSource = z.infer<typeof PastSourceSchema>;
export type PastTeam = z.infer<typeof PastTeamSchema>;
export type PastPoolRow = z.infer<typeof PastPoolRowSchema>;
export type PastPool = z.infer<typeof PastPoolSchema>;
export type PastSide = z.infer<typeof PastSideSchema>;
export type PastGame = z.infer<typeof PastGameSchema>;
export type PastPlacement = z.infer<typeof PastPlacementSchema>;
export type PastRosterPlayer = z.infer<typeof PastRosterPlayerSchema>;
export type PastRoster = z.infer<typeof PastRosterSchema>;
export type PastDivision = z.infer<typeof PastDivisionSchema>;
export type PastEdition = z.infer<typeof PastEditionSchema>;

/**
 * data/field-hockey/past-results-missing.json: the events whose last edition we looked for and found no public
 * results of, each with the pages read, so the hub can say so instead of leaving the event out (DESIGN §8, §44).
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

/** The folder, relative to the project root. */
export const RANKING_RESULTS_DIR = 'data/field-hockey/ranking-results';

/** One file, validated against the schema. Tests call it on files built in memory. */
export function loadPastEdition(raw: unknown): PastEdition {
  return validateData('past-results', PastEditionSchema, raw);
}
