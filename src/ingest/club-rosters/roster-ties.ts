/** How the matches of the league-roster rule (compare-club-rosters.ts) stand in clubs.json. */

import { pageBeneath, type ClubsView } from '../../domain/clubs/clubs-schema';
import { nameTokens } from '../../domain/names/name-compare';
import { LEAGUE_ROSTER_KIND, rosterName, type ClubRostersFile } from './club-rosters';
import type { RosterHit, SchoolRow, TieState } from './compare-row';

/** The clubs file as src/store/clubs/clubs.ts serves it: a varsity row's ties in `affiliations`, a JV row's in `jvAffiliations`. */
export type ComparedClubs = Pick<ClubsView, 'clubs' | 'affiliations'> & Partial<Pick<ClubsView, 'jvAffiliations' | 'notSame'>>;

export interface RosterTies {
  /** How the row's tie to a club stands, given the roster rows a match rests on. */
  stateOf: (row: SchoolRow, club: string, agreeing: readonly RosterHit[]) => TieState;
  /** The clubs the row is tied to by a page that is no roster of the copy. */
  byOtherPage: (row: SchoolRow) => ReadonlySet<string>;
}

/** The last part of a page's path ("…/elite-performance-group/ann-lee/" is "ann-lee"), without a query or a fragment. */
const lastSegment = (url: string): string => url.replace(/[?#].*$/, '').replace(/\/+$/, '').split('/').at(-1) ?? '';

/**
 * Whether a source's page is a roster row's, whatever kind the source is given. A club's directory lists each player with a
 * page of her own beneath it: her own page only, the one whose address ends in the name the roster lists her under.
 */
const cites = (url: string, { team, player }: RosterHit): boolean =>
  url === team.url || (pageBeneath(url, team.url) && lastSegment(url) === nameTokens(rosterName(player)).join('-'));

export function rosterTies(file: Pick<ClubRostersFile, 'teams'>, clubs: ComparedClubs): RosterTies {
  const keptPages = new Set(file.teams.map((t) => t.url));
  const keptDirectories = [...keptPages].filter((url) => url.endsWith('/'));
  const isKept = (url: string) => keptPages.has(url) || keptDirectories.some((page) => pageBeneath(url, page));
  const tiesOf = (row: SchoolRow) =>
    row.playerId === null
      ? []
      : (row.level === 'jv' ? (clubs.jvAffiliations ?? []) : clubs.affiliations).filter((a) => a.teamSlug === row.teamSlug && a.playerId === row.playerId);
  return {
    // Linked only when the tie cites one of the rosters this match rests on: a tie citing a club's ECNL roster does not make
    // its GA match linked, nor the other way round.
    stateOf: (row, club, agreeing) => {
      const tie = tiesOf(row).find((a) => a.club === club);
      if (!tie) return 'new';
      return tie.sources.some((s) => agreeing.some((hit) => cites(s.url, hit))) ? 'linked' : 'tie-without-roster';
    },
    byOtherPage: (row) =>
      new Set(tiesOf(row).filter((a) => a.sources.some((s) => s.kind !== LEAGUE_ROSTER_KIND && !isKept(s.url))).map((a) => a.club)),
  };
}
