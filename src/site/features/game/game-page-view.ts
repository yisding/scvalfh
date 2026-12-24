/**
 * What /game/[id] says around the game's own model (game-view.ts): the line over the scoreboard, the seeds beside the
 * names, the next round, and the notes under the facts.
 */

import type { Metadata } from 'next';

import { localDateKey } from '../../../core/dates';
import { BUILD_INSTANT } from '../../layout/build-instant';
import { OG_BASE } from '../../metadata/site';
import { type BracketPlace, getBracketPlace } from '../../shared/brackets/bracket-place';
import { gameDescription, gameTitle } from './game-sentences';
import { type GameModel, buildGameView } from './game-view';

export interface GamePageView {
  model: GameModel;
  /**
   * The line over the board: the competition, linked to its bracket or its standings, then the round. `CCS Division 1
   * quarterfinal · 7 v 2` is the bracket's name (the link), the round, and the two seeds, which the board prints.
   */
  competition: { name: string; href: string | null; round: string | null };
  /**
   * The two seeds of a seeded bracket's game, which the board prints after the names; null when the round names none.
   */
  seeds: { away: number; home: number } | null;
  /** What the winner plays next, a section of its own when a later round exists; a final's is a note instead. */
  nextRound: { sentence: string; href: string; label: string } | null;
  notes: string[];
  /** The short stamp sits with the facts while the score can still change: a game still to play today. */
  fresh: boolean;
}

/**
 * `SCVAL · De Anza` → `SCVAL De Anza`; `City · City Western` → `City Western` (the division already names its league).
 */
function leagueWords(contextLabel: string): string {
  const [league, division] = contextLabel.split(' · ');
  if (!division) return contextLabel;
  return division.startsWith(league) ? division : `${league} ${division}`;
}

function competitionOf(model: GameModel, place: BracketPlace | null): GamePageView['competition'] {
  if (place) {
    const bracket = place.link.division ?? null;
    const round = (place.round ?? '').replace(/ · \d+ v \d+$/, '');
    return bracket && round.startsWith(bracket)
      ? { name: bracket, href: place.link.href, round: round.slice(bracket.length).trim() || null }
      : { name: model.contextLabel, href: place.link.href, round: place.round ? round : null };
  }
  return model.division && model.league
    ? { name: leagueWords(model.contextLabel), href: `/standings/${model.league.id}#${model.division}`, round: null }
    : { name: model.contextLabel, href: null, round: null };
}

/** The page of the game at a slug, or null when the snapshot has none. */
export function buildGamePageView(id: string): GamePageView | null {
  const model = buildGameView(id);
  if (!model) return null;
  const { game, display } = model;
  // A postseason game's place in its bracket: its round in words, what its winner plays next, and its card on
  // /playoffs.
  const place = getBracketPlace(game);
  const seeds = / · (\d+) v (\d+)$/.exec(place?.round ?? '');
  // A final's `next` says who won ("X won CCS Division 1."): a note under the board, not a next round.
  const playsOn = place?.next && / (plays|goes on to) /.test(place.next);
  return {
    model,
    competition: competitionOf(model, place),
    seeds: seeds ? { away: Number(seeds[1]), home: Number(seeds[2]) } : null,
    nextRound:
      place?.next && playsOn
        ? { sentence: place.next, href: place.link.href, label: /bracket/i.test(place.link.label) ? 'Bracket' : place.link.label }
        : null,
    // What the game counts for is said once, in Details (`countsAs.detail`); the notes here are the rest.
    notes: [
      ...(place?.next && !playsOn ? [place.next] : []),
      ...model.postseasonNotes.filter((note) => note !== model.countsAs.detail),
      ...(model.scoreNote ? [model.scoreNote] : []),
      ...(model.crossLevelNote ? [model.crossLevelNote] : []),
    ],
    fresh: display.kind === 'scheduled' && game.dateKey === localDateKey(BUILD_INSTANT),
  };
}

export function gameMetadata(id: string): Metadata {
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
      // `openGraph` is replaced, not merged, by the nearest segment that defines it (src/site/metadata/site.ts says
      // where Next.js documents that), so the shared fields are spread in here rather than inherited. `type` is the
      // one override: a single game is an article, not the site.
      ...OG_BASE,
      type: 'article',
      title,
      description,
      url: model.canonical,
    },
  };
}
