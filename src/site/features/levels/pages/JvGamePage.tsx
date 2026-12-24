import type { Metadata } from 'next';
import { notFound } from 'next/navigation';

import { JV } from '../jv';
import { buildJvGameView } from '../jv-game-view';
import { JvGameStats, JvVarsityGame } from '../JvGameSections';
import { LevelSeasonSeries } from '../LevelGameSections';
import { LevelGamePage, levelGameMetadata } from './LevelGamePage';

/**
 * /jv/game/<slug> — one JV game's page: under the shared head (LevelGamePage.tsx), the varsity game played beside it,
 * the two JV teams' season series, and the game's stats where a coach entered them on MaxPreps.
 */
export function JvGamePage({ id }: { id: string }) {
  const model = buildJvGameView(id);
  if (!model) notFound();
  return (
    <LevelGamePage level={JV} model={model}>
      <JvVarsityGame model={model} className="sx-section" />
      <LevelSeasonSeries level={JV} model={model} className="sx-section" />
      <JvGameStats model={model} className="sx-section" />
    </LevelGamePage>
  );
}

export function jvGameMetadata(id: string): Metadata {
  return levelGameMetadata(JV, buildJvGameView(id), { ownCard: true });
}
