/**
 * What one club's page shows (/clubs/[slug]), as data: src/site/features/clubs/club-view.ts builds it, and
 * src/site/features/club-season/club-league-view.ts takes out the players it lists under a league team.
 *
 * It has no place for a source's `quote`, an affiliation's `basis` or `confidence`, or a stated school or class year: the
 * quote and the basis are for maintainers and can name people who are not players here, and a mark of confidence on each
 * row is not built (DESIGN §17.6).
 */

import type { AffiliationStatus } from '../../../domain/clubs/clubs-schema';
import type { ClubSourceLink } from './source-words';

export interface ClubPlayerRow {
  key: string;
  /** The roster row's own spelling. */
  name: string;
  /** The registry name, `/teams/<slug>#roster` (a JV player's: `#jv-roster`), and the team's slug (its logo). */
  school: { name: string; href: string; slug: string };
  /** "JV" for a JV player, then the grade (in words) and the club team, only those that exist. */
  facts: string[];
  /** statusWords(): "Current, as of Jul 8, 2026", "Listed by NCSA, 2025". */
  status: string;
  statusKind: AffiliationStatus;
  /** Every page the tie rests on, each URL once, in the file's order. */
  sources: ClubSourceLink[];
}

export interface ClubPlayerGroup {
  id: 'current' | 'other';
  /** "Current", "Earlier", or "Earlier, or not known to be current" when a tie is `unknown`. */
  heading: string;
  rows: ClubPlayerRow[];
}

export interface ClubHostLink extends ClubSourceLink {
  /** "sfyouthfieldhockey.com", printed after the link. */
  host: string;
}

export interface ClubProgramRow {
  key: string;
  name: string;
  detail: string | null;
  /** The page the program was read from; null when it is the shared one, linked once under the list. */
  source: ClubSourceLink | null;
}

/**
 * The page several of a club's programs were read from (Fly lists all eight on one page), linked
 * once under the list rather than on each of their rows.
 */
export interface ClubProgramsSource extends ClubSourceLink {
  /** "Listed on the club’s site", or, when some rows keep a link, which rows it covers. */
  lead: string;
}

export interface ClubPageView {
  slug: string;
  /** The display name: the h1. */
  name: string;
  /** The full name under it, when the display name is a short one. */
  fullName: string | null;
  /** "South Bay"; null for `elsewhere`, or when it says the same as the city ("San Francisco"). */
  regionLabel: string | null;
  /** The city and the founding year, when known: ["Los Altos", "Founded 2001"]. */
  facts: string[];
  website: string | null;
  description: string;
  /** Current first, then the rest; [] when no tracked player is tied to the club. */
  groups: ClubPlayerGroup[];
  playerCount: number;
  programs: ClubProgramRow[];
  /** The page most programs were read from, when two or more were; null otherwise. */
  programsSource: ClubProgramsSource | null;
  /** The club's own roster pages: linked instead of naming players who are not tracked here. */
  rosterPages: ClubHostLink[];
  /** What the page names players from: "varsity rosters", or "varsity rosters and JV lists" (rostersWords). */
  rosters: string;
  /**
   * The other pages the club record was read from, by the record's short name for each ("Program
   * overview"). A roster page is linked once, under the rosters, not again here.
   */
  sources: ClubHostLink[];
  trackedTeams: number;
  /** "Oct 3, 2026" */
  checkedOn: string;
}
