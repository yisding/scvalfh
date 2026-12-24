import type { Metadata } from 'next';

import { SPORT_AUDIENCE } from '../../../catalog/sports/current';
import { TEAMS } from '../../../catalog/teams/teams';
import { OG_BASE, SITE_NAME, leaguesBySectionWords } from '../../metadata/site';

/** `/`'s metadata where it is the Scores page (every build but volleyball's while the club season is home). */
export const SCORES_METADATA: Metadata = {
  // Absolute, so the layout's suffix does not repeat the brand.
  title: { absolute: `${SITE_NAME} Scores & Standings` },
  description: `Scores, standings and playoff pictures for the ${TEAMS.length} ${SPORT_AUDIENCE} teams in ${leaguesBySectionWords('name')}. Unofficial, updated twice daily.`,
  alternates: { canonical: '/' },
  openGraph: { ...OG_BASE, title: SITE_NAME, url: '/' },
};
