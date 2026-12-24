/**
 * A registry team as a snapshot carries it (src/model/team.ts).
 *
 * Every URL of the snapshot that ends up in an `href` is an `httpUrl`; src/core/schema-primitives.ts says why the
 * scheme is checked here.
 */

import { z } from 'zod';
import { httpUrl } from '../../../core/schema-primitives';
import { id, sectionId } from './ids';

export const TeamSchema = z.object({
  id: z.string().min(1),
  slug: id,
  name: z.string().min(1),
  shortName: z.string().min(1),
  abbr: z.string().min(1),
  acronym: z.string().min(1),
  mascot: z.string(),
  city: z.string(),
  aliases: z.array(z.string()),
  section: sectionId,
  league: id,
  division: id,
  dataCoverage: z.enum(['full', 'partial', 'none']),
  colors: z.object({
    primary: z.string(),
    secondary: z.string(),
    onPrimary: z.enum(['#0e1116', '#ffffff']),
    source: z.enum(['maxpreps-standings', 'placeholder']),
  }),
  mascotUrl: httpUrl.nullable(),
  external: z.object({
    maxprepsTeamId: z.string(),
    maxprepsTeamUrl: httpUrl.nullable(),
    maxprepsScheduleUrl: httpUrl.nullable(),
    sbliveTeamId: z.string().optional(),
    sbliveSchoolId: z.string().optional(),
    sbliveGamesUrl: httpUrl.optional(),
    vnnSiteId: z.string().optional(),
    vnnIcsUrl: httpUrl.optional(),
  }),
});
