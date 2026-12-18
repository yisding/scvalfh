import type { Metadata } from 'next';

import { HubPage, hubMetadata } from '../../components/festival/pages/HubPage';

/**
 * /nitq — USA Field Hockey's National Indoor Tournament Qualifier at Brighton, Mich., Dec 19–20, 2026 (DESIGN §49): the hub: where the event stands, Your teams, California teams (SF Hawks), latest results, up next, divisions, clubs, about these results.
 * The page is components/festival/pages/HubPage.tsx, shared by every event; field hockey's alone (another sport's
 * build renders a 404). Takes the root OG card.
 */
export function generateMetadata(): Metadata {
  return hubMetadata('nitq');
}

export default function Page() {
  return <HubPage event="nitq" />;
}
