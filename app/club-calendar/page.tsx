import type { Metadata } from 'next';

import { ClubCalendarPage, clubCalendarMetadata } from '../../src/site/features/club-calendar/pages/ClubCalendarPage';

/** /club-calendar — the club season's events: src/site/features/club-calendar/pages/ClubCalendarPage.tsx. */
export function generateMetadata(): Metadata {
  return clubCalendarMetadata();
}

export default function Page() {
  return <ClubCalendarPage />;
}
