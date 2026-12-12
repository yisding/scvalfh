import SectionHeader from '../../ui/SectionHeader';
import { HOME_IS_SCORES } from '../../../lib/home';
import { HAS_CLUB_LEAGUE, HAS_FESTIVAL, IS_FIELD_HOCKEY, SPORT } from '../../../lib/sports/current';
import { RECORD_SLASH_WORDS } from '../../words/score-words';

/**
 * /about#a11y (and `#privacy`): what the site stores, and its accessibility floor. Static. Field hockey's build has
 * a fifth stored thing, the National Hockey Festival teams a reader follows (`scvalfh.festivalTeams`, DESIGN §35);
 * the other builds have no festival pages, so nothing there ever writes it. The volleyball build has a fifth too, the
 * club teams a reader follows (`scvalfh.clubTeams`, DESIGN §41.8): a team page's Follow control writes it, and the
 * "Your teams" page removes the entries of teams with no page there. components/prefs/local-store.ts lists the keys. Where the league choice is seen follows the home switch (lib/home.ts): the home page where it is Scores, the
 * scores pages while `/` is the club season's home.
 */
export function PrivacySection() {
  return (
    <section id="a11y" className="sx-section">
      <span id="privacy" className="block" />
      <SectionHeader kicker="Privacy &amp; accessibility" />
      <div className="sx-prose">
        <p>
          This site stores exactly {HAS_FESTIVAL ? 'six' : HAS_CLUB_LEAGUE ? 'five' : 'four'} things, all only in your browser: a theme choice, a
          pinned team, the league you chose to see on{' '}
          {HOME_IS_SCORES ? 'the home page' : 'the scores pages'}, {HAS_FESTIVAL || HAS_CLUB_LEAGUE ? '' : 'and '}the region you chose
          (Northern or Southern California{IS_FIELD_HOCKEY ? '' : `; this ${SPORT.noun} site covers Northern California only`})
          {HAS_FESTIVAL
            ? ', the National Hockey Festival teams you follow, and the Shooting Star Thanksgiving teams you follow'
            : HAS_CLUB_LEAGUE
              ? ', and the club teams you follow (opening “Your teams” removes any that no longer have a page here)'
              : ''}. None of it is ever sent anywhere
          &mdash; there are no accounts, no analytics, no tracking cookies and no requests to other sites from any page. School
          colors come from MaxPreps&rsquo; data, never an image copied from another site, and the
          fonts ship with the site.
        </p>
        <p>
          {`Accessibility is a floor, not an aspiration: every ${RECORD_SLASH_WORDS} is a letter and a written word, never color alone; every score and result has a full sentence for screen readers; the site’s own text and background colors meet the WCAG AA contrast standard, and a change to them that would fall below it is caught before it is published. Team badges are the exception: they use school colors from MaxPreps, with the letters in whichever of black or white stands out more, and are not part of that check.`}
        </p>
      </div>
    </section>
  );
}

export default PrivacySection;
