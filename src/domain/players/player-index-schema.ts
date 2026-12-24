/**
 * The Zod contract for data/<sport>/player-index.json: what one sport's pages show of the people on its rosters
 * that is filed under the person and not under a team. Written by `pnpm build-players` from the registry it has
 * just built, never by hand.
 *
 * Why it exists. What the repository knows about a PERSON (her recruiting pages: data/player-accounts.json) is
 * filed under her registry id, in one file for every sport, with its maintainers' notes. A build bundles only its
 * own sport's share, so this file carries it: the recruiting pages of the people on this sport's current rosters
 * (`accounts`: platform, URL, sports and class year), and this sport's JV round of looking for them
 * (`jvResearch`).
 *
 * Which row a person is on is not here: data/<sport>/team-rosters.json (src/domain/players/team-rosters-schema.ts) names
 * every roster line by the person's id, so a page finds her row there. This file once carried that bridge (a
 * row of MaxPreps' by its per-season athlete id, a school's list by a name → the person), before the rosters
 * themselves were built from the registry.
 *
 * It also names the people something is filed under whose every row of this season no source lists any more
 * (`gone`), so their club ties and commitment are reported as roster drift and not silently dropped.
 */

import { z } from 'zod';
import { SPORT_IDS } from '../../catalog/sports/current';
import { httpsUrl, playerId } from '../../core/schema-primitives';
import { JvResearchSchema } from './accounts-schema';

const text = z.string().min(1);

const seasonYearPattern = z.string().regex(/^\d{2}-\d{2}$/, 'expected a season year like 26-27');

/** One account as a page shows it: [platform, url, sports (null: every sport, a MaxPreps page), classOf]. */
export const IndexAccountSchema = z.tuple([z.string().min(1), httpsUrl, z.array(text).min(1).nullable(), z.number().int().nullable()]);

export type IndexAccountTuple = z.infer<typeof IndexAccountSchema>;

/**
 * A person's index pages without the ones a row does not show (owner decision 2026-12-15: "we only want to display
 * one recruiting page per site. But keep the other ones in our data"): a page is left out when an earlier page on its
 * platform shows her in a sport it shows her in too. The index lists her primary page first of its platform
 * (accounts-schema.ts primaryFirst), so of several pages on a platform in a sport the primary is the one kept, and a
 * page that shares any of its sports with the primary goes with the others. A page whose sports are not given covers
 * every sport. A MaxPreps career page is the exception: each is kept, since a row shows only the page of its own
 * career (src/domain/players/row-profiles.ts pagesForRow), so a person with two careers shows each on its own rows.
 */
export function oneEachSite<T extends Pick<IndexAccountTuple, 0 | 2>>(pages: readonly T[]): T[] {
  const kept: T[] = [];
  const overlaps = (a: T[2], b: T[2]) => a === null || b === null || a.some((x) => b.includes(x));
  for (const p of pages) if (p[0] === 'maxpreps' || !kept.some((k) => k[0] === p[0] && overlaps(k[2], p[2]))) kept.push(p);
  return kept;
}

export const PlayerIndexFileSchema = z
  .object({
    builtBy: text,
    sport: z.enum(SPORT_IDS),
    /** The season the rows are of ("26-27"); null for a sport that lists no players. */
    season: seasonYearPattern.nullable(),
    notes: z.array(text),
    /** This sport's JV round of looking for recruiting pages (data/player-accounts.json jvResearch), or null. */
    jvResearch: JvResearchSchema.nullable(),
    accountColumns: z.tuple([z.literal('platform'), z.literal('url'), z.literal('sports'), z.literal('classOf')]),
    /**
     * The recruiting pages of the people on this sport's current rosters, by person, in data/player-accounts.json's
     * order but for a primary page, which comes before the others on its platform (accounts-schema.ts primaryFirst).
     */
    accounts: z.record(playerId, z.array(IndexAccountSchema).min(1)),
    /**
     * [playerId, team]: a person something is filed under whose every row of this season in this sport no source
     * lists any more (a stint the registry marks `gone`: a coach dropped her row), on the team of that row. Her club
     * ties and commitment are roster drift here (src/store/clubs/clubs.ts, commits.ts): reported, not silently dropped.
     */
    gone: z.array(z.tuple([playerId, text])),
  })
  .strict()
  .superRefine((f, ctx) => {
    const gone = new Set<string>();
    for (const [id] of f.gone) {
      if (gone.has(id)) ctx.addIssue({ code: 'custom', path: ['gone'], message: `${id} is listed twice` });
      gone.add(id);
      if (f.accounts[id]) ctx.addIssue({ code: 'custom', path: ['gone'], message: `${id} has pages shown and is gone` });
    }
  });

export type PlayerIndexFile = z.infer<typeof PlayerIndexFileSchema>;
