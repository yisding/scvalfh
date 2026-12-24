import type { Metadata } from 'next';

import { plural } from '../../../../core/words';
import { getClub, getClubAffiliations, getClubJvAffiliations } from '../../../../store/clubs/clubs';
import { clubDisplayName } from '../../../../domain/clubs/clubs-schema';
import { OG_BASE, ROOT_OG_IMAGE } from '../../../metadata/site';
import { rostersWords } from '../../../shared/clubs/tie-words';
import { clubLeagueDescription } from '../../club-season/club-league-view';
import { nationalPageOfSiteClub, tournamentsPlayed } from '../../../../store/tournaments/national-club-directory';

/**
 * /clubs/[slug]'s title and description. They name no player: a title or description travels further than the page
 * (DESIGN §17.2). The page takes the root OG card: there is no per-club card (DESIGN §17.6), so ROOT_OG_IMAGE is safe
 * to spread here.
 */
export function clubMetadata(slug: string): Metadata {
  const club = getClub(slug);
  // No notFound() here: the page itself 404s, and a metadata pass must not cost an unknown slug
  // anything (the team page's pattern).
  if (!club) return { title: 'Club not found' };
  const n = getClubAffiliations(slug).length + getClubJvAffiliations(slug).length;
  const rosters = rostersWords();
  const tied = n
    ? `${plural(n, 'player')} on this site’s ${rosters} ${n === 1 ? 'is tied to it, with a source' : 'are tied to it, each with a source'}.`
    : `No player on this site’s ${rosters} is tied to it by a public page we found.`;
  // In a build that shows the club's league teams (volleyball's), one sentence counts them; null in every other build.
  const teams = clubLeagueDescription(slug);
  // In field hockey's, one counts the tournaments its page has (DESIGN §75.1).
  const national = nationalPageOfSiteClub(slug);
  const played = national ? ` ${plural(tournamentsPlayed(national.slug), 'tournament')} here, with each team’s record and finish.` : '';
  const description = `${club.name}${club.city ? `, ${club.city}` : ''}. ${club.description} ${tied}${teams ? ` ${teams}` : ''}${played} Unofficial and incomplete.`;
  return {
    // The full name, never "<short name> club field hockey": "Lions club field hockey" reads as the
    // service club, and "Performance Field Hockey field hockey" repeats itself.
    title: club.name,
    description,
    alternates: { canonical: `/clubs/${club.slug}` },
    openGraph: {
      ...OG_BASE,
      ...ROOT_OG_IMAGE,
      title: clubDisplayName(club),
      description,
      url: `/clubs/${club.slug}`,
    },
  };
}
