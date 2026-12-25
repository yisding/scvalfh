import Link from 'next/link';

import { HAS_CLUB_RANKINGS } from '../../../../catalog/sports/features';
import { plural } from '../../../../core/words';
import { RANKINGS_PATH } from '../../../../domain/club-rating/rankings-path';
import { getClubRankings } from '../../../../store/tournaments/club-rankings';
import SectionHeader from '../../../ui/SectionHeader';

/**
 * /about#club-rankings: how /rankings' places are worked out (DESIGN §78). The page says how to read a row and links here for
 * the method. Field hockey's alone (HAS_CLUB_RANKINGS), as the page is. The constants in the words (five goals, two age
 * groups, a thousand times) are the rating's, held to them by tests/site/features/about/club-rankings-section.test.ts.
 */
export function ClubRankingsSection() {
  const rankings = HAS_CLUB_RANKINGS ? getClubRankings() : null;
  if (rankings === null) return null;
  return (
    <section id="club-rankings" className="sx-section">
      <SectionHeader kicker="Club rankings" />
      <div className="sx-prose">
        <p>
          <Link href={RANKINGS_PATH} prefetch={false}>
            Club rankings
          </Link>{' '}
          are this site&rsquo;s own estimates of how strong each girls&rsquo; field hockey club is, from the scores of club tournaments
          around the country. They are not USA Field Hockey&rsquo;s rankings.
        </p>
        <h3>At one age group</h3>
        <p>
          Each game at U-14, U-16 and U-19 this site has a score for is read for its margin and for how strong the other team is, so
          a close loss to a strong club can count for more than a big win over a weak one. A margin over five goals counts as five,
          and a game settled in a shoot-out counts as a draw. A club starts a season from last season&rsquo;s level at the age
          groups its players come from, and its new results take over from there. Its goals are how many goals a game its best team
          is expected to be better or worse than an average team of the age group. A club is ranked once it has played{' '}
          {plural(rankings.minGames, 'game')} at the age group this season. Canadian clubs are ranked on their games at tournaments in
          the United States alone, and clubs from farther away are not ranked.
        </p>
        <h3>Overall</h3>
        <p>
          An overall place is an average over the age groups. At each one, a club&rsquo;s goals are compared with those of the clubs
          ranked at all of them: how far it is above or below their average, against how far apart those clubs are. That keeps an age
          group whose clubs are further apart from counting for more than the others. A club needs a rank at two age groups, since one
          alone says little of the others, and a game outdoors this season or last, since clubs seen only indoors have done worse
          outdoors than their indoor scores said they would. An age group it has no rank at is left out, not guessed. HS ages is worked
          out the same way from U-16 and U-19, and a club needs both.
        </p>
        <h3>How sure a rank is</h3>
        <p>
          The likely places come from working the rankings out a thousand times, each time with every club a little stronger or weaker
          than its rating, by as much as its games leave open. They are the middle 80 percent of the places it came to. In 2024–25 and
          2025–26 that range, as it stood before the championships, held a club&rsquo;s place, as the whole season&rsquo;s games later told
          it, about four times in five. A range is about today: it does not say where a club will finish. Until a championship has
          been played in a season its rankings are provisional: the teams clubs send to one have not been seen yet.
        </p>
        <h3>Where a club is</h3>
        <p>
          A club&rsquo;s spot on the map is the town, or the area, named by its own site, USA Field Hockey, MAX Field Hockey&rsquo;s club
          directory or another public page; a few are towns this site was told. It stands for the town, not a field. The state outlines
          are from the U.S. Census Bureau, and those of Canada&rsquo;s provinces from Natural Earth. The map places Canadian towns by
          Natural Resources Canada&rsquo;s list of names, and contains information licensed under the{' '}
          <a href="https://open.canada.ca/en/open-government-licence-canada">Open Government Licence – Canada</a>. A wrong town can be
          reported like a wrong score, under{' '}
          <a href="#contact">Corrections &amp; contact</a>.
        </p>
      </div>
    </section>
  );
}

export default ClubRankingsSection;
