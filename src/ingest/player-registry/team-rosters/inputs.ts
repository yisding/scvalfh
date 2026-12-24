/**
 * What a sport's squads are built from: the registry, MaxPreps' roster files, the overlay and the schools' own lists, each
 * parsed as loosely as a squad needs. The files' own contracts are held where they are written.
 */

import { z } from 'zod';

import type { SportId } from '../../../catalog/sports/current';
import type { PlayersFile } from '../registry-schema';
import { FreshmanSchoolListInput, JvSchoolListInput, VarsitySchoolListInput } from '../school-lists';

const text = z.string().min(1);

const CaptureRow = z.looseObject({
  athleteId: text.nullable(),
  careerProfileId: text.nullable(),
  careerId: text.nullable(),
  careerUrl: text.nullable().optional(),
  firstName: text.nullable(),
  lastName: text.nullable(),
  fullName: text,
  jersey: text.nullable(),
  grade: z.number().int().min(9).max(12).nullable(),
  positions: z.array(text),
  height: z.string().nullable(),
  isCaptain: z.boolean(),
});
/** One row of a MaxPreps roster page. */
export type CaptureRow = z.infer<typeof CaptureRow>;

/** MaxPreps' roster file for one level (data/<sport>/rosters.json, jv-rosters.json, freshman-rosters.json). */
export const RosterCaptureInput = z.looseObject({
  season: text,
  fetchedAt: text,
  teams: z.array(
    z.looseObject({
      slug: text,
      status: z.enum(['ok', 'empty', 'carried-forward', 'error', 'pending']),
      rosterUrl: text.nullable(),
      fetchedAt: text.nullable(),
      players: z.array(CaptureRow),
    }),
  ),
});
export type RosterCapture = z.infer<typeof RosterCaptureInput>;

const LIST_SOURCE = z.enum(['maxpreps', 'school']);

/** The overlay (data/<sport>/rosters-enrichment.json): the school's varsity list, and a person's choice of list. */
export const RosterOverlayInput = z.looseObject({
  season: text,
  capturedAt: text.optional(),
  teams: z.array(
    z.looseObject({
      slug: text,
      otherRosters: VarsitySchoolListInput.optional(),
      listOfRecord: z.looseObject({ varsity: LIST_SOURCE.optional(), jv: LIST_SOURCE.optional(), basis: text }).optional(),
      players: z.array(
        z.looseObject({
          athleteId: text,
          playerId: text.optional(),
          fullName: text,
          level: z.enum(['varsity', 'jv']).nullable(),
          name: z.looseObject({ value: z.string() }).nullable().optional(),
          conflicts: z
            .array(z.looseObject({ field: z.string().optional(), kept: z.string().nullable().optional(), other: z.string().optional(), rosterBehind: z.boolean().optional(), preferred: z.boolean().optional() }))
            .optional(),
        }),
      ),
    }),
  ),
});
export type RosterOverlay = z.infer<typeof RosterOverlayInput>;

/** The schools' own JV lists (data/<sport>/jv-rosters-school-sites.json). */
export const SchoolJvListsInput = z.looseObject({ teams: z.array(JvSchoolListInput) });
export type SchoolJvLists = z.infer<typeof SchoolJvListsInput>;

/** The schools' own freshman lists (data/<sport>/freshman-rosters-school-sites.json). */
export const SchoolFreshmanListsInput = z.looseObject({ teams: z.array(FreshmanSchoolListInput) });
export type SchoolFreshmanLists = z.infer<typeof SchoolFreshmanListsInput>;

export interface TeamRostersInput {
  sport: SportId;
  builtBy: string;
  registry: PlayersFile | null;
  rosters: RosterCapture;
  jvRosters: RosterCapture | null;
  overlay: RosterOverlay | null;
  schoolJvLists: SchoolJvLists | null;
  /** MaxPreps' freshman roster pages; absent or null in a build that reads none. */
  freshmanRosters?: RosterCapture | null;
  /** The schools' own freshman lists; absent or null in a build that has none. */
  schoolFreshmanLists?: SchoolFreshmanLists | null;
}

export interface TeamRostersBuildOptions {
  /** Told of what the build could not honour: a `listOfRecord` naming a list that names nobody. */
  onWarning?: (line: string) => void;
}
