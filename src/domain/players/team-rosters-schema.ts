/**
 * The Zod contract for data/<sport>/team-rosters.json: each team's rosters as the site shows them, one varsity
 * and one JV squad per registry team, and one freshman squad in a build that covers the freshman level. Written by
 * `pnpm build-players` (src/ingest/player-registry/team-rosters/build-team-rosters.ts) from the player registry and the
 * lists it was built from; never edited by hand.
 *
 * Why it exists. No source is the record of who is on a team: MaxPreps' roster page is the fullest list for
 * most teams, empty for many, a season behind for some, and a school's own page is sometimes the better
 * list. So a roster here is this site's own, the way a person is (data/players.json) and a game is (the
 * fixture ledger, docs/DATA-SOURCES.md §4.1):
 *
 *   a list     what one source publishes for a squad: MaxPreps' roster page (data/<sport>/rosters.json,
 *              jv-rosters.json, freshman-rosters.json) or the school's own list (rosters-enrichment.json
 *              `otherRosters` listed, jv-rosters-school-sites.json, freshman-rosters-school-sites.json). Kept as
 *              each source gives it; no page reads those files.
 *   a squad    one team at one level. Its `record` names the list that says who is on it ("the list of
 *              record"): chosen by a rule, or by a person where the rule picks the worse list
 *              (rosters-enrichment.json `listOfRecord`). Every other list still speaks: it fills what the
 *              list of record leaves blank, and where it disagrees the disagreement is kept.
 *   a line     one player on the squad, under the registry's id for the person (`playerId`), which no
 *              roster refresh and no new season changes. A row of a list that is nobody the registry
 *              knows (MaxPreps' "Player #11" stand-in, a name two players of one list share) is a line
 *              too, with no `playerId`.
 *
 * A line's values each name where they were read (`from`): the list of record first, then what a person
 * recorded from another public page (the overlay), then the other list. A statement a person has marked as
 * the right one where the list of record is not (the overlay's `rosterBehind`: MaxPreps still shows last
 * season's grade) decides before any list does.
 *
 * Invariants (checked here):
 *   1. one entry per team, unique slugs
 *   2. a squad's lists name each source once; `record` is one of them (or null: nobody is listed)
 *   3. line keys are unique within a squad, and a person has one line in a squad
 *   4. a value and its `from` are set together; a conflict names a value the line does not show
 *   5. height reads feet'inches"
 */

import { z } from 'zod';

import { OBSERVATION_SOURCES } from '../names/observation-sources';
import { dateKey, httpUrl, playerId } from '../../core/schema-primitives';
import { SPORT_IDS } from '../../catalog/sports/current';

const text = z.string().min(1);

/** The sources a squad's list can come from. */
export const ROSTER_LIST_SOURCES = ['maxpreps', 'school'] as const;
export type RosterListSource = (typeof ROSTER_LIST_SOURCES)[number];

export const SQUAD_LEVELS = ['varsity', 'jv', 'freshman'] as const;
export type SquadLevel = (typeof SQUAD_LEVELS)[number];

/** Where a value was read: the registry's observation source, and for the overlay the page and its kind. */
export const CiteSchema = z
  .object({
    src: z.enum(OBSERVATION_SOURCES),
    /** The overlay's source kind ("school-site", "news", …), for `enrichment`. */
    kind: text.optional(),
    /** The page, where the source records one per statement. */
    url: text.optional(),
    /** True for a grade worked out from a class year on another season. */
    derived: z.literal(true).optional(),
    /** True for a statement a person marked as right where the list of record is not. */
    preferred: z.literal(true).optional(),
  })
  .strict();
export type Cite = z.infer<typeof CiteSchema>;

export const LINE_FIELDS = ['jersey', 'grade', 'positions', 'height'] as const;
export type LineField = (typeof LINE_FIELDS)[number];

