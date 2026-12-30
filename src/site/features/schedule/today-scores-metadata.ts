import type { Metadata } from 'next';

import { SPORT_AUDIENCE } from '../../../catalog/sports/current';
import { SEASON_DISPLAY } from '../../../catalog/sports/current-season';
import { TODAY_SCORES_PATH } from '../../../catalog/sports/home';
import { plural } from '../../../core/words';
import { getGames } from '../../../store/season/games';
import { isSeasonOver } from '../../../store/season/phase';
import { OG_BASE, ROOT_OG_IMAGE, coveredLeagueWords } from '../../metadata/site';
import { countGames } from '../../shared/game-list/filter-data';

/** `/schedule`'s metadata: its canonical address is `/` in a build whose home is the Scores page. */
export function todayScoresMetadata(): Metadata {
  const counts = countGames(getGames());
  const list = coveredLeagueWords();
  const finals = plural(counts.final, 'final score');
  const rest = isSeasonOver() ? '. Every game day.' : `, ${counts.upcoming} still to come. Today's scores, and every game day.`;
  const description = `${counts.total} ${SPORT_AUDIENCE} games in ${list} for ${SEASON_DISPLAY}: ${finals}${rest}`;
  return {
    title: 'Schedule & results',
    description,
    alternates: { canonical: TODAY_SCORES_PATH },
    openGraph: {
      ...OG_BASE,
      ...ROOT_OG_IMAGE,
      url: TODAY_SCORES_PATH,
      title: 'Schedule & results — every league',
      description,
    },
  };
}
