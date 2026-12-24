/**
 * The contract of data/<sport>/rosters-enrichment.json: what OTHER public sources say of a team and its players, beside
 * MaxPreps' rosters. Two readings of one file, each with its own schema and its own label in a failure
 * (src/store/players/rosters.ts):
 *
 *   - RosterEnrichmentSchema: per player, a value another page gives, or a disagreement with MaxPreps; per team, its
 *     coaches, the pages consulted and the notes. A record is joined to its row on team slug + MaxPreps athleteId
 *     (DATA-SOURCES §1.1j), or, once MaxPreps has reissued or respelled that row, to the row its person (`playerId`) is
 *     on (src/ingest/player-registry/overlay-join.ts). It ignores the keys below.
 *   - TeamFactsFileSchema: per team, what a person found of its roster elsewhere: `otherRosters`, `schoolRoster`,
 *     `listOfRecord`, `listedFills`.
 *
 * It is an overlay, never a replacement (src/ingest/player-registry/team-rosters/ applies it):
 *   1. a value is filled only where MaxPreps has null for that field
 *   2. where a source disagrees with MaxPreps, MaxPreps stays and the disagreement is recorded, unless a person marked
 *      the other page as the right one (`preferred`, `rosterBehind`)
 *   3. every filled value names its source URL, its kind and a confidence
 * A player's own recruiting pages are not here: data/player-accounts.json, src/domain/players/player-profile.ts.
 */

import { z } from 'zod';
import { dateKey, httpUrl, httpsUrl, playerId } from '../../core/schema-primitives';
import { isRefusedPlacement } from '../clubs/reporter-posts';
import { ROSTER_TEAM_COUNT, registryTeamSlug } from './roster-capture-schema';
import { ROSTER_LIST_SOURCES } from './team-rosters-schema';

export const ENRICHMENT_KINDS = [
  /** an official school athletics site (roster page or player profile) */
  'school-site',
  /** an official school roster PDF */
  'school-pdf',
  /** a school newspaper or similar public article */
  'news',
  /** MaxPreps' own JV roster page for the same career id */
  'maxpreps-jv',
  /** a dated class year on a MaxPreps career page plus the years elapsed */
  'maxpreps-career',
  /** a MaxPreps team home page (coach names) */
  'maxpreps-team',
  /** the team's own page on Hudl, kept by its coaches: its roster and the players' profiles */
  'hudl',
] as const;

const enrichmentKind = z.enum(ENRICHMENT_KINDS);

/**
 * The kinds a recorded conflict may cite: every enrichment kind, and two that may only ever say a
 * value disagrees — never fill one, nor list a team's sources. Both name a page about one player that
 * states a class year, which is how a stale MaxPreps grade shows (`rosterBehind` below).
 */
export const CONFLICT_KINDS = [
  ...ENRICHMENT_KINDS,
  /**
   * a player's own recruiting profile: NCSA, SportsRecruits, FieldLevel, Captain U or the like (a Hudl profile is
   * `hudl`)
   */
  'recruiting-profile',
  /** a scouting or recruiting-news service's page for the player: Prep Hoops, On3 and the like */
  'scouting-site',
] as const;

const conflictKind = z.enum(CONFLICT_KINDS);

/**
 * high   an official 2026-27 school roster, or MaxPreps' own data for the same career
 * medium a school-site profile field that is not season-dated, a school-paper statement, or a
 *        derived grade
 * low    a profile field not tied to the season at all
 */
const confidence = z.enum(['high', 'medium', 'low']);

const sourced = {
  kind: enrichmentKind,
  source: httpUrl,
  confidence,
  note: z.string().min(1).nullable(),
};

export const EnrichedGradeSchema = z.object({
  value: z.number().int().min(9).max(12),
  /** true when computed from a class year on another season, not read for this one. */
  derived: z.boolean(),
  ...sourced,
});

/**
 * A name for a row MaxPreps names nobody on: its stat-entry stand-in, "Player #11"
 * (src/domain/names/placeholder-name.ts), which another source ties to a player by the same number on the
 * same team this season. Never a second spelling of a name MaxPreps has (that is `sourceName`).
 */
export const EnrichedNameSchema = z
  .object({
    /** As the source spells it: "First Last". */
    value: z.string().min(1),
    firstName: z.string().min(1),
    lastName: z.string().min(1),
    ...sourced,
  })
  .refine((n) => n.value === `${n.firstName} ${n.lastName}`, 'value must be firstName and lastName joined with a space');

