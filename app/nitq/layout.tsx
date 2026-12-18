import { EventLayout } from '../../components/festival/pages/EventLayout';

/**
 * Every /nitq page (DESIGN §49): the followed-team stylesheet (keyed off `<html data-nitq-follow>`), the
 * stale-follow cleanup and the phone chrome rule, as components/festival/pages/EventLayout.tsx renders them.
 */
export default function NitqLayout({ children }: LayoutProps<'/nitq'>) {
  return <EventLayout event="nitq">{children}</EventLayout>;
}
