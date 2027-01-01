import type { MetadataRoute } from 'next';

import { LEAGUE_IDS } from '../../catalog/leagues/leagues';
import { getClubSlugs, getClubsLastChecked } from '../../store/clubs/clubs';
import { getClubEventsLastChecked } from '../../store/clubs/club-events';
import { getCommitsLastChecked } from '../../store/players/commits';
import { getRosterEnrichment } from '../../store/players/rosters';
import { getFetchedAt } from '../../store/season/snapshot';
import { getLeagueIds, getTournamentLeagueIds } from '../../store/season/leagues';
import { getTeams } from '../../store/season/teams';
import { getHistoryLastChecked } from '../../store/history/history';
import { getJvProfilesFile } from '../../store/levels/jv-profiles';
import { HOME_IS_CLUB_SEASON } from '../../catalog/sports/home';
import { HAS_CLUB_CALENDAR, HAS_CLUB_HUB, HAS_RECRUITING } from '../../catalog/sports/features';
import { ARCHIVE_PATH } from '../../catalog/sports/current-season';
import { leagueEntries } from '../features/club-season/league/entries';
import { freshmanLeagues } from '../features/levels/freshman-view';
import { clubSeasonEntries } from './sitemap/club-season-entries';
import { entry, latestOf } from './sitemap/entry';
import type { SitemapEntry } from './sitemap/entry';
import {
  freshmanGameEntries,
  freshmanStamp,
  gameEntries,
  jvGameEntries,
  jvStamp,
  scoreDayEntries,
} from './sitemap/season-entries';
import { nationalClubEntries, rankingEntries, siteClubTournamentStamp, tournamentEntries } from './sitemap/tournament-entries';

/**
 * /sitemap.xml — every route family (DESIGN §15.2).
 *
 * `lastModified` is never `Date.now()`, so a rebuild with unchanged data does not churn every entry's date, and it is
 * as close to when THAT page's content changed as the data can say, because Google trusts `lastmod` only from a sitemap
 * where it is consistently right. The hubs, the league pages and the team pages (whose standings and rating move with
 * any game in the league) take the snapshot's stamp. A page built from hand research (the clubs, the commitments, the
 * club calendar, last season's archive) takes the last day its file was checked, since it changes only with a new
 * sweep, and a page built from several files the latest of theirs. The days, games, tournaments and club league's pages
 * say theirs in sitemap/.
 *
 * tests/site/shell/sitemap-club-home.test.ts holds the club season's home; scripts/checks/smoke-server.sh and
 * scripts/checks/assert-prerender.ts count the URLs against the pages.
 */
export function sitemapEntries(): MetadataRoute.Sitemap {
  return [
    ...fixedPageEntries(),
    ...tournamentEntries(),
    ...nationalClubEntries(),
    ...rankingEntries(),
    ...leagueAndTeamEntries(),
    // In the clubs' display order, so the first club page listed is the fullest one (scripts/checks/a11y-axe.mjs
    // samples it).
    ...getClubSlugs().map((slug) => entry(`/clubs/${slug}`, latestOf([Date.parse(getClubsLastChecked()), siteClubTournamentStamp(slug)]), 'monthly', 0.3)),
    ...clubSeasonEntries(),
    ...scoreDayEntries(),
    ...gameEntries(),
    ...jvGameEntries(),
    ...freshmanGameEntries(),
  ];
}

/**
 * The hubs and the pages there is one of, and each league's JV and freshman calendars after their hub: a freshman one
 * only where the hub links it, for a league with a listed freshman game.
 */
function fixedPageEntries(): SitemapEntry[] {
  const snapshot = new Date(getFetchedAt());
  const clubs = new Date(getClubsLastChecked());
  const commits = new Date(getCommitsLastChecked());
  // The four files /recruiting gathers (DESIGN §25).
  const recruiting = latestOf(
    [getClubsLastChecked(), getCommitsLastChecked(), getRosterEnrichment().capturedAt, getJvProfilesFile().capturedAt].map((day) => Date.parse(day)),
  );
  const jv = jvStamp();
  const freshman = freshmanStamp();
  // The club season's hub (DESIGN §40) lists the coming events, the local clubs and the league's age groups.
  const hub = HAS_CLUB_HUB
    ? latestOf([Date.parse(getClubEventsLastChecked()), clubs.getTime(), ...leagueEntries().map((e) => Date.parse(e.file.fetchedAt))])
    : null;
  return [
    // `/` is the score view, stamped by the snapshot, or the hub while the club season is home, stamped as the hub is:
    // the finished high school season's snapshot does not move.
    HOME_IS_CLUB_SEASON && hub !== null ? entry('/', hub, 'weekly', 1) : entry('/', snapshot, 'daily', 1),
    // The hub at its own address, listed whichever page `/` renders: it keeps it when `/` goes back to the scores.
    ...(hub !== null ? [entry('/club-season', hub, 'weekly', 0.9)] : []),
    entry('/standings', snapshot, 'daily', 0.9),
    // Listed in every build, though its canonical address is `/` where that is the score view: the prerender gate holds
    // the sitemap to every page a build has.
    entry('/schedule', snapshot, 'daily', 0.8),
    entry('/teams', snapshot, 'weekly', 0.7),
    entry('/playoffs', snapshot, 'weekly', 0.7),
    entry('/leaders', snapshot, 'daily', 0.6),
    entry('/jv', jv, 'daily', 0.5),
    ...LEAGUE_IDS.map((league) => entry(`/jv/${league}`, jv, 'daily', 0.4)),
    ...(freshman !== null
      ? [
          entry('/freshman', freshman, 'daily', 0.4),
          ...freshmanLeagues(LEAGUE_IDS).map((league) => entry(`/freshman/${league}`, freshman, 'daily', 0.3)),
        ]
      : []),
    entry(ARCHIVE_PATH, new Date(getHistoryLastChecked()), 'yearly', 0.3),
    entry('/about', snapshot, 'monthly', 0.3),
    ...(HAS_RECRUITING
      ? [
          entry('/clubs', clubs, 'monthly', 0.4),
          ...(HAS_CLUB_CALENDAR ? [entry('/club-calendar', new Date(getClubEventsLastChecked()), 'monthly', 0.4)] : []),
          entry('/commits', commits, 'monthly', 0.4),
          entry('/recruiting', recruiting, 'monthly', 0.4),
        ]
      : []),
  ];
}

function leagueAndTeamEntries(): SitemapEntry[] {
  const snapshot = new Date(getFetchedAt());
  return [
    ...getLeagueIds().flatMap((id) => [entry(`/standings/${id}`, snapshot, 'daily', 0.9), entry(`/schedule/${id}`, snapshot, 'daily', 0.8)]),
    ...getTournamentLeagueIds().map((id) => entry(`/playoffs/${id}`, snapshot, 'weekly', 0.7)),
    ...getTeams().map((team) => entry(`/teams/${team.slug}`, snapshot, 'daily', 0.6)),
  ];
}