export const EnrichedPositionsSchema = z.object({
  value: z.array(z.string().min(1)).min(1),
  ...sourced,
});

export const EnrichedJerseySchema = z.object({
  value: z.string().min(1),
  ...sourced,
});

export const EnrichedHeightSchema = z
  .object({
    value: z.string().regex(/^\d'\d{1,2}"$/, 'expected feet\'inches"'),
    inches: z.number().int().min(1),
    ...sourced,
  })
  .refine((h) => {
    const m = /^(\d)'(\d{1,2})"$/.exec(h.value);
    return !!m && Number(m[1]) * 12 + Number(m[2]) === h.inches;
  }, 'inches must agree with value');

/** A grade as a conflict records it: "9" to "12". */
const GRADE_TEXT = /^(9|1[0-2])$/;

/**
 * A source that disagrees with MaxPreps. `kept` is what MaxPreps' list says, and what the row shows unless one of the
 * two marks says otherwise.
 *
 * `rosterBehind` (grade conflicts only): the cited page shows that MaxPreps' roster still carries LAST season's grade
 * for this row — the player is one grade above `kept`, so `other` is exactly kept + 1. The row then shows the corrected
 * grade, and a class year a profile, club-tie or commitment source states may be either grade's
 * (src/domain/players/class-years.ts classYearAgrees).
 *
 * `preferred` (any field): a person read both and says the cited page is the right one, so the roster shows `other` in
 * place of the list's own value and prints the list's as the note (a number the coach changed and MaxPreps still shows
 * the old one of, a position MaxPreps has wrong). `note` says why, in a sentence. It holds only while the list still
 * shows `kept`: once a refresh changes the list's value the statement is an ordinary disagreement again, and
 * `pnpm roster-drift` says so (src/ingest/player-registry/team-rosters/). A grade a season behind is
 * `rosterBehind`, never `preferred`: it has its own wording and class-year rule.
 */
export const RosterConflictSchema = z
  .object({
    field: z.enum(['jersey', 'grade', 'position', 'height']),
    kept: z.string().min(1).nullable(),
    other: z.string().min(1),
    kind: conflictKind,
    source: httpUrl,
    note: z.string().min(1).nullable(),
    rosterBehind: z.literal(true).optional(),
    preferred: z.literal(true).optional(),
  })
  .refine((c) => c.preferred === undefined || c.rosterBehind === undefined, {
    message: 'a conflict is rosterBehind or preferred, not both',
    path: ['preferred'],
  })
  .refine((c) => c.preferred === undefined || (c.kept !== null && c.note !== null), {
    message: 'preferred needs the value it replaces (kept) and a note saying why the cited page is the right one',
    path: ['preferred'],
  })
  .refine(
    (c) =>
      c.rosterBehind === undefined ||
      (c.field === 'grade' && c.kept !== null && GRADE_TEXT.test(c.kept) && GRADE_TEXT.test(c.other) &&
        Number(c.other) === Number(c.kept) + 1),
    { message: 'rosterBehind is only for a grade conflict whose other grade is exactly kept + 1', path: ['rosterBehind'] },
  )
  .refine(
    (c) => (c.kind !== 'recruiting-profile' && c.kind !== 'scouting-site') || c.field === 'grade',
    { message: 'a recruiting profile or scouting page is cited only for a grade', path: ['kind'] },
  );

