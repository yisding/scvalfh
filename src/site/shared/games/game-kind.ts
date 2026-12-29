/**
 * What kind of game a row is: a league game, a postseason game or neither (DESIGN §5.4, §31.7), and the words for it:
 * the league and postseason chips, and the noun of a result sentence.
 */

import { findDivision, findLeague, getSection, leagueOfDivision } from '../../../catalog/leagues/leagues';
import { divisionHeading } from '../../../catalog/leagues/league-names';
import { getTeamBySlug } from '../../../catalog/teams/teams';
import type { Game, PostseasonTag } from '../../../model/game';
import type { LeagueId, TeamSlug } from '../../../model/ids';
import { pairingRoundOf } from '../../../store/season/postseason-round-label';

/** The word after the league's short name in a postseason chip; `ccs` is the section's own chip. */
const POSTSEASON_WORD: Readonly<Record<PostseasonTag['kind'], string | null>> = {
  'scval-crossover': 'crossover',
  'bval-play-in': 'play-in',
  'mcal-tournament': 'tournament',
  // The fallback word; an unbracketed league's tag names its event instead (postseasonTagOf).
  'league-postseason': 'postseason',
  // Never prefixed by a league: the San Diego Section's playoffs are one tournament across its three
  // conferences, so the chip is the event's own name ('San Diego Section playoffs', postseasonTagOf).
  'section-playoffs': 'playoffs',
  // Never prefixed by a league either: the event has its own name (SectionConfig.outsideTournament.name,
  // 'Tournament of Champions'), found from the sides' section (postseasonTagOf).
  'outside-tournament': null,
  ccs: null,
  other: null,
};

/** The outside tournament of a registry side's section ('Tournament of Champions'), or null. */
function outsideTournamentName(game: Partial<Pick<Game, 'home' | 'away'>>): string | null {
  for (const side of [game.home, game.away]) {
    const team = side?.slug ? getTeamBySlug(side.slug) : undefined;
    const event = team ? getSection(team.section).outsideTournament : null;
    if (event) return event.name;
  }
  return null;
}

/**
 * ` · SCVAL` after a side from a league other than the list's own (`scopeLeague`); '' otherwise,
 * and '' for a side outside the registry or a list with no league of its own.
 */
export function otherLeagueSuffix(slug: TeamSlug | null, scopeLeague: LeagueId | null | undefined): string {
  if (!scopeLeague || !slug) return '';
  const team = getTeamBySlug(slug);
  if (!team || team.league === scopeLeague) return '';
  const league = findLeague(team.league);
  return league ? ` · ${league.shortName}` : '';
}

/** The league chip of a counted game (`countsFor` → its league's short name). */
export function leagueTagOf(game: Pick<Game, 'countsFor'>): string | null {
  if (game.countsFor === null) return null;
  const division = findDivision(game.countsFor);
  return division ? (findLeague(division.leagueId)?.shortName ?? null) : null;
}

/**
 * The section-playoffs league of a tag or, when the tag names no league (a San Diego playoff game between two
 * conferences: src/domain/games/classify.ts sets leagueId null), of a registry side; null when neither has one.
 */
function sectionPlayoffsName(
  tag: PostseasonTag,
  game: Partial<Pick<Game, 'home' | 'away'>>,
): string | null {
  const leagueIds = [
    tag.leagueId,
    ...[game.home, game.away].map((side) => (side?.slug ? (getTeamBySlug(side.slug)?.league ?? null) : null)),
  ];
  for (const id of leagueIds) {
    const league = id ? findLeague(id) : undefined;
    if (league?.postseason.kind === 'section-playoffs') return league.postseason.name;
  }
  return null;
}

/**
 * An unbracketed league's postseason with the league in front, 'EAL Super Regional', unless the event's own name opens
 * with it: 'AAA/CIF San Francisco City Section playoffs'. The chip and the game page both call it.
 */
export function unbracketedEventName(leagueShort: string, event: string): string {
  return event.startsWith(leagueShort) ? event : `${leagueShort} ${event}`;
}

