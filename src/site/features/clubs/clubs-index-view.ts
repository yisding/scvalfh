/**
 * /clubs (DESIGN §17): every club, grouped by region, each with its tied players' counts and schools, over
 * src/store/clubs/clubs.ts. In field hockey's build it is the one list of California's clubs (§75.3), so each has how many
 * tournaments its teams have played too, and the ones known from the tournaments alone follow the regions.
 */

import { HAS_NATIONAL_CLUBS } from '../../../catalog/sports/features';
import { compareNames } from '../../../core/name-order';
import { listWords, plural } from '../../../core/words';
import {
  CLUB_REGIONS,
  CLUB_REGION_SITE_REGION,
  type Club,
  type ClubAffiliation,
  type ClubRegion,
  clubDisplayName,
} from '../../../domain/clubs/clubs-schema';
import { isCaliforniaClub } from '../../../domain/tournaments/national-club-registry';
import type { RegionId } from '../../../model/ids';
import {
  SEARCHED_REGIONS,
  clubsResearched,
  getClubAffiliations,
  getClubJvAffiliations,
  getClubs,
  getClubsFile,
  getVarsityClubAffiliations,
} from '../../../store/clubs/clubs';
import { nationalClubLogo, siteClubLogo } from '../../../store/tournaments/club-logos';
import { getRosters } from '../../../store/players/rosters';
import { clubPagePath, getNationalOnlyPages, nationalPageOfSiteClub, tournamentsPlayed } from '../../../store/tournaments/national-club-directory';
import { getNationalClubs } from '../../../store/tournaments/national-clubs';
import { capitalized } from '../../words/capitalized';
import { schoolName } from '../../words/source-hosts';
import { REGION_WORDS, basedWords } from '../../shared/clubs/region-words';
import { trackedRostersWords } from '../../shared/clubs/tie-words';

export interface ClubIndexRow {
  slug: string;
  href: string;
  /** The display name. */
  name: string;
  /** Its logo (src/store/tournaments/club-logos.ts), or null; absent in a build whose clubs have none, whose list shows no square. */
  logo?: string | null;
  /**
   * The full name (only when a short name is displayed) and the city: "San Francisco Youth Field Hockey Club · San
   * Francisco".
   */
  subline: string | null;
  current: number;
  /** Earlier, or listed without a date that makes them current. */
  other: number;
  /**
   * "30 current players", "8 players: 2 current, 6 earlier or not known to be current", then the tournaments: "43 current
   * players · 12 tournaments".
   */
  countLine: string;
  /** The tournaments on this site its teams have played or entered: field hockey's; 0 in every other build. */
  tournaments: number;
  /** The tied players' schools, by registry name, distinct and alphabetical. */
  schools: string[];
  /**
   * The club's teams in each NCVA event the build shows ('21 teams in the NCVA Girls Power League 2025-26'), added by
   * /clubs in volleyball's build (src/site/features/club-season/club-league-view.ts clubIndexLeagueLines); absent in
   * every other.
   */
  league?: string[];
}

export interface ClubRegionGroup {
  /** The region; 'more-norcal' or 'more-socal' for the clubs known from the tournaments alone. */
  id: ClubRegion | `more-${RegionId}`;
  /** The site region its section is scoped to (data-region-scope), or null for `elsewhere`, shown under both. */
  siteRegion: RegionId | null;
  heading: string;
  /** "7 clubs" */
  meta: string;
  clubs: ClubIndexRow[];
}

export interface ClubsIndexView {
  lede: string;
  /**
   * Whether the clubs file holds research (src/store/clubs/clubs.ts clubsResearched): false for a placeholder no round
   * has filled yet, when the region sentences are null (nothing was searched) and the pages date no sweep.
   */
  researched: boolean;
  /** The regions that have a club, in CLUB_REGIONS order; clubs in getClubs() order (DESIGN §17.5). */
  regions: ClubRegionGroup[];
  /**
   * The searched areas (src/store/clubs/clubs.ts SEARCHED_REGIONS) with no club, as headings: ['Peninsula', 'Central
   * Coast'].
   */
  regionsWithoutClubs: string[];
  /** "This list has no club based on the Peninsula or the Central Coast."; null when every area has one. */
  regionsWithoutClubsSentence: string | null;
  /**
   * Regions that hold a club but were not searched for clubs (not in SEARCHED_REGIONS; `elsewhere` apart), as headings.
   */
  regionsNotSearched: string[];
  /**
   * "The Sacramento area and the North State were not searched for every club, so other clubs may be based there.";
   * null when there is none.
   */
  regionsNotSearchedSentence: string | null;
  /** The tracked rosters: rosters.json's teams, 49 today. */
  trackedTeams: number;
  /** Distinct players tied to any club. */
  playerCount: number;
  schoolCount: number;
  clubCount: number;
  clubsWithPlayers: number;
  /**
   * The club seasons a "current" tie comes from: the file's roster season and the one before it,
   * "2025-26 or 2026-27" for "26-27" (notes[3]).
   */
  currentSeasons: string;
}

