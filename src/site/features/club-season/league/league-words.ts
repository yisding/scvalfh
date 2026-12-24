/**
 * The words several league pages share: the read's stamp, the event's name, days and times in Pacific, and why an age
 * group has no standings. Pure.
 */
import { ordinal } from '../../../../core/words';
import { dateWithYear, longDate, monthDay, timeOfDayPT, toLocalTimestamp } from '../../../../core/dates';
import type { NcvaEventEntry } from '../../../../domain/club-season/ncva-event-files';
import { matchNumber, sourceRound } from '../../../../domain/club-season/bracket';
import type { LeagueIndex } from '../../../../domain/club-season/league-index';
import { resultsShown } from '../../../../domain/club-season/league-index';
import type { NcvaPool } from '../../../../domain/club-season/ncva-event-schema';
import { setPointsLegible } from '../../../../domain/club-season/ncva-event-schema';
import { readSeatSource } from '../../../../domain/club-season/pool-table';
import type { SideView } from '../../../../domain/club-season/team-season';

/** 'Dec 11, 2026, 11:12 PM PT': when the file was read. */
export function readStamp(fetchedAt: string): string {
  const local = toLocalTimestamp(fetchedAt);
  return `${dateWithYear(local)}, ${timeOfDayPT(local)}`;
}

/** The line every league page carries: 'Scores as of Dec 11, 2026, 11:12 PM PT, from the NCVA’s results on TM2Sign'. */
export function stampLine(fetchedAt: string): string {
  return `Scores as of ${readStamp(fetchedAt)}, from the NCVA’s results on TM2Sign`;
}

/** 'NCVA Girls Power League 2025-26': the event as a page names it. */
export function eventWords(entry: NcvaEventEntry): string {
  return `NCVA ${entry.info.title} ${entry.season}`;
}

/** '9:00 AM PT' */
export function startTime(start: string): string {
  return timeOfDayPT(toLocalTimestamp(start));
}

/** 'Saturday, January 31, 2026' for a Pacific day key. */
export function dayHeading(day: string): string {
  return `${longDate(`${day}T12:00:00`)}, ${day.slice(0, 4)}`;
}

/** 'Jan 10': a match's Pacific day, for a row of a round that is played on more than one. */
export function startDay(start: string): string {
  return monthDay(toLocalTimestamp(start));
}

/**
 * Why an age group has no standings, in one wording for its page and its teams' pages: a round still hidden, or none.
 */
export function noStandingsWords(roundHidden: boolean): string {
  return roundHidden
    ? 'No standings yet: the NCVA publishes an age group’s standings only once every one of its rounds has public results.'
    : 'No standings: the NCVA has not published standings for this age group.';
}

export function datesWords(dates: readonly string[]): string | null {
  if (dates.length === 0) return null;
  const sorted = [...dates].sort();
  const first = dateWithYear(`${sorted[0]}T12:00:00`);
  const last = dateWithYear(`${sorted.at(-1)!}T12:00:00`);
  return first === last ? first : `${first} to ${last}`;
}

/**
 * Where a pool or bracket is, said from a page about `here`: its name alone in the same group ('Pool 3'), with its
 * group's in another group of the same round ('Seeds 13-48, Pool 3'), and with its round's in another round
 * ('Qualifier Round 1, Seeds 1-12, Pool 1').
 */
export function whereWords(league: LeagueIndex, target: NcvaPool, here: NcvaPool): string {
  const tg = league.group.get(target.groupId)!;
  const hg = league.group.get(here.groupId)!;
  if (tg.id === hg.id) return target.name;
  const parts = [tg.name, target.name];
  if (tg.roundId !== hg.roundId) parts.unshift(league.round.get(tg.roundId)!.name);
  return parts.join(', ');
}

/**
 * A seat's `from` in words, on the page of the pool or bracket `here`: 'Winner of match 1', 'Loser of Bracket 13,
 * match 3', '2nd in Pool 1', '1st in Qualifier Round 1, Seeds 1-12, Pool 1'. A label that names nothing in the file
 * (a bracket whose one match is not posted) says what it can; one that cannot be read prints as given.
 */
export function seatSourceWords(league: LeagueIndex, from: string, here: NcvaPool): string {
  const src = readSeatSource(from);
  if (src.kind === 'other') return src.text;
  // A source in a round whose results are not shown: its place or outcome is that round's result, so only the round
  // is named. The team in the seat stays: the source publishes it in the public round (DESIGN §41.3).
  const hidden = sourceRound(league, src.label);
  if (hidden && !resultsShown(league.file, hidden)) return `From ${hidden.name}`;
  const who = (outcome: 'winner' | 'loser') => (outcome === 'winner' ? 'Winner' : 'Loser');
  if (src.kind === 'place') {
    const pool = league.poolByLabel.get(src.label);
    return pool ? `${ordinal(src.place)} in ${whereWords(league, pool, here)}` : from;
  }
  const match = league.matchByLabel.get(src.label);
  if (match) {
    const pool = league.pool.get(match.poolId)!;
    const n = matchNumber(match, pool);
    if (pool.id === here.id) return n === null ? `${who(src.outcome)} of ${pool.name}` : `${who(src.outcome)} of match ${n}`;
    const where = whereWords(league, pool, here);
    return n === null ? `${who(src.outcome)} of ${where}` : `${who(src.outcome)} of ${where}, match ${n}`;
  }
  const pool = league.poolByLabel.get(src.label);
  return pool ? `${who(src.outcome)} of ${whereWords(league, pool, here)}` : from;
}

/** A league score as given: 441.75 prints '441.75', 300 prints '300'. */
export function scoreWords(score: number): string {
  return String(score);
}

/** Sets won to sets lost, from one side: '2-1'. No word: a split match prints '1-1' and says nothing more. */
export function setsWords(side: Pick<SideView, 'mine' | 'theirs'>): string | null {
  if (side.mine.sets === null || side.theirs.sets === null) return null;
  return `${side.mine.sets}-${side.theirs.sets}`;
}

/**
 * Words in place of a set's points when a side is over 99 (a source typing error such as 23-252, which the file keeps
 * as stated).
 */
export const MISTYPED_SET_WORDS = 'score mistyped at the source';

/**
 * Each set's points from one side: '25-22, 21-25, 15-12'. A set whose points are not legible
 * (setPointsLegible) prints no number, only MISTYPED_SET_WORDS in its place: '26-24, score
 * mistyped at the source, 15-13'.
 */
export function pointsWords(points: readonly (readonly [number, number])[]): string {
  return points.map((set) => (setPointsLegible(set) ? `${set[0]}-${set[1]}` : MISTYPED_SET_WORDS)).join(', ');
}
