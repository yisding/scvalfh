/**
 * A player's own recruiting page: a profile the athlete (or their family) published for college coaches, and nothing
 * else. Social media, news stories and team rosters are not profiles. data/player-accounts.json holds them by person
 * (src/domain/players/accounts-schema.ts); a roster row shows its player's (src/domain/players/row-profiles.ts).
 *
 * WHEN A PAGE IS LINKED. Only when the page (or, for NCSA, whose pages are behind a bot wall, the search result for it)
 * names this player and a sport, and either this school, or a class year that agrees with the roster grade together
 * with a hometown in the school's half of California. A stated graduation year must agree with the grade the roster
 * shows. A row with no grade takes a page whose class year is any high school class this season, with the school, a
 * hometown in its own area, or the club the player is tied to standing in for the grade
 * (tests/operations/ungraded-profiles.test.ts holds the class-year part). A profile in a sport other than the build's
 * is linked too, and names its sport. A player may have several profiles on one platform in a sport: her primary page
 * comes first.
 *
 * WHICH PAGES COUNT, where a platform writes pages of its own about players:
 *   - `maxpreps`: the row's own MaxPreps career page, only where the player or a parent has claimed it (the page's
 *     `isClaimed`): an unclaimed one is just the roster MaxPreps keeps for every player. It needs no name match, being
 *     the page the row comes from: its URL is of one of the row's careers. One page covers every sport, so it carries
 *     no `sport`.
 *   - `maxfh`: a MAX Field Hockey athlete page (`maxfh.longstreth.com/athlete/?Athlete_ID=…`): the site's player
 *     directory, which the player can claim and keep up. A field hockey page.
 *   - `prepsoccer`, `prephoops`, `prepdig`: a player page of one network's soccer, basketball and volleyball sites
 *     (`prepsoccer.com/player/<slug>/`), only where the page itself says "Player Claimed: This player is currently
 *     claimed". They are scouting sites and write a page for any player they cover, so an unclaimed page is the site's
 *     and stays a club-tie and commitment source only. The slug is the site's own and not always the name the page
 *     shows, so the URL is kept as the site serves it.
 *   - `topdrawersoccer`: a player page (`www.topdrawersoccer.com/club-player-profile/<slug>/pid-<id>`).
 *     TopDrawerSoccer writes a page for any player it covers and shows no claimed mark (every page offers "Update
 *     Profile"), so a page counts only where it carries something the player or family put there: a "Follow" link to
 *     the player's own social account, the line "This player has enabled contact info sharing to verified college
 *     coaches", or a profile photo. Its note names which. Its "Verified signing" check is about the commitment, not the
 *     page, and counts for nothing here.
 *   - `soccerwire`: a player page (`www.soccerwire.com/player/<slug>/`). It needs no claimed mark: a player page is a
 *     listing the family buys and fills in (Basic, Featured or Featured PLUS) and keeps up through SoccerWire's update
 *     form, so every one is the player's own. Its commitment tracker and monthly lists stay sources, not profiles.
 *
 * A page of a one-sport site names no sport in that sport's build, and names it in any other.
 */

import { z } from 'zod';
import { SPORT_ID } from '../../catalog/sports/current';
import { httpsUrl } from '../../core/schema-primitives';
import { COMMIT_SPORTS } from './commits-schema';

/** The platforms a profile may be on; the header says which pages of each count. */
export const PROFILE_PLATFORMS = [
  'ncsa',
  'sportsrecruits',
  'fieldlevel',
  'hudl',
  'captainu',
  /** a MAX Field Hockey athlete page (maxfh.longstreth.com) */
  'maxfh',
  /** a PrepSoccer player page (prepsoccer.com) the player has claimed */
  'prepsoccer',
  /** a Prep Hoops player page (prephoops.com) the player has claimed */
  'prephoops',
  /** a Prep Dig player page (prepdig.com) the player has claimed */
  'prepdig',
  /** a TopDrawerSoccer player page (topdrawersoccer.com) the player or family has filled in */
  'topdrawersoccer',
  /** a SoccerWire player page (soccerwire.com): a listing the family publishes */
  'soccerwire',
  /** the row's own MaxPreps career page, once the player or a parent has claimed it */
  'maxpreps',
  /** a site built for this one athlete, on any host */
  'personal',
] as const;

export type ProfilePlatform = (typeof PROFILE_PLATFORMS)[number];

/** Where each platform's profiles live; a URL on any other host is refused. */
export const PROFILE_HOSTS: Record<Exclude<ProfilePlatform, 'personal'>, string> = {
  ncsa: 'ncsasports.org',
  sportsrecruits: 'sportsrecruits.com',
  fieldlevel: 'fieldlevel.com',
  hudl: 'hudl.com',
  captainu: 'captainu.com',
  maxfh: 'maxfh.longstreth.com',
  prepsoccer: 'prepsoccer.com',
  prephoops: 'prephoops.com',
  prepdig: 'prepdig.com',
  topdrawersoccer: 'topdrawersoccer.com',
  soccerwire: 'soccerwire.com',
  maxpreps: 'maxpreps.com',
};

