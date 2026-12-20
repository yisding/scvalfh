import { LEAGUE_IDS } from '../lib/leagues';
import type { MetadataRoute } from 'next';

import { SITE_URL } from '../components/layout/site';
import { getClubSlugs, getClubsLastChecked } from '../lib/players/clubs';
import { getClubEventsLastChecked } from '../lib/players/club-events';
import { getCommitsLastChecked } from '../lib/players/commits';
import {
  gamePageInputs,
  latestContentDate,
  removalsForGame,
  removalsOnDay,
  scoreDayInputs,
} from '../lib/snapshot/content-dates';
import { getRosterEnrichment } from '../lib/players/rosters';
import {
  getContentRemovals,
  getFetchedAt,
  getGameDates,
  getGames,
  getLeagueIds,
  getOfficialFixtures,
  getTeams,
  getTournamentLeagueIds,
} from '../lib/data';
import { gameHref } from '../lib/game-id';
import { getHistoryLastChecked } from '../lib/history/history';
import { getJvFetchedAt, getJvGames, getJvGamesOn, jvGameHref } from '../lib/jv/jv';
import { freshmanGameHref, getFreshmanFetchedAt, getFreshmanGames } from '../lib/freshman/freshman';
import { getJvProfilesFile } from '../lib/jv/jv-profiles';
import {
  festivalClubSlugs,
  festivalDivisionSlugs,
  festivalInfo,
  festivalTeamSlugs,
  getFestival,
  getFestivalClubsFile,
  getNitqClubsFile,
  nitqSites,
  type FestivalKey,
} from '../lib/festival/festival';
import { UPCOMING_EVENT_IDS, UPCOMING_EVENTS } from '../lib/festival/upcoming-events';
import { HOME_IS_CLUB_SEASON } from '../lib/home';
import { HAS_CLUB_CALENDAR, HAS_CLUB_HUB, HAS_CLUB_RESULTS, HAS_FESTIVAL, HAS_RECRUITING } from '../lib/sports/current';
import { getPastEditions } from '../lib/past-results/past-results';
import { dayParams } from '../components/club-season/day-view';
import { ageGroupParams, leagueEntries, roundParams, teamParams } from '../components/club-season/league-view';
import { ARCHIVE_PATH } from '../lib/season';

/**
 * /sitemap.xml — every route family (SPEC §8.1): the fixed pages, `/standings/<id>` and
 * `/schedule/<id>` per league, `/playoffs/<id>` per league-tournament league, the team pages (one per registry team),
 * `/clubs/<slug>` per club of data/field-hockey/clubs.json (DESIGN §17.1), one page per date with a contest, and
 * one per game. The clubs come in lib/players/clubs.ts' display order, so the first club page listed is the
 * fullest one (scripts/a11y-axe.mjs samples it).
 *
 * Game URLs go through `gameHref`, so each game is listed at its slug (`/game/<slug>`, lib/game-slug.ts),
 * the one URL its page answers at. An alias (a slug the game had, or its id, the URL before slugs) is NOT
 * listed: it redirects to the slug (lib/game-aliases.ts).
 *
 * `lastModified` is never `Date.now()`, so a rebuild with unchanged data does not churn every
 * entry's date, and it is as close to when THAT page's content changed as the data can say, because
 * Google trusts `lastmod` only from a sitemap where it is consistently right. A game page and a
 * date page take the latest content stamp of the games they are built from (lib/snapshot/content-dates.ts):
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
 * so it takes the latest of the four files' dates. The National Hockey Festival's pages (field hockey only, DESIGN §35)
 * take data/field-hockey/festival.json's `fetchedAt`, which the refresh moves only when the results change
 * (festivalContentKey); the club pages and the club index take the later of it and the curated clubs file's
 * `checkedOn`, since they are built from both. The club season's hub (/club-season, volleyball's, DESIGN §40) and
 * /club-calendar (field hockey's and volleyball's, each from its build's club-events.json) are hand research too:
 * the calendar takes the day its events file was last checked, and the hub, which also lists the local clubs, the
 * later of that day and the clubs file's. While `/` renders the hub (lib/home.ts HOME_IS_CLUB_SEASON) it takes the
 * hub's stamp and its weekly rate too, not the snapshot's: the finished high school season's snapshot no longer moves.
 *
 * The NCVA league's pages (volleyball's, DESIGN §41): each age group's and each round's page with a public result, each day of
 * play's page (DESIGN §41.7), and
 * each club team's season page, after the club pages. An age group or round page takes its event file's `fetchedAt`; a
 * team page the later of that and the clubs file's day, since its players come from clubs.json. The hub, which links
 * the age groups, takes the latest event file's too.
 */
