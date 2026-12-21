import type { Metadata } from 'next';

import { HubPage, hubMetadata } from '../../components/festival/pages/HubPage';

/**
 * /winterescape — The NFHCA Winter Escape Showcase at Sanford, Fla., Jan 15–17, 2027 (DESIGN §54): the hub: where the event stands, Your teams, California teams (HTC CA, Myto, NorCal Wolves, RUSH Devils), latest results, up next, divisions, clubs, about these results.
 * The page is components/festival/pages/HubPage.tsx, shared by every event; field hockey's alone (another sport's
 * build renders a 404). Takes the root OG card.
 */
export function generateMetadata(): Metadata {
  return hubMetadata('winterescape');
}

export default function Page() {
  return <HubPage event="winterescape" />;
}
