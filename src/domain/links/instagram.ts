/**
 * The contract of data/<sport>/instagram.json: the official Instagram account of each registry team's program and of
 * each club, where one was found, keyed by slug. Links, never a source (BANNED_HOSTS,
 * src/domain/clubs/clubs-schema.ts).
 *
 * Invariants:
 *   1. a team slug is a registry team; a club slug is a club in data/<sport>/clubs.json
 *   2. no slug appears twice in its list (a team at most once per level: varsity, and JV when the JV team keeps its own
 *      account), and no handle is two records', but a national club's and its same-slug club's
 *   3. a handle is an Instagram username: lower case, letters, digits, `.` and `_`, at most 30
 *   4. `foundAt`, when set, is https and not social media
 *   5. a `rejected` profile names a registry team or club it was checked for, is listed once, and is no record's handle
 *      (it is never linked: the list only saves a later round from checking it again)
 *   6. a `national` slug is a club in data/field-hockey/national-clubs.json with no `siteClub`: a club with a page at
 *      /clubs has its record in `clubs`, and its national and tournament pages read that one
 */

import { z } from 'zod';
import { DATA_DIR } from '../../catalog/sports/current';
import { TEAMS } from '../../catalog/teams/teams';
import { calendarDateKey, slugId } from '../../core/schema-primitives';
import { sourceUrl } from '../clubs/clubs-schema';

const text = z.string().trim().min(1);

/** An Instagram username as Instagram stores it: lower case, so a link and a comparison need no folding. */
export const instagramHandle = z
  .string()
  .regex(/^[a-z0-9._]{1,30}$/, 'expected an Instagram username: lower case letters, digits, . and _, without the @');

export const InstagramAccountSchema = z.strictObject({
  /** A team slug (src/catalog/teams/teams.ts) or a club slug (data/field-hockey/clubs.json), by the list it is in. */
  slug: slugId,
  handle: instagramHandle,
  /**
   * Where the handle was found: a page that is not social media, or null when only a search or the site's owner turned
   * it up.
   */
  foundAt: sourceUrl.nullable(),
  /** How it was found and what it rests on, for maintainers ("Club website, footer links"). Never rendered. */
  note: text,
  /** The day the record was researched. */
  checkedOn: calendarDateKey,
});

export type InstagramAccount = z.infer<typeof InstagramAccountSchema>;

/** Which of a school's field hockey teams an account is: the varsity program's, or its JV team's own. */
export const INSTAGRAM_LEVELS = ['varsity', 'jv'] as const;

export type InstagramLevel = (typeof INSTAGRAM_LEVELS)[number];

/** A team's account: the varsity program's, or a JV team's when it keeps its own. */
export const TeamInstagramSchema = InstagramAccountSchema.extend({ level: z.enum(INSTAGRAM_LEVELS) });

export type TeamInstagram = z.infer<typeof TeamInstagramSchema>;

/**
 * A profile checked for a team or club and turned down (a namesake elsewhere, a boys-only or club account, one that
 * does not say which school it is, a private one), so a later round need not check it again. Never rendered.
 */
export const RejectedInstagramSchema = z.strictObject({
  handle: instagramHandle,
  /** The team, club or national club it was checked for. */
  slug: slugId,
  /** Why it is not that team's ("Port Angeles, Washington's"; "boys only"; "says it is not affiliated"). */
  why: text,
  checkedOn: calendarDateKey,
});

export type RejectedInstagram = z.infer<typeof RejectedInstagramSchema>;

export const InstagramFileSchema = z.strictObject({
  /** How the file was made. */
  builtBy: text,
  capturedAt: calendarDateKey,
  /** Method and rules, in words. */
  notes: z.array(text),
  teams: z.array(TeamInstagramSchema),
  clubs: z.array(InstagramAccountSchema),
  /**
   * The national clubs' accounts (data/field-hockey/national-clubs.json slugs, invariant 6); field hockey's file alone
   * has them.
   */
  national: z.array(InstagramAccountSchema).default([]),
  /** Profiles checked and turned down (invariant 5); absent in a file that keeps none. */
  rejected: z.array(RejectedInstagramSchema).default([]),
});

