/** /about#playoffs (src/site/features/about/sections/PostseasonSection.tsx): each league's and section's postseason. */

import type { LeagueId } from '../../../../model/ids';
import type { CcsCalendarEvent, CcsPlayoffs } from '../../../../model/postseason';
import { getTournamentLeagueIds } from '../../../../store/season/leagues';
import { areKeyDatesConfirmed, getCcsCalendar, getCcsField, getPlayoffs } from '../../../../store/season/postseason';
import type { AboutLeagues } from './about-leagues';

export interface AboutPostseason extends Pick<AboutLeagues, 'leagues' | 'sections' | 'unbracketed'> {
  field: ReturnType<typeof getCcsField>;
  /** The leagues that run a league tournament (MCAL). */
  tournamentIds: ReadonlySet<LeagueId>;
  playoffs: CcsPlayoffs;
  ccsCalendar: readonly CcsCalendarEvent[] | undefined;
  keyDatesConfirmed: boolean | undefined;
}

export function buildPostseason({ leagues, sections, unbracketed }: AboutLeagues): AboutPostseason {
  return {
    field: getCcsField(),
    leagues,
    sections,
    tournamentIds: new Set(getTournamentLeagueIds()),
    unbracketed,
    playoffs: getPlayoffs(),
    ccsCalendar: getCcsCalendar(),
    keyDatesConfirmed: areKeyDatesConfirmed(),
  };
}
