/**
 * What a JV game counts for, in words, from its classification (src/domain/levels/jv-standings.ts rules 0-4), and the
 * JV table or season that goes with it. The table pages say the same in their own way (jv-standings-view.ts).
 *
 * SERVER-ONLY: reads src/store/levels/jv.
 */

import { getLeague, isSingleDivision, leagueOfDivision } from '../../../catalog/leagues/leagues';
import { divisionHeading } from '../../../catalog/leagues/league-names';
import { isCrossLevelGame } from '../../../domain/games/cross-level';
import type { JvClassification } from '../../../domain/levels/jv-standings';
import { jvOutsideTeamByMaxprepsId } from '../../../domain/levels/jv-teams';
import type { Game } from '../../../model/game';
import type { DivisionId, LeagueId } from '../../../model/ids';
import { getJvClassification } from '../../../store/levels/jv';
import { MAIN_LEVEL, SECOND_LEVEL } from '../../words/level-words';

/** `SCVAL De Anza` / `MCAL`: the JV table's name without "JV". */
function divisionWords(division: DivisionId): string {
  const league = leagueOfDivision(division);
  const heading = divisionHeading(division);
  if (!heading) return league.shortName;
  return heading.startsWith(league.shortName) ? heading : `${league.shortName} ${heading}`;
}

/** `/jv#de-anza` (a division's block) or `/jv#mcal` (a single-division league's section). */
export function jvTableHref(division: DivisionId): string {
  const league = leagueOfDivision(division);
  return `/jv#${isSingleDivision(league.id) ? league.id : division}`;
}

/** The line over the scoreboard: the JV table the game counts for, else the league's JV season, else the hub. */
export function jvCompetition(game: Game, league: LeagueId | undefined): { name: string; href: string } {
  const classification = getJvClassification(game.contestId);
  if (classification?.kind === 'league') {
    return { name: `${divisionWords(classification.division)} ${SECOND_LEVEL.short}`, href: jvTableHref(classification.division) };
  }
  return league
    ? { name: `${getLeague(league).shortName} ${SECOND_LEVEL.short}`, href: `/jv/${league}` }
    : { name: SECOND_LEVEL.short, href: '/jv' };
}

/** `JV league game · De Anza` | `Non-league JV game` | `JV game, not counted`, and the sentence that says why. */
export function jvCountsAs(game: Game): { label: string; detail: string } {
  const c = getJvClassification(game.contestId);
  if (!c) return { label: `${SECOND_LEVEL.short} game`, detail: 'Not classified.' };
  switch (c.kind) {
    case 'league': {
      const table = divisionWords(c.division);
      return { label: `${SECOND_LEVEL.short} league game · ${table}`, detail: `Counts in the ${table} ${SECOND_LEVEL.short} table: ${leagueReason(c)}.` };
    }
    case 'non-league':
      return { label: `Non-league ${SECOND_LEVEL.short} game`, detail: `In no ${SECOND_LEVEL.short} table: ${nonLeagueReason(c, game)}` };
    case 'uncounted':
      return {
        label: `${SECOND_LEVEL.short} game, not counted`,
        detail: `Two ${divisionWords(c.division)} teams, but not in the ${SECOND_LEVEL.short} table: ${UNCOUNTED_REASON[c.reason]}.`,
      };
  }
}

type Classified<Kind extends JvClassification['kind']> = Extract<JvClassification, { kind: Kind }>;

function leagueReason(c: Classified<'league'>): string {
  if (c.via === 'varsity-game') return `its ${MAIN_LEVEL.long} game counts for the league table`;
  if (c.via === 'official-fixture') return `it is on the ${leagueOfDivision(c.division).shortName} schedule`;
  return 'a source names it a league game';
}

function nonLeagueReason(c: Classified<'non-league'>, game: Game): string {
  switch (c.reason) {
    case 'varsity-non-league':
      return `its ${MAIN_LEVEL.long} game is non-league.`;
    case 'different-divisions':
      return 'the two schools are in different divisions.';
    case 'off-jv-schedule':
      return `it is not on the league’s own ${SECOND_LEVEL.short} schedule.`;
    case 'outside-registry': {
      if (isCrossLevelGame(game)) return `the opponent is not a ${SECOND_LEVEL.short} team.`;
      const outside = [game.away, game.home].some((s) => s.slug === null && !jvOutsideTeamByMaxprepsId(s.teamId));
      return outside ? 'one side is a school outside the leagues this site covers.' : 'one side plays no league table here.';
    }
  }
}

const UNCOUNTED_REASON: Readonly<Record<Classified<'uncounted'>['reason'], string>> = {
  'no-varsity-counterpart': `no ${MAIN_LEVEL.long} game of the two schools within three days goes with it, so this site cannot tell whether it is a league game`,
  ambiguous: `two ${MAIN_LEVEL.long} games of the two schools are equally near it, so this site cannot tell which one it goes with`,
  'varsity-postseason': `its ${MAIN_LEVEL.long} game is a postseason game`,
};
