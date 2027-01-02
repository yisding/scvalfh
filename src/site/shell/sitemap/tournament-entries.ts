import { TOURNAMENTS_PATH, seriesPath, type TournamentEdition } from '../../../domain/tournaments/editions';
import { UPCOMING_EVENTS, type UpcomingEventId } from '../../../domain/tournaments/upcoming-events';
import { isArchiveEdition } from '../../../domain/tournaments/archive-editions';
import { type FestivalKey } from '../../../domain/tournaments/event-keys';
import { RANKINGS_PATH } from '../../../domain/club-rating/rankings-path';
import { COLLEGE_RANKINGS_PATH } from '../../../domain/college-rating/rankings-path';
import {
  NATIONAL_CLUBS_PATH,
  nationalClubPath,
  type NationalClubPage,
  type NationalTeam,
} from '../../../domain/club-rating/national-club-teams';
import { getCollegeRankings } from '../../../store/college/rankings';
import {
  festivalDivisionSlugs,
  festivalTeamSlugs,
  getFestival,
  getFestivalClubsFile,
  nitqSites,
} from '../../../store/tournaments/live-event-files';
import { archiveDivisionParams } from '../../../store/tournaments/archive';
import { getClubRankings } from '../../../store/tournaments/club-rankings';
import { getNationalClubPage, getNationalOnlyPages, nationalPageOfSiteClub } from '../../../store/tournaments/national-club-directory';
import { getNationalClubs } from '../../../store/tournaments/national-clubs';
import { builtEditions, builtSeries } from '../../../store/tournaments/tournaments';
import { entry, latestOf, type SitemapEntry } from './entry';

/**
 * The tournaments', the national clubs' and the rankings' URLs (field hockey's, DESIGN §57 to §59, §78); none in a build
 * without them.
 *
 * A live event's pages take its file's `fetchedAt`, which a refresh moves only when the results change
 * (festivalContentKey); its club index is built from the curated clubs file too, so it takes the later of it and that
 * file's `checkedOn`. An announced event's one page takes the day its facts were last read, an archived
 * edition's the day its results were. A series page and the index take the latest of their editions' stamps.
 */

const liveStamp = (key: FestivalKey) => Date.parse(getFestival(key).fetchedAt);
const liveClubsStamp = (key: FestivalKey) => Math.max(liveStamp(key), Date.parse(getFestivalClubsFile(key).checkedOn));

function editionStamp(e: TournamentEdition): number {
  if (isArchiveEdition(e)) return Date.parse(e.file.capturedOn);
  if (e.kind === 'season') return latestOf(nitqSites().map((s) => Date.parse(s.file.fetchedAt))).getTime();
  if (e.state === 'announced') return Date.parse(UPCOMING_EVENTS[e.upcomingId as UpcomingEventId].checkedOn);
  return liveClubsStamp(e.festivalKey as FestivalKey);
}

function editionEntries(e: TournamentEdition): SitemapEntry[] {
  const stamp = new Date(editionStamp(e));
  // An archived edition's page and its divisions' (DESIGN §44, §58, §74.2: one division is the edition's page): a
  // finished event does not change.
  if (isArchiveEdition(e)) {
    return [entry(e.path, stamp, 'monthly', 0.4), ...archiveDivisionParams([e]).map((p) => entry(`${e.path}/${p.division}`, stamp, 'monthly', 0.3))];
  }
  // The NITQ season's hub, and an announced event's one page (DESIGN §38).
  if (e.kind === 'season') return [entry(e.path, stamp, 'hourly', 0.6)];
  if (e.state === 'announced') return [entry(e.path, stamp, 'weekly', 0.6)];
  // A live event's hub, schedule and club index, then one page per division and team (DESIGN §35, §37, §49.8, §54).
  const key = e.festivalKey as FestivalKey;
  const results = new Date(liveStamp(key));
  return [
    entry(e.path, results, 'hourly', 0.6),
    entry(`${e.path}/schedule`, results, 'hourly', 0.5),
    entry(`${e.path}/clubs`, stamp, 'hourly', 0.5),
    ...festivalDivisionSlugs(key).map((division) => entry(`${e.path}/${division}`, results, 'hourly', 0.5)),
    ...festivalTeamSlugs(key).map((team) => entry(`${e.path}/teams/${team}`, results, 'hourly', 0.4)),
  ];
}

/** The index, then each series with pages: its page and each of its editions'. */
export function tournamentEntries(): SitemapEntry[] {
  const editions = builtEditions();
  if (editions.length === 0) return [];
  return [
    entry(TOURNAMENTS_PATH, latestOf(editions.map(editionStamp)), 'hourly', 0.6),
    ...builtSeries().flatMap((series) => {
      const own = editions.filter((e) => e.series === series.slug);
      return [entry(seriesPath(series.slug), latestOf(own.map(editionStamp)), 'weekly', 0.4), ...own.flatMap(editionEntries)];
    }),
  ];
}

const teamStamp = (t: NationalTeam['team']) =>
  Date.parse(t.kind === 'live' ? getFestival(t.edition.festivalKey).fetchedAt : t.edition.capturedOn);

/** When what a club's page says of the tournaments last changed: the registry's check, or the latest read of an edition it lists. */
const clubStamp = (p: NationalClubPage) =>
  Math.max(Date.parse(getNationalClubs().checkedOn), ...[...p.own, ...p.squads.flatMap((q) => q.teams)].map((t) => teamStamp(t.team)));

/** The same for one of this site's clubs, by its /clubs slug; 0 for a club with no team at a tournament here. */
export function siteClubTournamentStamp(slug: string): number {
  const national = nationalPageOfSiteClub(slug);
  return national ? clubStamp(getNationalClubPage(national.slug)!) : 0;
}

/** The national clubs' index, then each page under it: this site's own clubs' are with /clubs (../sitemap-entries.ts). */
export function nationalClubEntries(): SitemapEntry[] {
  const pages = getNationalOnlyPages();
  if (pages.length === 0) return [];
  const stamps = pages.map(clubStamp);
  return [
    entry(NATIONAL_CLUBS_PATH, latestOf(stamps), 'weekly', 0.5),
    ...pages.map((p, i) => entry(nationalClubPath(p.club.slug), new Date(stamps[i]!), 'weekly', 0.3)),
  ];
}

/** The club and the college rankings: each page moves with the last day of play it counts. */
export function rankingEntries(): SitemapEntry[] {
  const clubs = getClubRankings();
  const colleges = getCollegeRankings();
  return [
    ...(clubs ? [entry(RANKINGS_PATH, new Date(clubs.asOf), 'weekly', 0.5)] : []),
    ...(colleges ? [entry(COLLEGE_RANKINGS_PATH, new Date(colleges.through), 'weekly', 0.5)] : []),
  ];
}
