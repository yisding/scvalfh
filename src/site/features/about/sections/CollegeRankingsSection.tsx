import Link from 'next/link';

import { HAS_COLLEGE_RANKINGS } from '../../../../catalog/sports/features';
import { plural } from '../../../../core/words';
import { COLLEGE_RANKINGS_PATH } from '../../../../domain/college-rating/rankings-path';
import { getCollegeRankings } from '../../../../store/college/rankings';
import SectionHeader from '../../../ui/SectionHeader';

/**
 * /about#college-rankings: how /college-rankings' places are worked out (DESIGN §83). The page says how
 * to read a row and links here for the method. Field hockey's alone (HAS_COLLEGE_RANKINGS), as the page is. The constants in
 * the words are the rating's, held to them by tests/site/features/about/college-rankings-section.test.ts.
 */
export function CollegeRankingsSection() {
  const rankings = HAS_COLLEGE_RANKINGS ? getCollegeRankings() : null;
  if (rankings === null) return null;
  const { crossovers, eloPerGoal, games, gaps, homeEdge, minGames, since } = rankings;
  return (
    <section id="college-rankings" className="sx-section">
      <SectionHeader kicker="College rankings" />
      <div className="sx-prose">
        <p>
          <Link href={COLLEGE_RANKINGS_PATH} prefetch={false}>
            College rankings
          </Link>{' '}
          are this site&rsquo;s own estimates of how strong each NCAA field hockey team is, from the scores on the NCAA&rsquo;s
          public scoreboard. They are not the NCAA&rsquo;s rankings or the coaches&rsquo; poll.
        </p>
        <h3>One rating for every team</h3>
        <p>
          All {games.all.toLocaleString('en-US')} games between NCAA teams since the fall of {since} are fitted at once. Each is
          read for its margin, for how strong the other team is and for who was at home: playing at home has been worth about{' '}
          {homeEdge.toFixed(1)} goals. National semifinals and finals count as played at neither team&rsquo;s home, and so do all{' '}
          <span className="whitespace-nowrap">D-I</span> games from November on, when conferences play their tournaments at one
          school&rsquo;s field. A margin over seven goals counts as seven. A game that went to a shootout counts as
          level, though it is a win in the winner&rsquo;s record. Elo is the same rating on the scale the high school ratings
          use, {eloPerGoal} points to a goal, with 1500 the average of them all.
        </p>
        <h3>From season to season</h3>
        <p>
          A team starts a season level with where it ended the last one, and that start counts as much as four games, so by the
          middle of the season its new results outweigh it. In the seasons tried, college teams held their level from one year
          to the next: starting each nearer to its division&rsquo;s average made the forecasts worse. A team that is new starts
          near its division&rsquo;s average, and that counts for little once it has played.
        </p>
        <h3>Between divisions</h3>
        <p>
          Each division has a level of its own, the same in every season, and a team is rated by how far it is above or below it.
          How far apart the levels are comes from the {crossovers.all} games between divisions since {since}, and from the schools
          that moved up a division, which kept their strength. A school that moves down starts as a new team. The average{' '}
          <span className="whitespace-nowrap">D-I</span> team comes out about {plural(Math.round(gaps.d1d2), 'goal')} a game better
          than the average <span className="whitespace-nowrap">D-II</span> team, and that one about {Math.round(gaps.d2d3)} better
          than the average <span className="whitespace-nowrap">D-III</span> team. With so few games between them, this is the least
          sure part of the list.
        </p>
        <h3>How sure a rank is</h3>
        <p>
          The likely places come from working the rankings out a thousand times, each time with every team a little stronger or
          weaker than its rating, by as much as its games leave open. They are the middle 80 percent of the places it came to. In the
          seasons tried, games strayed from the forecasts by just as much as that supposes, and in games between divisions by a
          little more. A team is ranked once it has played {plural(minGames, 'game')} in the season.
        </p>
      </div>
    </section>
  );
}

export default CollegeRankingsSection;