/**
 * "30 current players", "1 current player", "8 players: 2 current, 6 earlier or not known to be
 * current" ("earlier" alone when no tie is `unknown`), "3 players, all earlier", or none found.
 */
export function countLine(ties: readonly Pick<ClubAffiliation, 'status'>[]): string {
  const current = ties.filter((a) => a.status === 'current').length;
  const other = ties.length - current;
  const otherWords = ties.some((a) => a.status === 'unknown') ? 'earlier or not known to be current' : 'earlier';
  if (ties.length === 0) return 'No player from these rosters found';
  if (other === 0) return plural(current, 'current player');
  if (current === 0) return other === 1 ? `1 player, ${otherWords}` : `${plural(other, 'player')}, all ${otherWords}`;
  return `${plural(ties.length, 'player')}: ${current} current, ${other} ${otherWords}`;
}

/** The clubs known from the tournaments alone, by half of the state: their pages are at /national-clubs (DESIGN §75.1). */
function tournamentOnlyGroups(): ClubRegionGroup[] {
  const { clubs } = getNationalClubs();
  const nameOf = (slug: string) => clubs.find((c) => c.slug === slug)?.name ?? slug;
  const here = getNationalOnlyPages().map((p) => p.club).filter(isCaliforniaClub);
  return (['norcal', 'socal'] as const).flatMap((half) => {
    const rows = here
      .filter((c) => (c.norCal ? 'norcal' : 'socal') === half)
      .sort((a, b) => compareNames(a.name, b.name))
      .map((c): ClubIndexRow => {
        const tournaments = tournamentsPlayed(c.slug);
        return {
          slug: c.slug,
          href: clubPagePath(c.slug),
          name: c.name,
          logo: nationalClubLogo(c.slug),
          subline: [c.joint ? `Joint squad of ${listWords(c.joint.members.map(nameOf))}` : null, c.region ?? null].filter(Boolean).join(' · ') || null,
          current: 0,
          other: 0,
          countLine: plural(tournaments, 'tournament'),
          tournaments,
          schools: [],
        };
      });
    const heading = half === 'norcal' ? 'More Northern California clubs' : 'More Southern California clubs';
    return rows.length === 0 ? [] : [{ id: `more-${half}` as const, siteRegion: half, heading, meta: plural(rows.length, 'club'), clubs: rows }];
  });
}

