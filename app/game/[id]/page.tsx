import type { Metadata } from 'next';

import { gameMetadata } from '../../../src/site/features/game/game-page-view';
import { gameStaticParams } from '../../../src/site/features/game/game-view';
import { GamePage } from '../../../src/site/features/game/pages/GamePage';

/**
 * `/game/[id]` — one page per contest, drawn by src/site/features/game/pages/GamePage.tsx.
 *
 * `id` is the game's slug (`Game.slug`, src/domain/games/game-slug.ts): the date and the two sides as the page words
 * the matchup, with `-2` on the second game of a same-day pair. It is stored with the game, so it is stable across
 * rebuilds, and it follows the game: one moved to another day has the new date in its URL. Every segment the game was
 * published at before is an alias (`Game.aliases`, src/domain/games/game-urls.ts) and is not a page: a slug it had is a
 * 308 from next.config.ts, and its contest id (`/game/<MaxPreps GUID>`, `/game/sblive-<n>`, …) is a 308 from proxy.ts
 * (src/store/redirects/games.ts, DESIGN §15.2). The OG image's params are exactly these (`gameStaticParams`).
 *
 * `dynamicParams = false`: a slug that is not in the snapshot 404s instead of being rendered on demand from a snapshot
 * that does not have it.
 */
export const dynamicParams = false;

export function generateStaticParams(): Array<{ id: string }> {
  return gameStaticParams();
}

export async function generateMetadata({ params }: PageProps<'/game/[id]'>): Promise<Metadata> {
  const { id } = await params;
  return gameMetadata(id);
}

export default async function Page({ params }: PageProps<'/game/[id]'>) {
  const { id } = await params;
  return <GamePage id={id} />;
}
