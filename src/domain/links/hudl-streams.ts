/**
 * The contract of data/<sport>/hudl-streams.json, the Hudl TV broadcast of a game, and how a list of games takes its
 * links. src/store/season/hudl-streams.ts holds the build's file and says where the broadcasts come from.
 *
 * Invariants: no contest id appears twice, and `url` is an https watch page on fan.hudl.com.
 */

import { z } from 'zod';
import { calendarDateKey, httpsUrl, validateData } from '../../core/schema-primitives';
import type { Game } from '../../model/game';

const text = z.string().trim().min(1);

/** A Hudl broadcast's watch page on the fan site. */
export const hudlWatchUrl = httpsUrl.refine(
  (v) => /^https:\/\/fan\.hudl\.com\/[^?#\s]+\/watch\?b=[A-Za-z0-9%=+/_-]+$/.test(v),
  'expected a fan.hudl.com watch page (…/watch?b=…)',
);

export const HudlStreamSchema = z.strictObject({
  contestId: text,
  url: hudlWatchUrl,
  /** The school whose Hudl page carries the broadcast, as the site names it. */
  by: text,
  /** 'replay': the broadcast was archived when the file was captured; 'scheduled': Hudl listed it as upcoming. */
  kind: z.enum(['replay', 'scheduled']),
  /** 'free', 'paid' (pay-per-view or a Hudl TV pass) or 'unknown' (Hudl had not said for a scheduled broadcast). */
  access: z.enum(['free', 'paid', 'unknown']),
  /**
   * 'confirmed': date and opponent agree. 'likely': the date and sport agree and the broadcast names no opponent
   * or names it differently (a venue camera's "Field Recording", a "vs EAL" title, a date a day off the site's).
   */
  match: z.enum(['confirmed', 'likely']),
  /** What the match rests on when it is not plain, for maintainers. Never rendered. */
  note: text.optional(),
});

export type HudlStream = z.infer<typeof HudlStreamSchema>;

export const HudlStreamsFileSchema = z
  .strictObject({
    /** How the file was made. */
    builtBy: text,
    capturedAt: calendarDateKey,
    /** Method and rules, in words. */
    notes: z.array(text),
    streams: z.array(HudlStreamSchema),
  })
  .superRefine((file, ctx) => {
    const seen = new Set<string>();
    file.streams.forEach((s, i) => {
      if (seen.has(s.contestId)) {
        ctx.addIssue({ code: 'custom', path: ['streams', i, 'contestId'], message: `contest ${s.contestId} appears twice` });
      }
      seen.add(s.contestId);
    });
  });

export type HudlStreamsFile = z.infer<typeof HudlStreamsFileSchema>;

/** A Hudl streams file parsed and checked (the committed one at module scope; a test passes its own). */
export function loadHudlStreams(raw: unknown): HudlStreamsFile {
  return validateData('hudl-streams', HudlStreamsFileSchema, raw);
}

/** Each game with its Hudl broadcast (`urls.hudl`), where the file has one. Pure: no I/O, no clock. */
export function withHudlStreams(games: readonly Game[], file: HudlStreamsFile): Game[] {
  if (file.streams.length === 0) return [...games];
  const byContest = new Map(file.streams.map((s) => [s.contestId, s.url]));
  return games.map((g) => {
    const url = byContest.get(g.contestId);
    if (url === undefined || g.urls.hudl === url) return g;
    return { ...g, urls: { ...g.urls, hudl: url } };
  });
}
