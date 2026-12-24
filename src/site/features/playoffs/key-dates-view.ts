/**
 * The key dates of /playoffs as rows: every CCS date, each CCS league's own postseason date among them, and the words
 * that say where a round is played. Read by KeyDates.tsx; DateList.tsx draws the rows, the San Diego Section's
 * calendar's too.
 *
 * Who hosts comes from config (`CcsConfig.highSeedHostsThrough`), so the list and the sentence under it cannot
 * disagree. Pure: held by tests/site/features/playoffs/key-dates-view.test.ts.
 */

import { CCS, requireCcs } from '../../../catalog/leagues/config/sections';
import type { CcsConfig } from '../../../catalog/leagues/config/shape';
import { SPORT } from '../../../catalog/sports/current';
import { leagueClockPT, shortDate, timeOfDayPT } from '../../../core/dates';
import { listWords } from '../../../core/words';
import type { CcsKeyDates } from '../../../model/postseason';
import { capitalized } from '../../words/capitalized';

function dateOnly(value: string): string {
  return value.slice(0, 10);
}

export type KeyDateKey =
  | 'entries'
  | 'seeding'
  | 'first-round'
  | 'second-round'
  | 'quarterfinals'
  | 'semifinals'
  | 'finals'
  | 'evaluation'
  | 'end-of-league-season'
  | `league:${string}`;

export interface KeyDateRow {
  key: KeyDateKey;
  /** 'YYYY-MM-DD' — the `<time datetime>` value. */
  dateKey: string;
  /** 'Sat Nov 7' */
  dateLabel: string;
  /** '1:00 PM PT', or null for an all-day date. */
  time: string | null;
  /** The league a date belongs to ('SCVAL', 'BVAL'); null for a CCS date. */
  leagueShort: string | null;
  label: string;
  detail: string;
  /** One of the three tournament rounds (set in ink and semibold). */
  isRound: boolean;
}

/** One league-owned date on the CCS calendar (a crossover, a play-in), from config pairings. */
export interface LeagueKeyDate {
  /** Stable key part, e.g. the league id. */
  id: string;
  /** 'SCVAL' */
  leagueShort: string;
  /** YYYY-MM-DD */
  date: string;
  /** League clock 'HH:MM' or null. */
  time: string | null;
  label: string;
  detail: string;
}

type CcsRound = 'quarterfinals' | 'semifinals' | 'finals';

const CCS_ROUNDS: readonly CcsRound[] = ['quarterfinals', 'semifinals', 'finals'];

/** Where a CCS round is played, from config: the higher seed's field through `highSeedHostsThrough`, neutral after. */
export function ccsRoundSite(round: CcsRound, hostsThrough: CcsConfig['highSeedHostsThrough'] = requireCcs().highSeedHostsThrough): 'home' | 'neutral' | null {
  // null: the config does not say who hosts (soccer: the CCS bylaws are unread).
  if (hostsThrough === null) return null;
  return CCS_ROUNDS.indexOf(round) <= CCS_ROUNDS.indexOf(hostsThrough) ? 'home' : 'neutral';
}

/** A round's detail, led by the later divisions' day where some play it later (soccer: CcsConfig.laterDivisions). */
function laterDays(last: string | undefined, detail: string): string {
  return last === undefined || requireCcs().laterDivisions === null ? detail : `${requireCcs().laterDivisions} play it ${shortDate(last)}. ${detail}`;
}

/**
 * The round's detail line: who hosts, with the calendar's own words, and for a neutral round that each game's
 * site appears once MaxPreps lists it (the calendar names no venue).
 */
function roundSiteDetail(round: CcsRound, hostsThrough: CcsConfig['highSeedHostsThrough']): string {
  const site = ccsRoundSite(round, hostsThrough);
  if (site === null) return 'CCS sets the site; each game’s site appears here once MaxPreps lists it.';
  if (site === 'home') return 'At the higher seed’s field (CCS calendar: “at Home Sites”).';
  return round === 'finals'
    ? 'At a neutral site set by CCS (CCS calendar: “at Neutral Site”); the site appears here once MaxPreps lists the game.'
    : 'At neutral sites set by CCS (CCS calendar: “at Neutral Sites”); each game’s site appears here once MaxPreps lists it.';
}

/**
 * The key-dates footer's first sentence, from config: 'Quarterfinals are at the higher seed’s field; the semifinals
 * and the final are at neutral sites set by CCS (the CIF-CCS field hockey calendar).' In 2025 the semifinals were in
 * fact at the higher seed's field, so the sentence says what the calendar says and no more.
 */
