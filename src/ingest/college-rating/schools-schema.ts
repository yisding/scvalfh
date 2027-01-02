/**
 * The Zod contract of data/field-hockey/college-schools.json, kept by hand: what the college rankings call each school and
 * where it is (DATA-SOURCES §1.22). One entry a school of the latest season, by its id at ncaa.com.
 */

import { z } from 'zod';

import { calendarDateKey, httpsUrl, slugId } from '../../core/schema-primitives';
import { US_STATE_NAMES } from '../../core/us-states';
import { onMap } from '../../domain/club-rating/us-projection';

const text = z.string().min(1);

export const CollegeSchoolsSchema = z.strictObject({
  checkedOn: calendarDateKey,
  sources: z.array(z.strictObject({ url: httpsUrl, what: text })).min(1),
  schools: z
    .array(
      z.strictObject({
        slug: slugId,
        name: text,
        /** On the map: the scoreboard's own short name, or a shorter one. */
        short: text,
        /** Names a reader may look for it by. */
        also: z.array(text).optional(),
        place: text,
        state: z.string().refine((s) => s in US_STATE_NAMES, 'expected a state’s postal code'),
        lonlat: z.tuple([z.number(), z.number()]).refine(onMap, 'not on the map'),
        /** Its number in the Department of Education's directory (IPEDS). */
        unitid: z.number().int(),
      }),
    )
    .refine((all) => new Set(all.map((s) => s.slug)).size === all.length, 'a school is listed twice'),
});

export type CollegeSchool = z.infer<typeof CollegeSchoolsSchema>['schools'][number];
