import { EditionLayout } from '../../../../src/site/features/tournaments/event/pages/EventLayout';
import { builtEdition } from '../../../../src/store/tournaments/tournaments';

/**
 * Every page of one tournament edition, /tournaments/<series>/<edition>/… (DESIGN §57.2): what its kind needs
 * (src/site/features/tournaments/event/pages/EventLayout.tsx EditionLayout: an event's followed-team marks and live
 * clock, the NITQ's chrome rule) and the way up to its series and /tournaments. An edition without pages in this build
 * renders its pages' 404 alone.
 */
export default async function EditionLayoutRoute({ children, params }: LayoutProps<'/tournaments/[series]/[edition]'>) {
  const { series, edition } = await params;
  const e = builtEdition(series, edition);
  if (!e) return children;
  return <EditionLayout edition={e}>{children}</EditionLayout>;
}
