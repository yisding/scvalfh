import { SITE_NAME } from '../../../src/site/metadata/site';
import { OG_SIZE } from '../../../src/site/metadata/og-theme';

/**
 * The card, its params and its rules: src/site/features/game/game-og-card.tsx. The Worker loads this
 * file when it starts, so it imports that one only when it is needed (docs/deployment.md, "Cloudflare Workers", "Start-up").
 */
export const alt = `${SITE_NAME} — game score card`;
export const size = OG_SIZE;
export const contentType = 'image/png';

export async function generateStaticParams(): Promise<{ id: string }[]> {
  return (await import('../../../src/site/features/game/game-og-card')).generateStaticParams();
}

export default async function Image(props: PageProps<'/game/[id]'>) {
  return (await import('../../../src/site/features/game/game-og-card')).default(props);
}
