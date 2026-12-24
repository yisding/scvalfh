/**
 * The read API for the rosters every page shows: each registry team's varsity and JV squad, from
 * data/<sport>/team-rosters.json (src/domain/players/team-rosters-schema.ts).
 *
 * That file is this site's own account of who is on a team, built by `pnpm build-players` from the player
 * registry and the lists it was built from (src/ingest/player-registry/team-rosters/build-team-rosters.ts). No page reads a source's own
 * roster file: MaxPreps' roster pages (data/<sport>/rosters.json, jv-rosters.json) and the schools' own lists
 * are what a squad is BUILT from, and each squad says which of them is its list of record. So a row here is a
 * person of the registry (`playerId`, which no roster refresh and no new season changes), and what is filed
 * under a person (her recruiting pages, club ties, commitment: src/store/players/player-index.ts, clubs.ts, commits.ts)
 * finds her row by that id, with no source's row id in between.
 *
 * What this module adds to the file, at load:
 *   - each row in the shape the pages read (MergedPlayer), every value tagged with where it was read: the squad's
 *     list of record, or another page (the overlay's, or the other list's), which the team page marks †
 *   - each row's own recruiting pages (data/player-accounts.json through the player index), held to the row: a
 *     class year a page states must agree with the grade the row shows, and a MaxPreps career page shows only on
 *     a row one of whose MaxPreps rows is of that career. A page that fails is roster drift
 *     (src/domain/players/roster-drift.ts): left off the row and reported
 *   - the team's curated facts from data/<sport>/rosters-enrichment.json, which are about the team and not a row:
 *     its coaches, the pages consulted, the notes, and what other public sources showed for its roster
 *     (`otherRosters`, `schoolRoster`, `listOfRecord`)
 *   - the overlay's records no roster row answers to any more (the file's `unplaced`), reported as drift
 *
 * Both files are imported so the build bundles them (a Worker has no project filesystem) and validated once at
 * module scope, so a bad file fails at import time rather than half-way through a render. `SCVAL_TEAM_ROSTERS` /
 * `SCVAL_ROSTERS_ENRICHMENT` swap in other files through node:fs (Node only; never set them on a Worker).
 */

import { z } from 'zod';
import bundledEnrichmentFieldHockey from '../../../data/field-hockey/rosters-enrichment.json';
import bundledEnrichmentBasketball from '../../../data/basketball/rosters-enrichment.json';
import bundledEnrichmentVolleyball from '../../../data/volleyball/rosters-enrichment.json';
import bundledEnrichmentSoccer from '../../../data/soccer/rosters-enrichment.json';
import bundledEnrichmentValSoccer from '../../../data/val-soccer/rosters-enrichment.json';
import bundledTeamRostersFieldHockey from '../../../data/field-hockey/team-rosters.json';
import bundledTeamRostersBasketball from '../../../data/basketball/team-rosters.json';
import bundledTeamRostersVolleyball from '../../../data/volleyball/team-rosters.json';
import bundledTeamRostersSoccer from '../../../data/soccer/team-rosters.json';
import bundledTeamRostersValSoccer from '../../../data/val-soccer/team-rosters.json';
import { readOverride } from '../data-file';
import {
  CONFLICT_KINDS,
  EnrichedGradeSchema,
  EnrichedHeightSchema,
  EnrichedPositionsSchema,
  RosterEnrichmentSchema,
  type EnrichedTeam,
  type EnrichmentSource,
  type PlayerProfile,
  type RosterCoach,
  type RosterEnrichment,
} from '../../domain/players/rosters-schema';
import { maxPrepsCareerId } from '../../domain/players/accounts-schema';
import { accountsOfPerson, assertPlayerIndexSeason, isCareerPage } from './player-index';
import { nicknameInQuotes } from '../../domain/names/nickname-quotes';
import { isRefusedPlacement } from '../../domain/clubs/reporter-posts';
import { reportDrift, type RosterDrift } from '../../domain/players/roster-drift';
import {
  ROSTER_LIST_SOURCES,
  SQUAD_LEVELS,
  TeamRostersFileSchema,
  type Cite,
  type LineConflict,
  type RosterLine,
  type RosterListSource,
  type Squad,
  type SquadLevel,
  type SquadList,
  type TeamRostersFile,
} from '../../domain/players/team-rosters-schema';
import { dateKey, httpUrl, httpsUrl, validateData } from '../../core/schema-primitives';
import { SPORT_ID } from '../../catalog/sports/current';
import { getTeamBySlug } from '../../catalog/teams/teams';
import type { TeamSlug } from '../../model/ids';

/** Names this module in a failed override read. */
const MODULE = 'src/store/players/rosters.ts';

