/**
 * The ids and small values the snapshot's shapes share (src/model/ids.ts): the forms a contest id can take, dates,
 * scores and records.
 */

import { z } from 'zod';
import { dateKey, slugId } from '../../../core/schema-primitives';
import { OFFICIAL_SOURCE_IDS } from '../../../model/ids';
import { GUID_RE, TEAMSIDELINE_ID_RE } from '../../games/game-id';

/** League, division and slug ids: validated strings; membership is checked in checkAgainstConfig. */
export const id = slugId;

export const SBLIVE_ID_RE = /^sblive:\d+$/;

/** A San Diego Section playoff game only the Section's bracket sheet has (src/ingest/crosscheck/sds-sheet-results.ts). */
export const CIFSDS_ID_RE = /^cifsds:[a-z0-9]+(?:-[a-z0-9]+)*-at-[a-z0-9]+(?:-[a-z0-9]+)*$/;

/**
 * A league-schedule fixture no source lists, as the site reads it (src/domain/results/fixture-games.ts; never in a stored
 * file), or a game no feed lists recorded from the fixture ledger’s listings (src/domain/corrections/; stored, and a `supersededGames` key once a
 * feed lists it).
 */
export const OFFICIAL_ID_RE = /^official:\d{4}-\d{2}-\d{2}-[a-z0-9]+(?:-[a-z0-9]+)*-at-[a-z0-9]+(?:-[a-z0-9]+)*$/;

/**
 * A MaxPreps contest GUID, `sblive:<digits>` (owner decision D2, rule 2), `cifsds:<away>-at-<home>`, `official:…`, or
 * a TeamSideline game's `teamsideline:<schedule id>-…` (a build whose primary source is a league's own site).
 */
export const contestId = z
  .string()
  .refine(
    (v) => GUID_RE.test(v) || SBLIVE_ID_RE.test(v) || CIFSDS_ID_RE.test(v) || OFFICIAL_ID_RE.test(v) || TEAMSIDELINE_ID_RE.test(v),
    'expected a contest GUID, sblive:<digits>, cifsds:<away>-at-<home>, official:<date>-<away>-at-<home> or teamsideline:<schedule id>-…',
  );

export const outcome = z.enum(['W', 'L', 'T']);

// SectionId (src/model/ids.ts); the compile-time proof at the end of this file fails if the two lists drift.
export const sectionId = z.enum(['ccs', 'sfs', 'ncs', 'ns', 'ss', 'sds', 'none']);

export const officialSourceId = z.enum(OFFICIAL_SOURCE_IDS);

export const sourceId = z.enum([
  'maxpreps-api',
  'maxpreps-html',
  'sblive',
  ...OFFICIAL_SOURCE_IDS,
  'ccs-pdf',
  'ccs-ical',
  'vnn-ics',
  'cifss',
  'derived',
  'school-site',
  'cifsds-sheet',
  'teamsideline',
]);

export const gameStatus = z.enum(['scheduled', 'live', 'final', 'score-pending', 'postponed']);

export const decider = z.enum(['REG', 'OT', '2OT', 'SO', 'FORFEIT']);

export const record3 = z.object({ w: z.number().int(), l: z.number().int(), t: z.number().int() });

export const dateOnly = dateKey;

export const scorePair = z.object({ home: z.number().int().min(0), away: z.number().int().min(0) });

/** MaxPreps' bracket fields on a tournament game (src/model/game.ts GameBracket); optional on GameSchema, else parseSnapshot strips it. */
export const guid = z.string().regex(GUID_RE, 'expected a GUID');
