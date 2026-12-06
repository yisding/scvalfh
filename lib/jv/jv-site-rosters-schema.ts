/**
 * The contract of data/<sport>/jv-rosters-school-sites.json: the JV lists the schools' own athletics sites (or the
 * page a school links as its roster) publish for 2026-27, transcribed by hand with the date each was read and the
 * evidence for its season. `pnpm build-players` reads the file into the registry and the published rosters
 * (data/<sport>/team-rosters.json); the site reads those, never this file (lib/jv/jv-rosters.ts). The build reads
 * each entry as a school list, the same shape and rules as a school's varsity list in rosters-enrichment.json
 * (lib/players/school-lists.ts).
 */

import { z } from 'zod';

import { dateKey, httpUrl } from '../schema-primitives';
import { SPORT_ID } from '../sports/current';
import { seasonSpan } from '../sports/seasons';
import { getTeamBySlug } from '../teams';

export const JvSiteRosterPlayerSchema = z
  .object({
    /** As the school's page prints it, re-cased as MaxPreps rows are ("zoe ruelas" → "Zoe Ruelas") when the file is built. */
    name: z.string().min(1),
    /** A string on purpose, as on the varsity roster. null when the page gives none. */
    jersey: z.string().min(1).nullable(),
    /** 9–12, from the page's grade or class word ("So.", "SOPHOMORE") or graduating year; null when it gives none. */
    grade: z.number().int().min(9).max(12).nullable(),
    /** The page's own word ("Midfield", "Defense/Midfield"); null when it gives none. */
    position: z.string().min(1).nullable(),
    /** `5'2"`, as the page prints it; null when it gives none. */
    height: z.string().regex(/^\d'\d{1,2}"$/, 'expected feet\'inches"').nullable(),
    /** Only where the page marks a captain. */
    captain: z.boolean(),
  })
  .strict();

export const JvSiteRosterSchema = z
  .object({
    slug: z.string().refine((s) => getTeamBySlug(s) !== undefined, 'not a registry team slug'),
    /**
     * The address the list was read from (a 5 Star site's roster fragment, a Google Sheet's JSON, …); null, with
     * `pageUrl`, for a list the team itself gave that no public page carries (Cupertino basketball's, from the
     * team's scorebook): `seasonEvidence` then says where it is from, and the page names no address.
     */
    readUrl: httpUrl.nullable(),
    /** The page a reader opens to see the same list (Lick-Wilmerding's serves http only); null as `readUrl` is. */
    pageUrl: httpUrl.nullable(),
    /** The build's season as a school year ('2026-27'): a list transcribed for another year is refused. */
    season: z.literal(seasonSpan(SPORT_ID)),
    /** One sentence: how the list is known to be this season's. */
    seasonEvidence: z.string().min(1),
    checkedOn: dateKey,
    players: z.array(JvSiteRosterPlayerSchema).min(1),
  })
  .strict()
  .refine((t) => (t.readUrl === null) === (t.pageUrl === null), 'readUrl and pageUrl are null together');

export const JvSiteRostersFileSchema = z
  .object({
    builtBy: z.string().min(1),
    capturedAt: dateKey,
    notes: z.array(z.string().min(1)),
    teams: z.array(JvSiteRosterSchema),
  })
  .strict()
  .refine((f) => new Set(f.teams.map((t) => t.slug)).size === f.teams.length, 'one entry per school');

export type JvSiteRoster = z.infer<typeof JvSiteRosterSchema>;
export type JvSiteRostersFile = z.infer<typeof JvSiteRostersFileSchema>;

