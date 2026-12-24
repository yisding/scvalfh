/**
 * The Zod contract for data/player-accounts.json: each person's own recruiting pages (NCSA, SportsRecruits,
 * FieldLevel, Hudl, Captain U, MAX Field Hockey, a claimed PrepSoccer, Prep Hoops or Prep Dig page, a TopDrawerSoccer page
 * the player has filled in, a SoccerWire player page, a claimed MaxPreps career page, a personal site), across
 * every sport, filed under the person's registry id (data/players.json).
 *
 * One file for every sport, because a page is the person's, not a roster's: a Hudl profile that lists field
 * hockey and soccer is one profile, shown on both builds' rosters, and a player who changes schools or moves
 * up from JV keeps it. Until 2026-11-26 the profiles sat on each sport's roster rows (rosters-enrichment.json
 * by MaxPreps athleteId, otherRosters' listed players by name, jv-profiles.json by the JV list's name), so a
 * new season's rows lost them and a two-sport player's were kept twice.
 *
 * The file is research, written by hand under the profile rule (src/domain/players/player-profile.ts PlayerProfileSchema:
 * a page names the player and a sport, and the school or a class year that agrees with the roster plus a
 * hometown in the school's area). What a person decided goes here; nothing rebuilds it. `pnpm build-players`
 * keeps it keyed: it rewrites an id the registry has since retired (two records found to be one person) to the
 * one that stayed, and `name` to the person's official name.
 *
 * A page shows a person's accounts on a roster row through data/<sport>/player-index.json (lib/players/accounts.ts,
 * src/store/players/rosters.ts), and checks each against the row as the roster overlay's profiles always were: a class
 * year a page states must agree with the row's grade, and a MaxPreps page must be the row's own career's.
 *
 * Invariants (checked here):
 *   1. a person is listed once, players are in id order, and each has at least one account
 *   2. a URL is one account's, in the whole file: a page is one person's
 *   3. a person may have several pages on one platform in one sport (a second Hudl profile a club made her, an older
 *      NCSA page she left behind; owner decision, 2026-12-15: "allow people to have more than one Hudl or other
 *      recruiting page per site"), and then exactly one of them is `primary`, ideally the one she keeps up (the
 *      newest team or season, the latest activity); a page alone on its platform in every sport it names carries no
 *      mark. A MaxPreps career page is no exception (owner decision, 2026-12-15: "allow multiple claimed MaxPreps
 *      pages in the same way"): a person MaxPreps gave two careers may have both pages, one of them `primary`. A row
 *      still shows only the page of its own career (src/domain/players/row-profiles.ts pagesForRow).
 *   4. an account names its sports, at least one (the sports the page shows the player in), except a MaxPreps
 *      career page, which covers every sport and names none; a MAX Field Hockey page is a field hockey page,
 *      a PrepSoccer, TopDrawerSoccer or SoccerWire page a soccer page, a Prep Hoops page a basketball page and a Prep Dig
 *      page a volleyball page, each at the site's own player address
 *   5. a URL is on the platform's own host (PROFILE_HOSTS), except a personal site's
 * That every id is a registry player's, `name` one of hers and a MaxPreps page one of her careers' is
 * tests/domain/players/player-accounts.test.ts's to check: the registry is never bundled.
 */

import { z } from 'zod';

import { COMMIT_SPORTS } from './commits-schema';
import {
  PREPDIG_PLAYER_PAGE,
  PREPHOOPS_PLAYER_PAGE,
  PREPSOCCER_PLAYER_PAGE,
  PROFILE_HOSTS,
  PROFILE_PLATFORMS,
  SOCCERWIRE_PLAYER_PAGE,
  TOPDRAWERSOCCER_PLAYER_PAGE,
} from './player-profile';
import { calendarDateKey, httpsUrl, playerId } from '../../core/schema-primitives';
import { SPORT_IDS } from '../../catalog/sports/current';

const text = z.string().min(1);

function hostOf(url: string): string | null {
  try {
    return new URL(url).hostname.toLowerCase();
  } catch {
    return null;
  }
}

/** The `careerid` a MaxPreps career page's URL names, or null. */
export function maxPrepsCareerId(url: string): string | null {
  try {
    return new URL(url).searchParams.get('careerid');
  } catch {
    return null;
  }
}

