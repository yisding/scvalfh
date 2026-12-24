/**
 * A school's own list of one of its squads, in one shape whichever file holds it.
 *
 * The schools' lists are transcribed by hand into two files, for the two times they were first needed:
 *
 *   - a varsity list sits in data/<sport>/rosters-enrichment.json, as the team's `otherRosters` with status
 *     `listed` (first and last name apart, the other fields optional);
 *   - a JV list sits in data/<sport>/jv-rosters-school-sites.json (one name, every field present, its own
 *     season and the page a reader opens);
 *   - a freshman list sits in data/<sport>/freshman-rosters-school-sites.json, in the JV list's shape with the
 *     squad's own name where a school fields two ("Freshman A").
 *
 * Nothing about a list depends on which squad it is of: it names the players the school says are on it, with
 * whatever of number, grade, position, height and captaincy its page gives. So the registry
 * (src/ingest/player-registry/registry-sources.ts) and the published rosters (src/ingest/player-registry/team-rosters/build-team-rosters.ts) both read a
 * list through here, as a SchoolList, and hold both levels to the same rules. Which list says who is on a squad
 * is the rosters' business (the list of record), not this module's.
 *
 * The one rule a list is read by: a name two of its rows share under two different numbers (two players a
 * first-names-only list calls Ethan, #15 and #22) is two people the name cannot tell apart, so it identifies
 * neither (`identifies` false: the rows are shown, and are nobody's). The same row written twice with one number,
 * or none, is one player.
 */

import { z } from 'zod';

import { nameKey } from '../../domain/names/name-compare';
import { isRefusedPlacement } from '../../domain/clubs/reporter-posts';

const text = z.string().min(1);
const grade = z.number().int().min(9).max(12);
const HEIGHT = /^\d'\d{1,2}"$/;

/** A team's `otherRosters` in rosters-enrichment.json, as far as a list needs it: only a `listed` one names players. */
export const VarsitySchoolListInput = z.looseObject({
  status: text,
  checkedOn: text.optional(),
  source: text.optional(),
  assembledHere: z.literal(true).optional(),
  players: z
    .array(
      z.looseObject({
        firstName: text,
        lastName: text,
        position: text.nullable(),
        jersey: text.nullable().optional(),
        grade: grade.nullable().optional(),
        height: z.string().nullable().optional(),
        captain: z.boolean().optional(),
        source: text.optional(),
      }),
    )
    .optional(),
}).superRefine((r, ctx) => {
  // The rules src/store/players/rosters.ts holds the file to, held here too: `pnpm build-players` reads the file through
  // this shape, not that one (CodeRabbit on #383).
  for (const [i, p] of (r.players ?? []).entries()) {
    const name = `${p.firstName} ${p.lastName}`;
    if (r.assembledHere !== true) {
      if (p.source !== undefined) ctx.addIssue({ code: 'custom', path: ['players', i, 'source'], message: `"${name}": a per-player source is for a list put together here (assembledHere)` });
      continue;
    }
    if (p.source === undefined) ctx.addIssue({ code: 'custom', path: ['players', i, 'source'], message: `"${name}": a list put together here names the page that places each player` });
    else if (isRefusedPlacement(p.source)) ctx.addIssue({ code: 'custom', path: ['players', i, 'source'], message: `"${name}": social media does not place a player, but for a named reporter's own post` });
    const stated = (['position', 'jersey', 'grade', 'height', 'captain'] as const).filter((f) => p[f] !== undefined && p[f] !== null);
    if (stated.length > 0) ctx.addIssue({ code: 'custom', path: ['players', i], message: `"${name}": a list put together here states no ${stated.join(', ')} of its own` });
  }
});

/** One school's entry in jv-rosters-school-sites.json, as far as a list needs it. */
export const JvSchoolListInput = z.looseObject({
  slug: text,
  /** null for a school's own list that no public page carries. */
  pageUrl: text.nullable(),
  /** "2026-27". */
  season: text,
  checkedOn: text.optional(),
  players: z.array(
    z.looseObject({
      name: text,
      jersey: text.nullable(),
      grade: grade.nullable(),
      position: text.nullable(),
      height: z.string().nullable(),
      captain: z.boolean(),
    }),
  ),
});

