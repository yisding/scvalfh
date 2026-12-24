import { HAS_NATIONAL_CLUBS } from '../../../catalog/sports/features';
import { NATIONAL_CLUBS_PATH } from '../../../domain/club-rating/national-club-teams';
import FindYourTeam from './FindYourTeam';
import { getTeamSearchIndex } from '../../../store/season/teams';

/**
 * The first-visit block "Find your team" as `/schedule` carries it while `/` is the club season's home (DESIGN §40).
 * A server module of its own so app/schedule/page.tsx can `await import()` it inside a branch the bundler folds on the
 * literal `process.env.SCVAL_SPORT`: a static import of the client module would put its script in `/schedule`'s first
 * load in every build, where the page never renders it (about 9.5 KB uncompressed in field hockey).
 */
export default function ScheduleFindYourTeam() {
  return <FindYourTeam index={getTeamSearchIndex()} clubSearch={HAS_NATIONAL_CLUBS ? NATIONAL_CLUBS_PATH : undefined} />;
}
