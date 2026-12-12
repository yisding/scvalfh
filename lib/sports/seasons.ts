/**
 * Every sport's season, and the names computed from it.
 *
 * A season's years are written once per sport, as `year` in the sport's season object ('26-27'). Whatever is named
 * after the season is computed from that here, so that changing the object is what rolls the name: the pipeline's
 * league schedule files (`officialSchedulePath`), the bracket files the pages import (`seasonFileNames`), and the
 * calendar year a parser adds to a date printed without one (`seasonStartYear`). A file a page imports is still a
 * static import with its name spelled out, because a bundler needs the literal: tests/season-names.test.ts fails
 * when one of those is not the name computed here, and README "Rolling a build to a new season" is the procedure.
 * The NCVA event files (lib/ncva/) are the exception: they are read at build time by their computed name, never
 * imported (lib/ncva/ncva.ts says why), so their names are used as computed here.
 *
 * An import-free leaf apart from the sport definitions and the NCVA event registry (itself import-free).
 */

import { NCVA_EVENTS, ncvaFileName } from '../ncva/events';
import { BASKETBALL_BOYS_SEASON } from './basketball';
import type { SportId } from './current';
import { FIELD_HOCKEY_GIRLS_SEASON } from './field-hockey';
import type { SportSeason } from './shape';
import { SOCCER_GIRLS_SEASON } from './soccer';
import { VAL_SOCCER_GIRLS_SEASON } from './val-soccer';
import { VOLLEYBALL_GIRLS_SEASON } from './volleyball';

export const SPORT_SEASONS: Readonly<Record<SportId, SportSeason>> = {
  'field-hockey': FIELD_HOCKEY_GIRLS_SEASON,
  soccer: SOCCER_GIRLS_SEASON,
  basketball: BASKETBALL_BOYS_SEASON,
  volleyball: VOLLEYBALL_GIRLS_SEASON,
  'val-soccer': VAL_SOCCER_GIRLS_SEASON,
};

/** 2026 for '26-27': the calendar year the season's school year starts in. A winter season's later games are the year after. */
export function seasonStartYear(sport: SportId): number {
  const { year } = SPORT_SEASONS[sport];
  const m = /^(\d{2})-(\d{2})$/.exec(year);
  if (!m || (Number(m[1]) + 1) % 100 !== Number(m[2])) {
    throw new Error(`lib/sports/seasons.ts: ${sport}'s season year "${year}" is not two consecutive years as 'yy-yy'`);
  }
  return 2000 + Number(m[1]);
}

/** '2026-27': the season's school year, as the leagues' documents name it. */
export function seasonSpan(sport: SportId): string {
  return `${seasonStartYear(sport)}-${SPORT_SEASONS[sport].year.slice(3)}`;
}

/** '2025-26': the finished season the sport's archive holds (lib/history/history.ts), a school year before this one. */
export function archiveSeason(sport: SportId): string {
  const { archive } = SPORT_SEASONS[sport];
  const m = /^(\d{4})-(\d{2})$/.exec(archive);
  if (!m || (Number(m[1]) + 1) % 100 !== Number(m[2]) || Number(m[1]) >= seasonStartYear(sport)) {
    throw new Error(`lib/sports/seasons.ts: ${sport}'s archive "${archive}" is not a school year before ${seasonSpan(sport)}`);
  }
  return archive;
}

/**
 * 'data/soccer/official/scval-2026.json': a league's transcribed schedule for the season, repo-relative. The league
 * configs name their bundled file with this and the scripts that write the files write to it, so the two cannot
 * name different seasons.
 */
export function officialSchedulePath(sport: SportId, league: string): string {
  return `data/${sport}/official/${league}-${seasonStartYear(sport)}.json`;
}

/**
 * The season-named files in data/<sport>/ that the pages read: the section bracket files (lib/postseason/) are
 * the season's own, and the archive's two (lib/history/history.ts) are the archived season's; those four are
 * imported. `ncvaEvents` are the volleyball build's NCVA event files (lib/ncva/events.ts), each
 * `ncva-<key>-<season>.json` for its entry's season (`seasonSpan` for `current`, `archiveSeason` for `archive`),
 * read at build time by lib/ncva/ncva.ts and never imported; [] in every other build.
 */
export function seasonFileNames(sport: SportId): {
  readonly ccsBracket: string;
  readonly sdsBrackets: string;
  readonly history: string;
  readonly historyBrackets: string;
  readonly ncvaEvents: readonly string[];
} {
  const year = seasonStartYear(sport);
  const archive = archiveSeason(sport);
  return {
    ccsBracket: `ccs-bracket-${year}.json`,
    sdsBrackets: `sds-brackets-${year}.json`,
    history: `history-${archive}.json`,
    historyBrackets: `history-brackets-${archive}.json`,
    ncvaEvents:
      sport === 'volleyball'
        ? NCVA_EVENTS.map((e) => ncvaFileName(e.key, e.season === 'current' ? seasonSpan(sport) : archive))
        : [],
  };
}
