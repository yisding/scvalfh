/**
 * One level's games below varsity, as its pages ask for them: all of them, a school's, a day's, and the one at an
 * address. The JV (src/store/levels/jv.ts) and the freshman level (src/store/levels/freshman.ts) each make one at load,
 * from the games they list once their own merges have run.
 *
 * A game's page is `<gamePath>/<slug>`: the slug a varsity game of the same facts would have
 * (src/domain/games/game-slug.ts), `-2` on the second game of a same-day pair, by start time then contest id
 * (src/domain/games/game-urls.ts rule 1). A level's file stores no slugs, so there is no history to keep: a game moved
 * to another day is at its new date's URL, and the old one leads there only where src/store/redirects/jv-games.ts says so.
 */

import { SPORT } from '../../catalog/sports/current';
import type { Game } from '../../model/game';
import type { ContestId, TeamSlug } from '../../model/ids';
import { assignGameSlugs } from '../games/game-urls';
import type { JvTeam } from './level-file-schema';
import { levelScoreNote, type LevelScore } from './tied-scores';

export interface LevelGames {
  /** Every game the site lists at the level, oldest first. */
  all(): Game[];
  /** The games a test picks, oldest first. */
  where(test: (game: Game) => boolean): Game[];
  /** A school's games, oldest first. */
  ofTeam(slug: TeamSlug): Game[];
  /** Every game on one date (YYYY-MM-DD), by time. */
  on(dateKey: string): Game[];
  /** A game by its contest id; undefined for one the site does not list. */
  byId(contestId: ContestId): Game | undefined;
  /** The game at a slug; undefined for any other segment. */
  bySlug(slug: string): Game | undefined;
  /** A game's URL segment; undefined only for a contest id that is not a listed game. */
  slugOf(contestId: ContestId): string | undefined;
  /** Every game's slug, in date order: the game pages' params. */
  slugs(): string[];
  /** The one way a game's page is linked; undefined only for a contest that is not listed. */
  hrefOf(game: Pick<Game, 'contestId'>): string | undefined;
  /** One school's entry in the level's file (its sources' status and pages). */
  team(slug: TeamSlug): JvTeam | undefined;
  /** The sentence beside a game whose MaxPreps final was level in a sport with no ties, or null. */
  levelScoreNote(game: Game): string | null;
}

export function levelGames(input: {
  /** The level's listed games as the pages show them, oldest first (src/domain/games/game-order.ts byDateThenId). */
  games: readonly Game[];
  teams: readonly JvTeam[];
  /** The finals withheld for being level (src/domain/levels/tied-scores.ts withholdLevelScores). */
  withheld: ReadonlyMap<ContestId, LevelScore>;
  gamePath: string;
}): LevelGames {
  const { games, withheld, gamePath } = input;
  const slugById: ReadonlyMap<ContestId, string> = assignGameSlugs(games, () => undefined);
  const gameBySlug = new Map<string, Game>(games.map((g) => [slugById.get(g.contestId) as string, g]));
  const teamBySlug = new Map<string, JvTeam>(input.teams.map((t) => [t.slug, t]));
  const where = (test: (game: Game) => boolean): Game[] => games.filter(test);
  return {
    all: () => [...games],
    where,
    ofTeam: (slug) => where((g) => g.home.slug === slug || g.away.slug === slug),
    on: (dateKey) => where((g) => g.dateKey === dateKey),
    byId: (contestId) => games.find((g) => g.contestId === contestId),
    bySlug: (slug) => gameBySlug.get(slug),
    slugOf: (contestId) => slugById.get(contestId),
    slugs: () => games.map((g) => slugById.get(g.contestId) as string),
    hrefOf: (game) => {
      const slug = slugById.get(game.contestId);
      return slug === undefined ? undefined : `${gamePath}/${slug}`;
    },
    team: (slug) => teamBySlug.get(slug),
    levelScoreNote: (game) => {
      const entry = withheld.get(game.contestId);
      return entry ? levelScoreNote(game, entry, SPORT.noun) : null;
    },
  };
}