/** This build's copy (data/<sport>/: src/catalog/sports/current.ts DATA_DIR). */
const bundledEnrichment = process.env.SCVAL_SPORT === 'basketball' ? bundledEnrichmentBasketball : process.env.SCVAL_SPORT === 'volleyball' ? bundledEnrichmentVolleyball : process.env.SCVAL_SPORT === 'val-soccer' ? bundledEnrichmentValSoccer : process.env.SCVAL_SPORT === 'soccer' ? bundledEnrichmentSoccer : bundledEnrichmentFieldHockey;
/** This build's copy (data/<sport>/: src/catalog/sports/current.ts DATA_DIR). */
const bundledTeamRosters = process.env.SCVAL_SPORT === 'basketball' ? bundledTeamRostersBasketball : process.env.SCVAL_SPORT === 'volleyball' ? bundledTeamRostersVolleyball : process.env.SCVAL_SPORT === 'val-soccer' ? bundledTeamRostersValSoccer : process.env.SCVAL_SPORT === 'soccer' ? bundledTeamRostersSoccer : bundledTeamRostersFieldHockey;

/** What MaxPreps' read of a team's roster page came to (src/domain/players/rosters-schema.ts TeamRosterStatus). */
export type TeamRosterStatus = NonNullable<SquadList['status']>;
/**
 * What OTHER public sources showed for a team's current roster, recorded per team in
 * rosters-enrichment.json (`otherRosters`):
 *   none         a named search found no current roster anywhere else: `note` says what was looked at
 *   partial      a source names some of the team (a news story's five starters): `summary` says what
 *                it lists and `source` links it
 *   listed       a source publishes the team's whole current varsity list with full names (Marina's
 *                athletics site, Newport Harbor's team site, 2026-11-26), transcribed as written in
 *                `players`, in the source's order, with whatever of number, grade, position, height and
 *                captaincy it gives. This is the school's own list of the squad
 *                (src/ingest/player-registry/team-rosters/build-team-rosters.ts): the list of record while MaxPreps lists nobody, or where
 *                a person says so (`listOfRecord`); otherwise it fills what MaxPreps leaves blank and its
 *                disagreements are kept. The build reads it as a school list, the same shape and rules as a
 *                school's JV list in jv-rosters-school-sites.json (src/ingest/player-registry/school-lists.ts)
 *   not-checked  nobody looked; the default for a team whose entry does not say
 * It sits beside src/domain/players/rosters-schema.ts' team record (whose schema ignores unknown keys) and is
 * validated here, at load.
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
       * Set where no one source lists the team and this site put the list together from several (owner decision,
       * 2026-12-19: Sacred Heart Prep girls soccer's partial list). The page then calls it that, not the school's list.
       * No one page vouches for such a list, so it is read as its own source (`assembled-roster`, never the school's
       * `school-roster`): each player names the page that places her (`source`), and her row states nothing else.
       * Whatever else is known of her (a grade, positions, a height) is a `listedFills` entry with its own page,
       * kind and, for a grade worked out from another season, `derived` (CodeRabbit on #382, 2026-12-19).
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

const NOT_CHECKED: OtherRosters = { status: 'not-checked' };

/**
 * Where the school itself publishes the team's varsity roster (owner decision, 2026-11-28): the page on the school's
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
 * (src/ingest/player-registry/team-rosters/build-team-rosters.ts: MaxPreps for varsity where it lists anyone; the fuller list for JV) picks the
 * worse one: MaxPreps still carries last season's team, a coach entered half of it, the school's page is the one
 * kept up. Per level, with the reason and the day it was decided in `basis`. The other list still fills blanks and
 * its disagreements are still shown. A choice of a list that names nobody is not honoured (`pnpm build-players`
 * warns), so a school page taken down never empties a roster.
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
 * and no MaxPreps row backs, so the overlay's per-row records (joined on a MaxPreps athlete id) cannot carry it
 * (2026-12-13: Newport Harbor's team site lists 20 names and no grades; Hudl's roster of the team gives class years).
 * Since 2026-12-19 also positions and a height, which is how a list put together here (`assembledHere`) gives
 * anything beyond a name: each value with the page, kind and confidence it was read with.
 * Named as the list writes her. `pnpm build-players` reads it as the overlay's values for her row
 * (src/ingest/player-registry/registry-sources.ts): it fills only a blank, and a list that states a value keeps it, as the overlay's
 * per-row records do.
 */
