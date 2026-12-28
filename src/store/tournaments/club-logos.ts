/**
 * Which clubs have a logo (DESIGN §80): the read API for data/field-hockey/club-logos.json, whose contract is
 * src/domain/clubs/club-logos-schema.ts. The tiles are in public/club-logos/, drawn by `pnpm fetch-club-logos`.
 *
 * Read at build time and never imported (src/store/build-file.ts has the rules), so the Worker holds none of it, and
 * field hockey's alone: the test is the literal `process.env.SCVAL_SPORT`, which the bundler folds. Another sport's
 * clubs have no logos and their pages show none.
 */

import { type ClubLogosFile, ClubLogosFileSchema } from '../../domain/clubs/club-logos-schema';
import { readBuildJson, readOnFirstCall } from '../build-file';
import { siteClubsOfNational } from './national-club-directory';

/** The file, from the repository's root. */
export const CLUB_LOGOS_FILE = 'data/field-hockey/club-logos.json';

const READER = { module: 'src/store/tournaments/club-logos.ts', what: 'The club logos are' };
const NONE: ReadonlySet<string> = new Set();

/** The file under `root` (a script's or test's repository root). Throws when it fails its schema. */
export function readClubLogos(root: string): ClubLogosFile {
  return ClubLogosFileSchema.parse(readBuildJson(READER, root, CLUB_LOGOS_FILE));
}

const kept = /* @__PURE__ */ readOnFirstCall<ReadonlySet<string>>((root) => new Set(readClubLogos(root).logos.map((l) => l.club)), NONE);

/** The slugs of the clubs with a logo: none in another sport's build, and on the Worker, which renders no such page. */
export function clubsWithLogo(): ReadonlySet<string> {
  if ((process.env.SCVAL_SPORT || 'field-hockey') === 'field-hockey') return kept();
  return NONE;
}

/** The slug a /clubs club's logo is filed under, or null for one without. */
export function siteClubLogo(slug: string): string | null {
  return clubsWithLogo().has(slug) ? slug : null;
}

/** The same for a club of the national registry: its /clubs page's slug where it has one, else its own. */
export function nationalClubLogo(slug: string): string | null {
  return siteClubLogo(siteClubsOfNational().get(slug) ?? slug);
}
