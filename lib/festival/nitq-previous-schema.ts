/**
 * The Zod contract for data/field-hockey/nitq-previous.json: the qualifier played the weekend before the one /nitq
 * follows, shown on the /nitq hub as "Last weekend" (owner ask, 2026-12-20: "add the previous week's results to the
 * page"; DESIGN §49.7). Written by `pnpm build-nitq-previous` (scripts/build-nitq-previous.ts) from the qualifier's
 * capture for the national club rating (DESIGN §50, which no page reads) and USA Field Hockey's list of the teams it sent
 * to the NIT, so the page carries only what it prints: each age group's pool tables, its crossovers and its qualified
 * teams.
 *
 * - **Team names** are TourneyMachine's, as the capture prints them; `qualified` gives each of USA Field Hockey's
 *   names (`listed`) beside the TourneyMachine team it names (`team`).
 * - **Pools** keep TourneyMachine's order and columns (it prints no goals against).
 * - **Crossovers** carry each side's pool and place and the side the capture marks as winning.
 */

import { z } from 'zod';

import { calendarDateKey, httpsUrl, slugId } from '../schema-primitives';

const count = z.number().int().min(0);

export const NitqPreviousRowSchema = z
  .object({
    team: z.string().min(1),
    w: count,
    l: count,
    t: count,
    pts: z.number().int(),
    gf: count,
    gd: z.number().int(),
  })
  .strict();

export const NitqPreviousSideSchema = z
  .object({
    team: z.string().min(1),
    /** The pool and place it came from: 'Pool A', 1. */
    pool: z.string().min(1),
    place: z.number().int().min(1),
  })
  .strict();

export const NitqPreviousCrossoverSchema = z
  .object({
    /** TourneyMachine's game number: 'B1'. */
    number: z.string().min(1),
    sides: z.tuple([NitqPreviousSideSchema, NitqPreviousSideSchema]),
    score: z.tuple([count, count]),
    /** The side TourneyMachine marks as winning; null for none (a shoot-out it does not post). */
    winner: z.union([z.literal(0), z.literal(1)]).nullable(),
  })
  .strict();

export const NitqPreviousDivisionSchema = z
  .object({
    /** 'u16'. */
    slug: slugId,
    /** 'U-16 Girls'. */
    name: z.string().min(1),
    /** 'U16'. */
    short: z.string().min(1),
    /** The day it played, as USA Field Hockey's list gives it. */
    date: calendarDateKey,
    resultsUrl: httpsUrl,
    pools: z.array(z.object({ name: z.string().min(1), rows: z.array(NitqPreviousRowSchema).min(1) }).strict()).min(1),
    crossovers: z.array(NitqPreviousCrossoverSchema),
    /** USA Field Hockey's list for the age group, in its order. */
    qualified: z.array(z.object({ listed: z.string().min(1), team: z.string().min(1) }).strict()),
  })
  .strict();

export const NitqPreviousFileSchema = z
  .object({
    /** The capture's id: 'nitq-collegeville-2027'. */
    id: slugId,
    /** TourneyMachine's title: '2026 Ursinus College NITQ'. */
    name: z.string().min(1),
    venue: z.string().min(1),
    /** 'Collegeville, Pa.'. */
    place: z.string().min(1),
    start: calendarDateKey,
    end: calendarDateKey,
    resultsUrl: httpsUrl,
    /** USA Field Hockey's page of the teams qualified for the NIT. */
    qualifiedUrl: httpsUrl,
    divisions: z.array(NitqPreviousDivisionSchema).min(1),
  })
  .strict()
  .superRefine((file, ctx) => {
    for (const [i, d] of file.divisions.entries()) {
      const teams = new Set(d.pools.flatMap((p) => p.rows.map((r) => r.team)));
      const check = (name: string, where: string) => {
        if (!teams.has(name)) ctx.addIssue({ code: 'custom', path: ['divisions', i], message: `${where} names ${name}, not a team of ${d.name}` });
      };
      for (const c of d.crossovers) for (const s of c.sides) check(s.team, c.number);
      for (const q of d.qualified) check(q.team, 'the qualified list');
    }
  });

export type NitqPreviousFile = z.infer<typeof NitqPreviousFileSchema>;
export type NitqPreviousDivision = z.infer<typeof NitqPreviousDivisionSchema>;
