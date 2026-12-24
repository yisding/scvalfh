import { getClubEventsFile } from '../../../../store/clubs/club-events';
import { tournamentDataDay } from '../../../../store/tournaments/data-day';
import { getNationalClubPage, hasNationalClubPage, siteClubsOfNational } from '../../../../store/tournaments/national-club-directory';
import { getNationalClubs } from '../../../../store/tournaments/national-clubs';
import { buildNationalClubView, type NationalClubView } from './club-page-view';

/** A registry club at the tournaments (club-page-view.ts), from this build's own files; null for one with no team at any. */
export function nationalClubView(slug: string): NationalClubView | null {
  const page = getNationalClubPage(slug);
  if (!page) return null;
  const sites = siteClubsOfNational();
  return buildNationalClubView(page, {
    club: (s) => getNationalClubs().clubs.find((c) => c.slug === s),
    hasPage: hasNationalClubPage,
    siteClub: (s) => sites.get(s),
    day: tournamentDataDay(),
    calendarDay: getClubEventsFile().capturedAt,
  });
}
