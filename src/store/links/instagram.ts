/**
 * data/<sport>/instagram.json — the official Instagram account of each registry team's program and of each club, where we
 * found one. The team page's Elsewhere row and the club page's link row read it from here. Checked once at module scope
 * (src/domain/links/instagram.ts), so a bad file fails at import.
 *
 * A team's handle is the program's own account in this build's sport (one the school's boys and girls teams share counts, the
 * other gender's alone does not), never the school's or the athletics department's account for every sport, a booster club's,
 * a club team's or a player's. Each record says where the handle was found (`foundAt`, a page that is not social media, when
 * there is one) and what it rests on (`note`); a proof page of the owner's own is not required. A team whose JV squad keeps
 * its own account has a second record at `level: 'jv'`.
 *
 * The file is research, written by hand (its `builtBy` says how); no script rewrites it. A school or club with no record had
 * no account we could find and check when it was researched; that is not a claim that it has none.
 */

import { DATA_DIR } from '../../catalog/sports/current';
import { validateData } from '../../core/schema-primitives';
import type { InstagramAccount, InstagramFile, InstagramLevel, TeamInstagram } from '../../domain/links/instagram';
import { InstagramFileSchema, checkInstagram, instagramUrl } from '../../domain/links/instagram';
import { bundledInstagram } from '../bundled/instagram';
import { getClub } from '../clubs/clubs';
import { getNationalClubs } from '../tournaments/national-clubs';

/** Parse `raw` and check it against this build's teams and clubs (src/domain/links/instagram.ts checkInstagram). Tests call it on files built in memory. */
export function loadInstagram(raw: unknown): InstagramFile {
  return checkInstagram(validateData(`${DATA_DIR}/instagram.json`, InstagramFileSchema, raw), {
    isClub: (slug) => getClub(slug) !== undefined,
    nationalClubs: () => getNationalClubs().clubs,
  });
}

const FILE = loadInstagram(bundledInstagram);

const BY_TEAM = new Map(FILE.teams.map((a) => [`${a.slug} ${a.level}`, a]));

const BY_CLUB = new Map(FILE.clubs.map((a) => [a.slug, a]));

const BY_NATIONAL = new Map(FILE.national.map((a) => [a.slug, a]));

export function getInstagramFile(): InstagramFile {
  return FILE;
}

/** A team's program's official account (or its JV team's own), when the file has one. */
export function getTeamInstagram(slug: string, level: InstagramLevel = 'varsity'): TeamInstagram | null {
  return BY_TEAM.get(`${slug} ${level}`) ?? null;
}

/** A club's official account, when the file has one. */
export function getClubInstagram(slug: string): InstagramAccount | null {
  return BY_CLUB.get(slug) ?? null;
}

/**
 * The profile address of a national club's account (a national-clubs.json slug, and its `siteClub` when it has a page at
 * /clubs, whose record it then shares), or null when the file has none.
 */
export function nationalClubInstagramUrl(slug: string, siteClub: string | null | undefined): string | null {
  const account = siteClub ? BY_CLUB.get(siteClub) : BY_NATIONAL.get(slug);
  return account ? instagramUrl(account.handle) : null;
}
