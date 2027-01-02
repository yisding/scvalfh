import { monthDay } from '../../../core/dates';
import { plural } from '../../../core/words';
import { DIVISION_LABEL } from '../../../domain/college-rating/divisions';
import type { CollegeRankings, CollegeTeam } from '../../../domain/college-rating/rankings-schema';
import { GOALS } from '../tournaments/rankings/listing';

/**
 * The words of /college-rankings that no press changes (DESIGN §83): the line under the title, a team's
 * record, and how to read the page. Pure, and the server's alone. Every number in them is the data file's.
 */

/** The line under the title: what is counted and until when, then that there is more to come ('' once there is not). */
export function metaLine({ through, complete }: Pick<CollegeRankings, 'through' | 'complete'>): [counted: string, until: string, provisional: string] {
  return ['NCAA field hockey, every division, games through', `${monthDay(through)}.`, complete ? '' : 'The season is not over.'];
}

/** The page's description, for a search engine and a shared link. */
export function collegeDescription({ season, complete, teams }: Pick<CollegeRankings, 'season' | 'complete' | 'teams'>): string {
  const when = complete ? `in ${season}` : `so far in ${season}`;
  return `Where ${teams.length} NCAA field hockey teams stand ${when}, D-I, D-II and D-III on one list, and on a map. This site’s own estimates from game scores. Unofficial.`;
}

/** 'Won 20, lost 2 this season. Elo 2309, 5.1 goals a game better than the average D-I team.' */
export function recordLine({ record: [won, lost, tied], elo, goals, division, views }: Pick<CollegeTeam, 'record' | 'elo' | 'goals' | 'division' | 'views'>, complete: boolean): string {
  const games = won + lost + tied === 0 ? 'No games' : `Won ${won}, lost ${lost}${tied > 0 ? `, tied ${tied}` : ''}`;
  const played = `${games} ${complete ? 'this season' : 'so far'}.`;
  if (!views.overall) return played;
  const by = Math.abs(goals).toFixed(1);
  const than = by === '0.0' ? 'level with' : `${by} goals a game ${goals > 0 ? 'better' : 'worse'} than`;
  return `${played} Elo ${elo}, ${than} the average ${DIVISION_LABEL[division]} team.`;
}

/** "How to read it", a paragraph each. */
export function howToRead({ season, since, crossovers, eloPerGoal, minGames, teams }: CollegeRankings): string[] {
  const unranked = teams.filter((t) => !t.views.overall).length;
  return [
    'These are this site’s own estimates from game scores and who was played, not the NCAA’s rankings or the coaches’ poll.',
    'A rank is a best guess. The bar under each team runs across its likely places. In past seasons, judged by later games, a team’s place was inside its bar about four times in five. Below the first few, neighbors on the list are nearly tied.',
    `Elo puts every team on one scale: 1500 is the average of them all, and ${eloPerGoal} points are one goal a game. ${GOALS} is how many goals a game a team is better or worse than an average team of its own division.`,
    `Teams mostly play within their division, so the places inside one are surer than how the three fit together. That rests on ${crossovers.all} games between divisions since ${since}, ${crossovers.season} of them in ${season}, and on the schools that changed divisions.`,
    `A team is ranked once it has played ${plural(minGames, 'game')} in the season against other NCAA teams.${unranked > 0 ? ` ${unranked === 1 ? 'The one' : `The ${unranked}`} that did not ${unranked === 1 ? 'is' : 'are'} at the end of the list, without a number.` : ''}`,
    'On the map a dot is a college’s town. An empty ring is a team further down the list, or one without a number.',
  ];
}