export type InstagramFile = z.infer<typeof InstagramFileSchema>;

/** The account's profile address: the one form of link the site renders. */
export function instagramUrl(handle: string): string {
  return `https://www.instagram.com/${handle}/`;
}

/** The clubs an account can be of: the site's (data/<sport>/clubs.json) and the national registry's. */
export interface InstagramOwners {
  isClub: (slug: string) => boolean;
  nationalClubs: () => ReadonlyArray<{ slug: string; siteClub?: string }>;
}

/**
 * What the schema cannot see: every account's team or club exists, no slug or handle is twice. Throws
 * `<data folder>/instagram.json: <list> <slug>: <what>` on the first failure, and returns the file.
 */
export function checkInstagram(file: InstagramFile, sites: InstagramOwners): InstagramFile {
  const teamSlugs = new Set<string>(TEAMS.map((t) => t.slug));
  const fail = (list: string, slug: string, what: string): never => {
    throw new Error(`${DATA_DIR}/instagram.json: ${list} ${slug}: ${what}`);
  };
  const seenTeams = new Set<string>();
  for (const a of file.teams) {
    if (!teamSlugs.has(a.slug)) fail('teams', a.slug, 'not a registry team');
    const key = `${a.slug} ${a.level}`;
    if (seenTeams.has(key)) fail('teams', a.slug, `${a.level} listed twice`);
    seenTeams.add(key);
  }
  const seenClubs = new Set<string>();
  for (const a of file.clubs) {
    if (!sites.isClub(a.slug)) fail('clubs', a.slug, `not a club in ${DATA_DIR}/clubs.json`);
    if (seenClubs.has(a.slug)) fail('clubs', a.slug, 'listed twice');
    seenClubs.add(a.slug);
  }
  // Only a file with national records reads the registry: the other sports' files have none.
  const nationalClubs = new Map((file.national.length > 0 ? sites.nationalClubs() : []).map((c) => [c.slug, c]));
  const seenNational = new Set<string>();
  for (const a of file.national) {
    const club = nationalClubs.get(a.slug);
    if (!club) return fail('national', a.slug, 'not a club in data/field-hockey/national-clubs.json');
    if (club.siteClub !== undefined) fail('national', a.slug, `its record belongs in clubs, as ${club.siteClub}`);
    if (seenNational.has(a.slug)) fail('national', a.slug, 'listed twice');
    seenNational.add(a.slug);
  }
  const owner = new Map<string, string>();
  for (const [list, a] of [...file.teams.map((t) => ['teams', t] as const), ...file.clubs.map((c) => ['clubs', c] as const), ...file.national.map((c) => ['national', c] as const)]) {
    const other = owner.get(a.handle);
    // RUSH is in both registries under one slug with no `siteClub` tying them: one club, one account.
    if (other && !(list === 'national' && other === a.slug)) fail(list, a.slug, `handle ${a.handle} is already ${other}'s`);
    owner.set(a.handle, `${a.slug}${'level' in a ? ` ${a.level}` : ''}`);
  }
  const seenRejected = new Set<string>();
  for (const r of file.rejected) {
    if (!teamSlugs.has(r.slug) && !sites.isClub(r.slug) && !sites.nationalClubs().some((c) => c.slug === r.slug)) fail('rejected', r.slug, 'not a registry team or a club');
    if (seenRejected.has(r.handle)) fail('rejected', r.slug, `${r.handle} listed twice`);
    seenRejected.add(r.handle);
    const other = owner.get(r.handle);
    if (other) fail('rejected', r.slug, `${r.handle} is ${other}'s record`);
  }
  return file;
}
