/**
 * Which club a team plays for in the national club rating, from the national club registry
 * (data/field-hockey/national-clubs.json, DESIGN §52, §56; the file's contract is src/domain/tournaments/national-clubs-schema.ts). For
 * scripts and tests (node:fs).
 *
 * A team's name is tied by the registry's one rule with no event (src/domain/tournaments/national-club-registry.ts globalMatcher): an
 * exact `teams` entry; else the club whose `match` prefix is the longest one the name starts with at a word boundary
 * (lower case, a leading age token and TourneyMachine's '*' removed: 'U 16 Saints Hockey Rocks' → 'saints hockey
 * rocks'); else no club. A program (`programOf`) gives way to its parent club, and a club in a joint squad ranked
 * `together` to the squad. A name known to be a club's at one event and not at all of them says so (`clubAt`), so a game's
 * team is resolved with its event.
 */

import { readFileSync } from 'node:fs';
import path from 'node:path';

import { loadNationalClubs, globalMatcher } from '../../domain/tournaments/national-club-registry';
import type { NationalClubsFile } from '../../domain/tournaments/national-clubs-schema';
import { REPO_ROOT } from './games';
import { labelReader, type TeamLabel } from './labels';

export { clubMatchText as matchText } from '../../domain/tournaments/national-club-match';

export const IDENTITY_FILE = 'data/field-hockey/national-clubs.json';

export function readIdentity(root: string = REPO_ROOT): NationalClubsFile {
  return loadNationalClubs(JSON.parse(readFileSync(path.join(root, IDENTITY_FILE), 'utf8')));
}

/** A club as the rating prints it. */
export interface RatingClub {
  slug: string;
  /** `ratingName` where the registry has one, else `name`. */
  name: string;
  state: string | null;
}

export interface Resolution {
  /** The club the team is ranked under, or null. */
  club: string | null;
  /** How: a `teams` entry, a prefix, or nothing. */
  via: 'team' | 'prefix' | 'none';
  /** The club the entry or prefix named (a program's parent), before a joint squad took it. */
  matched: string | null;
  /** The program the entry or prefix named, when it named one. */
  program?: string;
}

export interface Resolver {
  /** The club of a team, at the rated event it played where one is given. */
  resolve(team: string, event?: string): Resolution;
  /** What the club calls the team, its own name off (labels.ts). */
  label(team: string): TeamLabel;
  club(slug: string): RatingClub;
}

export function makeResolver(identity: NationalClubsFile): Resolver {
  const clubs = new Map(identity.clubs.map((c) => [c.slug, c]));
  const tie = globalMatcher(identity);
  const label = labelReader(identity.clubs.flatMap((c) => c.match));
  const squadOf = new Map<string, string>();
  for (const c of identity.clubs) if (c.joint?.together) for (const m of c.joint.members) squadOf.set(m, c.slug);

  return {
    label,
    resolve(team, event) {
      const { club: named, via } = tie(team, event);
      const parent = named === null ? undefined : clubs.get(named)?.programOf;
      const matched = parent ?? named;
      const club = matched === null ? null : (squadOf.get(matched) ?? matched);
      return parent === undefined ? { club, via, matched } : { club, via, matched, program: named! };
    },
    club(slug) {
      const c = clubs.get(slug);
      if (!c) throw new Error(`club rating: no club ${slug}`);
      return { slug: c.slug, name: c.ratingName ?? c.name, state: c.state ?? null };
    },
  };
}
