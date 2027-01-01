/**
 * The National Indoor Tournament Qualifier season's two data files (DESIGN §49.8):
 *
 * - data/field-hockey/nitq.json: every qualifier site read so far, by its slug in
 *   src/domain/tournaments/nitq-season.ts, each a whole festival file (src/domain/tournaments/event-file-schema.ts) as
 *   the TourneyMachine pages give it. scripts/refresh/fetch-nitq.ts writes it; a site joins once its schedule is
 *   posted.
 * - data/field-hockey/nitq-qualified.json: USA Field Hockey's own lists of the teams qualified so far (its "NIT
 *   Qualified Teams" page), one per site and age group, the names as printed. The pages hold their own reading of the
 *   results to these once a list is up (src/site/features/tournaments/event/qualify-view.ts).
 *
 * Pure: zod and the festival schema only.
 */

import { z } from 'zod';

import { FestivalFileSchema } from './event-file-schema';
import { nitqSite } from './nitq-season';
import { validateData } from '../../core/schema-primitives';
import type { FestivalFile } from './event-file-schema';
import { NITQ_SEASON } from './nitq-season';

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
      const wrong = (at: Array<string | number>, message: string) => ctx.addIssue({ code: 'custom', path: ['sites', slug, ...at], message: `${slug} ${message}` });
      const { startDate, endDate } = site.tournament;
      const ages = [...new Set(site.divisions.map((d) => d.short.slice(0, 3)))].sort();
      if (startDate !== known.startDate) wrong(['tournament', 'startDate'], `starts ${startDate}, not ${known.startDate} as the host table says`);
      if (endDate !== known.endDate) wrong(['tournament', 'endDate'], `ends ${endDate}, not ${known.endDate} as the host table says`);
      if (ages.join() !== [...known.ages].sort().join()) wrong(['divisions'], `hosts ${ages.join(' and ')}, not ${known.ages.join(' and ')} as the host table says`);
      if (site.divisions.some((d) => d.format !== 'Indoor')) wrong(['divisions'], 'has a division that is not played indoors');
      site.games.forEach((g, i) => {
        if (g.kind === 'placement' && g.sides.some((s) => s.source === null)) wrong(['games', i], `${g.number} is not between two pool places, which say who qualifies`);
      });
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

/**
 * The NITQ season file (data/field-hockey/nitq.json) validated, then each site's team slugs made unique across the
 * season: the season's one follow list (`scvalfh.nitqTeams`) and its stylesheet key off a slug alone, and a club's
 * second team at a later site could otherwise share a slug with its first. A later site's colliding slug takes the
 * site's slug after it ('u16-hawks-ithaca'); none collide today. Pure: tests feed files built in memory.
 */
export function loadNitqSeason(raw: unknown): NitqSeasonFile {
  const file = validateData('nitq', NitqSeasonFileSchema, raw);
  const taken = new Set<string>();
  const sites: Record<string, FestivalFile> = {};
  // In the host table's order: an earlier site keeps its slugs.
  for (const slug of NITQ_SEASON.sites.map((s) => s.slug).filter((s) => file.sites[s])) {
    const site = file.sites[slug]!;
    const teams = site.teams.map((t) => {
      const unique = taken.has(t.slug) ? `${t.slug}-${slug}` : t.slug;
      taken.add(unique);
      return unique === t.slug ? t : { ...t, slug: unique };
    });
    sites[slug] = { ...site, teams };
  }
  return { sites };
}

/** USA Field Hockey's qualified-team lists (data/field-hockey/nitq-qualified.json), validated. */
export function loadNitqOfficial(raw: unknown): NitqOfficialFile {
  return validateData('nitq-qualified', NitqOfficialFileSchema, raw);
}
