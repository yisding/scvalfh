import { LEAGUES } from '../../../lib/leagues';
import { ordersByRecord } from '../../../lib/standings/order';
import { SCORE_UNITS } from '../../../components/words/score-words';
import { OG_SIZE } from '../../../components/metadata/og-theme';

/**
 * The card, its params and its rules: components/teams/team-og-card.tsx. The Worker loads this
 * file when it starts, so it imports that one only when it is needed (README "Cloudflare Workers", "Start-up").
 */
export const alt =
  `Team card: league and division, place, league record, ${
    LEAGUES.every((l) => ordersByRecord(l.rules)) ? 'winning percentage' : 'points'
  }, ${SCORE_UNITS} for and against, streak, last result and next game`;
export const size = OG_SIZE;
export const contentType = 'image/png';

export async function generateStaticParams(): Promise<{ slug: string }[]> {
  return (await import('../../../components/teams/team-og-card')).generateStaticParams();
}

export default async function Image(props: PageProps<'/teams/[slug]'>) {
  return (await import('../../../components/teams/team-og-card')).default(props);
}
