import type { Metadata } from 'next';

import { SchedulePage, scheduleMetadata } from '../../../components/festival/pages/SchedulePage';

/**
 * /shootingstar/schedule — Shooting Star Thanksgiving 2026 (DESIGN §37): every game by day and time slot, with "Only my teams".
 * The page is components/festival/pages/SchedulePage.tsx, shared by every event; field hockey's alone (another sport's
 * build renders a 404). Takes the root OG card.
 */
export function generateMetadata(): Metadata {
  return scheduleMetadata('shootingstar');
}

export default function Page() {
  return <SchedulePage event="shootingstar" />;
}
