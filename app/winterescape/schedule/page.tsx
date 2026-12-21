import type { Metadata } from 'next';

import { SchedulePage, scheduleMetadata } from '../../../components/festival/pages/SchedulePage';

/**
 * /winterescape/schedule — The NFHCA Winter Escape Showcase at Sanford, Fla., Jan 15–17, 2027 (DESIGN §54): every game by day and time slot, with "Only my teams".
 * The page is components/festival/pages/SchedulePage.tsx, shared by every event; field hockey's alone (another sport's
 * build renders a 404). Takes the root OG card.
 */
export function generateMetadata(): Metadata {
  return scheduleMetadata('winterescape');
}

export default function Page() {
  return <SchedulePage event="winterescape" />;
}
