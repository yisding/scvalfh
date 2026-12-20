/**
 * Which club a team plays for, from data/field-hockey/club-rating/club-identity.json (DESIGN §52; the file's contract is
 * lib/club-rating/schema.ts). For scripts and tests (node:fs).
 *
 * A team's name is tried in this order: an exact `teams` entry; else the club whose `match` prefix is the longest one
 * the name starts with at a word boundary (lower case, a leading age token and TourneyMachine's '*' removed: 'U 16
 * Saints Hockey Rocks' → 'saints hockey rocks'); else no club. A club in a joint squad ranked `together` gives way to
 * the squad.
 */

import { readFileSync } from 'node:fs';
import path from 'node:path';

import { RatingIdentitySchema, type RatingClub, type RatingIdentity } from '../../../lib/club-rating/schema';
import { REPO_ROOT } from './games';

export const IDENTITY_FILE = 'data/field-hockey/club-rating/club-identity.json';

export function readIdentity(root: string = REPO_ROOT): RatingIdentity {
  return RatingIdentitySchema.parse(JSON.parse(readFileSync(path.join(root, IDENTITY_FILE), 'utf8')));
}

/** 'U 16 Saints Hockey Rocks' → 'saints hockey rocks'; 'Blue Star U14*' → 'blue star u14'. */
export function matchText(team: string): string {
  return team
    .replace(/\*/g, '')
    .trim()
    .toLowerCase()
    .replace(/^(u\s?-?\s?\d+|\d+u)\s+/, '')
    .replace(/\s+/g, ' ')
    .trim();
}

function startsAtWord(text: string, prefix: string): boolean {
  // Any letter, mark or digit continues the word ("Aimé" is not "Aim"); a space, hyphen or other sign ends it.
  return text.startsWith(prefix) && (text.length === prefix.length || !/^[\p{L}\p{M}\p{N}]/u.test(text.slice(prefix.length)));
}

export interface Resolution {
  /** The club the team is ranked under, or null. */
  club: string | null;
  /** How: a `teams` entry, a prefix, or nothing. */
  via: 'team' | 'prefix' | 'none';
  /** The club the entry or prefix named, before a joint squad took it. */
  matched: string | null;
}

export interface Resolver {
  resolve(team: string): Resolution;
  club(slug: string): RatingClub;
}

export function makeResolver(identity: RatingIdentity): Resolver {
  const clubs = new Map(identity.clubs.map((c) => [c.slug, c]));
  const prefixes = identity.clubs
    .flatMap((c) => c.match.map((prefix) => ({ prefix, slug: c.slug })))
    .sort((a, b) => b.prefix.length - a.prefix.length);
  const teams = new Map(identity.teams.map((t) => [t.name, t.club]));
  const squadOf = new Map<string, string>();
  for (const c of identity.clubs) if (c.joint?.together) for (const m of c.joint.members) squadOf.set(m, c.slug);

  return {
    resolve(team) {
      const name = team.trim();
      let matched: string | null;
      let via: Resolution['via'];
      if (teams.has(name)) {
        matched = teams.get(name)!;
        via = 'team';
      } else {
        const text = matchText(name);
        matched = prefixes.find((p) => startsAtWord(text, p.prefix))?.slug ?? null;
        via = matched ? 'prefix' : 'none';
      }
      const club = matched === null ? null : (squadOf.get(matched) ?? matched);
      return { club, via, matched };
    },
    club(slug) {
      const c = clubs.get(slug);
      if (!c) throw new Error(`club rating: no club ${slug}`);
      return c;
    },
  };
}
