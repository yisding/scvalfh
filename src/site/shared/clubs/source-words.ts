/**
 * What the club pages call a page a fact was read from: a link's text and a sentence's noun.
 *
 * A label comes from the source's kind and its host, never from a URL path apart from the page-type tests (`/athlete/`,
 * `/roster`, `/organization/`), so it stays true when a page moves, and a name in a slug (a player's profile, a coach's
 * page) is never printed.
 */

import {
  type AffiliationSource,
  type Club,
  clubSiteKey,
  clubDisplayName,
} from '../../../domain/clubs/clubs-schema';
import { getClubs } from '../../../store/clubs/clubs';
import { OUTLETS, hostOf, pathOf } from '../../words/source-hosts';

/** The recruiting platforms: a profile's link text, and the platform's name in a sentence. */
const PLATFORM_WORDS = {
  ncsa: { label: 'NCSA profile', inSentence: 'NCSA' },
  hudl: { label: 'Hudl profile', inSentence: 'Hudl' },
  fieldlevel: { label: 'FieldLevel profile', inSentence: 'FieldLevel' },
  'maxpreps-career': { label: 'MaxPreps profile', inSentence: 'MaxPreps' },
} as const;

const isSportsRecruits = (host: string) => host === 'sportsrecruits.com' || host.endsWith('.sportsrecruits.com');

/** Which club's own site a URL is on: every club with a website, by clubSiteKey (a host, or a site on a shared host). */
const CLUB_BY_SITE: ReadonlyMap<string, Club> = new Map(
  getClubs().flatMap((c) => (c.website ? [[clubSiteKey(c.website), c] as const] : [])),
);

/** Whether `url` is on `club`'s own site. */
function isOwnSite(url: string, club: Club): boolean {
  return club.website !== null && clubSiteKey(url) === clubSiteKey(club.website);
}

function outlet(url: string): { label: string; inSentence: string } {
  const host = hostOf(url);
  if (host === 'maxpreps.com') {
    return { label: pathOf(url).includes('/roster') ? 'MaxPreps roster' : 'MaxPreps page', inSentence: 'MaxPreps' };
  }
  return OUTLETS[host] ?? { label: host, inSentence: host };
}

/**
 * A club-site source, relative to the club whose page shows it: this club's own site, another
 * club's (Bridget Schilb's earlier Fly club rests on NorCal Impact's page for her), or a host no
 * club record names (say, Fly's old sanjosefly.com).
 */
function clubSite(url: string, pageClub: Club): { owner: Club | null; roster: boolean } {
  const owner = CLUB_BY_SITE.get(clubSiteKey(url)) ?? null;
  const roster = owner !== null && (owner.rosterPages.includes(url) || pathOf(url).includes('/roster'));
  return { owner: owner && owner.slug === pageClub.slug ? pageClub : owner, roster };
}

/**
 * A source's link text on `pageClub`'s page: "SportsRecruits profile", "club roster",
 * "NorCal Impact site", "Gilroy Dispatch", or the bare host when nothing better is known.
 */
export function sourceLabel(src: Pick<AffiliationSource, 'url' | 'kind'>, pageClub: Club): string {
  switch (src.kind) {
    case 'sportsrecruits':
      return pathOf(src.url).includes('/athlete/') ? 'SportsRecruits profile' : 'SportsRecruits team page';
    case 'ncsa':
    case 'hudl':
    case 'fieldlevel':
    case 'maxpreps-career':
      return PLATFORM_WORDS[src.kind].label;
    case 'league-roster':
      return 'league team roster';
    case 'club-site': {
      const { owner, roster } = clubSite(src.url, pageClub);
      if (owner === null) return hostOf(src.url);
      if (owner === pageClub) return roster ? 'club roster' : 'club site';
      return `${clubDisplayName(owner)} ${roster ? 'roster' : 'site'}`;
    }
    default:
      return outlet(src.url).label;
  }
}

/** How a sentence names a source: "NCSA", "MaxPreps", "the Gilroy Dispatch", "the club’s site". */
export function sourceName(src: Pick<AffiliationSource, 'url' | 'kind'>, pageClub: Club): string {
  switch (src.kind) {
    case 'sportsrecruits':
      return 'SportsRecruits';
    case 'ncsa':
    case 'hudl':
    case 'fieldlevel':
    case 'maxpreps-career':
      return PLATFORM_WORDS[src.kind].inSentence;
    case 'league-roster':
      return 'the league’s team roster';
    case 'club-site': {
      const { owner } = clubSite(src.url, pageClub);
      if (owner === null) return hostOf(src.url);
      return owner === pageClub ? 'the club’s site' : `${clubDisplayName(owner)}’s site`;
    }
    default:
      return outlet(src.url).inSentence;
  }
}

export interface ClubSourceLink {
  label: string;
  url: string;
}

/**
 * A program's link text: "club site" on the club's own host, "SportsRecruits team page" for a
 * SportsRecruits team, otherwise the host.
 */
export function programSourceLabel(url: string, club: Club): string {
  const host = hostOf(url);
  if (isOwnSite(url, club)) return 'club site';
  if (isSportsRecruits(host) && pathOf(url).includes('/organization/')) return 'SportsRecruits team page';
  return host;
}

/** Where a page sits, for a sentence: "the club’s site", "SportsRecruits", otherwise the host. */
export function placeOf(url: string, club: Club): string {
  const host = hostOf(url);
  if (isOwnSite(url, club)) return 'the club’s site';
  if (isSportsRecruits(host)) return 'SportsRecruits';
  return host;
}

/**
 * A roster page's link text, first match wins: the program it is the roster of ("U19 Hawks Blue
 * roster"); what the club's sources say it is, up to the first ": " ("Current players");
 * "Club roster page" on the club's own host; "SportsRecruits team page"; otherwise the host. Each
 * stands alone on its line, beside the club's own names for its pages, so each is capitalized
 * as those are.
 */
export function rosterPageLabel(url: string, club: Club): string {
  const program = club.programs.find((p) => p.source === url);
  if (program) return `${program.name} roster`;
  const source = club.sources.find((s) => s.url === url);
  if (source) {
    const cut = source.what.indexOf(': ');
    return cut > 0 ? source.what.slice(0, cut) : source.what;
  }
  const host = hostOf(url);
  if (isOwnSite(url, club)) return 'Club roster page';
  if (isSportsRecruits(host) && pathOf(url).includes('/organization/')) return 'SportsRecruits team page';
  return host;
}
