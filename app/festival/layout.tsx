import { EventLayout } from '../../components/festival/pages/EventLayout';

/**
 * Every /festival page (DESIGN §35): the followed-team stylesheet, the stale-follow cleanup and the phone chrome rule,
 * as components/festival/pages/EventLayout.tsx renders them for the festival.
 */
export default function FestivalLayout({ children }: LayoutProps<'/festival'>) {
  return <EventLayout event="festival">{children}</EventLayout>;
}