export const AccountSchema = z
  .object({
    platform: z.enum(PROFILE_PLATFORMS),
    url: httpsUrl,
    /** The sports the page shows the player in; absent only on a MaxPreps career page, which covers every sport. */
    sports: z.array(z.enum(COMMIT_SPORTS)).min(1).optional(),
    /**
     * The research rounds that linked the page, as the build and the list they were looking at: a varsity round's
     * rule and date are in that build's rosters-enrichment.json notes (a listed player's too), a JV round's in this
     * file's `jvResearch`, a club round's (`club`: a player of a club's league roster on no school's list,
     * src/ingest/player-registry/club-people.ts) in data/<build>/club-people.json's notes. Provenance, never rendered. A page a later
     * round links names that round.
     */
    linkedBy: z.array(z.object({ build: z.enum(SPORT_IDS), list: z.enum(['varsity', 'jv', 'club']) }).strict()).min(1),
    /** The graduation year the page states, when it states one. */
    classOf: z.number().int().min(2020).max(2040).nullable(),
    /** What the link rests on, for maintainers. Never rendered. */
    note: text.nullable(),
    /**
     * The page shown first of her several on this platform in a sport (invariant 3): ideally the one she keeps up,
     * the newest team or season and the latest activity. Absent on a page alone on its platform.
     */
    primary: z.literal(true).optional(),
  })
  .strict()
  .refine((a) => (a.platform === 'maxpreps') === (a.sports === undefined), {
    message: 'a MaxPreps career page names no sport; every other account names its sports',
    path: ['sports'],
  })
  .refine((a) => a.sports === undefined || new Set(a.sports).size === a.sports.length, { message: 'a sport is listed twice', path: ['sports'] })
  .refine((a) => new Set(a.linkedBy.map((r) => `${r.build} ${r.list}`)).size === a.linkedBy.length, { message: 'a round is listed twice', path: ['linkedBy'] })
  .refine((a) => a.platform !== 'maxfh' || (a.sports?.length === 1 && a.sports[0] === 'field-hockey'), {
    message: 'a MAX Field Hockey page is a field hockey page',
    path: ['sports'],
  })
  .refine((a) => a.platform !== 'prepsoccer' || (a.sports?.length === 1 && a.sports[0] === 'soccer'), {
    message: 'a PrepSoccer page is a soccer page',
    path: ['sports'],
  })
  .refine((a) => a.platform !== 'prepsoccer' || PREPSOCCER_PLAYER_PAGE.test(a.url), {
    message: 'a PrepSoccer page is a player page: https://prepsoccer.com/player/<slug>/',
    path: ['url'],
  })
  .refine((a) => a.platform !== 'prephoops' || (a.sports?.length === 1 && a.sports[0] === 'basketball'), {
    message: 'a Prep Hoops page is a basketball page',
    path: ['sports'],
  })
  .refine((a) => a.platform !== 'prephoops' || PREPHOOPS_PLAYER_PAGE.test(a.url), {
    message: 'a Prep Hoops page is a player page: https://prephoops.com/player/<slug>/',
    path: ['url'],
  })
  .refine((a) => a.platform !== 'prepdig' || (a.sports?.length === 1 && a.sports[0] === 'volleyball'), {
    message: 'a Prep Dig page is a volleyball page',
    path: ['sports'],
  })
  .refine((a) => a.platform !== 'prepdig' || PREPDIG_PLAYER_PAGE.test(a.url), {
    message: 'a Prep Dig page is a player page: https://prepdig.com/player/<slug>/',
    path: ['url'],
  })
  .refine((a) => a.platform !== 'topdrawersoccer' || (a.sports?.length === 1 && a.sports[0] === 'soccer'), {
    message: 'a TopDrawerSoccer page is a soccer page',
    path: ['sports'],
  })
  .refine((a) => a.platform !== 'topdrawersoccer' || TOPDRAWERSOCCER_PLAYER_PAGE.test(a.url), {
    message: 'a TopDrawerSoccer page is a player page: https://www.topdrawersoccer.com/club-player-profile/<slug>/pid-<id>',
    path: ['url'],
  })
  .refine((a) => a.platform !== 'soccerwire' || (a.sports?.length === 1 && a.sports[0] === 'soccer'), {
    message: 'a SoccerWire page is a soccer page',
    path: ['sports'],
  })
  .refine((a) => a.platform !== 'soccerwire' || SOCCERWIRE_PLAYER_PAGE.test(a.url), {
    message: 'a SoccerWire page is a player page: https://www.soccerwire.com/player/<slug>/',
    path: ['url'],
  })
  .refine((a) => a.platform !== 'maxpreps' || maxPrepsCareerId(a.url) !== null, { message: 'a MaxPreps career page names its careerid', path: ['url'] })
  .refine(
    (a) => {
      const host = hostOf(a.url);
      if (host === null) return false;
      if (a.platform === 'personal') return true;
      const want = PROFILE_HOSTS[a.platform];
      return host === want || host.endsWith(`.${want}`);
    },
    { message: 'url is not on the platform it names', path: ['url'] },
  );
export type Account = z.infer<typeof AccountSchema>;

