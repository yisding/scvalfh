import { EventLayout } from '../../components/festival/pages/EventLayout';

/**
 * Every /shootingstar page (DESIGN §37): the followed-team stylesheet (keyed off `<html data-star-follow>`), the
 * stale-follow cleanup and the phone chrome rule, as components/festival/pages/EventLayout.tsx renders them.
 */
export default function ShootingStarLayout({ children }: LayoutProps<'/shootingstar'>) {
  return <EventLayout event="shootingstar">{children}</EventLayout>;
}
