/**
 * The Zod contract for data/<sport>/prior-season.json — last season's results (DESIGN §20.1): every final
 * between two registry teams in the season before this one, read once from MaxPreps by
 * scripts/season/fetch-prior-season.ts. Their only use is the Elo rating's starting point
 * (src/domain/ratings/ratings.ts): each team starts a season from the rating these games give it. Nothing on the
 * site prints them.
 *
 * This module is pure (the schema, the normalization, the season helpers), so the script that
 * writes the file can run whatever state the file is in; src/store/history/prior-season.ts loads it.
 * `PriorSeasonSchema` holds the file to: every side a registry team under its own slug, no game
 * listed twice or against itself, and every date inside the season the file names.
 *
 * `priorGamesFromFeeds` is the script's normalization, kept here so tests can run it on synthetic
 * rows: one game per contest id from every registry team's feed, finals only, both sides registry teams,
 * no forfeit (a forfeit has no goals, as in the standings), and the site from MaxPreps'
 * homeAwayType (2 on either side is neutral). A contest whose two feeds disagree on the score or
 * the host is reported, never guessed. A contest named in `PRIOR_EXCLUDED_CONTEST_IDS` (a MaxPreps
 * duplicate of another game the feeds already carry) is left out and counted, with its reason there.
 */

import { z } from 'zod';
import { SPORT_SEASON } from '../../catalog/sports/current';
import { TEAMS } from '../../catalog/teams/teams';
import { dateKey } from '../../core/schema-primitives';

export const PriorSeasonSchema = z
  .object({
    /** "2025-26" */
    season: z.string().regex(/^\d{4}-\d{2}$/),
    /** MaxPreps' own label: "25-26". */
    maxprepsYear: z.string().regex(/^\d{2}-\d{2}$/),
    /** MaxPreps' id of last season's program; null where no source has last season's games ('none'). */
    sportSeasonId: z.string().min(1).nullable(),
    /**
     * 'maxpreps-api': last season's games from MaxPreps (scripts/season/fetch-prior-season.ts). 'none': a build no source
     * gives last season's games for (the VAL's middle schools: MaxPreps does not carry them, and the league keeps no
     * past season's schedule), so the ratings start from no prior and the file holds no game.
     */
    source: z.enum(['maxpreps-api', 'none']),
    fetchedAt: z.string().min(1),
    /** What the normalization left out, by reason (the file keeps the counts). */
    excluded: z.object({
      /** Rows MaxPreps marks deleted (contestState 1 or isDeleted). */
      deleted: z.number().int().min(0),
      /** Rows that were never final (scheduled, score not reported). */
      notFinal: z.number().int().min(0),
      /** Finals against a school that is not one of the registry's teams. */
      outsideRegistry: z.number().int().min(0),
      forfeit: z.number().int().min(0),
      /** Finals with a missing score. */
      unscored: z.number().int().min(0),
      /** Finals named in PRIOR_EXCLUDED_CONTEST_IDS: duplicates of a game the file already holds. */
      excludedByConfig: z.number().int().min(0),
    }),
    games: z.array(
      z.object({
        contestId: z.string().min(1),
        /** YYYY-MM-DD, local. */
        date: dateKey,
        /** Registry ids and slugs (TeamId, TeamSlug). */
        homeId: z.string().min(1),
        homeSlug: z.string().min(1),
        awayId: z.string().min(1),
        awaySlug: z.string().min(1),
        homeScore: z.number().int().min(0),
        awayScore: z.number().int().min(0),
        /** 'neutral' when MaxPreps marks either side neutral (homeAwayType 2). */
        site: z.enum(['home', 'neutral']),
      }),
    ),
  })
  .superRefine((file, ctx) => {
    const byId = new Map(TEAMS.map((t) => [t.id, t]));
    const { from, to } = seasonWindow(file.season);
    const seen = new Set<string>();
    file.games.forEach((g, i) => {
      const at = ['games', i];
      if (seen.has(g.contestId)) ctx.addIssue({ code: 'custom', path: at, message: `contest ${g.contestId} is listed twice` });
      seen.add(g.contestId);
      if (g.homeId === g.awayId) ctx.addIssue({ code: 'custom', path: at, message: 'a team plays itself' });
      for (const [id, slug] of [[g.homeId, g.homeSlug], [g.awayId, g.awaySlug]] as const) {
        if (byId.get(id)?.slug !== slug) {
          ctx.addIssue({ code: 'custom', path: at, message: `${slug} (${id}) is not that registry team` });
        }
      }
      if (g.date < from || g.date > to) {
        ctx.addIssue({ code: 'custom', path: at, message: `${g.date} is outside the ${file.season} season` });
      }
    });
    if (file.source === 'none' && (file.games.length > 0 || file.sportSeasonId !== null)) {
      ctx.addIssue({ code: 'custom', path: ['source'], message: 'a file of no source holds no game and no season id' });
    }
    if (file.source === 'maxpreps-api' && file.sportSeasonId === null) {
      ctx.addIssue({ code: 'custom', path: ['sportSeasonId'], message: 'a MaxPreps file names its season id' });
    }
    if (file.maxprepsYear !== file.season.slice(2)) {
      ctx.addIssue({ code: 'custom', path: ['maxprepsYear'], message: `${file.maxprepsYear} does not name ${file.season}` });
    }
  });

export type PriorSeason = z.infer<typeof PriorSeasonSchema>;

/** One final between two registry teams last season. */
export type PriorGame = PriorSeason['games'][number];

/** What the normalization left out, by reason. */
export type PriorExcluded = PriorSeason['excluded'];

/** "25-26" (MaxPreps) → "2025-26". */
export function seasonLabel(maxprepsYear: string): string {
  return `20${maxprepsYear}`;
}

/** The season before a MaxPreps year: "26-27" → "25-26". */
export function previousMaxprepsYear(maxprepsYear: string): string {
  const [a, b] = maxprepsYear.split('-').map(Number);
  const two = (n: number) => String((n + 100) % 100).padStart(2, '0');
  return `${two(a - 1)}-${two(b - 1)}`;
}

/**
 * A season's dates, generously: a fall season Jul 1 to Jan 31 ("2025-26" → 2025-07-01 … 2026-01-31), a winter
 * season (soccer) Oct 1 to Apr 30 ("2025-26" → 2025-10-01 … 2026-04-30, past the CCS and CIF NorCal games).
 */
export function seasonWindow(season: string): { from: string; to: string } {
  const start = Number(season.slice(0, 4));
  return SPORT_SEASON.term === 'Fall'
    ? { from: `${start}-07-01`, to: `${start + 1}-01-31` }
    : { from: `${start}-10-01`, to: `${start + 1}-04-30` };
}
