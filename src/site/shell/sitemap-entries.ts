import { LEAGUE_IDS } from '../../catalog/leagues/leagues';
import type { MetadataRoute } from 'next';

import { SITE_URL } from '../metadata/site';
import { getClubSlugs, getClubsLastChecked } from '../../store/clubs/clubs';
import { getClubEventsLastChecked } from '../../store/clubs/club-events';
import { getCommitsLastChecked } from '../../store/players/commits';
import {
  gamePageInputs,
  latestContentDate,
  removalsForGame,
  removalsOnDay,
  scoreDayInputs,
} from '../../domain/snapshot/content-dates';
import { getRosterEnrichment } from '../../store/players/rosters';
import { getContentRemovals } from '../../store/season/source-report';
import { getFetchedAt } from '../../store/season/snapshot';
import { getGameDates, getGames, getOfficialFixtures } from '../../store/season/games';
import { getLeagueIds, getTournamentLeagueIds } from '../../store/season/leagues';
import { getTeams } from '../../store/season/teams';
import { gameHref } from '../../domain/games/game-id';
import { getHistoryLastChecked } from '../../store/history/history';
import { getJvFetchedAt, getJvGames, getJvGamesOn, jvGameHref } from '../../store/levels/jv';
import { freshmanGameHref, getFreshmanFetchedAt, getFreshmanGames } from '../../store/levels/freshman';
import { getJvProfilesFile } from '../../store/levels/jv-profiles';
import {
  festivalClubSlugs,
  festivalDivisionSlugs,
  festivalTeamSlugs,
  getFestival,
  getFestivalClubsFile,
  nitqSites,
} from '../../store/tournaments/live-event-files';
import { type FestivalKey } from '../../domain/tournaments/event-keys';
import { UPCOMING_EVENTS, type UpcomingEventId } from '../../domain/tournaments/upcoming-events';
import { TOURNAMENTS_PATH, seriesPath, type TournamentEdition } from '../../domain/tournaments/editions';
import { isArchiveEdition } from '../../domain/tournaments/archive-editions';
import { builtEditions, builtSeries } from '../../store/tournaments/tournaments';
import { HOME_IS_CLUB_SEASON } from '../../catalog/sports/home';
import { HAS_CLUB_CALENDAR, HAS_CLUB_HUB, HAS_RECRUITING } from '../../catalog/sports/features';
// ---- national clubs (DESIGN §59)
import { getNationalClubPages } from '../../store/tournaments/national-club-directory';
import {
  NATIONAL_CLUBS_PATH,
  nationalClubPath,
  type NationalTeam,
} from '../../domain/club-rating/national-club-teams';
import { getNationalClubs } from '../../store/tournaments/national-clubs';
// ---- end national clubs
import { dayParams } from '../features/club-season/day-view';
import { ageGroupParams, leagueEntries, roundParams, teamParams } from '../features/club-season/league-view';
import { ARCHIVE_PATH } from '../../catalog/sports/current-season';