/**
 * `SCVAL crossover` (`SCVAL play-in` for the game the pairings call the play-in), `BVAL play-in`, `MCAL tournament`,
 * `EAL Super Regional`, `San Diego Section playoffs`, `CCS`; null for no or an unnamed postseason. Pass the sides too
 * (a whole Game does): a San Diego playoff game between two conferences carries no league on its tag, and its sides
 * name the event.
 */
export function postseasonTagOf(
  game: Pick<Game, 'postseason'> & Partial<Pick<Game, 'home' | 'away' | 'contestId' | 'bracket'>>,
): string | null {
  const tag = game.postseason;
  if (!tag) return null;
  if (tag.kind === 'ccs') return 'CCS';
  if (tag.kind === 'section-playoffs') return sectionPlayoffsName(tag, game);
  if (tag.kind === 'outside-tournament') return outsideTournamentName(game);
  // A bracket game of the state championships (src/domain/games/classify.ts rule 1d): MaxPreps' tournament name says
  // so.
  if (tag.kind === 'other' && /\bCIF State\b/i.test(game.bracket?.tournament ?? '')) return 'CIF State';
  // A CCS league's crossover-day game is a crossover or the play-in; the pairings say which ('SCVAL play-in').
  if (game.contestId !== undefined) {
    const pairing = pairingRoundOf({ contestId: game.contestId, postseason: tag });
    if (pairing) return pairing.label;
  }
  const word = POSTSEASON_WORD[tag.kind];
  if (!word) return null;
  // Every league kind carries its league (src/domain/games/classify.ts postseasonTag); only 'ccs', 'other' and
  // 'section-playoffs' may not.
  if (tag.leagueId === null) return null;
  const league = findLeague(tag.leagueId);
  if (!league) return null;
  // An unbracketed league's postseason has a name of its own.
  if (tag.kind === 'league-postseason' && league.postseason.kind === 'unbracketed-tournament') {
    return unbracketedEventName(league.shortName, league.postseason.name);
  }
  return `${league.shortName} ${word}`;
}

/** The three kinds of game the site tells apart. */
export type GameKind = 'league' | 'postseason' | 'non-league';

/**
 * What kind of game this is: `league` when it counts for a division table
 * (`countsFor`), else `postseason` when it carries a postseason tag, else `non-league`. The one
 * definition of the split; `isNonLeague` below and every count of league, postseason and
 * non-league games read it.
 */
export function gameKind(game: Pick<Game, 'countsFor' | 'postseason'>): GameKind {
  if (game.countsFor !== null) return 'league';
  return game.postseason !== null ? 'postseason' : 'non-league';
}

const GAME_KIND_LABEL: Readonly<Record<GameKind, 'League' | 'Postseason' | 'Non-league'>> = {
  league: 'League',
  postseason: 'Postseason',
  'non-league': 'Non-league',
};

/**
 * The one word for what kind of game this is: `League` for a counted game, `Postseason` for a tagged one, `Non-league`
 * otherwise.
 */
export function gameKindLabel(game: Pick<Game, 'countsFor' | 'postseason'>): 'League' | 'Postseason' | 'Non-league' {
  return GAME_KIND_LABEL[gameKind(game)];
}

/**
 * What the game was, as the noun of the result sentence: `De Anza Division league game`, `MCAL
 * league game`, `CCS playoff game`, `MCAL tournament game`, `non-league game`. `postseasonLabel` is
 * the postseason's own name (`postseasonTagOf` by default; the game page passes its round label,
 * `MCAL semifinal`). A postseason game is named as one even when it also counts for a table. A label that ends in
 * "game" already (`EAL Super Regional third-place game`) is the noun.
 */
export function gameContextNoun(game: Game, postseasonLabel: string | null = postseasonTagOf(game)): string {
  if (game.postseason) {
    const label = postseasonLabel ?? 'postseason';
    if (label === 'CCS') return 'CCS playoff game';
    return label.endsWith(' game') ? label : `${label} game`;
  }
  if (game.countsFor !== null) {
    const heading = divisionHeading(game.countsFor);
    const league = leagueOfDivision(game.countsFor);
    if (heading === null) return `${league.shortName} league game`;
    // The San Diego conferences' divisions are named as they are ('City Western'), never '… Division'.
    return league.postseason.kind === 'section-playoffs' ? `${heading} league game` : `${heading} Division league game`;
  }
  return 'non-league game';
}
