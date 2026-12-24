/**
 * The San Diego Section's playoffs in words: its round calendar as rows and the sentence that says where its bracket
 * is. Read by SectionPlayoffs.tsx. Neither ever names a seed or projects a place: the Section places teams, not a
 * league table.
 */

import type { SectionPlayoffsConfig } from '../../../catalog/leagues/config/shape';
import { SPORT } from '../../../catalog/sports/current';
import { leagueClockPT, shortDate } from '../../../core/dates';
import type { KeyDateRow } from './key-dates-view';

/**
 * The Section's round calendar as DateList rows: a round's label, its league clock time where published (the
 * finals) and its site as the detail (La Jolla High School). Rounds and finals are set in ink (`isRound`), the
 * play-in row is not. No row names a host: the Section's bulletin is unreadable and a seed word is banned here.
 */
export function sectionRoundRows(ps: SectionPlayoffsConfig): KeyDateRow[] {
  return ps.rounds.map((r) => ({
    key: `league:${r.id}`,
    dateKey: r.date,
    dateLabel: shortDate(r.date),
    time: r.time ? leagueClockPT(r.time) : null,
    leagueShort: null,
    label: r.label,
    detail: r.site ?? '',
    isRound: /^(First round|Quarterfinals|Semifinals|Final)\b/.test(r.label),
  }));
}

/**
 * The San Diego block's bracket sentence, true on every day. Before the seeding meeting: when the Section places teams
 * and where it posts (never the word "seeds": scripts/checks' SEED_CLAIM bans a seed word on a San Diego card). From
 * the meeting on: that it posts its brackets on its field hockey page, or, with the sheet's URL in config, that they
 * are published; and always that this site draws none and projects no places. `drawn` (the owner has transcribed the
 * brackets into data/field-hockey/sds-brackets-2026.json, so the page draws them under `#sds-bracket`): the brackets
 * above are the Section's, with MaxPreps' results.
 */
export function sectionBracketSentence(ps: SectionPlayoffsConfig, seedingDate: string | null, today: string, drawn = false): string {
  const seeding = seedingDate ? shortDate(seedingDate) : null;
  if (drawn) return 'The Section has published its brackets; the brackets above are the Section’s, with results as MaxPreps posts them.';
  if (ps.bracketSheetUrl) return 'The Section has published its brackets; this site draws no bracket and projects no places.';
  if (seedingDate && today < seedingDate) {
    return `The Section places teams at its ${seeding} seeding meeting and posts its brackets on its ${SPORT.noun} page afterwards; this site draws no bracket and projects no places.`;
  }
  // The day after the meeting it has happened (its hour is in no config field, so the day itself keeps the sentence
  // above).
  if (seedingDate && today > seedingDate) {
    return `The Section placed teams at its ${seeding} seeding meeting and posts its brackets on its ${SPORT.noun} page; this site draws no bracket and projects no places. Its playoff games appear on team pages and schedules as MaxPreps lists them.`;
  }
  return `The Section posts its brackets on its ${SPORT.noun} page${seeding ? ` after its ${seeding} seeding meeting` : ''}; this site draws no bracket and projects no places. Its playoff games appear on team pages and schedules as MaxPreps lists them.`;
}