export default function sitemap(): MetadataRoute.Sitemap {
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
  const festivalStamp = new Date(getFestival().fetchedAt);
  const festivalClubsStamp = new Date(Math.max(festivalStamp.getTime(), Date.parse(getFestivalClubsFile().checkedOn)));
  const starStamp = new Date(getFestival('shootingstar').fetchedAt);
  const starClubsStamp = new Date(Math.max(starStamp.getTime(), Date.parse(getFestivalClubsFile('shootingstar').checkedOn)));
  // The NITQ season (DESIGN §49.8): each site's own read, and the season hub the latest of them.
  const nitqSiteStamp = (key: FestivalKey) => new Date(getFestival(key).fetchedAt);
  const nitqClubsStamp = (key: FestivalKey) => new Date(Math.max(nitqSiteStamp(key).getTime(), Date.parse(getNitqClubsFile().checkedOn)));
  const nitqStamp = new Date(Math.max(0, ...nitqSites().map((s) => Date.parse(s.file.fetchedAt))));
  const wesStamp = new Date(getFestival('winterescape').fetchedAt);
  const wesClubsStamp = new Date(Math.max(wesStamp.getTime(), Date.parse(getFestivalClubsFile('winterescape').checkedOn)));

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
    // The later of the JV file and the snapshot: lib/jv/jv.ts classifies the JV games against the varsity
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

  // The National Hockey Festival (DESIGN §35): the hub, the schedule, the club index, then one page per division,
  // club and team. Every other build has none.
  const festivalRoutes: MetadataRoute.Sitemap = HAS_FESTIVAL
    ? [
        { url: url('/festival'), lastModified: festivalStamp, changeFrequency: 'hourly' as const, priority: 0.6 },
        { url: url('/festival/schedule'), lastModified: festivalStamp, changeFrequency: 'hourly' as const, priority: 0.5 },
        { url: url('/festival/clubs'), lastModified: festivalClubsStamp, changeFrequency: 'hourly' as const, priority: 0.5 },
        ...festivalDivisionSlugs().map((division) => ({
          url: url(`/festival/${division}`),
          lastModified: festivalStamp,
          changeFrequency: 'hourly' as const,
          priority: 0.5,
        })),
        ...festivalClubSlugs().map((club) => ({
          url: url(`/festival/clubs/${club}`),
          lastModified: festivalClubsStamp,
          changeFrequency: 'hourly' as const,
          priority: 0.4,
        })),
        ...festivalTeamSlugs().map((team) => ({
          url: url(`/festival/teams/${team}`),
          lastModified: festivalStamp,
          changeFrequency: 'hourly' as const,
          priority: 0.4,
        })),
      ]
    : [];

  // Shooting Star Thanksgiving (DESIGN §37): the same family under /shootingstar.
  const shootingStarRoutes: MetadataRoute.Sitemap = HAS_FESTIVAL
    ? [
        { url: url('/shootingstar'), lastModified: starStamp, changeFrequency: 'hourly' as const, priority: 0.6 },
        { url: url('/shootingstar/schedule'), lastModified: starStamp, changeFrequency: 'hourly' as const, priority: 0.5 },
        { url: url('/shootingstar/clubs'), lastModified: starClubsStamp, changeFrequency: 'hourly' as const, priority: 0.5 },
        ...festivalDivisionSlugs('shootingstar').map((division) => ({
          url: url(`/shootingstar/${division}`),
          lastModified: starStamp,
          changeFrequency: 'hourly' as const,
          priority: 0.5,
        })),
        ...festivalClubSlugs('shootingstar').map((club) => ({
          url: url(`/shootingstar/clubs/${club}`),
          lastModified: starClubsStamp,
          changeFrequency: 'hourly' as const,
          priority: 0.4,
        })),
        ...festivalTeamSlugs('shootingstar').map((team) => ({
          url: url(`/shootingstar/teams/${team}`),
          lastModified: starStamp,
          changeFrequency: 'hourly' as const,
          priority: 0.4,
        })),
      ]
    : [];

  // The National Indoor Tournament Qualifier season (DESIGN §49.8): its hub, then each site's pages, the family's
  // under /nitq/<site>.
  const nitqRoutes: MetadataRoute.Sitemap = HAS_FESTIVAL
    ? [
        { url: url('/nitq'), lastModified: nitqStamp, changeFrequency: 'hourly' as const, priority: 0.6 },
        ...nitqSites().flatMap(({ key }) => {
          const base = festivalInfo(key).base;
          const stamp = nitqSiteStamp(key);
          const clubs = nitqClubsStamp(key);
          return [
            { url: url(base), lastModified: stamp, changeFrequency: 'hourly' as const, priority: 0.5 },
            { url: url(`${base}/schedule`), lastModified: stamp, changeFrequency: 'hourly' as const, priority: 0.5 },
            { url: url(`${base}/clubs`), lastModified: clubs, changeFrequency: 'hourly' as const, priority: 0.5 },
            ...festivalDivisionSlugs(key).map((division) => ({
              url: url(`${base}/${division}`),
              lastModified: stamp,
              changeFrequency: 'hourly' as const,
              priority: 0.5,
            })),
            ...festivalClubSlugs(key).map((club) => ({
              url: url(`${base}/clubs/${club}`),
              lastModified: clubs,
              changeFrequency: 'hourly' as const,
              priority: 0.4,
            })),
            ...festivalTeamSlugs(key).map((team) => ({
              url: url(`${base}/teams/${team}`),
              lastModified: stamp,
              changeFrequency: 'hourly' as const,
              priority: 0.4,
            })),
          ];
        }),
      ]
    : [];

  // The NFHCA Winter Escape Showcase (DESIGN §54): the same family under /winterescape.
  const wesRoutes: MetadataRoute.Sitemap = HAS_FESTIVAL
    ? [
        { url: url('/winterescape'), lastModified: wesStamp, changeFrequency: 'hourly' as const, priority: 0.6 },
        { url: url('/winterescape/schedule'), lastModified: wesStamp, changeFrequency: 'hourly' as const, priority: 0.5 },
        { url: url('/winterescape/clubs'), lastModified: wesClubsStamp, changeFrequency: 'hourly' as const, priority: 0.5 },
        ...festivalDivisionSlugs('winterescape').map((division) => ({
          url: url(`/winterescape/${division}`),
          lastModified: wesStamp,
          changeFrequency: 'hourly' as const,
          priority: 0.5,
        })),
        ...festivalClubSlugs('winterescape').map((club) => ({
          url: url(`/winterescape/clubs/${club}`),
          lastModified: wesClubsStamp,
          changeFrequency: 'hourly' as const,
          priority: 0.4,
        })),
        ...festivalTeamSlugs('winterescape').map((team) => ({
          url: url(`/winterescape/teams/${team}`),
          lastModified: wesStamp,
          changeFrequency: 'hourly' as const,
          priority: 0.4,
        })),
      ]
    : [];

  // The January 2027 events before their schedules are out (DESIGN §38): one page each, stamped with the day its
  // facts were last read.
  const upcomingRoutes: MetadataRoute.Sitemap = HAS_FESTIVAL
    ? UPCOMING_EVENT_IDS.map((id) => ({
        url: url(UPCOMING_EVENTS[id].base),
        lastModified: new Date(UPCOMING_EVENTS[id].checkedOn),
        changeFrequency: 'weekly' as const,
        priority: 0.5,
      }))
    : [];

  // Last season's club results (DESIGN §44): the hub, each edition and each division, stamped with the day its results
  // were read (the hub the latest). Finished events do not change: monthly.
  const pastEditions = HAS_CLUB_RESULTS ? getPastEditions() : [];
  const pastRoutes: MetadataRoute.Sitemap =
    pastEditions.length > 0
      ? [
          {
            url: url('/club-results'),
            lastModified: new Date(pastEditions.map((e) => e.capturedOn).sort().at(-1)!),
            changeFrequency: 'monthly' as const,
            priority: 0.5,
          },
          ...pastEditions.flatMap((e) => [
            { url: url(`/club-results/${e.id}`), lastModified: new Date(e.capturedOn), changeFrequency: 'monthly' as const, priority: 0.4 },
            ...e.divisions.map((d) => ({
              url: url(`/club-results/${e.id}/${d.slug}`),
              lastModified: new Date(e.capturedOn),
              changeFrequency: 'monthly' as const,
              priority: 0.3,
            })),
          ]),
        ]
      : [];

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
    ...festivalRoutes,
    ...shootingStarRoutes,
    ...nitqRoutes,
    ...wesRoutes,
    ...upcomingRoutes,
    ...pastRoutes,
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
