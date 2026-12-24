import { LEAGUES } from '../../../src/catalog/leagues/leagues';
import { ordersByRecord } from '../../../src/domain/standings/order';
import { SCORE_UNITS } from '../../../src/site/words/score-words';
import { OG_SIZE } from '../../../src/site/metadata/og-theme';

/**
 * The card, its params and its rules: src/site/features/teams/team-og-card.tsx. The Worker loads this
 * file when it starts, so it imports that one only when it is needed (docs/deployment.md, "Cloudflare Workers", "Start-up").
 */
export const alt =
  `Team card: league and division, place, league record, ${
    LEAGUES.every((l) => ordersByRecord(l.rules)) ? 'winning percentage' : 'points'
  }, ${SCORE_UNITS} for and against, streak, last result and next game`;
export const size = OG_SIZE;
export const contentType = 'image/png';

export async function generateStaticParams(): Promise<{ slug: string }[]> {
  return (await import('../../../src/site/features/teams/team-og-card')).generateStaticParams();
}

export default async function Image(props: PageProps<'/teams/[slug]'>) {
  return (await import('../../../src/site/features/teams/team-og-card')).default(props);
}