export const EnrichedPlayerSchema = z
  .object({
    /** The MaxPreps row the record was written against: its per-season id. With `fullName`, the first join key. */
    athleteId: z.string().min(1),
    /**
     * The person the record is about: her id in the player registry (data/players.json), written by
     * `pnpm build-players`. It outlasts `athleteId`, which MaxPreps reissues every season and whenever a coach
     * re-enters a roster: a record whose row is gone or respelled follows her to the row she is on
     * (src/ingest/player-registry/overlay-join.ts). Never read by the site.
     */
    playerId: playerId.optional(),
    /** As MaxPreps spells it on that row: a record sits on its own row only under this name. */
    fullName: z.string().min(1),
    /** As the source spells it, when that differs (a nickname, say). */
    sourceName: z.string().min(1).nullable(),
    /**
     * The name of a row MaxPreps names nobody on ("Player #11"); only on such a row
     * (src/ingest/player-registry/team-rosters/ checks).
     */
    name: EnrichedNameSchema.nullable().optional(),
    /** Only where a school source says which squad a row belongs to (Los Gatos). */
    level: z.enum(['varsity', 'jv']).nullable(),
    levelSource: httpUrl.nullable(),
    grade: EnrichedGradeSchema.nullable(),
    positions: EnrichedPositionsSchema.nullable(),
    jersey: EnrichedJerseySchema.nullable(),
    height: EnrichedHeightSchema.nullable(),
    conflicts: z.array(RosterConflictSchema),
    note: z.string().min(1).nullable(),
  })
  .strict()
  .refine(
    (p) =>
      p.sourceName !== null || (p.name ?? null) !== null || p.level !== null || p.grade !== null || p.positions !== null ||
      p.jersey !== null || p.height !== null || p.conflicts.length > 0,
    'an enrichment record must add something',
  )
  .refine((p) => (p.level === null) === (p.levelSource === null), 'level and levelSource go together')
  .refine(
    (p) => p.conflicts.filter((c) => c.rosterBehind).length <= 1,
    'at most one rosterBehind grade conflict per player',
  );

export const RosterCoachSchema = z.object({
  name: z.string().min(1),
  role: z.string().min(1).nullable(),
  source: httpUrl,
});

export const EnrichmentSourceSchema = z.object({
  kind: enrichmentKind,
  url: httpUrl,
  title: z.string().min(1),
  capturedAt: dateKey,
  confidence,
});

export const EnrichedTeamSchema = z
  .object({
    slug: registryTeamSlug,
    sources: z.array(EnrichmentSourceSchema),
    players: z.array(EnrichedPlayerSchema),
    coaches: z.array(RosterCoachSchema),
    notes: z.array(z.string().min(1)),
  })
  .refine(
    (t) => new Set(t.players.map((p) => p.athleteId)).size === t.players.length,
    'athleteIds are not unique within the team',
  );

export const RosterEnrichmentSchema = z
  .object({
    season: z.string().min(1),
    capturedAt: dateKey,
    builtBy: z.string().min(1),
    notes: z.array(z.string().min(1)),
    /** One entry per registry team; a team nothing has been added for has empty lists. */
    teams: z.array(EnrichedTeamSchema).length(ROSTER_TEAM_COUNT),
  })
  .refine((e) => new Set(e.teams.map((t) => t.slug)).size === ROSTER_TEAM_COUNT, 'team slugs are not unique');

export type EnrichedGrade = z.infer<typeof EnrichedGradeSchema>;

export type EnrichedPositions = z.infer<typeof EnrichedPositionsSchema>;

export type EnrichedJersey = z.infer<typeof EnrichedJerseySchema>;

export type EnrichedName = z.infer<typeof EnrichedNameSchema>;

export type EnrichedHeight = z.infer<typeof EnrichedHeightSchema>;

export type RosterConflict = z.infer<typeof RosterConflictSchema>;

export type EnrichedPlayer = z.infer<typeof EnrichedPlayerSchema>;

export type RosterCoach = z.infer<typeof RosterCoachSchema>;

export type EnrichmentSource = z.infer<typeof EnrichmentSourceSchema>;

export type EnrichedTeam = z.infer<typeof EnrichedTeamSchema>;

export type RosterEnrichment = z.infer<typeof RosterEnrichmentSchema>;

/**
 * What other public sources showed for a team's current roster (`otherRosters`):
 *   none         a named search found no current roster anywhere else: `note` says what was looked at
 *   partial      a source names some of the team (a news story's five starters): `summary` says what
 *                it lists and `source` links it
 *   listed       a source publishes the team's whole current varsity list with full names, transcribed as written in
 *                `players`, in the source's order, with whatever of number, grade, position, height and
 *                captaincy it gives. This is the school's own list of the squad
 *                (src/ingest/player-registry/team-rosters/): the list of record while MaxPreps lists nobody, or where
 *                a person says so (`listOfRecord`); otherwise it fills what MaxPreps leaves blank and its
 *                disagreements are kept. The build reads it as a school list, the same shape and rules as a
 *                school's JV list in jv-rosters-school-sites.json (src/ingest/player-registry/school-lists.ts)
 *   not-checked  nobody looked; the default for a team whose entry does not say
 */
