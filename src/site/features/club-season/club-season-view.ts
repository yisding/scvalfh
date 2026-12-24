/**
 * /club-season, the club season's hub (DESIGN §40; docs/MULTI-SPORT.md, "The home page and the high school season",
 * owner, 2026-12-06), as data: the way to the high school season, the season's calendar and the local clubs. Pure
 * apart from the files it reads, so tests/site/features/club-season/club-season.test.ts can assert it over the real files; every word the
 * hub prints about the season is chosen here or in src/site/features/club-calendar/calendar-view.ts, whose view it reuses.
 *
 * Before the league's pages land (pull request 5 of the plan) the hub holds only what the build already has: the
 * build's data/<sport>/club-events.json, the clubs of clubs.json, and the high school season's pages.
 *
 * "Local clubs" are the clubs with a record in clubs.json that are based in LOCAL_REGIONS (src/domain/clubs/clubs-schema.ts),
 * by area in CLUB_REGIONS order, each area in /clubs' order. They are not called the league's clubs: which clubs
 * play the league is the league's own list, which arrives with its feed.
 */
import { buildClubCalendarView, type ClubCalendarView } from '../club-calendar/calendar-view';
import { REGION_WORDS } from '../../shared/clubs/region-words';
import { NAV_LABELS } from '../../metadata/site';
import { getSitePhase } from '../../../store/season/phase';
import { getClubs } from '../../../store/clubs/clubs';
import {
  CLUB_REGIONS,
  LOCAL_REGIONS,
  type ClubRegion,
  clubDisplayName,
} from '../../../domain/clubs/clubs-schema';
import { SEASON_DISPLAY } from '../../../catalog/sports/current-season';
import { SPORT_ID } from '../../../catalog/sports/current';
import { seasonSpan } from '../../../catalog/sports/all-seasons';

export interface ClubSeasonLink {
  href: string;
  label: string;
}

export interface ClubSeasonClub {
  slug: string;
  name: string;
  href: string;
}

export interface ClubSeasonRegion {
  id: ClubRegion;
  heading: string;
  clubs: ClubSeasonClub[];
}

export interface ClubSeasonView {
  /** '2026-27': the club season, named as the build's school season is (src/catalog/sports/all-seasons.ts seasonSpan). */
  span: string;
  /** The way to the high school season: its name and its four links, in the header's order. */
  highSchool: { season: string; links: ClubSeasonLink[] };
  /** /club-calendar's view (src/site/features/club-calendar/calendar-view.ts): the hub prints its coming events. */
  calendar: ClubCalendarView;
  /** Events not over on the day the list was read (under way, by month, undated). */
  eventCount: number;
  /** The clubs based in LOCAL_REGIONS, by area in CLUB_REGIONS order, each in /clubs' order. Empty areas are dropped. */
  clubRegions: ClubSeasonRegion[];
  clubCount: number;
}

export function buildClubSeasonView(): ClubSeasonView {
  const calendar = buildClubCalendarView();
  // "Final scores" once every league's season is over, as the high school season is by December.
  const scoresLabel = getSitePhase() === 'complete' ? 'Final scores' : NAV_LABELS.scores;

  const local = getClubs().filter((c) => LOCAL_REGIONS.includes(c.region));
  const clubRegions: ClubSeasonRegion[] = [];
  for (const id of CLUB_REGIONS) {
    const clubs = local
      .filter((c) => c.region === id)
      .map((c) => ({ slug: c.slug, name: clubDisplayName(c), href: `/clubs/${c.slug}` }));
    if (clubs.length > 0) clubRegions.push({ id, heading: REGION_WORDS[id].label, clubs });
  }

  return {
    span: seasonSpan(SPORT_ID),
    highSchool: {
      season: SEASON_DISPLAY,
      links: [
        { href: '/schedule', label: scoresLabel },
        { href: '/standings', label: NAV_LABELS.standings },
        { href: '/playoffs', label: NAV_LABELS.playoffs },
        { href: '/teams', label: NAV_LABELS.teams },
      ],
    },
    calendar,
    eventCount: calendar.upcomingCount + calendar.undated.length,
    clubRegions,
    clubCount: clubRegions.reduce((n, r) => n + r.clubs.length, 0),
  };
}
