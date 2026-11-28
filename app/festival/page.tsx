import type { Metadata } from 'next';

import { HubPage, hubMetadata } from '../../components/festival/pages/HubPage';

/**
 * /festival — The 2026 National Hockey Festival (DESIGN §35): the hub: where the event stands, Your teams, California teams, latest results, up next, divisions, clubs, about these results.
 * The page is components/festival/pages/HubPage.tsx, shared by every event; field hockey's alone (another sport's
 * build renders a 404). Takes the root OG card.
 */
export function generateMetadata(): Metadata {
  return hubMetadata('festival');
}

export default function Page() {
  return <HubPage event="festival" />;
}