const ListedPlayerSchema = z
  .object({
    firstName: z.string().min(1),
    lastName: z.string().min(1),
    /** The source's own position text ("GK"), or null where it gives none: shown through positionFromText. */
    position: z.string().min(1).nullable(),
    /** What else the list gives for the player; left out where it gives none. */
    jersey: z.string().min(1).nullable().optional(),
    grade: z.number().int().min(9).max(12).nullable().optional(),
    height: z.string().regex(/^\d'\d{1,2}"$/, 'expected feet\'inches"').nullable().optional(),
    captain: z.boolean().optional(),
    /**
     * A list this site put together (`assembledHere`) only: the page that places her on the team, which her name
     * is read from (a game story naming her, last season's roster, a named reporter's post: reporter-posts.ts).
     * Required there, and nowhere else.
     */
    source: httpUrl.optional(),
  })
  .strict();

export type ListedPlayer = z.infer<typeof ListedPlayerSchema>;

export const OtherRostersSchema = z.discriminatedUnion('status', [
  z.object({ status: z.literal('none'), checkedOn: dateKey, note: z.string().min(1) }).strict(),
  z
    .object({ status: z.literal('partial'), checkedOn: dateKey, source: httpsUrl, summary: z.string().min(1) })
    .strict(),
  z
    .object({
      status: z.literal('listed'),
      checkedOn: dateKey,
      /** The page the list was read from (http where the site serves no https). */
      source: httpUrl,
      summary: z.string().min(1),
      /**
       * Set where no one source lists the team and this site put the list together from several. The page then calls it
       * that, not the school's list.
       * No one page vouches for such a list, so it is read as its own source (`assembled-roster`, never the school's
       * `school-roster`): each player names the page that places her (`source`), and her row states nothing else.
       * Whatever else is known of her (a grade, positions, a height) is a `listedFills` entry with its own page,
       * kind and, for a grade worked out from another season, `derived`.
       */
      assembledHere: z.literal(true).optional(),
      players: z
        .array(ListedPlayerSchema)
        .min(1)
        .refine(
          (ps) => new Set(ps.map((p) => `${p.firstName} ${p.lastName}`)).size === ps.length,
          'a listed name appears twice',
        ),
    })
    .strict()
    .superRefine((r, ctx) => {
      for (const [i, p] of r.players.entries()) {
        const name = `${p.firstName} ${p.lastName}`;
        if (r.assembledHere !== true) {
          if (p.source !== undefined) ctx.addIssue({ code: 'custom', path: ['players', i, 'source'], message: `"${name}": a per-player source is for a list put together here (assembledHere)` });
          continue;
        }
        if (p.source === undefined) ctx.addIssue({ code: 'custom', path: ['players', i, 'source'], message: `"${name}": a list put together here names the page that places each player` });
        else if (isRefusedPlacement(p.source)) ctx.addIssue({ code: 'custom', path: ['players', i, 'source'], message: `"${name}": social media does not place a player, but for a named reporter's own post` });
        const stated = (['position', 'jersey', 'grade', 'height', 'captain'] as const).filter((f) => p[f] !== undefined && p[f] !== null);
        if (stated.length > 0) {
          ctx.addIssue({ code: 'custom', path: ['players', i], message: `"${name}": a list put together here states no ${stated.join(', ')} of its own; record it in listedFills with its page` });
        }
      }
    }),
  z.object({ status: z.literal('not-checked') }).strict(),
]);

export type OtherRosters = z.infer<typeof OtherRostersSchema>;

/** What a team whose entry does not say has. */
export const NOT_CHECKED: OtherRosters = { status: 'not-checked' };

/**
 * Where the school itself publishes the team's varsity roster: the page on the school's
 * own or official athletics site, whether or not MaxPreps lists the team, saved so the roster can be read from the
 * school the day MaxPreps has none. `season` is the season the page shows ("2026-27", "2025-26", a single year
 * "2026"), or null when it shows none: a page for another season is kept, its season said, and is never a source of
 * players. A page set up for the season with nobody on it yet is kept too (`listsPlayers` false). Only
 * `otherRosters` `listed` puts the school's names on the site. `none`: nothing was found, and `note`
 * says what was looked at. A team with no entry has not been checked. Never rendered.
 */
