import { HAS_NATIONAL_CLUBS } from '../../../catalog/sports/features';
import { NATIONAL_CLUBS_PATH } from '../../../domain/club-rating/national-club-teams';
import AwardsNotice from './AwardsNotice';
import EventNotice from './EventNotice';
import FindYourTeam from './FindYourTeam';
import { ScoreDay } from '../schedule/ScoreDay';
import { getTeamSearchIndex } from '../../../store/season/teams';
import { getToday } from '../../../store/season/snapshot';

/**
 * `/` as the Scores page (DESIGN §33, "Home is Scores"): today's score day view with the home page's own blocks above
 * it. A server module of its own so app/page.tsx can `await import()` it only where `/` is the score view: a static
 * import of the client module FindYourTeam would put its script in `/`'s first load in the volleyball build too, where
 * `/` is the club season's hub and never renders it (10,697 B).
 */
export default function HomeScoreDay() {
  return (
    <ScoreDay
      date={getToday()}
      home
      before={
        <>
          <AwardsNotice />
          <EventNotice event="festival" />
          <EventNotice event="shootingstar" />
          <EventNotice event="nitq" />
          <EventNotice event="winterescape" />
          <FindYourTeam index={getTeamSearchIndex()} clubSearch={HAS_NATIONAL_CLUBS ? NATIONAL_CLUBS_PATH : undefined} />
        </>
      }
    />
  );
}