export interface SchoolListRow {
  /** The row's place in the list as its file holds it. */
  index: number;
  name: string;
  /** The name's parts where the list gives them apart; null where it gives one name. */
  firstName: string | null;
  lastName: string | null;
  jersey: string | null;
  grade: number | null;
  /** The list's own word. */
  position: string | null;
  /** Only a height written as feet and inches (`5'2"`). */
  height: string | null;
  captain: boolean;
  /** False when the list gives the name to two rows under two numbers: it then names neither of them. */
  identifies: boolean;
  /** A list put together here (SchoolList `assembled`): the page that places this player, which her name is read from. */
  url: string | null;
}

/** The squads a school's own list can be of. */
export type SchoolListLevel = 'varsity' | 'jv' | 'freshman';

/** A school's list of one of its squads; by default a varsity or JV one (the freshman lists say so: `SchoolList<'freshman'>`). */
export interface SchoolList<L extends SchoolListLevel = 'varsity' | 'jv'> {
  team: string;
  level: L;
  /** The page a reader opens to see the list; null for one no public page carries. */
  url: string | null;
  /** The day the list was read. */
  checkedOn: string | null;
  /** The season the list says it is for ("2026-27"); null for a list filed in a file that is one season's as a whole. */
  season: string | null;
  /**
   * True for a list this site put together from several pages (otherRosters `assembledHere`), not the school's own:
   * read as the source `assembled-roster`, each row's name from its own page (`url`), every other value a fill.
   */
  assembled: boolean;
  rows: SchoolListRow[];
}

function listOf<L extends SchoolListLevel>(head: Omit<SchoolList<L>, 'rows'>, rows: ReadonlyArray<Omit<SchoolListRow, 'index' | 'identifies' | 'url'> & { url?: string | null }>): SchoolList<L> {
  const numbers = new Map<string, Set<string>>();
  for (const r of rows) {
    const set = numbers.get(nameKey(r.name)) ?? new Set<string>();
    if (r.jersey !== null) set.add(r.jersey);
    numbers.set(nameKey(r.name), set);
  }
  return { ...head, rows: rows.map((r, index) => ({ ...r, url: r.url ?? null, index, identifies: (numbers.get(nameKey(r.name))?.size ?? 0) <= 1 })) };
}

/** A team's varsity list, from its `otherRosters`; null unless that is a `listed` one with players. */
export function varsitySchoolList(team: string, other: z.infer<typeof VarsitySchoolListInput> | undefined): SchoolList | null {
  if (other?.status !== 'listed' || !other.players) return null;
  return listOf(
    { team, level: 'varsity', url: other.source ?? null, checkedOn: other.checkedOn ?? null, season: null, assembled: other.assembledHere === true },
    other.players.map((p) => ({
      name: `${p.firstName} ${p.lastName}`,
      firstName: p.firstName,
      lastName: p.lastName,
      jersey: p.jersey ?? null,
      grade: p.grade ?? null,
      position: p.position,
      height: p.height != null && HEIGHT.test(p.height) ? p.height : null,
      captain: p.captain === true,
      url: p.source ?? null,
    })),
  );
}

/** One school's entry in freshman-rosters-school-sites.json, as far as a list needs it. */
export const FreshmanSchoolListInput = JvSchoolListInput.extend({ squad: text.nullable() });

/** A school's JV list, from its entry in jv-rosters-school-sites.json. */
export function jvSchoolList(entry: z.infer<typeof JvSchoolListInput>): SchoolList<'jv'> {
  return siteList(entry, 'jv');
}

/** A school's freshman list (one squad's, where it fields two), from its entry in freshman-rosters-school-sites.json. */
export function freshmanSchoolList(entry: z.infer<typeof FreshmanSchoolListInput>): SchoolList<'freshman'> {
  return siteList(entry, 'freshman');
}

function siteList<L extends 'jv' | 'freshman'>(entry: z.infer<typeof JvSchoolListInput>, level: L): SchoolList<L> {
  return listOf(
    { team: entry.slug, level, url: entry.pageUrl, checkedOn: entry.checkedOn ?? null, season: entry.season, assembled: false },
    entry.players.map((p) => ({
      name: p.name,
      firstName: null,
      lastName: null,
      jersey: p.jersey,
      grade: p.grade,
      position: p.position,
      height: p.height !== null && HEIGHT.test(p.height) ? p.height : null,
      captain: p.captain,
    })),
  );
}
