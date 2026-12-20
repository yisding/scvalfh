import { EventLayout } from '../../components/festival/pages/EventLayout';

/**
 * Every /winterescape page (DESIGN §54): the followed-team stylesheet (keyed off `<html data-wes-follow>`), the
 * stale-follow cleanup and the phone chrome rule, as components/festival/pages/EventLayout.tsx renders them.
 */
export default function WinterEscapeLayout({ children }: LayoutProps<'/winterescape'>) {
  return <EventLayout event="winterescape">{children}</EventLayout>;
}
