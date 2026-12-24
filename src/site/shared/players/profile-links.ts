/**
 * A player's recruiting pages as links, worded and ordered the same on every list that shows them.
 */

import type { PlayerProfile, ProfilePlatform } from '../../../domain/players/rosters-schema';
import { SPORT_WORDS, sportLabel } from './commit-line';

/** A row's link text, and how the footnote names the platform. */
export const PROFILE_WORDS: Record<ProfilePlatform, { link: string; footnote: string }> = {
  ncsa: { link: 'NCSA profile', footnote: 'NCSA' },
  sportsrecruits: { link: 'SportsRecruits profile', footnote: 'SportsRecruits' },
  fieldlevel: { link: 'FieldLevel profile', footnote: 'FieldLevel' },
  hudl: { link: 'Hudl profile', footnote: 'Hudl' },
  captainu: { link: 'Captain U profile', footnote: 'Captain U' },
  maxfh: { link: 'MAX Field Hockey profile', footnote: 'MAX Field Hockey' },
  prepsoccer: { link: 'PrepSoccer profile', footnote: 'PrepSoccer' },
  prephoops: { link: 'Prep Hoops profile', footnote: 'Prep Hoops' },
  prepdig: { link: 'Prep Dig profile', footnote: 'Prep Dig' },
  topdrawersoccer: { link: 'TopDrawerSoccer profile', footnote: 'TopDrawerSoccer' },
  soccerwire: { link: 'SoccerWire profile', footnote: 'SoccerWire' },
  maxpreps: { link: 'MaxPreps profile', footnote: 'MaxPreps' },
  personal: { link: 'Recruiting site', footnote: 'personal sites' },
};

export const PROFILE_ORDER = Object.keys(PROFILE_WORDS) as ProfilePlatform[];

/**
 * A profile link's text: "NCSA profile" for field hockey, the site's own sport; a profile in another
 * sport names it, "SportsRecruits lacrosse profile", "Hudl softball profile", "Lacrosse recruiting site".
 */
export function profileLabel(x: Pick<PlayerProfile, 'platform' | 'sport'>): string {
  const link = PROFILE_WORDS[x.platform].link;
  if (x.sport === undefined) return link;
  if (x.platform === 'personal') return `${sportLabel(x.sport)} recruiting site`;
  return link.replace(/ profile$/, ` ${SPORT_WORDS[x.sport]} profile`);
}

/**
 * A row's profile links in the roster's order, NCSA first and field hockey first; shared with the
 * JV roster (src/site/features/levels/level-roster-view.ts), so both lists word and order them the same. A player may have
 * several pages on one platform in a sport (data/player-accounts.json, owner decision 2026-12-15), but a row
 * shows one link per site and sport (owner decision 2026-12-15, later): her primary page, which comes first
 * (src/domain/players/accounts-schema.ts primaryFirst). The others stay in the data and are not shown: a roster's rows
 * have them taken out already, by every sport each page names (src/domain/players/player-index-schema.ts oneEachSite), and
 * here a second link that would read the same as an earlier one is left out too (the club season page's pages).
 */
export function profileLinks(profiles: readonly PlayerProfile[]): RosterProfileLink[] {
  const seen = new Set<string>();
  return [...profiles]
    .sort(
      (a, b) =>
        PROFILE_ORDER.indexOf(a.platform) - PROFILE_ORDER.indexOf(b.platform) ||
        (a.sport ?? '').localeCompare(b.sport ?? ''),
    )
    .flatMap((x) => {
      const label = profileLabel(x);
      if (seen.has(label)) return [];
      seen.add(label);
      return [{ label, url: x.url }];
    });
}

/** The words a footnote lists the platforms in ("NCSA", "SportsRecruits"), in the links' order. */
export function profilePlatformWords(platforms: readonly ProfilePlatform[]): string[] {
  return PROFILE_ORDER.filter((k) => k !== 'maxpreps' && platforms.includes(k)).map((k) => PROFILE_WORDS[k].footnote);
}

export interface RosterProfileLink {
  /** "NCSA profile", "Recruiting site" … */
  label: string;
  url: string;
}
