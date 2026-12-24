import type { Metadata } from 'next';
import Link from 'next/link';
import { createElement, type ReactNode } from 'react';

import { OG_BASE, ROOT_OG_IMAGE } from '../../../metadata/site';
import ScoreBoard, { GameFacts } from '../../game/ScoreBoard';
import type { Level } from '../level';
import { levelGameDescription, levelGameTitle, type LevelGameModel } from '../level-game-view';
import { LevelGameDetails } from '../LevelGameSections';

/**
 * One game's page at a level below varsity: what `/game/[id]` is for a varsity game, kept apart from it.
 *
 * Top to bottom: the line naming the competition (the JV table, or the league's season at the level), the scoreboard
 * with each team's record over its listed finals of the level, the facts under it (the date links the day page's block
 * of the level, or the league's calendar on a date with no varsity game), the notes a reader must not miss, then the
 * level's own sections (`children`: JvGamePage.tsx, FreshmanGamePage.tsx), beside the Details rail.
 */
export function LevelGamePage({ level, model, children }: { level: Level; model: LevelGameModel; children: ReactNode }) {
  const { game, away, home, competition } = model;
  return (
    <div className="pb-section-lg">
      <div className="sx-cols">
        {/* createElement takes the level's sections as siblings of the lines above them; JSX would nest a list. */}
        {createElement(
          'div',
          { className: 'min-w-0' },
          <p className="m-0 mt-3 text-meta text-ink-2">
            <Link href={competition.href} prefetch={false} className="sx-link inline-flex min-h-6 items-center">
              {competition.name}
            </Link>
          </p>,
          <ScoreBoard game={game} away={{ sub: away.sub }} home={{ sub: home.sub }} />,
          model.recordsCaption ? <p className="sx-note mt-1">{model.recordsCaption}</p> : null,
          <GameFacts game={game} dayHref={model.dayHref} omitStatusNote={model.scoreWithheld} />,
          model.notes.map((note) => (
            <p key={note} className="sx-note">
              {note}
            </p>
          )),
          ...[children].flat(),
        )}
        <aside className="sx-rail min-w-0" aria-label="Game details">
          <LevelGameDetails level={level} model={model} className="sx-section" />
        </aside>
      </div>
    </div>
  );
}

/** `ownCard`: the route has an opengraph-image of its own; otherwise the page takes the root OG card. */
export function levelGameMetadata(level: Level, model: LevelGameModel | undefined, { ownCard }: { ownCard: boolean }): Metadata {
  if (!model) return { title: 'Game not found', robots: { index: false, follow: false } };
  const title = levelGameTitle(model);
  const description = levelGameDescription(level, model);
  return {
    title: { absolute: title },
    description,
    alternates: { canonical: model.canonical },
    openGraph: { ...OG_BASE, ...(ownCard ? {} : ROOT_OG_IMAGE), type: 'article', title, description, url: model.canonical },
  };
}
