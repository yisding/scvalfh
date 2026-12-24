import type { Metadata } from 'next';
import { notFound } from 'next/navigation';

import { FRESHMAN } from '../freshman';
import { buildLevelGame } from '../level-game-view';
import { LevelSeasonSeries } from '../LevelGameSections';
import { LevelGamePage, levelGameMetadata } from './LevelGamePage';

/**
 * /freshman/game/<slug> — one freshman game's page: the shared head (LevelGamePage.tsx), then the two teams' freshman
 * season series. It takes the root OG card: the level has no card of its own.
 */
export function FreshmanGamePage({ id }: { id: string }) {
  const model = buildLevelGame(FRESHMAN, id);
  if (!model) notFound();
  return (
    <LevelGamePage level={FRESHMAN} model={model}>
      <LevelSeasonSeries level={FRESHMAN} model={model} className="sx-section" />
    </LevelGamePage>
  );
}

export function freshmanGameMetadata(id: string): Metadata {
  return levelGameMetadata(FRESHMAN, buildLevelGame(FRESHMAN, id), { ownCard: false });
}