export function ccsHostingSentence(hostsThrough: CcsConfig['highSeedHostsThrough'] = requireCcs().highSeedHostsThrough): string {
  const home = CCS_ROUNDS.filter((r) => ccsRoundSite(r, hostsThrough) === 'home');
  const neutral = CCS_ROUNDS.filter((r) => ccsRoundSite(r, hostsThrough) === 'neutral');
  const words = (rounds: readonly CcsRound[]) => listWords(rounds.map((r) => (r === 'finals' ? 'the final' : `the ${r}`)));
  if (hostsThrough === null) return 'CCS sets each round’s sites; each game’s site appears here once MaxPreps lists it.';
  if (neutral.length === 0) return `Every round is at the higher seed’s field (the CIF-CCS ${SPORT.noun} calendar).`;
  const homePart = home.length > 0 ? `${capitalized(words(home))} are at the higher seed’s field; ` : '';
  return `${homePart}${words(neutral)} ${neutral.length === 1 ? 'is' : 'are'} at neutral sites set by CCS (the CIF-CCS ${SPORT.noun} calendar).`;
}

/** The seeding meeting's detail before the bracket exists, and once its games (or seeds) are drawn above. */
// Read at import, so a build with no CCS block (the VAL) must not reach requireCcs here.
const SEEDED_DIVISIONS = CCS?.keyDates.firstRound ? 'every CCS division' : 'both CCS divisions';

export const SEEDING_AHEAD_DETAIL = `The committee seeds ${SEEDED_DIVISIONS}; the games appear here as MaxPreps lists them, after the next update.`;

export const SEEDING_DONE_DETAIL = `The committee seeded ${SEEDED_DIVISIONS}; the bracket above is drawn from the games MaxPreps lists.`;

/**
 * Every CCS key date plus each CCS league's own postseason date, in date order. The CCS dates come
 * from the CCS playoff-dates release (cross-confirmed by the CCS iCal feed once it is polled); the
 * league dates come from the official league schedules and by-laws (config pairings). `seeded` (the page draws a
 * bracket and the meeting's day has come) puts the seeding meeting's detail in the past tense.
 */
export function keyDateRows(
  k: CcsKeyDates,
  leagueDates: readonly LeagueKeyDate[] = [],
  hostsThrough: CcsConfig['highSeedHostsThrough'] = requireCcs().highSeedHostsThrough,
  seeded = false,
): KeyDateRow[] {
  const ccs = (
    key: KeyDateKey,
    iso: string,
    label: string,
    detail: string,
    opts: { time?: boolean; isRound?: boolean } = {},
  ): KeyDateRow => ({
    key,
    dateKey: dateOnly(iso),
    dateLabel: shortDate(iso),
    time: opts.time ? timeOfDayPT(iso) : null,
    leagueShort: null,
    label,
    detail,
    isRound: opts.isRound ?? false,
  });
  const block = requireCcs();
  const rows: KeyDateRow[] = [
    ccs('end-of-league-season', k.endOfLeagueSeason, 'CCS end of league season', 'The last day a league game or league postseason game may be played.'),
    ccs('entries', k.entriesDue, 'CCS entries due', 'Leagues submit their qualifiers and at-large candidates.', { time: true }),
    ccs('seeding', k.seedingMeeting, 'CCS seeding meeting', seeded ? SEEDING_DONE_DETAIL : SEEDING_AHEAD_DETAIL, { time: true }),
    // The rounds before the quarterfinals, where the bracket has them (basketball; the config's, so a snapshot
    // written before the key was added still lists them). They are played where the quarterfinals are.
    ...(block.keyDates.firstRound
      ? [ccs('first-round', block.keyDates.firstRound, 'First round', roundSiteDetail('quarterfinals', hostsThrough), { isRound: true })]
      : []),
    ...(block.keyDates.secondRound
      ? [ccs('second-round', block.keyDates.secondRound, 'Second round', roundSiteDetail('quarterfinals', hostsThrough), { isRound: true })]
      : []),
    ccs('quarterfinals', k.quarterfinals, 'Quarterfinals', roundSiteDetail('quarterfinals', hostsThrough), { isRound: true }),
    ccs('semifinals', k.semifinals, 'Semifinals', laterDays(k.semifinalsLast, roundSiteDetail('semifinals', hostsThrough)), { isRound: true }),
    ccs('finals', k.finals, 'Finals', laterDays(k.finalsLast, roundSiteDetail('finals', hostsThrough)), { isRound: true }),
    ccs('evaluation', k.evaluationMeeting, 'CCS evaluation meeting', 'The season review that closes the tournament.', { time: true }),
    ...leagueDates.map(
      (d): KeyDateRow => ({
        key: `league:${d.id}`,
        dateKey: dateOnly(d.date),
        dateLabel: shortDate(d.date),
        time: d.time ? leagueClockPT(d.time) : null,
        leagueShort: d.leagueShort,
        label: d.label,
        detail: d.detail,
        isRound: false,
      }),
    ),
  ];
  // Stable: date, then the published order above (a league date before CCS dates on the same day
  // never happens today, but the order must not depend on the sort implementation).
  return rows
    .map((row, index) => ({ row, index }))
    .sort((a, b) => a.row.dateKey.localeCompare(b.row.dateKey) || a.index - b.index)
    .map(({ row }) => row);
}