/** A PrepSoccer player page, as the site addresses it: one slug, a trailing slash, nothing after. */
export const PREPSOCCER_PLAYER_PAGE = /^https:\/\/prepsoccer\.com\/player\/[a-z0-9]+(?:-[a-z0-9]+)*\/$/;

/** A Prep Hoops player page, addressed the same way. */
export const PREPHOOPS_PLAYER_PAGE = /^https:\/\/prephoops\.com\/player\/[a-z0-9]+(?:-[a-z0-9]+)*\/$/;

/** A Prep Dig player page, addressed the same way. */
export const PREPDIG_PLAYER_PAGE = /^https:\/\/prepdig\.com\/player\/[a-z0-9]+(?:-[a-z0-9]+)*\/$/;

/** A TopDrawerSoccer player page, as the site addresses it: a slug and the player id, nothing after. */
export const TOPDRAWERSOCCER_PLAYER_PAGE = /^https:\/\/www\.topdrawersoccer\.com\/club-player-profile\/[a-z0-9]+(?:-[a-z0-9]+)*\/pid-[1-9]\d*$/;

/** A SoccerWire player page: one slug, a trailing slash, nothing after. */
export const SOCCERWIRE_PLAYER_PAGE = /^https:\/\/www\.soccerwire\.com\/player\/[a-z0-9]+(?:-[a-z0-9]+)*\/$/;

function hostOf(url: string): string | null {
  try {
    return new URL(url).hostname.toLowerCase();
  } catch {
    return null;
  }
}

export const PlayerProfileSchema = z
  .object({
    platform: z.enum(PROFILE_PLATFORMS),
    url: httpsUrl,
    /** The graduation year the profile states, when it states one. */
    classOf: z.number().int().min(2020).max(2040).nullable(),
    note: z.string().min(1).nullable(),
    /**
     * The profile's sport when it is not the build's own (field hockey's file names no field hockey profile's
     * sport, volleyball's no volleyball profile's); a profile in the build's sport has none.
     */
    sport: z.enum(COMMIT_SPORTS).optional(),
  })
  .refine((p) => p.sport !== SPORT_ID, { message: `a ${SPORT_ID} profile names no sport: it is this build's own`, path: ['sport'] })
  .refine((p) => {
    const host = hostOf(p.url);
    if (host === null) return false;
    if (p.platform === 'personal') return true;
    const want = PROFILE_HOSTS[p.platform];
    return host === want || host.endsWith(`.${want}`);
  }, 'url is not a valid URL on the platform it names')
  .refine((p) => p.platform !== 'maxpreps' || p.sport === undefined, 'a maxpreps profile covers every sport and names none')
  .refine((p) => p.platform !== 'maxfh' || (p.sport ?? SPORT_ID) === 'field-hockey', 'a maxfh profile is a field hockey page')
  .refine((p) => p.platform !== 'prepsoccer' || (p.sport ?? SPORT_ID) === 'soccer', 'a prepsoccer profile is a soccer page')
  .refine((p) => p.platform !== 'prepsoccer' || PREPSOCCER_PLAYER_PAGE.test(p.url), 'a prepsoccer profile is a player page: https://prepsoccer.com/player/<slug>/')
  .refine((p) => p.platform !== 'prephoops' || (p.sport ?? SPORT_ID) === 'basketball', 'a prephoops profile is a basketball page')
  .refine((p) => p.platform !== 'prephoops' || PREPHOOPS_PLAYER_PAGE.test(p.url), 'a prephoops profile is a player page: https://prephoops.com/player/<slug>/')
  .refine((p) => p.platform !== 'prepdig' || (p.sport ?? SPORT_ID) === 'volleyball', 'a prepdig profile is a volleyball page')
  .refine((p) => p.platform !== 'prepdig' || PREPDIG_PLAYER_PAGE.test(p.url), 'a prepdig profile is a player page: https://prepdig.com/player/<slug>/')
  .refine((p) => p.platform !== 'topdrawersoccer' || (p.sport ?? SPORT_ID) === 'soccer', 'a topdrawersoccer profile is a soccer page')
  .refine(
    (p) => p.platform !== 'topdrawersoccer' || TOPDRAWERSOCCER_PLAYER_PAGE.test(p.url),
    'a topdrawersoccer profile is a player page: https://www.topdrawersoccer.com/club-player-profile/<slug>/pid-<id>',
  )
  .refine((p) => p.platform !== 'soccerwire' || (p.sport ?? SPORT_ID) === 'soccer', 'a soccerwire profile is a soccer page')
  .refine((p) => p.platform !== 'soccerwire' || SOCCERWIRE_PLAYER_PAGE.test(p.url), 'a soccerwire profile is a player page: https://www.soccerwire.com/player/<slug>/');

export type PlayerProfile = z.infer<typeof PlayerProfileSchema>;
