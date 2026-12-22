import { SPORT_AUDIENCE } from '../../../lib/sports/current';
import { OG_SIZE } from '../../../components/metadata/og-theme';

/**
 * The card, its params and its rules: components/schedule/day-og-card.tsx. The Worker loads this
 * file when it starts, so it imports that one only when it is needed (README "Cloudflare Workers", "Start-up").
 */
export const alt = `One day of ${SPORT_AUDIENCE} scores`;
export const size = OG_SIZE;
export const contentType = 'image/png';

export async function generateStaticParams(): Promise<{ date: string }[]> {
  return (await import('../../../components/schedule/day-og-card')).generateStaticParams();
}

export default async function Image(props: PageProps<'/scores/[date]'>) {
  return (await import('../../../components/schedule/day-og-card')).default(props);
}
