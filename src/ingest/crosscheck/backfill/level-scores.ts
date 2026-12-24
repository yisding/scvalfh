/**
 * A level si.com score between two teams of a section that settles a level varsity game (SectionConfig.shootout: the
 * Northern Section's EAL by 1 v 1s, the San Diego Section by a shootout) does not say who won, so rules 3, 4a and 4b
 * never write it; a decisive one is used as for any league. Rule 4c stays with the leagues whose level games stand
 * (`leagueOvertime` 'none').
 */

import type { SectionConfig } from '../../../catalog/leagues/config/shape';
import { getSection, LEAGUES } from '../../../catalog/leagues/leagues';
import { shootoutPhrases } from '../../../catalog/leagues/shootout-phrases';
import { getTeamBySlug } from '../../../catalog/teams/teams';
import { postseasonTag } from '../../../domain/games/classify';
import { isLevelWithWinner, mustHaveWinner } from '../../../domain/postseason/tied-final';
import { excessOver } from '../../../domain/results/other-scores';
import type { Game } from '../../../model/game';
import type { Score } from './types';

type Sides = Pick<Game, 'home' | 'away' | 'contestTypes'>;

/**
 * The section `g`'s two sides are both teams of when it ends a level varsity game with a shootout
 * (SectionConfig.shootout), else null. Keyed on the section
 * as src/ingest/sources/maxpreps/games.ts keys decider 'SO', so a San Diego game between two conferences is covered
 * too, and with the same tournament exception: a row MaxPreps marks contestType 2 on either side, in a section whose rule
 * does not reach tournaments (`shootout.coversTournaments` false: the SDFHOA procedures cover the regular
 * season and the playoffs, not invitational tournaments), is governed by no shootout rule, so normalize
 * records its level final as a tie and rules 3 and 4 here may use a level si.com score for it.
 */
function shootoutSectionOf(g: Sides): SectionConfig | null {
  const h = g.home.slug ? getTeamBySlug(g.home.slug) : undefined;
  const a = g.away.slug ? getTeamBySlug(g.away.slug) : undefined;
  if (!h || !a || h.section !== a.section) return null;
  const section = getSection(h.section);
  if (!section.shootout) return null;
  const isTournamentRow = g.contestTypes.home === 2 || g.contestTypes.away === 2;
  if (isTournamentRow && !section.shootout.coversTournaments) return null;
  return section;
}

/**
 * Who the note names: the section's one covered league when it has just one ('a varsity EAL game',
 * as the note always read), else the section ('a varsity San Diego Section game': its rule covers its three
 * conferences alike). src/site/shared/games/describe-game.ts shootoutGroupName is the same rule for the game page.
 */
function shootoutGroupName(section: SectionConfig): string {
  const leagues = LEAGUES.filter((l) => l.sectionId === section.id);
  return leagues.length === 1 ? leagues[0].shortName : section.name;
}

/** A level si.com score in a shootout section says nothing about who won, so no rule writes it. */
export function isUnusableLevelScore(g: Sides, s: Score): boolean {
  return s.home === s.away && shootoutSectionOf(g) !== null;
}

/**
 * Why a level si.com score is not used, or null when it may be. The words are the section's rule's, whatever its
 * inference: 'a varsity EAL game is decided on 1 v 1s and si.com does not say who won them'; 'a varsity San Diego Section
 * game is decided by a shootout and si.com does not say who won it'. Where the rule does not reach tournaments (the SDFHOA
 * procedures) the note says 'outside a tournament', so it never claims a tournament game cannot end level.
 */
export function levelScoreNote(g: Sides, s: Score): string | null {
  const section = s.home === s.away ? shootoutSectionOf(g) : null;
  if (!section?.shootout) return null;
  const { decidedOn, pronoun } = shootoutPhrases(section.shootout.words);
  const scope = section.shootout.coversTournaments ? '' : ' outside a tournament';
  return `si.com has a level score, but a varsity ${shootoutGroupName(section)} game${scope} is ${decidedOn} and si.com does not say who won ${pronoun}, so it is not used.`;
}

/**
 * MaxPreps' level score with the winner marked, in a game that must have a winner, where si.com's score is that
 * level score with goals added for the marked side (Mission Vista 4, Westview 3 where MaxPreps has 1-1: a 3-2
 * shootout). The flags are then the result, not a contradiction, so rule 4a does not publish si.com's score:
 * MaxPreps' goals in play stand, the cross-check keeps si.com's score on the game (rule 5), and
 * src/domain/results/result.ts reads the tally from it. The postseason tag is not set yet at this step, so it is derived.
 */
export function readsAsSettledLevelScore(g: Game, s: Score): boolean {
  if (g.home.score === null || !isLevelWithWinner(g.home, g.away)) return false;
  if (!mustHaveWinner({ ...g, postseason: g.postseason ?? postseasonTag(g) })) return false;
  return excessOver(g.home.score, s, g.home.result === 'W' ? 'home' : 'away') !== null;
}