/** A source that says something else than the line shows. */
export const LineConflictSchema = z
  .object({
    field: z.enum(LINE_FIELDS),
    /** What the line shows, as text; null when it shows nothing for the field. */
    kept: text.nullable(),
    /** What the other source says, as text. */
    other: text,
    src: z.enum(OBSERVATION_SOURCES),
    kind: text.optional(),
    url: text.optional(),
    /**
     * Grade only: the line shows a grade a person marked as the right one (`preferred`), and `other` is
     * the list of record's own, a season behind.
     */
    listBehind: z.literal(true).optional(),
    /**
     * Any field: the line shows a value a person marked as the right one (`preferred`), and `other` is the list of
     * record's own. A grade a season behind is `listBehind` instead.
     */
    listOverruled: z.literal(true).optional(),
  })
  .strict()
  .refine((c) => c.listBehind === undefined || c.listOverruled === undefined, 'a conflict is listBehind or listOverruled, not both');
export type LineConflict = z.infer<typeof LineConflictSchema>;

const HEIGHT = /^\d'\d{1,2}"$/;

export const RosterLineSchema = z
  .object({
    /** The line's key within its squad: the person's id, or `row:…` for a row that is nobody the registry knows. */
    key: text,
    playerId: playerId.nullable(),
    /**
     * The person's official name (data/players.json `name`: what data/player-identity.json decides, else the
     * fullest spelling); for a row that is nobody the registry knows, as the list of record spells it.
     */
    name: text,
    /**
     * The name the roster shows: the official name with the player's nickname in quotes before her last name,
     * 'Ann "Annie" Smith' (src/domain/names/name-parts.ts). Null when she has no nickname, and on a line that shows
     * another name than the official one.
     */
    shownName: text.nullable(),
    firstName: text.nullable(),
    lastName: text.nullable(),
    /** Another source's spelling of the name, when a person recorded one. */
    alsoSpelled: text.nullable(),
    /**
     * The list of record's own name for the row where the line shows another: a spelling other than the official
     * name ("Jing Yi Wang" for Jingyi Wang), or MaxPreps' "Player #11" stand-in that a source named. Where the list of
     * record is the school's and spells the name as shown, MaxPreps' own name for the row. A stat line MaxPreps files
     * under it is this player's.
     */
    listedAs: text.nullable(),
    /** A string on purpose: "00" and "21/88" occur. */
    jersey: text.nullable(),
    grade: z.number().int().min(9).max(12).nullable(),
    /** As the source writes them: MaxPreps' codes or a school's words. */
    positions: z.array(text),
    height: z.string().regex(HEIGHT, 'expected feet\'inches"').nullable(),
    captain: z.boolean(),
    /**
     * Freshman only: the school's own name for the freshman team the player is on, where its list names one
     * because it fields more than one ("Freshman A", "Freshman B": Mitty boys basketball). Absent otherwise.
     */
    squadName: text.optional(),
    /**
     * Where each value shown was read; null beside a blank. `name` is null for a stand-in nobody has named, and for
     * an official name no page of the season spells so (decided across seasons, or by a person in
     * data/player-identity.json): `listedAs` then holds the list's own spelling.
     */
    from: z
      .object({
        name: CiteSchema.nullable(),
        jersey: CiteSchema.nullable(),
        grade: CiteSchema.nullable(),
        positions: CiteSchema.nullable(),
        height: CiteSchema.nullable(),
      })
      .strict(),
    conflicts: z.array(LineConflictSchema),
    /**
     * The MaxPreps rows that are this line (a player MaxPreps lists twice has two), and the career they
     * link: what a stat line joins by, and the page a claimed profile is. null for a line no MaxPreps row backs.
     */
    maxpreps: z
      .object({
        athleteIds: z.array(text).min(1),
        /** Every career those rows link, the first row's first: a player MaxPreps lists twice may have two. */
        careerIds: z.array(text),
        careerId: text.nullable(),
        careerProfileId: text.nullable(),
        careerUrl: httpUrl.nullable(),
      })
      .strict()
      .nullable(),
  })
  .strict()
  .refine((l) => (l.jersey === null) === (l.from.jersey === null), 'jersey and its source go together')
  .refine((l) => (l.grade === null) === (l.from.grade === null), 'grade and its source go together')
  .refine((l) => (l.positions.length === 0) === (l.from.positions === null), 'positions and their source go together')
  .refine((l) => (l.height === null) === (l.from.height === null), 'height and its source go together')
  .refine((l) => (l.playerId === null ? l.key.startsWith('row:') : l.key === l.playerId), 'key is the person\'s id, or row:… for nobody')
  .refine(
    (l) =>
      l.conflicts.every((c) => {
        const shown = c.field === 'grade' ? (l.grade === null ? null : String(l.grade)) : c.field === 'positions' ? (l.positions.length ? l.positions.join(', ') : null) : l[c.field];
        return c.kept === shown && c.other !== shown;
      }),
    'a conflict must cite the value the line shows, and say another',
  );