/** `/clubs`: every club, grouped by region, each with its tied players' counts and schools. */
export function buildClubsIndexView(): ClubsIndexView {
  const file = getClubsFile();
  const clubs = getClubs();
  const trackedTeams = getRosters().teams.length;

  const rows: Array<{ club: Club; row: ClubIndexRow }> = clubs.map((club) => {
    const ties = [...getClubAffiliations(club.slug), ...getClubJvAffiliations(club.slug)];
    const current = ties.filter((a) => a.status === 'current').length;
    const national = nationalPageOfSiteClub(club.slug);
    const tournaments = national ? tournamentsPlayed(national.slug) : 0;
    return {
      club,
      row: {
        slug: club.slug,
        href: `/clubs/${club.slug}`,
        name: clubDisplayName(club),
        ...(HAS_NATIONAL_CLUBS ? { logo: siteClubLogo(club.slug) } : {}),
        subline: [club.shortName !== null ? club.name : null, club.city].filter(Boolean).join(' · ') || null,
        current,
        other: ties.length - current,
        countLine: [ties.length > 0 || tournaments === 0 ? countLine(ties) : null, tournaments > 0 ? plural(tournaments, 'tournament') : null].filter(Boolean).join(' · '),
        tournaments,
        schools: [...new Set(ties.map((a) => schoolName(a.teamSlug)))].sort((a, b) => a.localeCompare(b)),
      },
    };
  });

  const regions: ClubRegionGroup[] = CLUB_REGIONS.flatMap((id) => {
    const inRegion = rows.filter((r) => r.club.region === id).map((r) => r.row);
    return inRegion.length === 0
      ? []
      : [
          {
            id,
            siteRegion: CLUB_REGION_SITE_REGION[id],
            heading: REGION_WORDS[id].label,
            meta: plural(inRegion.length, 'club'),
            clubs: inRegion,
          },
        ];
  });
  regions.push(...tournamentOnlyGroups());
  const researched = clubsResearched();
  // A placeholder was searched nowhere, so it names no area as searched and holding no club.
  const empty = researched ? SEARCHED_REGIONS.filter((r) => !clubs.some((c) => c.region === r)) : [];
  const notSearched = CLUB_REGIONS.filter(
    (r) => r !== 'elsewhere' && !SEARCHED_REGIONS.includes(r) && clubs.some((c) => c.region === r),
  );

  const tied = [...getVarsityClubAffiliations(), ...file.jvAffiliations];
  const playerCount = new Set(tied.map((a) => `${a.teamSlug} ${a.playerId}`)).size;
  const schoolCount = new Set(tied.map((a) => a.teamSlug)).size;
  const withPlayers = rows
    .map((r) => r.row)
    .filter((r) => r.current + r.other > 0)
    .sort((a, b) => b.current + b.other - (a.current + a.other) || a.name.localeCompare(b.name));

  return {
    lede: lede(trackedTeams, playerCount, schoolCount, clubs.length, withPlayers),
    researched,
    regions,
    regionsWithoutClubs: empty.map((r) => REGION_WORDS[r].label),
    regionsWithoutClubsSentence: empty.length > 0 ? `This list has no club based ${basedWords(empty)}.` : null,
    regionsNotSearched: notSearched.map((r) => REGION_WORDS[r].label),
    regionsNotSearchedSentence: notSearched.length > 0 ? notSearchedSentence(notSearched) : null,
    trackedTeams,
    playerCount,
    schoolCount,
    clubCount: regions.reduce((n, r) => n + r.clubs.length, 0),
    clubsWithPlayers: withPlayers.length,
    currentSeasons: currentSeasons(file.season),
  };
}

/** "The Sacramento area and the North State were not searched for every club, so other clubs may be based there." */
function notSearchedSentence(regions: readonly ClubRegion[]): string {
  const places = listWords(regions.map((r) => REGION_WORDS[r].place));
  return `${capitalized(places)} ${regions.length === 1 ? 'was' : 'were'} not searched for every club, so other clubs may be based there.`;
}

/** "26-27" → "2025-26 or 2026-27". */
function currentSeasons(season: string): string {
  const end = 2000 + Number(season.slice(3, 5));
  const words = (y: number) => `${y - 1}-${String(y).slice(2)}`;
  return `${words(end - 1)} or ${words(end)}`;
}

/** The page's one-paragraph answer: what it lists, then how many, and where most of them play. */
function lede(
  trackedTeams: number,
  players: number,
  schools: number,
  clubCount: number,
  withPlayers: ClubIndexRow[],
): string {
  const opening = `Which youth clubs players on this site’s ${trackedRostersWords(trackedTeams)} play for, or played for, according to public pages that name both.`;
  const count = (r: ClubIndexRow) => `${r.name} (${r.current + r.other})`;
  const who = `${plural(players, 'player')} from ${plural(schools, 'school')} ${players === 1 ? 'is' : 'are'} tied to`;
  if (clubCount === 0) return `${opening} No club is listed yet.`;
  if (withPlayers.length === 0) return `${opening} No public page we found ties a player here to one of these ${clubCount} clubs yet.`;
  if (withPlayers.length === 1) return `${opening} ${who} one of these ${clubCount} clubs, ${count(withPlayers[0])}.`;
  return `${opening} ${who} ${withPlayers.length} of these ${clubCount} clubs, the most to ${count(withPlayers[0])} and ${count(withPlayers[1])}.`;
}
