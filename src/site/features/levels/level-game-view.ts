/**
 * One game's page at a level below varsity (/jv/game/<slug>, /freshman/game/<slug>): the model its page, metadata and
 * OG card share, worked out once over a Level (level.ts).
 *
 * The game is its own page because a result of either level is shared the way a varsity one is, and it is kept apart
 * from varsity there as everywhere else: the records under the names are the two teams' records over their listed
 * finals of the level, the series is their meetings at the level, and no varsity standing, form or rating is read.
 */

import { getTeamBySlug } from '../../../catalog/teams/teams';
import { SPORT } from '../../../catalog/sports/current';
import { dateWithYear, timeOfDayPT } from '../../../core/dates';
import { crossLevelNote, crossLevelOpponentOf, crossLevelSides, isCrossLevelGame } from '../../../domain/games/cross-level';
import { byDateThenId } from '../../../domain/games/game-order';
import { matchupJoiner } from '../../../domain/games/score';
import type { JvSlotTeam } from '../../../domain/levels/jv-teams';
import type { Game, GameSide, Outcome } from '../../../model/game';
import type { Team } from '../../../model/team';
import { describeGame, type GameDisplay, type SideView } from '../../shared/games/describe-game';
import type { CountsAs, Level } from './level';
import { dayPageHref } from './level-list-view';
import { recordOf } from './list-steps';

export interface LevelGameSide {
  /** The school's full name, or the source's name for a side outside the registry. */
  name: string;
  /** The name for a `<title>` and an OG card: the short name when the full one is over 24 characters. */
  label: string;
  /**
   * `label` with the level after it (`Los Gatos JV`), for the title and the OG card; a cross-level placeholder
   * (src/domain/games/cross-level.ts: "Non-JV team") is not a team of the level and keeps its label alone.
   */
  levelLabel: string;
  team: Team | undefined;
  /** York for Santa Catalina's JV slot (src/domain/levels/jv-teams.ts JV_OUTSIDE_TEAMS). */
  slot: JvSlotTeam | undefined;
  /**
   * `3-1 JV`: the record over the team's listed finals as of this game (after it when it is a final); null for a side
   * not ours.
   */
  sub: string | null;
  outcome: Outcome | null;
  view: SideView;
}

export interface LevelGameModel {
  game: Game;
  param: string;
  canonical: string;
  display: GameDisplay;
  away: LevelGameSide;
  home: LevelGameSide;
  /** The line over the board: the table the game counts for, else the league's season at the level. */
  competition: { name: string; href: string };
  countsAs: CountsAs;
  /** Sentences a reader must not miss: a score another source reports differently, a cross-level opponent. */
  notes: string[];
  /** The caption for the two records: whose and as of when; null when neither side has a list here. */
  recordsCaption: string | null;
  /** Every listed meeting of the two teams this season, oldest first (shown when there are two or more). */
  series: Array<{ game: Game; href: string; isThisGame: boolean }>;
  /** Whose side the series rows read from: the home side's team id. */
  seriesPerspective: { teamId: string } | null;
  /**
   * The score is withheld (LevelGameRules.scoreWithheld): `notes` says why, so the page leaves out the status line's
   * "no source has published the score".
   */
  scoreWithheld: boolean;
  /** The day page's block of the level when the date has varsity games, else the league's calendar at that date. */
  dayHref: string;
  /** Off-site pages for this game: MaxPreps', si.com's, a stream. */
  links: Array<{ href: string; label: string }>;
  /** `Sep 24, 2026 · 4:00 PM PT`, or the date alone when the time is TBA. */
  whenLabel: string;
}

/** The page's params: every listed game's slug at the level; none in a build without it. */
export function levelGameParams(level: Level): Array<{ id: string }> {
  return level.source.gameSlugs().map((id) => ({ id }));
}

/** The model for a slug; undefined for a segment that is no game's of the level. */
export function buildLevelGame(level: Level, param: string): LevelGameModel | undefined {
  const game = level.source.gameBySlug(param);
  if (!game) return undefined;
  const display = describeGame(game);
  const away = sideModel(level, game, game.away, display.away, display);
  const home = sideModel(level, game, game.home, display.home, display);
  const league = level.gamePage.leagueOf(game.home) ?? level.gamePage.leagueOf(game.away);
  return {
    game,
    param: level.source.slugOf(game.contestId) as string,
    canonical: level.source.hrefOf(game) as string,
    display,
    away,
    home,
    competition: level.gamePage.competition(game, league),
    countsAs: level.gamePage.countsAs(game),
    notes: level.gamePage.notes(game, crossLevelNote(game, (crossLevelSides(game)?.which === 'home' ? away : home).name)),
    recordsCaption: recordsCaption(level, [away, home], display),
    series: seriesOf(level, game),
    seriesPerspective: game.home.teamId ? { teamId: game.home.teamId } : null,
    scoreWithheld: level.gamePage.scoreWithheld(game),
    dayHref: dayPageHref(level, game.dateKey, league) ?? (league ? `${level.path}/${league}#d-${game.dateKey}` : level.path),
    links: offSiteLinks(game),
    whenLabel: game.isTimeTba ? dateWithYear(game.dateLocal) : `${dateWithYear(game.dateLocal)} · ${timeOfDayPT(game.dateLocal)}`,
  };
}