export type RosterLine = z.infer<typeof RosterLineSchema>;

/**
 * MaxPreps' page states, as data/<sport>/rosters.json records them (src/domain/players/roster-capture-schema.ts
 * TeamRosterStatus).
 */
export const LIST_STATUSES = ['ok', 'empty', 'carried-forward', 'error', 'pending'] as const;

/** One source's list for a squad, as far as a page needs it. */
export const SquadListSchema = z
  .object({
    source: z.enum(ROSTER_LIST_SOURCES),
    /** The page a reader opens to see the same list; null where no public page carries it. */
    url: httpUrl.nullable(),
    /**
     * A list this site put together from several pages (rosters-enrichment.json otherRosters `assembledHere`), not
     * the school's own: its lines cite `assembled-roster`, each at the page that places the player. Off the list of
     * record such a line cites nothing (no one page of it vouches for a spelling); a curated `listOfRecord` that picks
     * it over a MaxPreps list that names players is the one way it is the record then, and its lines cite their own
     * pages as any list of record's do.
     */
    assembled: z.literal(true).optional(),
    /** When the list was read: an ISO timestamp (MaxPreps) or a date key (a school's list); null when it never was. */
    readAt: z.string().min(1).nullable(),
    /** MaxPreps only: what the page read came to. */
    status: z.enum(LIST_STATUSES).optional(),
    /** How many players of this squad the list names (a player it names twice, once). */
    count: z.number().int().min(0),
    /**
     * For a list that is not the list of record: how many of its players the squad's lines do not hold.
     * 0 for the list of record.
     */
    unlisted: z.number().int().min(0),
  })
  .strict();
export type SquadList = z.infer<typeof SquadListSchema>;

export const SquadSchema = z
  .object({
    /** The list that says who is on the squad; null when no list names anybody. */
    record: z.enum(ROSTER_LIST_SOURCES).nullable(),
    /** 'rule': the default rule chose it. 'curated': a person did (rosters-enrichment.json `listOfRecord`). */
    chosenBy: z.enum(['rule', 'curated']),
    /** Every list known for the squad, the list of record first. */
    lists: z.array(SquadListSchema),
    /** The players, in the list of record's own order. */
    players: z.array(RosterLineSchema),
    /**
     * Players the list of record names who are left off this squad because they are on another: for a JV
     * squad, those on the varsity squad (a JV page that carries the whole program); for a freshman squad,
     * those on the varsity or JV squad; for a varsity squad, the rows a school source says are JV (a varsity
     * page that does).
     */
    elsewhere: z.number().int().min(0),
  })
  .strict()
  .superRefine((s, ctx) => {
    const sources = s.lists.map((l) => l.source);
    if (new Set(sources).size !== sources.length) ctx.addIssue({ code: 'custom', message: 'a source is listed twice' });
    if (s.record !== null && sources[0] !== s.record) ctx.addIssue({ code: 'custom', message: 'the list of record must be listed first' });
    if (s.record === null && s.players.length > 0) ctx.addIssue({ code: 'custom', message: 'players without a list of record' });
    const keys = new Set<string>();
    for (const [i, l] of s.players.entries()) {
      if (keys.has(l.key)) ctx.addIssue({ code: 'custom', path: ['players', i], message: `line ${l.key} (${l.name}) is listed twice` });
      keys.add(l.key);
    }
  });
export type Squad = z.infer<typeof SquadSchema>;