/**
 * /sitemap.xml — every route family (SPEC §8.1): the fixed pages, `/standings/<id>` and
 * `/schedule/<id>` per league, `/playoffs/<id>` per league-tournament league, the team pages (one per registry team),
 * `/clubs/<slug>` per club of data/field-hockey/clubs.json (DESIGN §17.1), one page per date with a contest, and
 * one per game. The clubs come in src/store/clubs/clubs.ts' display order, so the first club page listed is the
 * fullest one (scripts/checks/a11y-axe.mjs samples it).
 *
 * Game URLs go through `gameHref`, so each game is listed at its slug (`/game/<slug>`, src/domain/games/game-slug.ts),
 * the one URL its page answers at. An alias (a slug the game had, or its id, the URL before slugs) is NOT
 * listed: it redirects to the slug (src/store/redirects/games.ts).
 *
 * `lastModified` is never `Date.now()`, so a rebuild with unchanged data does not churn every
 * entry's date, and it is as close to when THAT page's content changed as the data can say, because
 * Google trusts `lastmod` only from a sitemap where it is consistently right. A game page and a
 * date page take the latest content stamp of the games they are built from (src/domain/snapshot/content-dates.ts):
 * the pipeline's own `contentChangedAt` where it is set, else MaxPreps' stamp, and of the contests
 * that left them (`contentRemovals`: a deleted or moved game changes the pages it leaves). A game page is built
 * from the game, the sides' games behind the records it prints and the season series; a date page
 * from the day's varsity and JV games and the games behind an upcoming row's records, and a day
 * with an unmatched official fixture takes the snapshot stamp. So a September final stops
 * "changing" twice a day. The hubs, the league pages and the team pages (whose standings and Elo
 * rating move with any game in the league) take the snapshot stamp. /jv takes the later of
 * data/field-hockey/jv.json's `fetchedAt` and the snapshot's, and /history/2025-26 the last day its sources were
 * read (`getHistoryLastChecked`): a finished season does not change with the snapshot. The clubs
 * pages take the last day data/field-hockey/clubs.json was checked
 * instead (`getClubsLastChecked`: its `capturedAt`, or a later club `checkedOn`), as /commits does:
 * they are hand research, not part of the twice-daily snapshot, and change only with a new sweep.
 * /commits takes the last day data/commitments.json was checked (`getCommitsLastChecked`: its
 * `capturedAt`, or a later college `checkedOn`) for the same reason (DESIGN §21.4). /recruiting gathers
 * the clubs, the commitments, the roster overlay's recruiting profiles and the JV players' (DESIGN §25),
 * so it takes the latest of the four files' dates. A tournament edition's pages (field hockey only, DESIGN §35, §57)
 * take its file's `fetchedAt` (data/field-hockey/festival.json for the festival), which the refresh moves only when the results change
 * (festivalContentKey); the club pages and the club index take the later of it and the curated clubs file's
 * `checkedOn`, since they are built from both. The club season's hub (/club-season, volleyball's, DESIGN §40) and
 * /club-calendar (field hockey's and volleyball's, each from its build's club-events.json) are hand research too:
 * the calendar takes the day its events file was last checked, and the hub, which also lists the local clubs, the
 * later of that day and the clubs file's. While `/` renders the hub (src/catalog/sports/home.ts HOME_IS_CLUB_SEASON) it takes the
 * hub's stamp and its weekly rate too, not the snapshot's: the finished high school season's snapshot no longer moves.
 *
 * The NCVA league's pages (volleyball's, DESIGN §41): each age group's and each round's page with a public result, each day of
 * play's page (DESIGN §41.7), and
 * each club team's season page, after the club pages. An age group or round page takes its event file's `fetchedAt`; a
 * team page the later of that and the clubs file's day, since its players come from clubs.json. The hub, which links
 * the age groups, takes the latest event file's too.
 */
