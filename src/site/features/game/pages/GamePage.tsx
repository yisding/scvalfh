import Link from 'next/link';
import { notFound } from 'next/navigation';

import { getFetchedAt } from '../../../../store/season/snapshot';
import { BUILD_INSTANT } from '../../../layout/build-instant';
import LastUpdated from '../../../layout/LastUpdated';
import JsonLd from '../../../metadata/JsonLd';
import SectionHeader from '../../../ui/SectionHeader';
import FormGoingIn from '../FormGoingIn';
import { gameJsonLd } from '../game-json-ld';
import { buildGamePageView } from '../game-page-view';
import GameDetails from '../GameDetails';
import { GameSourceLine, ResultFlagConflict, SourceDisagreement } from '../GameSources';
import GameStats from '../GameStats';
import JvGameBeside from '../JvGameBeside';
import ScoreBoard, { GameFacts } from '../ScoreBoard';
import SeasonSeries from '../SeasonSeries';

/**
 * `/game/[id]` — the shareable scoreboard (DESIGN §33, §1.1, R-4): a final score is the object people send to each
 * other, so every contest gets a page.
 *
 * Top to bottom: one line naming the competition, the scoreboard (the status, both sides with their records as of that
 * game, the score), the facts under it (the date as the link back to that score day, the place, the score's source),
 * the notes a reader must not miss (a score from another source, a disagreement between sources, what a postseason game
 * does not count for), then the main column (next round, season series, the JV game played beside it, last 5 games,
 * game stats) beside the Details rail (address, off-site links, what the game counts for, Report an error). A list row
 * does not expand, so every off-site link of a game (Directions, Stream, Tickets, the MaxPreps game) is in Details.
 *
 * No `searchParams` anywhere, so the route stays fully static (DESIGN decision 7).
 */
export function GamePage({ id }: { id: string }) {
  const view = buildGamePageView(id);
  if (!view) notFound();
  const { model, competition, seeds, nextRound, notes, fresh } = view;
  const { game, away, home } = model;

  return (
    <div className="pb-section-lg">
      <JsonLd data={gameJsonLd(model)} />
      {/* Main column + rail from 768 (`.sx-cols`); below that Details follows the main column. The board
          is the first thing IN the main column, so the rail starts level with it and the top right of
          the first screen is not empty. A section that renders nothing leaves no gap: each brings its own 40px. */}
      <div className="sx-cols">
        <div className="min-w-0">
          <p className="m-0 mt-3 text-meta text-ink-2">
            {competition.href ? (
              <Link href={competition.href} prefetch={false} className="sx-link inline-flex min-h-6 items-center">
                {competition.name}
              </Link>
            ) : (
              competition.name
            )}
            {competition.round ? `, ${competition.round}` : ''}
          </p>
          <ScoreBoard
            game={game}
            away={{ sub: away.sub, seed: seeds ? seeds.away : null }}
            home={{ sub: home.sub, seed: seeds ? seeds.home : null }}
          />
          <GameFacts
            game={game}
            stamp={fresh ? <LastUpdated at={getFetchedAt()} now={BUILD_INSTANT} variant="time" /> : undefined}
          />
          {notes.map((note) => (
            <p key={note} className="sx-note">
              {note}
            </p>
          ))}
          <GameSourceLine model={model} className="mt-4" />
          <SourceDisagreement model={model} className="mt-4" />
          <ResultFlagConflict model={model} className="mt-4" />

          {nextRound ? (
            <section className="sx-section" aria-labelledby="game-next-kicker">
              <SectionHeader
                kicker="Next round"
                id="game-next-kicker"
                action={{ href: nextRound.href, label: nextRound.label }}
              />
              <p className="m-0 text-body text-ink">{nextRound.sentence}</p>
            </section>
          ) : null}
          <SeasonSeries model={model} className="sx-section" />
          <JvGameBeside contestId={game.contestId} dateKey={game.dateKey} className="sx-section" />
          <FormGoingIn model={model} className="sx-section" />
          <GameStats model={model} className="sx-section" />
        </div>
        <aside className="sx-rail min-w-0" aria-label="Game details">
          <GameDetails model={model} className="sx-section" />
        </aside>
      </div>
    </div>
  );
}
