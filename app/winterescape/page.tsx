import type { Metadata } from 'next';

import { UpcomingEventPage, upcomingEventMetadata } from '../../components/festival/pages/UpcomingEventPage';

/**
 * /winterescape — The NFHCA Winter Escape Showcase 2027 (Sanford, Fla., Jan 15–17) (DESIGN §38): the event before its schedule is out, from the organizer's own pages.
 * The page is components/festival/pages/UpcomingEventPage.tsx, shared by both upcoming events; field hockey's alone
 * (another sport's build renders a 404). Takes the root OG card. When the schedule is posted, this route joins the
 * /festival family (DESIGN §38.3).
 */
export function generateMetadata(): Metadata {
  return upcomingEventMetadata('winterescape');
}

export default function Page() {
  return <UpcomingEventPage event="winterescape" />;
}
