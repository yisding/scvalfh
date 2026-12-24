import AwardsNotice from './AwardsNotice';
import FestivalNotice from './FestivalNotice';
import FindYourTeam from './FindYourTeam';
import { ScoreDay } from '../schedule/ScoreDay';
import { getTeamSearchIndex } from '../../../store/season/teams';
import { getToday } from '../../../store/season/snapshot';

/**
 * `/` as the Scores page (DESIGN §33, "Home is Scores"): today's score day view with the home page's own blocks above
 * it. A server module of its own so app/page.tsx can `await import()` it only where `/` is the score view: a static
 * import of the client module FindYourTeam put its script in `/`'s first load in the volleyball build too, where `/`
 * is the club season's hub and never renders it (10,697 B, measured 2026-12-06).
 */
export default function HomeScoreDay() {
  return (
    <ScoreDay
      date={getToday()}
      home
      before={
        <>
          <AwardsNotice />
          <FestivalNotice event="festival" />
          <FestivalNotice event="shootingstar" />
          <FestivalNotice event="nitq" />
          <FestivalNotice event="winterescape" />
          <FindYourTeam index={getTeamSearchIndex()} />
        </>
      }
    />
  );
}
