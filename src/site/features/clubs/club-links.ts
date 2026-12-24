/**
 * The links from a club's page (/clubs/[slug]) to the same club elsewhere on the site: its page at each live event
 * (DESIGN §35.8, §37, §49.8, §54) and its national club pages (§59). Field hockey's; [] in every other build.
 */

import { HAS_FESTIVAL, HAS_NATIONAL_CLUBS } from '../../../catalog/sports/features';
import { clubDisplayName } from '../../../domain/clubs/clubs-schema';
import { nationalClubPath } from '../../../domain/club-rating/national-club-teams';
import { FESTIVAL_EVENTS } from '../../../domain/tournaments/live-events';
import { getClub } from '../../../store/clubs/clubs';
import { festivalClubs, festivalInfo, nitqSites } from '../../../store/tournaments/live-event-files';
import {
  nationalPagesOfSiteClub,
  nationalSquadsOfSiteClub,
  siteClubsOfSquad,
} from '../../../store/tournaments/national-club-directory';

export interface ClubLink {
  key: string;
  href: string;
  label: string;
}

/**
 * The club's page at one event. An event can list the club twice (`siteClub`: HTC's East Coast team and California team
 * are separate clubs there). Each names itself when there are two, so the links say which is which, and the California
 * one comes first, as the event's own club pages order their siblings: a San Diego parent's first tap is HTC CA, not the
 * East Coast U16 team. The sort is stable, so the A–Z order holds within each group.
 */
function atEvent(slug: string, event: 'festival' | 'shootingstar' | 'winterescape', name: string, californiaFirst: boolean): ClubLink[] {
  const clubs = festivalClubs(event).filter((c) => c.siteClub === slug);
  if (californiaFirst) clubs.sort((a, b) => Number(b.california) - Number(a.california));
  return clubs.map((club) => ({
    key: `${event}-${club.slug}`,
    href: `${FESTIVAL_EVENTS[event].base}/clubs/${club.slug}`,
    label: clubs.length > 1 ? `${club.name} at ${name}` : `At ${name}`,
  }));
}

/** The club's page at each live event it plays (data/field-hockey/national-clubs.json `siteClub`). */
export function clubLiveEventLinks(slug: string): ClubLink[] {
  if (!HAS_FESTIVAL) return [];
  return [
    ...atEvent(slug, 'festival', 'the National Hockey Festival', true),
    ...atEvent(slug, 'shootingstar', 'Shooting Star Thanksgiving', false),
    // Every National Indoor Tournament Qualifier site it played.
    ...nitqSites().flatMap((s) =>
      festivalClubs(s.key)
        .filter((c) => c.siteClub === slug)
        .map((club) => ({
          key: `nitq-${s.site.slug}-${club.slug}`,
          href: `${festivalInfo(s.key).base}/clubs/${club.slug}`,
          label: `At the Indoor Tournament Qualifier in ${s.site.city}`,
        })),
    ),
    ...atEvent(slug, 'winterescape', 'the NFHCA Winter Escape Showcase', true),
  ];
}

/**
 * Each national registry club that is this club (`siteClub`; HTC is two, California first), then each joint squad it is
 * in, named with its other clubs ("RUSH Devils, joint squad with VCRD"). `name` is the club's display name.
 */
export function nationalClubLinks(slug: string, name: string): ClubLink[] {
  if (!HAS_NATIONAL_CLUBS) return [];
  return [
    ...nationalPagesOfSiteClub(slug).map((c, _i, all) => ({
      key: `national-${c.slug}`,
      href: nationalClubPath(c.slug),
      label: `Every tournament for ${all.length > 1 ? c.name : name}`,
    })),
    ...nationalSquadsOfSiteClub(slug).map((c) => {
      const others = siteClubsOfSquad(c.slug)
        .filter((s) => s !== slug)
        .map((s) => {
          const club = getClub(s);
          return club ? clubDisplayName(club) : s;
        });
      return { key: `national-${c.slug}`, href: nationalClubPath(c.slug), label: `${c.name}, joint squad with ${others.join(' and ')}` };
    }),
  ];
}
