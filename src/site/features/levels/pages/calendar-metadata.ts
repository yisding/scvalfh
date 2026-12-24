/** The metadata of a level's calendar pages, `/jv/<league>` and `/freshman/<league>`: both take the root OG card. */

import type { Metadata } from 'next';

import { getLeague } from '../../../../catalog/leagues/leagues';
import { standaloneName } from '../../../../catalog/leagues/league-names';
import { GENDER_NAME, SPORT } from '../../../../catalog/sports/current';
import { SEASON_DISPLAY } from '../../../../catalog/sports/current-season';
import { plural } from '../../../../core/words';
import type { LeagueId } from '../../../../model/ids';
import { OG_BASE, ROOT_OG_IMAGE } from '../../../metadata/site';
import type { Level } from '../level';
import { buildLevelCalendar } from '../level-list-view';

export function calendarMetadata(level: Level, league: LeagueId): Metadata {
  const view = buildLevelCalendar(level, league);
  const title = `${standaloneName(league)} ${level.word} schedule and scores`;
  const description = `Every ${GENDER_NAME.toLowerCase()} ${level.long} ${SPORT.noun} game of ${getLeague(league).name}, ${SEASON_DISPLAY}, by date: ${plural(view.games, 'game')} listed, ${view.finals} with a final score. Unofficial.`;
  const url = `${level.path}/${league}`;
  return { title, description, alternates: { canonical: url }, openGraph: { ...OG_BASE, ...ROOT_OG_IMAGE, title, description, url } };
}