const TITLE_NAME_LIMIT = 24;

function sideModel(level: Level, game: Game, side: GameSide, view: SideView, display: GameDisplay): LevelGameSide {
  const team = side.slug ? getTeamBySlug(side.slug) : undefined;
  const slot = level.gamePage.slotTeam(side);
  const name = team ? team.name : side.name;
  const label = team && name.length > TITLE_NAME_LIMIT ? team.shortName : name;
  const tracked = team !== undefined || slot !== undefined;
  const record = tracked && side.teamId ? recordAsOf(level, game, side.teamId) : null;
  return {
    name,
    label,
    levelLabel: crossLevelOpponentOf(side.teamId) ? label : `${label} ${level.word}`,
    team,
    slot,
    sub: tracked ? (record ? `${record} ${level.word}` : `No ${level.word} results yet`) : null,
    outcome: display.kind !== 'final' ? null : view.weight === 'level' ? 'T' : view.weight === 'winner' ? 'W' : 'L',
    view,
  };
}

/**
 * The record a team carried out of (a final) or into (anything else) this game, over its listed finals of the level.
 */
function recordAsOf(level: Level, game: Game, teamId: string): string | null {
  const mine = level.source
    .games()
    .filter((g) => g.home.teamId === teamId || g.away.teamId === teamId)
    .sort(byDateThenId);
  const index = mine.findIndex((g) => g.contestId === game.contestId);
  return recordOf(mine.slice(0, game.status === 'final' ? index + 1 : index), teamId);
}

function recordsCaption(level: Level, sides: readonly LevelGameSide[], display: GameDisplay): string | null {
  const tracked = sides.filter((s) => s.team || s.slot).length;
  if (tracked === 0) return null;
  return `${level.title} ${tracked === 1 ? 'record' : 'records'} over the games listed here, ${display.kind === 'final' ? 'after this game' : 'going in'}`;
}

/** A cross-level placeholder is a different team each time (src/domain/games/cross-level.ts): it has no series. */
function seriesOf(level: Level, game: Game): LevelGameModel['series'] {
  return (isCrossLevelGame(game) ? [game] : level.source.games())
    .filter(
      (g) =>
        (g.home.teamId === game.home.teamId && g.away.teamId === game.away.teamId) ||
        (g.home.teamId === game.away.teamId && g.away.teamId === game.home.teamId),
    )
    .map((g) => ({ game: g, href: level.source.hrefOf(g) as string, isThisGame: g.contestId === game.contestId }));
}

function offSiteLinks(game: Game): LevelGameModel['links'] {
  const links: LevelGameModel['links'] = [];
  if (game.urls.maxpreps) links.push({ href: game.urls.maxpreps, label: game.status === 'final' ? 'MaxPreps box score' : 'MaxPreps game' });
  if (game.urls.sblive) links.push({ href: game.urls.sblive, label: 'si.com game' });
  if (game.urls.nfhsStream) links.push({ href: game.urls.nfhsStream, label: 'NFHS stream' });
  if (game.urls.hudl) links.push({ href: game.urls.hudl, label: 'Hudl TV' });
  return links;
}

/**
 * The `<title>`, as gameTitle words a varsity one with the level after each name:
 * `Los Gatos JV 2, Saratoga JV 1 — field hockey, Sep 15, 2026`, winner first on a decided final;
 * `Carmel JV at Salinas JV field hockey — Oct 2, 2026, 4:00 PM`.
 */
export function levelGameTitle(model: LevelGameModel): string {
  const { display, game, away, home } = model;
  const date = dateWithYear(game.dateLocal);
  if (display.kind === 'final') {
    const [first, second] = home.view.weight === 'winner' ? [home, away] : [away, home];
    const decider = display.deciderTag ? ` (${display.deciderTag})` : '';
    return `${first.levelLabel} ${first.view.glyph}, ${second.levelLabel} ${second.view.glyph}${decider} — ${SPORT.noun}, ${date}`;
  }
  const suffix =
    display.kind === 'scheduled' ? (game.isTimeTba ? 'time TBA' : timeOfDayPT(game.dateLocal)) : display.statusLabel.toLowerCase();
  return `${away.levelLabel} ${matchupJoiner(game)} ${home.levelLabel} ${SPORT.noun} — ${date}, ${suffix}`;
}

/** The meta description: the game's sentence, its competition and what it counts for. */
export function levelGameDescription(level: Level, model: LevelGameModel): string {
  return `${level.title}: ${model.display.sentence} ${model.competition.name}, ${model.whenLabel}. ${model.countsAs.sentence}`;
}
