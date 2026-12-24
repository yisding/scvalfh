import type { Metadata } from 'next';
import Link from 'next/link';
import { notFound } from 'next/navigation';

import FormGoingIn from '../../../src/site/features/game/FormGoingIn';
import GameDetails from '../../../src/site/features/game/GameDetails';
import GameStats from '../../../src/site/features/game/GameStats';
import { GameSourceLine, ResultFlagConflict, SourceDisagreement } from '../../../src/site/features/game/GameSources';
import SeasonSeries from '../../../src/site/features/game/SeasonSeries';
import VarsityJvGame from '../../../src/site/features/levels/VarsityJvGame';
import { buildGameView, gameStaticParams } from '../../../src/site/features/game/game-view';
import { gameDescription, gameTitle } from '../../../src/site/features/game/game-sentences';
import JsonLd from '../../../src/site/metadata/JsonLd';
import { BUILD_INSTANT } from '../../../src/site/layout/build-instant';
import LastUpdated from '../../../src/site/layout/LastUpdated';
import { OG_BASE } from '../../../src/site/metadata/site';
import { gameJsonLd } from '../../../src/site/features/game/game-json-ld';
import { getBracketPlace } from '../../../src/site/shared/brackets/bracket-place';
import SectionHeader from '../../../src/site/ui/SectionHeader';
import ScoreBoard, { GameFacts } from '../../../src/site/features/game/ScoreBoard';
import { getFetchedAt } from '../../../src/store/season/snapshot';
import { localDateKey } from '../../../src/core/dates';

/**
 * `/game/[id]` — the shareable scoreboard (DESIGN §33, §1.1, R-4).
 *
 * A final score is the object people actually send to each other, so every contest gets a page.
 * Top to bottom: one line naming the competition (its bracket or its standings linked), the
 * scoreboard (ScoreBoard: the status, both sides with their records as of that game, the score),
 * the facts under it (GameFacts: the date as the link back to that score day, the place, the
 * score's source), the notes a reader must not miss (a score from another source, a disagreement
 * between sources, what a postseason game does not count for), then the main column (next round,
 * season series, the JV game played beside it (its own page, app/jv/game/[id]), last 5 games, game stats) beside the Details rail (address, off-site links, what
 * the game counts for, Report an error) — plus a text-only OG card so a link pasted into a group
 * text previews the score itself. List rows no longer expand, so every off-site link a row used
 * to offer (Directions, Stream, Tickets, the MaxPreps game) is in Details.
 *
 * `id` is the game's slug (`Game.slug`, src/domain/games/game-slug.ts): `2026-10-06-santa-catalina-at-greenfield`, the
 * date and the two sides as the page words the matchup, with `-2` on the second game of a same-day pair. It
 * is stored with the game, so it is stable across rebuilds, and it follows the game: one moved to another
 * day has the new date in its URL. Every segment the game was published at before is an alias
 * (`Game.aliases`, src/domain/games/game-urls.ts) and is not a page: a slug it had is a 308 from next.config.ts, and its
 * contest id, which was the URL before slugs (`/game/<MaxPreps GUID>`, `/game/sblive-<n>`, …), is a 308 from
 * proxy.ts (src/store/redirects/games.ts, SPEC §8.1). The OG image's params are exactly these params
 * (`gameStaticParams`).
 *
 * No `searchParams` anywhere, so the route stays fully static (DESIGN decision 7), and
 * `dynamicParams = false` means a slug that is not in the snapshot 404s instead of being rendered on
 * demand from a snapshot that does not have it.
 */

export const dynamicParams = false;

export function generateStaticParams(): Array<{ id: string }> {
  return gameStaticParams();
}

