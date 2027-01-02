/**
 * The NCAA's field hockey scoreboard (DATA-SOURCES §1.22): the address its page at ncaa.com/scoreboard/fieldhockey asks for
 * one division's games of one day, and the part of the answer this site reads. Nothing here opens a connection.
 *
 * How it answers:
 *   - Each division has its own board. A game between two divisions is on both, under one `contestId`.
 *   - A school is on the board of the division it is in today, with today's conference, whatever the day asked for.
 *   - A day without games answers an empty list.
 *   - A win in a shootout is stored as a win by one goal, and `currentPeriod` alone says so: `finalMessage` is 'FINAL' then. Until
 *     October 2024 that season's shootouts are not marked, and are among the games said to have ended in overtime.
 *   - Nothing says a game was at a neutral site, or was forfeited.
 *   - The query is one the site has registered under a hash: another query, or a changed hash, is refused.
 */

import { z } from 'zod';

import type { Division } from '../../domain/college-rating/divisions';

const API = 'https://sdataprod.ncaa.com';
const QUERY = 'GetContests_web';
const QUERY_HASH = '4bcb5e6432fa9da365c0c19af01b1f9015cc7eb5c21e7af2dba308784a166df7';
const NUMBER: Readonly<Record<Division, number>> = { d1: 1, d2: 2, d3: 3 };

/** The name the reader gives itself: what it does, and no person's address. */
export const NCAA_USER_AGENT = 'college-results-reader/1.0';

/** The board's address for a day (YYYY-MM-DD). */
export function boardUrl(division: Division, date: string): string {
  const [year, month, day] = date.split('-');
  const url = new URL(API);
  url.search = new URLSearchParams({
    meta: QUERY,
    extensions: JSON.stringify({ persistedQuery: { version: 1, sha256Hash: QUERY_HASH } }),
    queryName: QUERY,
    variables: JSON.stringify({ sportCode: 'WFH', division: NUMBER[division], seasonYear: Number(year), contestDate: `${month}/${day}/${year}`, week: null }),
  }).toString();
  return url.href;
}

/** What `currentPeriod` says of a game that a shootout settled. */
export const SHOOTOUT = 'FINAL/SO';

const TeamSchema = z.object({
  isHome: z.boolean(),
  /** The school's id at ncaa.com: lower-case words and hyphens. */
  seoname: z.string(),
  nameShort: z.string(),
  score: z.number().int().min(0).nullable(),
  conferenceSeo: z.string().nullable(),
});

const ContestSchema = z.object({
  contestId: z.number().int(),
  /** 'F' once it is over. */
  gameState: z.string(),
  /** How it ended, once it is over: 'FINAL', 'FINAL (OT)', 'FINAL/2OT', or `SHOOTOUT`. */
  currentPeriod: z.string(),
  /** MM/DD/YYYY. */
  startDate: z.string().regex(/^\d{2}\/\d{2}\/\d{4}$/),
  isChampionship: z.boolean(),
  /** A championship game's round: 'First Round', 'Semifinals', 'Championship'. */
  roundDescription: z.string().nullable(),
  teams: z.array(TeamSchema),
});
export type NcaaContest = z.infer<typeof ContestSchema>;

/** The games of one answer. Throws on one that is not a board: a refusal of the query has `errors`, whatever `data` is beside them. */
export function parseBoard(answer: unknown): NcaaContest[] {
  return z.object({ data: z.object({ contests: z.array(ContestSchema) }), errors: z.undefined().optional() }).parse(answer).data.contests;
}
