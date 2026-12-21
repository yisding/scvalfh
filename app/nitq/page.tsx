import type { Metadata } from 'next';

import { NitqSeasonPage, nitqSeasonMetadata } from '../../components/festival/pages/NitqSeasonPage';

/**
 * /nitq — USA Field Hockey's 2026-27 National Indoor Tournament Qualifiers (DESIGN §49.8): the season hub. This
 * weekend's sites and the next, every team qualified for the NIT so far by age group and site, California teams,
 * every site's status. Each site's pages are /nitq/[site]. Field hockey's alone (another sport's build renders a 404).
 * Takes the root OG card.
 */
export function generateMetadata(): Metadata {
  return nitqSeasonMetadata();
}

export default function Page() {
  return <NitqSeasonPage />;
}
