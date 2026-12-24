import { SPORT_AUDIENCE } from '../../../src/catalog/sports/current';
import { OG_SIZE } from '../../../src/site/metadata/og-theme';

/**
 * The card, its params and its rules: src/site/features/schedule/day-og-card.tsx. The Worker loads this
 * file when it starts, so it imports that one only when it is needed (docs/deployment.md, "Cloudflare Workers", "Start-up").
 */
export const alt = `One day of ${SPORT_AUDIENCE} scores`;
export const size = OG_SIZE;
export const contentType = 'image/png';

export async function generateStaticParams(): Promise<{ date: string }[]> {
  return (await import('../../../src/site/features/schedule/day-og-card')).generateStaticParams();
}

export default async function Image(props: PageProps<'/scores/[date]'>) {
  return (await import('../../../src/site/features/schedule/day-og-card')).default(props);
}
