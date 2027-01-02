import { monthDay } from '../../../core/dates';
import { plural } from '../../../core/words';
import { DIVISION_LABEL } from '../../../domain/college-rating/divisions';
import type { CollegeRankings, CollegeTeam } from '../../../domain/college-rating/rankings-schema';
import { GOALS } from '../tournaments/rankings/listing';
import { eloText } from './college-view';

/**
 * The words of /college-rankings that no press changes (DESIGN §83): the line under the title, a team's
 * record, and how to read the page. Pure, and the server's alone. Every number in them is the data file's.
 */

/** The page's title outside it, in a browser's tab and on a shared link, where nothing else says the sport and the year. */
export const collegeTitle = ({ season }: Pick<CollegeRankings, 'season'>): string => `College field hockey rankings ${season}`;

/** The line under the title: which games, until when, and whose ratings they are. */
export function metaLine({ season, through, complete }: Pick<CollegeRankings, 'season' | 'through' | 'complete'>): [counted: string, until: string, whose: string] {
  return [`The ${season} season${complete ? '' : ' so far'}, through`, `${monthDay(through)}.`, 'This site’s own ratings, not the NCAA’s or the coaches’.'];
}

/** The page's description, for a search engine and a shared link. */
export function collegeDescription({ season, complete, teams }: Pick<CollegeRankings, 'season' | 'complete' | 'teams'>): string {
  const when = complete ? `in ${season}` : `so far in ${season}`;
  return `Where ${teams.length} NCAA field hockey teams stand ${when}, D-I, D-II and D-III on one list, and on a map. This site’s own estimates from game scores. Unofficial.`;
}

/** 'Won 20, lost 2 in 2026. Elo 2309, 5.1 goals a game better than the average D-I team.' */
export function recordLine({ record: [won, lost, tied], elo, goals, division, views }: Pick<CollegeTeam, 'record' | 'elo' | 'goals' | 'division' | 'views'>, { season, complete }: Pick<CollegeRankings, 'season' | 'complete'>): string {
  const games = won + lost + tied === 0 ? 'No games' : `Won ${won}, lost ${lost}${tied > 0 ? `, tied ${tied}` : ''}`;
  const played = `${games} ${complete ? '' : 'so far '}in ${season}.`;
  if (!views.overall) return played;
  const by = Math.abs(goals).toFixed(1);
  const than = by === '0.0' ? 'level with' : `${by} goals a game ${goals > 0 ? 'better' : 'worse'} than`;
  return `${played} Elo ${eloText(elo)}, ${than} the average ${DIVISION_LABEL[division]} team.`;
}

/** "How to read it", a paragraph each. */
export function howToRead({ season, since, crossovers, eloPerGoal, minGames, teams }: CollegeRankings): string[] {
  const unranked = teams.filter((t) => !t.views.overall).length;
  return [
    'These are this site’s own estimates, not the NCAA’s rankings or the coaches’ poll. They count how much each game was won or lost by, against whom and where, not the record alone: a close loss to a strong team costs little. Where a team ended last season counts too, as much as four games. The scores are from the NCAA’s public scoreboard.',
    'A rank is a best guess. The bar under each team runs across its likely places: there are about four chances in five that it belongs within them. Below the first few, neighbors on the list are nearly tied.',
    `Elo puts every team on one scale: 1500 is the average of them all, ${eloPerGoal} points are one goal a game, and a few teams are below zero. ${GOALS} is how many goals a game a team is better or worse than an average team of its own division.`,
    `Teams mostly play within their division, so the places inside one are surer than how the three fit together. That rests on ${crossovers.all} games between divisions since ${since}, ${crossovers.season} of them in ${season}, and on the schools that moved up a division.`,
    `A team is ranked once it has played ${plural(minGames, 'game')} in the season against other NCAA teams.${unranked > 0 ? ` ${unranked === 1 ? 'The one' : `The ${unranked}`} that did not ${unranked === 1 ? 'is' : 'are'} at the end of the list, without a number.` : ''}`,
    'On the map a dot is a college’s town. An empty ring is a team further down the list, or one without a number.',
  ];
}
