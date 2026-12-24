/**
 * A level below varsity as its pages read it: where its games come from, the words and addresses it goes by, and what a
 * game of it counts for. The lists (level-list-view.ts, LevelGameList.tsx, LevelHubParts.tsx, LevelCalendar.tsx) and
 * the game page (level-game-view.ts, pages/LevelGamePage.tsx) are written once over a Level; jv.ts and freshman.ts each
 * fill one in, and what only the JV has stays in files named for it.
 *
 * This module holds types and words, so a page of one level never loads the other's data.
 */

import type { JvSlotTeam } from '../../../domain/levels/jv-teams';
import type { ContestId, LeagueId } from '../../../model/ids';
import type { Game, GameSide } from '../../../model/game';

/**
 * A label as the text nodes JSX makes of it: `How {word} games are shown` is three of them, a plain sentence one.
 * An array where the published pages have several. Whatever hands out a label more than once is a function, because
 * React's payload writes a repeated array as a reference to the first.
 */
export type Words = string | string[];

/** One game of a level's list. */
export interface LevelRow {
  game: Game;
  /** A sentence under the row: "si.com has Santa Clara 0, Monta Vista 4; MaxPreps’ score is shown.", or null. */
  differsNote: string | null;
  /**
   * Show the league / non-league chip: false where the level keeps no table, or cannot tell what the game counts for.
   */
  chips: boolean;
  /** Draw the non-league rule: the game is classified non-league. */
  nonLeague: boolean;
  /**
   * The game is listed from the league's own schedule and no source has it yet (src/domain/levels/jv-official.ts): the
   * row carries LEAGUE_SCHEDULE_TAG.
   */
  fromSchedule: boolean;
  /** The game's own page: `/jv/game/<slug>`, `/freshman/game/<slug>`. */
  href: string;
}

/**
 * The note on a game listed from the league's own schedule, and what a screen reader hears for it. The words say what
 * it is, so no key is needed under the list.
 */
export const LEAGUE_SCHEDULE_TAG = { text: 'League schedule', label: 'Listed from the league schedule; not on MaxPreps yet.' } as const;

/** What a level's games are read with: the functions of its store module (src/store/levels/jv.ts, freshman.ts). */
export interface LevelSource {
  games(): Game[];
  gamesOn(dateKey: string): Game[];
  gameBySlug(slug: string): Game | undefined;
  gameSlugs(): string[];
  slugOf(contestId: ContestId): string | undefined;
  hrefOf(game: Pick<Game, 'contestId'>): string | undefined;
}

/**
 * What a game counts for: the Details rail's label, the sentence under it, and the one the meta description ends with.
 */
export interface CountsAs {
  label: Words;
  detail: string;
  sentence: string;
}

/** What a game's page says that differs from level to level. */
export interface LevelGameRules {
  /** The team outside the registry that plays a school's slot at this level, when the side is one. */
  slotTeam(side: GameSide): JvSlotTeam | undefined;
  /** The league a side plays in, for the page's links. */
  leagueOf(side: GameSide): LeagueId | undefined;
  /** The line over the board: the table the game counts for, else the league's season at this level, else the hub. */
  competition(game: Game, league: LeagueId | undefined): { name: string; href: string };
  countsAs(game: Game): CountsAs;
  /** Sentences a reader must not miss; `crossLevel` is the one about an opponent from another level, or null. */
  notes(game: Game, crossLevel: string | null): string[];
  /**
   * The source's score cannot be this game's and no other source has one, so the page shows none and `notes` says why.
   */
  scoreWithheld(game: Game): boolean;
}

export interface Level {
  /** The team page's section (`/teams/<slug>#jv`) and the stem of every section id. */
  readonly key: 'jv' | 'freshman';
  /** Its hub, and the stem of its other addresses: `/jv`, `/jv/<league>`. */
  readonly path: string;
  /** The level inside a sentence or after a name: 'JV', 'freshman'. */
  readonly word: string;
  /** The same, first in a sentence: 'JV', 'Freshman'. */
  readonly title: string;
  /** In full, for a meta description: 'junior varsity', 'freshman'. */
  readonly long: string;
  /** Where the site explains how the level's games are shown. */
  readonly howShown: { href: string; label(): Words };
  /** After a school's name in the hub's team index, for a screen reader: ' JV games and roster'. */
  indexSuffix(): Words;
  /** The site keeps tables of the level, so a row says what its game counts for (the chips). */
  readonly hasTables: boolean;
  readonly source: LevelSource;
  /** The data file's own Pacific date, never the wall clock; '' when the build has no file. */
  today(): string;
  row(game: Game): LevelRow;
  /**
   * The level's block on a day page (`jv`, `jv-socal`, `freshman`), or null when none can hold a game of the league.
   */
  dayAnchor(league: LeagueId | undefined): string | null;
  readonly gamePage: LevelGameRules;
}

/** `/teams/<slug>#jv`: a school's games at the level. */
export const teamSectionHref = (level: Level, slug: string): string => `/teams/${slug}#${level.key}`;
