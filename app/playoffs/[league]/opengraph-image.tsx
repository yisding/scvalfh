import { OG_SIZE } from '../../../src/site/metadata/og-theme';

/**
 * The card, its params and its rules: src/site/features/playoffs/playoffs-og-card.tsx. The Worker loads this
 * file when it starts, so it imports that one only when it is needed (docs/deployment.md, "Cloudflare Workers", "Start-up").
 */
export const alt = 'League tournament card: the seeds from the league table and the round dates';
export const size = OG_SIZE;
export const contentType = 'image/png';

export async function generateStaticParams(): Promise<{ league: string }[]> {
  return (await import('../../../src/site/features/playoffs/playoffs-og-card')).generateStaticParams();
}

export default async function Image(props: PageProps<'/playoffs/[league]'>) {
  return (await import('../../../src/site/features/playoffs/playoffs-og-card')).default(props);
}