export function sitemapEntries(): MetadataRoute.Sitemap {
  const lastModified = new Date(getFetchedAt());
  const clubsStamp = new Date(getClubsLastChecked());
  const commitsStamp = new Date(getCommitsLastChecked());
  const recruitingStamp = new Date(
    [getClubsLastChecked(), getCommitsLastChecked(), getRosterEnrichment().capturedAt, getJvProfilesFile().capturedAt]
      .sort()
      .at(-1)!,
  );
  const url = (path: string) => `${SITE_URL}${path}`;
  const freshmanFetchedAt = getFreshmanFetchedAt();
  const freshmanStamp = freshmanFetchedAt === null ? null : new Date(freshmanFetchedAt);

  // The club season's hub (DESIGN §40): the later of the club events file's and the clubs file's days.
  const leagues = leagueEntries();
  const hubStamp = HAS_CLUB_HUB
    ? new Date(Math.max(Date.parse(getClubEventsLastChecked()), clubsStamp.getTime(), ...leagues.map((e) => Date.parse(e.file.fetchedAt))))
    : null;

  const staticRoutes: MetadataRoute.Sitemap = [
    // `/` is the score view, stamped by the snapshot, or the hub while the club season is home, stamped as the hub is.
    HOME_IS_CLUB_SEASON && hubStamp !== null
      ? { url: url('/'), lastModified: hubStamp, changeFrequency: 'weekly', priority: 1 }
      : { url: url('/'), lastModified, changeFrequency: 'daily', priority: 1 },
    // The hub at its own address, volleyball's: listed whichever page `/` renders, since it keeps its address when `/`
    // goes back to the scores.
    ...(hubStamp !== null
      ? [{ url: url('/club-season'), lastModified: hubStamp, changeFrequency: 'weekly' as const, priority: 0.9 }]
      : []),
    { url: url('/standings'), lastModified, changeFrequency: 'daily', priority: 0.9 },
    { url: url('/schedule'), lastModified, changeFrequency: 'daily', priority: 0.8 },
    { url: url('/teams'), lastModified, changeFrequency: 'weekly', priority: 0.7 },
    { url: url('/playoffs'), lastModified, changeFrequency: 'weekly', priority: 0.7 },
    { url: url('/leaders'), lastModified, changeFrequency: 'daily', priority: 0.6 },
    // The later of the JV file and the snapshot: src/store/levels/jv.ts classifies the JV games against the varsity
    // snapshot's games and official fixtures, so either can change the page.
    {
      url: url('/jv'),
      lastModified: new Date(Math.max(Date.parse(getJvFetchedAt()), lastModified.getTime())),
      changeFrequency: 'daily',
      priority: 0.5,
    },
    // Each league's JV calendar (app/jv/[league]), stamped as /jv is.
    ...LEAGUE_IDS.map((league) => ({
      url: url(`/jv/${league}`),
      lastModified: new Date(Math.max(Date.parse(getJvFetchedAt()), lastModified.getTime())),
      changeFrequency: 'daily' as const,
      priority: 0.4,
    })),
    // The freshman hub and each league's freshman calendar (girls soccer and boys basketball), stamped with the
    // freshman file's own date: nothing else feeds them.
    ...(freshmanStamp
      ? [
          { url: url('/freshman'), lastModified: freshmanStamp, changeFrequency: 'daily' as const, priority: 0.4 },
          ...LEAGUE_IDS.map((league) => ({
            url: url(`/freshman/${league}`),
            lastModified: freshmanStamp,
            changeFrequency: 'daily' as const,
            priority: 0.3,
          })),
        ]
      : []),
    { url: url(ARCHIVE_PATH), lastModified: new Date(getHistoryLastChecked()), changeFrequency: 'yearly', priority: 0.3 },
    { url: url('/about'), lastModified, changeFrequency: 'monthly', priority: 0.3 },
    ...(HAS_RECRUITING
      ? [
          { url: url('/clubs'), lastModified: clubsStamp, changeFrequency: 'monthly' as const, priority: 0.4 },
          // The club calendar (DESIGN §34) takes the day the build's club-events.json was last checked: field hockey's
          // and volleyball's, each from its own data/<sport>/ file.
          ...(HAS_CLUB_CALENDAR
            ? [
                {
                  url: url('/club-calendar'),
                  lastModified: new Date(getClubEventsLastChecked()),
                  changeFrequency: 'monthly' as const,
                  priority: 0.4,
                },
              ]
            : []),
          { url: url('/commits'), lastModified: commitsStamp, changeFrequency: 'monthly' as const, priority: 0.4 },
          { url: url('/recruiting'), lastModified: recruitingStamp, changeFrequency: 'monthly' as const, priority: 0.4 },
        ]
      : []),
  ];

  const leagueRoutes: MetadataRoute.Sitemap = getLeagueIds().flatMap((id) => [
    { url: url(`/standings/${id}`), lastModified, changeFrequency: 'daily' as const, priority: 0.9 },
    { url: url(`/schedule/${id}`), lastModified, changeFrequency: 'daily' as const, priority: 0.8 },
  ]);

  const tournamentRoutes: MetadataRoute.Sitemap = getTournamentLeagueIds().map((id) => ({
    url: url(`/playoffs/${id}`),
    lastModified,
    changeFrequency: 'weekly',
    priority: 0.7,
  }));

  const teamRoutes: MetadataRoute.Sitemap = getTeams().map((team) => ({
    url: url(`/teams/${team.slug}`),
    lastModified,
    changeFrequency: 'daily',
    priority: 0.6,
  }));

  const clubRoutes: MetadataRoute.Sitemap = getClubSlugs().map((slug) => ({
    url: url(`/clubs/${slug}`),
    lastModified: clubsStamp,
    changeFrequency: 'monthly',
    priority: 0.3,
  }));

  const games = getGames();
  const removals = getContentRemovals();
  // A day page also lists that day's official fixtures no game matched (OfficialFixtures). They
  // carry no stamp of their own, and the official sources are read on every run, so such a day
  // takes the snapshot's: it can change with any fetch.
  const fixtureDays = new Set(getOfficialFixtures().map((f) => f.dateKey));
  const dateRoutes: MetadataRoute.Sitemap = getGameDates().map((date) => ({
    url: url(`/scores/${date}`),
    lastModified: fixtureDays.has(date)
      ? lastModified
      : latestContentDate(
          [...scoreDayInputs(getGames({ date }), games), ...getJvGamesOn(date)],
          getFetchedAt(),
          removalsOnDay(removals, date),
        ),
    changeFrequency: 'weekly',
    priority: 0.5,
  }));

  const gameRoutes: MetadataRoute.Sitemap = games.map((game) => ({
    url: url(gameHref(game)),
    lastModified: latestContentDate(gamePageInputs(game, games), getFetchedAt(), removalsForGame(removals, game)),
    changeFrequency: 'weekly',
    priority: 0.4,
  }));

  // Each JV game's page (app/jv/game/[id]), stamped as /jv is: its JV records and its classification are read
  // over the whole JV file and the varsity snapshot.
  const jvStamp = new Date(Math.max(Date.parse(getJvFetchedAt()), lastModified.getTime()));
  const jvGameRoutes: MetadataRoute.Sitemap = getJvGames().map((game) => ({
    url: url(jvGameHref(game) as string),
    lastModified: jvStamp,
    changeFrequency: 'weekly',
    priority: 0.3,
  }));

  // Each freshman game's page (app/freshman/game/[id]), stamped with the freshman file's date.
  const freshmanGameRoutes: MetadataRoute.Sitemap = freshmanStamp
    ? getFreshmanGames().map((game) => ({
        url: url(freshmanGameHref(game) as string),
        lastModified: freshmanStamp,
        changeFrequency: 'weekly',
        priority: 0.2,
      }))
    : [];

  // The tournaments (DESIGN §57, §58): the index, then each series with pages, its page and each of its editions': a
  // live-family edition's hub, schedule and club index, then one page per division, club and team (DESIGN §35, §37,
  // §49.8, §54); the NITQ season hub; an announced event's one page (DESIGN §38), stamped with the day its facts were
  // last read; an archived edition's page and its divisions'. A series page and the index take the latest of their editions' stamps. Every other build has none.
  const liveStamp = (key: FestivalKey) => new Date(getFestival(key).fetchedAt);
  const liveClubsStamp = (key: FestivalKey) => new Date(Math.max(liveStamp(key).getTime(), Date.parse(getFestivalClubsFile(key).checkedOn)));
  const nitqStamp = new Date(Math.max(0, ...nitqSites().map((s) => Date.parse(s.file.fetchedAt))));
  const editionStamp = (e: TournamentEdition): Date =>
    isArchiveEdition(e)
      ? new Date(e.file.capturedOn)
      : e.kind === 'season'
        ? nitqStamp
        : e.state === 'announced'
          ? new Date(UPCOMING_EVENTS[e.upcomingId as UpcomingEventId].checkedOn)
          : liveClubsStamp(e.festivalKey as FestivalKey);
  const latest = (dates: readonly Date[]) => new Date(Math.max(0, ...dates.map((d) => d.getTime())));
  const editions = builtEditions();
  const editionRoutes = (e: TournamentEdition): MetadataRoute.Sitemap => {
    // An archived edition (DESIGN §44, §58): its page and each division's, stamped with the day its results were read.
    // Finished events do not change: monthly.
    if (isArchiveEdition(e)) {
      const read = new Date(e.file.capturedOn);
      return [
        { url: url(e.path), lastModified: read, changeFrequency: 'monthly' as const, priority: 0.4 },
        ...e.file.divisions.map((d) => ({ url: url(`${e.path}/${d.slug}`), lastModified: read, changeFrequency: 'monthly' as const, priority: 0.3 })),
      ];
    }
    if (e.kind === 'season' || e.state === 'announced') {
      return [{ url: url(e.path), lastModified: editionStamp(e), changeFrequency: e.kind === 'season' ? ('hourly' as const) : ('weekly' as const), priority: 0.6 }];
    }
    const key = e.festivalKey as FestivalKey;
    const stamp = liveStamp(key);
    const clubs = liveClubsStamp(key);
    return [
      { url: url(e.path), lastModified: stamp, changeFrequency: 'hourly' as const, priority: 0.6 },
      { url: url(`${e.path}/schedule`), lastModified: stamp, changeFrequency: 'hourly' as const, priority: 0.5 },
      { url: url(`${e.path}/clubs`), lastModified: clubs, changeFrequency: 'hourly' as const, priority: 0.5 },
      ...festivalDivisionSlugs(key).map((division) => ({
        url: url(`${e.path}/${division}`),
        lastModified: stamp,
        changeFrequency: 'hourly' as const,
        priority: 0.5,
      })),
      ...festivalClubSlugs(key).map((club) => ({
        url: url(`${e.path}/clubs/${club}`),
        lastModified: clubs,
        changeFrequency: 'hourly' as const,
        priority: 0.4,
      })),
      ...festivalTeamSlugs(key).map((team) => ({
        url: url(`${e.path}/teams/${team}`),
        lastModified: stamp,
        changeFrequency: 'hourly' as const,
        priority: 0.4,
      })),
    ];
  };
  const eventRoutes: MetadataRoute.Sitemap =
    editions.length > 0
      ? [
          { url: url(TOURNAMENTS_PATH), lastModified: latest(editions.map(editionStamp)), changeFrequency: 'hourly' as const, priority: 0.6 },
          ...builtSeries().flatMap((series) => {
            const own = editions.filter((e) => e.series === series.slug);
            return [
              { url: url(seriesPath(series.slug)), lastModified: latest(own.map(editionStamp)), changeFrequency: 'weekly' as const, priority: 0.4 },
              ...own.flatMap(editionRoutes),
            ];
          }),
        ]
      : [];

  // ---- national clubs (DESIGN §59): the index and each club's page, stamped with the latest of the registry's check
  // and the reads of the editions it lists (a live file's fetch, an archived edition's capture); none outside field hockey.
  const nationalPages = getNationalClubPages();
  const teamStamp = (t: NationalTeam['team']) => (t.kind === 'live' ? Date.parse(getFestival(t.edition.festivalKey).fetchedAt) : Date.parse(t.edition.capturedOn));
  const registryStamp = Date.parse(getNationalClubs().checkedOn);
  const nationalStamps = nationalPages.map((p) => Math.max(registryStamp, ...[...p.own, ...p.squads.flatMap((q) => q.teams)].map((t) => teamStamp(t.team))));
  const nationalRoutes: MetadataRoute.Sitemap =
    nationalPages.length > 0
      ? [
          { url: url(NATIONAL_CLUBS_PATH), lastModified: new Date(Math.max(...nationalStamps)), changeFrequency: 'weekly' as const, priority: 0.5 },
          ...nationalPages.map((p, i) => ({
            url: url(nationalClubPath(p.club.slug)),
            lastModified: new Date(nationalStamps[i]!),
            changeFrequency: 'weekly' as const,
            priority: 0.3,
          })),
        ]
      : [];
  // ---- end national clubs

  // The NCVA league's pages (DESIGN §41): none outside the volleyball build (leagueEntries() is []).
  const leagueStamp = (season: string, key: string) =>
    new Date(leagues.find((e) => e.season === season && e.info.key === key)!.file.fetchedAt);
  const clubLeagueRoutes: MetadataRoute.Sitemap = [
    ...ageGroupParams().flatMap((p) => [
      {
        url: url(`/club-season/${p.season}/${p.key}/${p.ageGroup}`),
        lastModified: leagueStamp(p.season, p.key),
        changeFrequency: 'weekly' as const,
        priority: 0.5,
      },
      ...roundParams()
        .filter((r) => r.season === p.season && r.key === p.key && r.ageGroup === p.ageGroup)
        .map((r) => ({
          url: url(`/club-season/${r.season}/${r.key}/${r.ageGroup}/${r.round}`),
          lastModified: leagueStamp(r.season, r.key),
          changeFrequency: 'weekly' as const,
          priority: 0.4,
        })),
    ]),
    // A day of play's page covers every event of its season played that day, so it takes the latest read of the season's files.
    ...dayParams().map((p) => ({
      url: url(`/club-season/${p.season}/day/${p.date}`),
      lastModified: new Date(Math.max(...leagues.filter((e) => e.season === p.season).map((e) => Date.parse(e.file.fetchedAt)))),
      changeFrequency: 'weekly' as const,
      priority: 0.4,
    })),
    ...teamParams().map((p) => ({
      url: url(`/clubs/${p.slug}/${p.season}/${p.team}`),
      lastModified: new Date(
        Math.max(clubsStamp.getTime(), ...leagues.filter((e) => e.season === p.season).map((e) => Date.parse(e.file.fetchedAt))),
      ),
      changeFrequency: 'weekly' as const,
      priority: 0.3,
    })),
  ];

  return [
    ...staticRoutes,
    ...eventRoutes,
    ...nationalRoutes,
    ...leagueRoutes,
    ...tournamentRoutes,
    ...teamRoutes,
    ...clubRoutes,
    ...clubLeagueRoutes,
    ...dateRoutes,
    ...gameRoutes,
    ...jvGameRoutes,
    ...freshmanGameRoutes,
  ];
}