export const SchoolRosterSchema = z.discriminatedUnion('status', [
  z
    .object({
      status: z.literal('found'),
      checkedOn: dateKey,
      /** The roster page (http where the site serves no https). */
      url: httpUrl,
      season: z.string().regex(/^\d{4}(-\d{2})?$/, 'a season like 2026-27, or a year').nullable(),
      /** The page's own words for the season and level (its heading), or null where it gives none. */
      seasonEvidence: z.string().min(1).nullable(),
      /** Whether the page lists players: a roster page the school has set up for the season and not filled is false. */
      listsPlayers: z.boolean(),
      note: z.string().min(1).optional(),
    })
    .strict(),
  z.object({ status: z.literal('none'), checkedOn: dateKey, note: z.string().min(1) }).strict(),
]);

export type SchoolRoster = z.infer<typeof SchoolRosterSchema>;

/**
 * A person's choice of the list that says who is on a team's squad, where the rule
 * (src/ingest/player-registry/team-rosters/: MaxPreps for varsity where it lists anyone; the fuller list for JV) picks
 * the worse one: MaxPreps still carries last season's team, a coach entered half of it, the school's page is the one
 * kept up. Per level, with the reason and the day it was decided in `basis`. The other list still fills blanks and its
 * disagreements are still shown. A choice of a list that names nobody is not honoured (`pnpm build-players` warns), so
 * a school page taken down never empties a roster.
 */
export const ListOfRecordSchema = z
  .object({
    varsity: z.enum(ROSTER_LIST_SOURCES).optional(),
    jv: z.enum(ROSTER_LIST_SOURCES).optional(),
    basis: z.string().min(1),
  })
  .strict()
  .refine((l) => l.varsity !== undefined || l.jv !== undefined, 'names no level');

export type ListOfRecord = z.infer<typeof ListOfRecordSchema>;

/**
 * A grade another public page gives for a player of the school's own list (`otherRosters` listed), which names her
 * and no MaxPreps row backs, so the overlay's per-row records (joined on a MaxPreps athlete id) cannot carry it: a
 * school's page may list names and no grades where Hudl's roster of the team gives class years. Positions and a height
 * too, which is how a list put together here (`assembledHere`) gives anything beyond a name: each value with the page,
 * kind and confidence it was read with.
 * Named as the list writes her. `pnpm build-players` reads it as the overlay's values for her row
 * (src/ingest/player-registry/registry-sources.ts): it fills only a blank, and a list that states a value keeps it, as
 * the overlay's per-row records do.
 */
const ListedFillSchema = z
  .object({
    firstName: z.string().min(1),
    lastName: z.string().min(1),
    grade: EnrichedGradeSchema.optional(),
    /** For a list put together here, whose rows state nothing but a name (OtherRostersSchema). */
    positions: EnrichedPositionsSchema.optional(),
    height: EnrichedHeightSchema.optional(),
  })
  .strict()
  .refine((f) => f.grade !== undefined || f.positions !== undefined || f.height !== undefined, 'fills nothing');

export type ListedFill = z.infer<typeof ListedFillSchema>;

/** The team facts of the same file. A player filled is one of the team's listed ones, and is filled once. */
export const TeamFactsFileSchema = z.object({
  teams: z.array(
    z
      .object({
        slug: z.string(),
        otherRosters: OtherRostersSchema.optional(),
        schoolRoster: SchoolRosterSchema.optional(),
        listOfRecord: ListOfRecordSchema.optional(),
        listedFills: z.array(ListedFillSchema).min(1).optional(),
      })
      .superRefine((t, ctx) => {
        if (t.listedFills === undefined) return;
        const listed = t.otherRosters?.status === 'listed' ? t.otherRosters.players : [];
        const names = new Set(listed.map((p) => `${p.firstName} ${p.lastName}`));
        const seen = new Set<string>();
        for (const [i, f] of t.listedFills.entries()) {
          const name = `${f.firstName} ${f.lastName}`;
          if (!names.has(name)) {
            ctx.addIssue({ code: 'custom', path: ['listedFills', i], message: `${t.slug}: "${name}" is not on the team's listed otherRosters` });
          }
          if (seen.has(name)) ctx.addIssue({ code: 'custom', path: ['listedFills', i], message: `${t.slug}: "${name}" is filled twice` });
          seen.add(name);
        }
      }),
  ),
});
