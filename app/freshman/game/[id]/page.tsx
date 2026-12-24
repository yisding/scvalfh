import type { Metadata } from 'next';

import { FRESHMAN } from '../../../../src/site/features/levels/freshman';
import { levelGameParams } from '../../../../src/site/features/levels/level-game-view';
import { FreshmanGamePage, freshmanGameMetadata } from '../../../../src/site/features/levels/pages/FreshmanGamePage';

/**
 * /freshman/game/<slug> — one freshman game (src/site/features/levels/pages/FreshmanGamePage.tsx). `id` is the game's
 * slug as a varsity game's would be (src/store/levels/freshman.ts); a slug that is not a listed freshman game is a
 * 404, and a build without the level has no page here.
 */
export const dynamicParams = false;

export function generateStaticParams(): Array<{ id: string }> {
  return levelGameParams(FRESHMAN);
}

export async function generateMetadata({ params }: PageProps<'/freshman/game/[id]'>): Promise<Metadata> {
  const { id } = await params;
  return freshmanGameMetadata(id);
}

export default async function Page({ params }: PageProps<'/freshman/game/[id]'>) {
  const { id } = await params;
  return <FreshmanGamePage id={id} />;
}
