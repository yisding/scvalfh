import type { Metadata } from 'next';

import { jvGameStaticParams } from '../../../../src/site/features/levels/jv-game-view';
import { JvGamePage, jvGameMetadata } from '../../../../src/site/features/levels/pages/JvGamePage';

/**
 * /jv/game/<slug> — one JV game (src/site/features/levels/pages/JvGamePage.tsx). `id` is the game's slug as a varsity
 * game's would be (`2026-10-06-carmel-at-salinas`, `-2` on a same-day pair's second game: src/store/levels/jv.ts); a
 * slug that is not a listed JV game is a 404.
 */
export const dynamicParams = false;

export function generateStaticParams(): Array<{ id: string }> {
  return jvGameStaticParams();
}

export async function generateMetadata({ params }: PageProps<'/jv/game/[id]'>): Promise<Metadata> {
  const { id } = await params;
  return jvGameMetadata(id);
}

export default async function Page({ params }: PageProps<'/jv/game/[id]'>) {
  const { id } = await params;
  return <JvGamePage id={id} />;
}
