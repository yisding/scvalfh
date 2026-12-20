import { NitqSiteLayout } from '../../../components/festival/pages/EventLayout';

/**
 * Every page of one NITQ site, /nitq/<site>/… (DESIGN §49.8): its teams' followed marks (keyed off `<html
 * data-nitq-follow>`, the season's one list) and, while a game is in progress, the live clock.
 */
export default async function NitqSiteLayoutRoute({ children, params }: LayoutProps<'/nitq/[site]'>) {
  const { site } = await params;
  return <NitqSiteLayout site={site}>{children}</NitqSiteLayout>;
}