const ListedFillSchema = z
  .object({
    firstName: z.string().min(1),
    lastName: z.string().min(1),
    grade: EnrichedGradeSchema.optional(),
    /** Since 2026-12-19, for a list put together here, whose rows state nothing but a name (OtherRostersSchema). */
    positions: EnrichedPositionsSchema.optional(),
    height: EnrichedHeightSchema.optional(),
  })
  .strict()
  .refine((f) => f.grade !== undefined || f.positions !== undefined || f.height !== undefined, 'fills nothing');
export type ListedFill = z.infer<typeof ListedFillSchema>;

const TeamFactsFileSchema = z.object({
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

/** The graduation year of a player in `grade` during `season`: in "26-27" a senior is class of 2027. */
export function classOf(season: string, grade: number): number {
  const m = /^(\d{2})-(\d{2})$/.exec(season);
  if (!m) throw new Error(`src/store/players/rosters.ts: cannot read season "${season}"`);
  return 2000 + Number(m[2]) + (12 - grade);
}

// ---------------------------------------------------------------- a row

/**
 * The kinds of page a value or a disagreement cites: the overlay's kinds, and MaxPreps' own roster pages as the other
 * list (its varsity page, and its freshman page on a freshman row; its JV page is the overlay's `maxpreps-jv`).
 */
/**
 * `placement`: on a list put together here (`assembledHere`), the page that places a player on the team and spells
 * her so (a game story, last season's roster). It backs a name only.
 */
export type RowSourceKind = (typeof CONFLICT_KINDS)[number] | 'maxpreps-roster' | 'maxpreps-freshman' | 'placement';

/** A page other than the squad's list of record that a row's value was read from. */
export interface RowSource {
  kind: RowSourceKind;
  /** The page; null for a school's list no public page carries. */
  source: string | null;
  /** true for a grade worked out from a class year on another season. */
  derived: boolean;
  /** true for a value shown in place of the list of record's own (a grade the list is a season behind on). */
  preferred: boolean;
}

/** Where a row's value came from: the squad's list of record, another page, or nowhere (a blank). */
export type FieldProvenance = 'list' | RowSource | null;

/** A source that says something else than the row shows. */
export interface RowConflict {
  field: 'jersey' | 'grade' | 'position' | 'height';
  /** What the row shows, as text; null when it shows nothing for the field. */
  kept: string | null;
  other: string;
  kind: RowSourceKind;
  source: string | null;
  /**
   * Grade only: `other` is the list of record's own grade, a season behind, and the row shows the grade a person
   * marked as the right one from the page its provenance names.
   */
  listBehind: boolean;
  /**
   * Any field: `other` is the list of record's own value, and the row shows the one a person marked as right
   * from the page its provenance names (the overlay's `preferred`).
   */
  listOverruled: boolean;
  /**
   * The list of record names the player twice, and `other` is what its other row says: a disagreement of the list
   * with itself (Milpitas basketball's MaxPreps roster has one player as #12 and as #20).
   */
  listTwice: boolean;
}

const GRADE_CLASSES = ['Fr.', 'So.', 'Jr.', 'Sr.'] as const;

/** One player on a squad, as the pages read the row. */
export interface MergedPlayer {
  /** The row's key within its squad: the person's registry id, or `row:…` for a row that is nobody the registry knows. */
  key: string;
  /** The person (data/players.json `id`); null for MaxPreps' unnamed stand-in and a name two players of a list share. */
  playerId: string | null;
  /** The MaxPreps roster rows that are this player: what a stat line joins by. [] for a row no MaxPreps row backs. */
  athleteIds: readonly string[];
  /** The first of them, or null. */
  athleteId: string | null;
  careerId: string | null;
  careerProfileId: string | null;
  careerUrl: string | null;
  firstName: string | null;
  lastName: string | null;
  fullName: string;
  /**
   * The name the site shows: `fullName` with her nickname in quotes before her last name ('Samantha "Sam"
   * Alvarado-Castillo', lib/players/nickname.ts), else `fullName` with any nickname it carries in quotes
   * (src/domain/names/nickname-quotes.ts). For display only: every join goes by `fullName`.
   */
  shownName: string;
  /** A string on purpose: "00" and "21/88" occur. */
  jersey: string | null;
  grade: number | null;
  /** "Sr." / "Jr." / "So." / "Fr.", in step with `grade`. */
  gradeClass: (typeof GRADE_CLASSES)[number] | null;
  /** MaxPreps' codes, or a school's own words (`positionsInWords`). */
  positions: string[];
  /** `positions` joined with ", "; null when blank. */
  position: string | null;
  /** true when `positions` are a school list's own words ("Midfield", "Winger/Striker"), not MaxPreps' codes. */
  positionsInWords: boolean;
  height: string | null;
  heightInches: number | null;
  isCaptain: boolean;
  /** As another source spells the name, when a person recorded it. */
  sourceName: string | null;
  /**
   * The list of record's own name for the row where the row shows another: a spelling other than the official
   * name, or MaxPreps' stand-in ("Player #11") where a source named the player; null otherwise.
   */
  listedAs: string | null;
  /** The squad the row is on. */
  level: SquadLevel;
  /** A freshman row only: the school's name for the freshman team the player is on, where it fields two ("Freshman A"). */
  squadName: string | null;
  provenance: {
    /**
     * null on MaxPreps' "Player #11" stand-in until a source names it, and on an official name no page of the
     * season spells so (decided across seasons, or by a person).
     */
    name: FieldProvenance;
    grade: FieldProvenance;
    positions: FieldProvenance;
    jersey: FieldProvenance;
    height: FieldProvenance;
  };
  /** Sources that disagree with the value shown. */
  conflicts: RowConflict[];
  /** The player's own recruiting pages (NCSA and the like), in data/player-accounts.json's order. */
  profiles: PlayerProfile[];
}

/** What the class-year helpers read from a row: its grade and its recorded conflicts. */
type GradedRow = { grade: number | null; conflicts: readonly Pick<RowConflict, 'field' | 'other' | 'listBehind'>[] };

/**
 * The list of record's own grade for a row that shows a corrected one (a `listBehind` conflict): last season's,
 * a grade below what the row shows. null for every other row.
 */
export function listBehindGrade(p: Pick<GradedRow, 'conflicts'>): number | null {
  const c = p.conflicts.find((x) => x.field === 'grade' && x.listBehind);
  return c ? Number(c.other) : null;
}

/** The grade a row shows, which is the one the recruiting pages read its class year from. */
export function effectiveGrade(p: Pick<GradedRow, 'grade'>): number | null {
  return p.grade;
}

/** The class a row's player graduates with; null without a grade. */
export function effectiveClassOf(season: string, p: Pick<GradedRow, 'grade'>): number | null {
  return p.grade === null ? null : classOf(season, p.grade);
}

/**
 * Whether a class year a source states agrees with a row: true for a row with no grade, else when it is the
 * class of the grade the row shows or, for a row whose list of record is a season behind (`listBehind`), the
 * class that list's own grade would mean: a page that copies the roster is not wrong about who she is.
 * The one test profiles (below), club ties and commitments (src/store/players/roster-join.ts) share.
 */
export function classYearAgrees(season: string, p: GradedRow, stated: number): boolean {
  if (p.grade === null) return true;
  if (stated === classOf(season, p.grade)) return true;
  const behind = listBehindGrade(p);
  return behind !== null && stated === classOf(season, behind);
}

/**
 * Which of a person's recruiting pages her row shows, and the drift of each it leaves out. A page stating a class
 * year the row's grade does not agree with is left out. So is a MaxPreps career page that is not the page of a career
 * MaxPreps lists on this varsity row: the roster stopped listing the player under that career, or the link was never
 * hers. Both are drift (src/domain/players/roster-drift.ts), reported and never a failed load, so a roster refresh that
 * drops one player costs that player's link and nothing else. A JV or freshman row never shows a career page, which is
 * the rule (SQUADS below) and no drift. A person with several career pages (two careers MaxPreps gave her) shows on each row
 * the page of its own career; the others are her other careers', left out without drift, unless none is this row's.
 */
export function pagesForRow(a: {
  season: string;
  teamSlug: string;
  level: SquadLevel;
  row: GradedRow & Pick<MergedPlayer, 'fullName'>;
  playerId: string;
  /** The MaxPreps careers of the row's own MaxPreps rows. */
  careers: readonly string[];
  accounts: readonly PlayerProfile[];
}): { profiles: PlayerProfile[]; drift: RosterDrift[] } {
  const drift: RosterDrift[] = [];
  const leftOut = (what: string) => drift.push({ file: 'player-accounts', teamSlug: a.teamSlug, who: a.row.fullName, key: a.playerId, what, leftOut: 'field' });
  const ownCareer = (url: string) => a.careers.some((c) => isCareerPage(url, c));
  const anyOwn = a.accounts.some((x) => x.platform === 'maxpreps' && ownCareer(x.url));
  const profiles = a.accounts.filter((x) => {
    if (x.platform === 'maxpreps') {
      if (a.level !== 'varsity') return false;
      if (!ownCareer(x.url)) {
        if (anyOwn) return false;
        leftOut(`MaxPreps career page ${maxPrepsCareerId(x.url) ?? x.url} is not a career MaxPreps lists on this roster row`);
        return false;
      }
    }
    if (x.classOf !== null && !classYearAgrees(a.season, a.row, x.classOf)) {
      leftOut(`${x.platform} profile says class of ${x.classOf}, the ${a.level === 'jv' ? 'JV list' : a.level === 'freshman' ? 'freshman list' : 'roster'} shows grade ${a.row.grade}`);
      return false;
    }
    return true;
  });
  return { profiles, drift };
}

// ---------------------------------------------------------------- the files

const file: TeamRostersFile = validateData('team-rosters', TeamRostersFileSchema, readOverride(MODULE, 'SCVAL_TEAM_ROSTERS', bundledTeamRosters));
if (file.sport !== SPORT_ID) throw new Error(`team-rosters is ${file.sport}'s, this build is ${SPORT_ID}'s`);
assertPlayerIndexSeason(file.season);

function loadEnrichment(): RosterEnrichment {
  const enrichment = validateData('rosters-enrichment', RosterEnrichmentSchema, readOverride(MODULE, 'SCVAL_ROSTERS_ENRICHMENT', bundledEnrichment));
  if (enrichment.season !== file.season) {
    throw new Error(`rosters-enrichment is for season ${enrichment.season}, rosters for ${file.season}`);
  }
  const known = new Set(file.teams.map((t) => t.slug));
  for (const team of enrichment.teams) {
    if (!known.has(team.slug)) throw new Error(`rosters-enrichment: ${team.slug} / -: no such team in team-rosters.json`);
  }
  return enrichment;
}

const enrichment = loadEnrichment();
const teamFacts = validateData('rosters-enrichment team facts', TeamFactsFileSchema, readOverride(MODULE, 'SCVAL_ROSTERS_ENRICHMENT', bundledEnrichment));
const OTHER_ROSTERS = new Map(teamFacts.teams.map((t) => [t.slug, t.otherRosters ?? NOT_CHECKED]));
const SCHOOL_ROSTERS = new Map(teamFacts.teams.flatMap((t) => (t.schoolRoster ? [[t.slug, t.schoolRoster] as const] : [])));
const LIST_OF_RECORD = new Map(teamFacts.teams.flatMap((t) => (t.listOfRecord ? [[t.slug, t.listOfRecord] as const] : [])));
const ENRICHMENT_BY_SLUG = new Map<string, EnrichedTeam>(enrichment.teams.map((t) => [t.slug, t]));

// What the overlay says that no squad shows (a record no roster row answers to any more, a statement the list rules out): said.
for (const u of file.unplaced) {
  reportDrift({ file: 'rosters-enrichment', teamSlug: u.teamSlug, who: u.name, key: u.key, what: u.what, leftOut: u.field ? 'field' : 'record' });
}

/** The school's own varsity roster page for the team (SchoolRosterSchema), or null when the team has not been checked. */
export function getSchoolRoster(slug: string): SchoolRoster | null {
  return SCHOOL_ROSTERS.get(slug) ?? null;
}

/** A person's choice of list of record for the team (ListOfRecordSchema), or null: the rule decides. */
export function getListOfRecord(slug: string): ListOfRecord | null {
  return LIST_OF_RECORD.get(slug) ?? null;
}

// ---------------------------------------------------------------- lines → rows

const LIST_SRC: Record<RosterListSource, Record<SquadLevel, Cite['src']>> = {
  maxpreps: { varsity: 'maxpreps-roster', jv: 'maxpreps-jv-roster', freshman: 'maxpreps-freshman-roster' },
  school: { varsity: 'school-roster', jv: 'school-jv-roster', freshman: 'school-freshman-roster' },
};

const KINDS: ReadonlySet<string> = new Set(CONFLICT_KINDS);

/** The kind of page a cite is, as the pages name kinds. */
function kindOf(c: { src: Cite['src']; kind?: string }, where: string): RowSourceKind {
  if (c.src === 'enrichment') {
    if (c.kind === undefined || !KINDS.has(c.kind)) throw new Error(`team-rosters: ${where}: an overlay statement of kind "${c.kind}"`);
    return c.kind as RowSourceKind;
  }
  if (c.src === 'maxpreps-roster') return 'maxpreps-roster';
  if (c.src === 'assembled-roster') return 'placement';
  if (c.src === 'maxpreps-jv-roster') return 'maxpreps-jv';
  if (c.src === 'maxpreps-freshman-roster') return 'maxpreps-freshman';
  if (c.src === 'school-roster' || c.src === 'school-jv-roster' || c.src === 'school-freshman-roster') return 'school-site';
  throw new Error(`team-rosters: ${where}: a value read from ${c.src}`);
}

function inches(height: string | null): number | null {
  const m = height === null ? null : /^(\d)'(\d{1,2})"$/.exec(height);
  return m ? Number(m[1]) * 12 + Number(m[2]) : null;
}

/** One line of a squad as a row, before its profiles. */
function rowOf(slug: string, level: SquadLevel, record: RosterListSource, l: RosterLine): MergedPlayer {
  const where = `${slug} / ${l.name}`;
  const own = LIST_SRC[record][level];
  // A list put together here is a school list's stand-in (src/ingest/player-registry/school-lists.ts `assembled`): its rows are the list's.
  const isOwn = (src: Cite['src']) => src === own || (record === 'school' && src === 'assembled-roster');
  // Such a list's row is read from its own page, which the row names and links (the Sources line), like a value read elsewhere.
  const placed = (c: Cite) => c.src === 'assembled-roster' && c.url !== undefined;
  const tag = (c: Cite | null): FieldProvenance =>
    c === null
      ? null
      : isOwn(c.src) && !placed(c)
        ? 'list'
        : { kind: kindOf(c, where), source: c.url ?? null, derived: c.derived === true, preferred: c.preferred === true };
  const conflict = (c: LineConflict): RowConflict => ({
    field: c.field === 'positions' ? 'position' : c.field,
    kept: c.kept,
    other: c.other,
    kind: kindOf(c, where),
    source: c.url ?? null,
    listBehind: c.listBehind === true,
    listOverruled: c.listOverruled === true,
    listTwice: isOwn(c.src) && c.listBehind !== true && c.listOverruled !== true,
  });
  return {
    key: l.key,
    playerId: l.playerId,
    athleteIds: l.maxpreps?.athleteIds ?? [],
    athleteId: l.maxpreps?.athleteIds[0] ?? null,
    careerId: l.maxpreps?.careerId ?? null,
    careerProfileId: l.maxpreps?.careerProfileId ?? null,
    careerUrl: l.maxpreps?.careerUrl ?? null,
    firstName: l.firstName,
    lastName: l.lastName,
    fullName: l.name,
    shownName: l.shownName ?? nicknameInQuotes(l.name),
    jersey: l.jersey,
    grade: l.grade,
    gradeClass: l.grade === null ? null : GRADE_CLASSES[l.grade - 9],
    positions: [...l.positions],
    position: l.positions.length ? l.positions.join(', ') : null,
    positionsInWords: l.from.positions?.src === 'school-roster' || l.from.positions?.src === 'school-jv-roster' || l.from.positions?.src === 'school-freshman-roster',
    height: l.height,
    heightInches: inches(l.height),
    isCaptain: l.captain,
    sourceName: l.alsoSpelled,
    listedAs: l.listedAs,
    level,
    squadName: l.squadName ?? null,
    provenance: { name: tag(l.from.name), grade: tag(l.from.grade), positions: tag(l.from.positions), jersey: tag(l.from.jersey), height: tag(l.from.height) },
    conflicts: l.conflicts.map(conflict),
    profiles: [],
  };
}

/** One MaxPreps or school list of a squad, as a page names it. */
export type RosterList = SquadList;

/** A team's squad at one level, as the pages read it. */
export interface TeamSquad {
  /** The list that says who is on the squad; null when no list names anybody. */
  record: RosterListSource | null;
  /** 'curated' when a person chose the list (rosters-enrichment.json `listOfRecord`). */
  chosenBy: Squad['chosenBy'];
  /** Every list known for the squad, the list of record first. */
  lists: readonly RosterList[];
  /** The players, in the list of record's own order. */
  players: MergedPlayer[];
  /** Players the list of record names who are left off because they are on the team's other squad. */
  elsewhere: number;
}

export interface MergedTeamRoster {
  slug: TeamSlug;
  /** The registry team's name (src/catalog/teams/teams.ts). */
  name: string;
  /** The list the varsity squad is read from; null when no list names anybody. */
  record: RosterListSource | null;
  /** MaxPreps' own roster page for the team: what its read came to, the page, and when it was read. */
  status: TeamRosterStatus;
  rosterUrl: string | null;
  fetchedAt: string | null;
  /** Every list known for the varsity squad, the list of record first. */
  lists: readonly RosterList[];
  /** The varsity squad, in the list of record's order. */
  players: MergedPlayer[];
  /** Rows of the varsity list of record a school source says are JV: on the JV squad, not here. */
  jvLeftOut: number;
  coaches: RosterCoach[];
  /** The non-MaxPreps sources consulted for this team. */
  sources: EnrichmentSource[];
  /** The enrichment file's notes for this team (what was tried, what was left out). */
  enrichmentNotes: string[];
  /** What other public sources showed for the current roster ('not-checked' unless the file says). */
  otherRosters: OtherRosters;
}

interface Loaded {
  varsity: TeamSquad;
  jv: TeamSquad;
  /** null in a build that covers no freshman level. */
  freshman: TeamSquad | null;
}

/** A team's squads that list players, varsity first. */
const squadsOf = (l: Loaded): TeamSquad[] => [l.varsity, l.jv, ...(l.freshman ? [l.freshman] : [])];

/**
 * Every squad's rows, each with its player's recruiting pages. A person's pages show on one row: her varsity row,
 * else her JV row, else her freshman row (a team's JV squad never repeats a varsity player, nor its freshman squad a
 * varsity or JV one), and of two teams that both list her, the first in the file's order. A MaxPreps career page
 * shows on a varsity row one of whose MaxPreps rows is of that career, and never on a JV or freshman row.
 */
const SQUADS: ReadonlyMap<string, Loaded> = (() => {
  const out = new Map<string, Loaded>();
  const squad = (slug: string, level: SquadLevel, s: Squad): TeamSquad => ({
    record: s.record,
    chosenBy: s.chosenBy,
    lists: s.lists,
    players: s.record === null ? [] : s.players.map((l) => rowOf(slug, level, s.record as RosterListSource, l)),
    elsewhere: s.elsewhere,
  });
  for (const t of file.teams) {
    out.set(t.slug, { varsity: squad(t.slug, 'varsity', t.varsity), jv: squad(t.slug, 'jv', t.jv), freshman: t.freshman ? squad(t.slug, 'freshman', t.freshman) : null });
  }

  const home = new Map<string, MergedPlayer>();
  for (const level of SQUAD_LEVELS) {
    for (const t of file.teams) for (const p of out.get(t.slug)![level]?.players ?? []) if (p.playerId !== null && !home.has(p.playerId)) home.set(p.playerId, p);
  }
  for (const t of file.teams) {
    for (const level of SQUAD_LEVELS) {
      for (const p of out.get(t.slug)![level]?.players ?? []) {
        if (p.playerId === null || home.get(p.playerId) !== p) continue;
        const careers = file.teams.find((x) => x.slug === t.slug)![level]?.players.find((l) => l.key === p.key)?.maxpreps?.careerIds ?? [];
        const shown = pagesForRow({ season: file.season, teamSlug: t.slug, level, row: p, playerId: p.playerId, careers, accounts: accountsOfPerson(p.playerId, { shown: true }) });
        p.profiles = shown.profiles;
        shown.drift.forEach(reportDrift);
      }
    }
  }
  return out;
})();

/** The file every squad is read from: its season, when it was built from, and one entry per registry team. */
export function getRosters(): TeamRostersFile {
  return file;
}

/** The season the squads are of ("26-27"). */
export function getRosterSeason(): string {
  return file.season;
}

export function getRosterEnrichment(): RosterEnrichment {
  return enrichment;
}

/** A team's JV squad: its list of record, the other list, and its players less those on the varsity squad. */
export function getJvSquad(slug: TeamSlug): TeamSquad | undefined {
  return SQUADS.get(slug)?.jv;
}

/**
 * A team's freshman squad: its list of record, the other list, and its players less those on the varsity and JV
 * squads. undefined in a build that covers no freshman level, and for a slug that is no registry team.
 */
export function getFreshmanSquad(slug: TeamSlug): TeamSquad | undefined {
  return SQUADS.get(slug)?.freshman ?? undefined;
}

/** A team's varsity squad with the team's curated facts. undefined for a slug that is no registry team. */
export function getEnrichedTeamRoster(slug: TeamSlug): MergedTeamRoster | undefined {
  const loaded = SQUADS.get(slug);
  if (!loaded) return undefined;
  const { varsity } = loaded;
  const extra = ENRICHMENT_BY_SLUG.get(slug);
  const maxpreps = varsity.lists.find((l) => l.source === 'maxpreps');
  return {
    slug,
    name: getTeamBySlug(slug)?.name ?? slug,
    record: varsity.record,
    status: maxpreps?.status ?? 'pending',
    rosterUrl: maxpreps?.url ?? null,
    fetchedAt: maxpreps?.readAt ?? null,
    lists: varsity.lists,
    players: varsity.players,
    jvLeftOut: varsity.elsewhere,
    coaches: extra?.coaches ?? [],
    sources: extra?.sources ?? [],
    enrichmentNotes: extra?.notes ?? [],
    otherRosters: OTHER_ROSTERS.get(slug) ?? NOT_CHECKED,
  };
}

/**
 * The names a team's rows show in place of the list's own, keyed by the name they replace (a "Player #11" a
 * source named, a spelling other than the player's official name):
 * what the stats read API (src/store/players/player-stats.ts) shows on the stat lines and box scores the
 * stats run joined to those rows under MaxPreps' name.
 */
export function placeholderNames(slug: TeamSlug): ReadonlyMap<string, string> {
  const names = new Map<string, string>();
  for (const p of SQUADS.get(slug)?.varsity.players ?? []) if (p.listedAs !== null) names.set(p.listedAs, p.fullName);
  return names;
}

/**
 * The name the site shows for a player it names by her official name: with her nickname in quotes before her
 * last name, 'Samantha "Sam" Alvarado-Castillo' (src/domain/names/name-parts.ts; the owner's format and decision of
 * 2026-12-14 that names show up the same everywhere), else the name itself. Read off the team's varsity, JV and
 * freshman rows, so one call serves every page that names a player of the team (a roster, a stat table, a box score, a
 * leaderboard, a commitment, a club's list), and by the spelling a source listed a row under (an award's "Gigi
 * Colant"). A name two of the team's rows show two ways is shown as it is. With no team, any team's row of that name,
 * when every such row shows one name. Her other spellings are never shown: they stay in data/players.json (`aliases`).
 */
export function shownNameOf(name: string, slug?: string | null): string {
  if (slug) return SHOWN_BY_TEAM.get(slug)?.get(name) ?? name;
  return SHOWN_ANYWHERE.get(name) ?? name;
}

/**
 * Each name → the one name its rows show, where that is another; a name two of its rows show two ways is left as it
 * is. `row` says which rows are one: on a team, a player's (`playerId`), so a spelling two players of the team share
 * names neither of them, even where they show it alike; across teams, any rows that show one name.
 */
export function shownByName(rows: Iterable<{ name: string; row: string; shown: string }>): ReadonlyMap<string, string> {
  const seen = new Map<string, Map<string, string>>();
  for (const { name, row, shown } of rows) seen.set(name, (seen.get(name) ?? new Map()).set(row, shown));
  return new Map(
    [...seen].flatMap(([name, byRow]) => {
      const shown = new Set(byRow.values());
      return byRow.size === 1 && !shown.has(name) ? [[name, [...shown][0]] as const] : [];
    }),
  );
}

/** A team's rows by their official names, and by the spelling a source listed a row under (`listedAs`) as well. */
const SHOWN_BY_TEAM: ReadonlyMap<string, ReadonlyMap<string, string>> = new Map(
  [...SQUADS].map(([slug, l]) => [
    slug,
    shownByName(
      squadsOf(l).flatMap((s) => s.players).flatMap((p) =>
        [p.fullName, ...(p.listedAs !== null ? [p.listedAs] : [])].map((name) => ({ name, row: p.playerId ?? `row ${p.key}`, shown: p.shownName })),
      ),
    ),
  ]),
);

const SHOWN_ANYWHERE: ReadonlyMap<string, string> = shownByName(
  [...SQUADS.values()].flatMap((l) => squadsOf(l).flatMap((s) => s.players).map((p) => ({ name: p.fullName, row: p.shownName, shown: p.shownName }))),
);

export function getAllEnrichedRosters(): MergedTeamRoster[] {
  return file.teams.map((t) => getEnrichedTeamRoster(t.slug as TeamSlug)!);
}

/** Every team's JV squad rows, by team: what a JV player's club tie joins (src/store/clubs/clubs.ts). */
export function getAllJvSquads(): Array<{ slug: TeamSlug; players: MergedPlayer[] }> {
  return file.teams.map((t) => ({ slug: t.slug as TeamSlug, players: SQUADS.get(t.slug)!.jv.players }));
}

/**
 * Display order: by jersey number when at least half the roster has one (numeric part first, so
 * "00" < "1" < "21/88"; blanks last), otherwise by last name. The file keeps the list of record's own order.
 */
export function sortedPlayers<P extends Pick<MergedPlayer, 'jersey' | 'lastName' | 'fullName'>>(team: { players: readonly P[] }): P[] {
  const players = [...team.players];
  const numbered = players.filter((p) => p.jersey !== null).length;
  const byName = (a: P, b: P) =>
    (a.lastName ?? a.fullName).localeCompare(b.lastName ?? b.fullName) ||
    a.fullName.localeCompare(b.fullName);
  if (numbered * 2 < players.length) return players.sort(byName);
  const num = (j: string | null) => {
    const m = j === null ? null : /^\d+/.exec(j);
    return m ? Number(m[0]) : Number.POSITIVE_INFINITY;
  };
  return players.sort(
    (a, b) => num(a.jersey) - num(b.jersey) || (a.jersey ?? '').localeCompare(b.jersey ?? '') || byName(a, b),
  );
}
