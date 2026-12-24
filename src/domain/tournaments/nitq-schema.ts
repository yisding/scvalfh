/**
 * The National Indoor Tournament Qualifier season's two data files (DESIGN §49.8):
 *
 * - data/field-hockey/nitq.json: every qualifier site read so far, by its slug in src/domain/tournaments/nitq-season.ts, each a
 *   whole festival file (src/domain/tournaments/event-file-schema.ts) as the TourneyMachine pages give it. scripts/refresh/fetch-nitq.ts
 *   writes it; a site joins once its schedule is posted.
 * - data/field-hockey/nitq-qualified.json: USA Field Hockey's own lists of the teams qualified so far (its "NIT
 *   Qualified Teams" page), one per site and age group, the names as printed. The pages hold their own reading of the
 *   results to these once a list is up (src/site/features/tournaments/event/qualify-view.ts).
 *
 * Pure: zod and the festival schema only.
 */

import { z } from 'zod';

import { FestivalFileSchema } from './event-file-schema';
import { nitqSite } from './nitq-season';

const text = z.string().min(1);
const utcTime = z.string().regex(/^\d{4}-\d{2}-\d{2}T\d{2}:\d{2}:\d{2}(\.\d{3})?Z$/, 'expected an ISO UTC time');

export const NitqSeasonFileSchema = z
  .object({
    /** Every site read so far, keyed by its slug in src/domain/tournaments/nitq-season.ts. */
    sites: z.record(z.string(), FestivalFileSchema),
  })
  .strict()
  .superRefine((file, ctx) => {
    const ids = new Map<string, string>();
    for (const [slug, site] of Object.entries(file.sites)) {
      const known = nitqSite(slug);
      if (!known) {
        ctx.addIssue({ code: 'custom', path: ['sites', slug], message: `${slug} is not a site of src/domain/tournaments/nitq-season.ts` });
        continue;
      }
      if (site.tournament.startDate !== known.startDate) {
        ctx.addIssue({
          code: 'custom',
          path: ['sites', slug, 'tournament', 'startDate'],
          message: `${slug} starts ${site.tournament.startDate}, not ${known.startDate} as the host table says`,
        });
      }
      const other = ids.get(site.tournament.id);
      if (other) ctx.addIssue({ code: 'custom', path: ['sites', slug], message: `${slug} and ${other} are the same tournament` });
      ids.set(site.tournament.id, slug);
    }
  });

export type NitqSeasonFile = z.infer<typeof NitqSeasonFileSchema>;

export const NitqOfficialListSchema = z
  .object({
    age: z.enum(['U16', 'U19']),
    /** The table's head as printed, less its link: 'Ursinus College | December 12'. */
    heading: text,
    /** The tournament its "Results" link opens (IDTournament), when it has one. */
    tournamentId: text.nullable(),
    /** The team names as printed, in the list's order. */
    teams: z.array(text).min(1),
  })
  .strict();

export const NitqOfficialFileSchema = z
  .object({
    /** When the page was read: the one key the content check ignores. */
    fetchedAt: utcTime,
    url: z.string().url(),
    lists: z.array(NitqOfficialListSchema),
  })
  .strict();

export type NitqOfficialList = z.infer<typeof NitqOfficialListSchema>;
export type NitqOfficialFile = z.infer<typeof NitqOfficialFileSchema>;
