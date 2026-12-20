import { NitqLayout } from '../../components/festival/pages/EventLayout';

/**
 * Every /nitq page (DESIGN §49.8): the season hub and each site's pages. The phone chrome rule; each site's layout
 * (app/nitq/[site]/layout.tsx) adds its own followed-team marks.
 */
export default function NitqLayoutRoute({ children }: LayoutProps<'/nitq'>) {
  return <NitqLayout>{children}</NitqLayout>;
}