/** `freshman` only in a build that covers the freshman level (src/catalog/sports/shape.ts `freshmanSportSeasonId`). */
export const PublishedTeamSchema = z.object({ slug: text, varsity: SquadSchema, jv: SquadSchema, freshman: SquadSchema.optional() }).strict();
export type PublishedTeam = z.infer<typeof PublishedTeamSchema>;

export const TeamRostersFileSchema = z
  .object({
    builtBy: text,
    sport: z.enum(SPORT_IDS),
    /** The season the squads are of ("26-27"). */
    season: z.string().regex(/^\d{2}-\d{2}$/, 'expected a season year like 26-27'),
    /** When MaxPreps' varsity pages were last read as a run (data/<sport>/rosters.json `fetchedAt`). */
    maxprepsReadAt: z.string().min(1),
    /**
     * The day the overlay was last reconciled with the rosters (rosters-enrichment.json `capturedAt`); null without
     * one.
     */
    curatedOn: dateKey.nullable(),
    notes: z.array(text),
    teams: z.array(PublishedTeamSchema),
    /**
     * What the overlay (rosters-enrichment.json) says that no squad shows, each with why, so it is reported and
     * not silently lost (src/domain/players/roster-drift.ts). `key` is the record's MaxPreps athleteId. A whole record
     * no MaxPreps row answers to under the name it gives (a refresh dropped the row, reissued its id, or respelled
     * the name); or, with `field`, one statement of a record that is otherwise read: a name for a row MaxPreps
     * already names, a "roster is a season behind" marker on a row MaxPreps gives no grade.
     */
    unplaced: z.array(z.object({ teamSlug: text, name: text, key: text, what: text, field: z.literal(true).optional() }).strict()),
  })
  .strict()
  .refine((f) => new Set(f.teams.map((t) => t.slug)).size === f.teams.length, 'team slugs are not unique');
export type TeamRostersFile = z.infer<typeof TeamRostersFileSchema>;

export const TEAM_ROSTERS_NOTES = [
  'Each team\'s varsity and JV rosters, and its freshman roster where the sport has a freshman level, as the site shows them. A squad\'s `record` names the list that says who is on it (MaxPreps\' roster page, or the school\'s own list); every line is a person of the player registry (data/players.json `id`) where the registry knows one, and each value names the source it was read from. Written by pnpm build-players; never edited by hand.',
  'To change what a roster shows, change what it is built from: a MaxPreps roster refresh (pnpm fetch-rosters), the overlay (rosters-enrichment.json: a value another public page gives, a recorded disagreement, `listOfRecord` where the school\'s list is the better one), or a school\'s JV or freshman list (jv-rosters-school-sites.json, freshman-rosters-school-sites.json). Then run pnpm build-players.',
];

/**
 * The file as it is written: one line per player, so a roster refresh reads as the players it changed.
 * Byte-stable for the same file, which is what `pnpm build-players --check` compares.
 */
export function formatTeamRosters(f: TeamRostersFile): string {
  const { teams, unplaced, ...head } = f;
  const top = JSON.stringify(head, null, 2).replace(/\n}$/, '');
  const left = unplaced.map((u) => `    ${JSON.stringify(u)}`).join(',\n');
  const squad = (s: Squad): string => {
    const { players, ...rest } = s;
    const lines = players.map((l) => `          ${JSON.stringify(l)}`).join(',\n');
    return `${JSON.stringify(rest).replace(/}$/, '')},"players":[${players.length ? `\n${lines}\n        ` : ''}]}`;
  };
  const body = teams
    .map(
      (t) =>
        `    {\n      "slug": ${JSON.stringify(t.slug)},\n      "varsity": ${squad(t.varsity)},\n      "jv": ${squad(t.jv)}` +
        (t.freshman ? `,\n      "freshman": ${squad(t.freshman)}` : '') +
        `\n    }`,
    )
    .join(',\n');
  return `${top},\n  "teams": [${teams.length ? `\n${body}\n  ` : ''}],\n  "unplaced": [${left ? `\n${left}\n  ` : ''}]\n}\n`;
}