/** One account's keys: platform and sport, one per sport it names (a MaxPreps page one in all). */
export const accountKeys = (a: Pick<Account, 'platform' | 'sports'>): string[] => (a.sports ?? ['*']).map((s) => `${a.platform} ${s}`);

/** A person's pages by key (accountKeys): each platform in each sport, the pages on it in the file's order. */
export function accountGroups<T extends Pick<Account, 'platform' | 'sports'>>(accounts: readonly T[]): Map<string, T[]> {
  const groups = new Map<string, T[]>();
  for (const a of accounts) for (const k of accountKeys(a)) groups.set(k, [...(groups.get(k) ?? []), a]);
  return groups;
}

/**
 * Why a person's pages break invariant 3, or [] when they keep it: several pages on one platform in one sport (a
 * MaxPreps page's in every sport) with no primary, or with two; a primary alone on its platform in every sport it names.
 */
export function primaryIssues(accounts: readonly Pick<Account, 'platform' | 'sports' | 'url' | 'primary'>[]): string[] {
  const issues: string[] = [];
  const groups = accountGroups(accounts);
  for (const [key, list] of groups) {
    if (list.length < 2) continue;
    const primaries = list.filter((a) => a.primary).length;
    const on = key.endsWith(' *') ? key.replace(' *', '') : key.replace(' ', ' in ');
    if (primaries !== 1) issues.push(`${list.length} pages on ${on} and ${primaries} marked primary: one of them is`);
  }
  for (const a of accounts) {
    if (a.primary && accountKeys(a).every((k) => (groups.get(k) as unknown[]).length < 2)) issues.push(`${a.url} is marked primary and is alone on its platform`);
  }
  return issues;
}

/**
 * A person's pages with each primary moved before the other pages on its platform, the rest in the file's order:
 * the order a page lists them in, so the primary is the first link of its platform (data/<sport>/player-index.json,
 * data/volleyball/club-player-index.json).
 */
export function primaryFirst<T extends Pick<Account, 'platform' | 'primary'>>(accounts: readonly T[]): T[] {
  const out = [...accounts];
  for (const a of accounts) {
    if (!a.primary) continue;
    const at = out.indexOf(a);
    const first = out.findIndex((b) => b.platform === a.platform);
    if (first < at) out.splice(first, 0, ...out.splice(at, 1));
  }
  return out;
}

export const PersonAccountsSchema = z
  .object({
    playerId,
    /** The person's official name in the registry, for whoever reads the file: build-players keeps it so. */
    name: text,
    accounts: z.array(AccountSchema).min(1),
  })
  .strict()
  .superRefine((p, ctx) => {
    for (const message of primaryIssues(p.accounts)) ctx.addIssue({ code: 'custom', path: ['accounts'], message });
  });
export type PersonAccounts = z.infer<typeof PersonAccountsSchema>;

/** How one sport's JV players' pages were looked for: the JV list's footnote dates it, the recruiting page reads its notes. */
export const JvResearchSchema = z
  .object({
    builtBy: text,
    capturedAt: calendarDateKey,
    /** A later day a page or two was added without looking for every JV player's again; the footnote says so. */
    addedOn: calendarDateKey.optional(),
    notes: z.array(text),
  })
  .strict();
export type JvResearch = z.infer<typeof JvResearchSchema>;

export const AccountsFileSchema = z
  .object({
    builtBy: text,
    notes: z.array(text),
    /**
     * Each sport's JV round, as it recorded itself in data/<sport>/jv-profiles.json before the profiles were
     * filed here: the date the JV lists' profiles were looked for, and how. The varsity rows' rounds are told in
     * each sport's rosters-enrichment.json, whose `capturedAt` the team page's footnote gives.
     */
    jvResearch: z.partialRecord(z.enum(SPORT_IDS), JvResearchSchema),
    players: z.array(PersonAccountsSchema),
  })
  .strict()
  .superRefine((f, ctx) => {
    const urls = new Map<string, string>();
    f.players.forEach((p, i) => {
      if (i > 0 && f.players[i - 1].playerId >= p.playerId) {
        ctx.addIssue({ code: 'custom', path: ['players', i, 'playerId'], message: `${p.playerId} is out of order or listed twice` });
      }
      p.accounts.forEach((a, j) => {
        const owner = urls.get(a.url);
        if (owner !== undefined) ctx.addIssue({ code: 'custom', path: ['players', i, 'accounts', j, 'url'], message: `${a.url} is also ${owner}'s` });
        urls.set(a.url, p.playerId);
      });
    });
  });
export type AccountsFile = z.infer<typeof AccountsFileSchema>;

/** Whether a MaxPreps career page is the page of the career `careerId` (its URL's `careerid`). */
export function isCareerPage(url: string, careerId: string | null): boolean {
  return careerId !== null && maxPrepsCareerId(url) === careerId;
}