export async function generateMetadata({ params }: PageProps<'/game/[id]'>): Promise<Metadata> {
  const { id } = await params;
  const model = buildGameView(id);
  if (!model) return { title: 'Game not found', robots: { index: false, follow: false } };
  const title = gameTitle(model);
  const description = gameDescription(model);
  return {
    // Absolute: the title already names the sport (gameTitle), and the layout's "— NorCal HS Field
    // Hockey" would repeat it and push a matchup's title to ~80 characters; og:site_name and the
    // WebSite markup on / carry the brand.
    title: { absolute: title },
    description,
    alternates: { canonical: model.canonical },
    openGraph: {
      // `openGraph` is REPLACED, not merged, by the nearest segment that defines it
      // (node_modules/next/dist/docs/01-app/03-api-reference/04-functions/generate-metadata.md:1348),
      // so the shared fields are spread in here rather than inherited. `type` is the one override:
      // a single game is an article, not the site.
      ...OG_BASE,
      type: 'article',
      title,
      description,
      url: model.canonical,
    },
  };
}

/** `SCVAL · De Anza` → `SCVAL De Anza`; `City · City Western` → `City Western` (the division already names its league). */
function leagueWords(contextLabel: string): string {
  const [league, division] = contextLabel.split(' · ');
  if (!division) return contextLabel;
  return division.startsWith(league) ? division : `${league} ${division}`;
}

export default async function GamePage({ params }: PageProps<'/game/[id]'>) {
  const { id } = await params;
  const model = buildGameView(id);
  if (!model) notFound();

  const { game, away, home, display } = model;
  // A postseason game's place in its bracket (src/site/shared/brackets/bracket-place.ts): its round in words, what its
  // winner plays next, and the link to its card on /playoffs.
  const place = getBracketPlace(game);
  // The line over the board: the competition, linked to its bracket or its standings, then the round.
  // `CCS Division 1 quarterfinal · 7 v 2` is the bracket's name (the link), the round, and the two seeds, away first,
  // which the board prints after the names.
  const bracketName = place?.link.division ?? null;
  const seedPair = / · (\d+) v (\d+)$/.exec(place?.round ?? '');
  const roundWords = (place?.round ?? '').replace(/ · \d+ v \d+$/, '');
  const competition: { name: string; href: string | null; round: string | null } = place
    ? bracketName && roundWords.startsWith(bracketName)
      ? { name: bracketName, href: place.link.href, round: roundWords.slice(bracketName.length).trim() || null }
      : { name: model.contextLabel, href: place.link.href, round: place.round ? roundWords : null }
    : model.division && model.league
      ? { name: leagueWords(model.contextLabel), href: `/standings/${model.league.id}#${model.division}`, round: null }
      : { name: model.contextLabel, href: null, round: null };
  // "Next round" is a section when a later round exists; a final's "X won CCS Division 1." is a note under the board.
  const nextRound = place?.next && / (plays|goes on to) /.test(place.next) ? place.next : null;
  const wonNote = place?.next && !nextRound ? place.next : null;
  // What the game counts for is said ONCE, in Details (`countsAs.detail`); the notes here are the rest.
  const notes = [
    ...(wonNote ? [wonNote] : []),
    ...model.postseasonNotes.filter((note) => note !== model.countsAs.detail),
    ...(model.scoreNote ? [model.scoreNote] : []),
    ...(model.crossLevelNote ? [model.crossLevelNote] : []),
  ];
  // The short stamp sits with the facts while the score can still change: a game still to play today.
  const fresh = display.kind === 'scheduled' && game.dateKey === localDateKey(BUILD_INSTANT);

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
            away={{ sub: away.sub, seed: seedPair ? Number(seedPair[1]) : null }}
            home={{ sub: home.sub, seed: seedPair ? Number(seedPair[2]) : null }}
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

          {nextRound && place ? (
            <section className="sx-section" aria-labelledby="game-next-kicker">
              <SectionHeader
                kicker="Next round"
                id="game-next-kicker"
                action={{ href: place.link.href, label: /bracket/i.test(place.link.label) ? 'Bracket' : place.link.label }}
              />
              <p className="m-0 text-body text-ink">{nextRound}</p>
            </section>
          ) : null}
          <SeasonSeries model={model} className="sx-section" />
          <VarsityJvGame contestId={game.contestId} dateKey={game.dateKey} className="sx-section" />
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
