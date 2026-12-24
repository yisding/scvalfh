/**
 * Formatting. Every string the site shows is America/Los_Angeles (DESIGN §10.11).
 *
 * `Game.dateLocal` is ALREADY naive America/Los_Angeles school time, so the date and time
 * formatters below do pure string/integer arithmetic on it and never construct a Date from it.
 * That matters: `new Date('2026-09-29T16:00:00')` is parsed in the RUNNING MACHINE's zone, which
 * would make the build machine's TZ leak into the HTML. Intl.DateTimeFormat with
 * `timeZone: 'America/Los_Angeles'` is used for the one thing that genuinely is an instant —
 * converting `snapshot.fetchedAt` (ISO UTC) into a local date — via `zonedParts`.
 */

import { TIME_ZONE } from './time-zone';
// Type-only: erased at build, so this module stays client-safe (it never loads the league config).
import type { ShootoutInference } from './league-config/shape';
import type { Game, OfficialSourceId, Outcome, Record3, ScoreView } from './types';

const WEEKDAYS = ['Sun', 'Mon', 'Tue', 'Wed', 'Thu', 'Fri', 'Sat'] as const;
const WEEKDAYS_LONG = [
  'Sunday', 'Monday', 'Tuesday', 'Wednesday', 'Thursday', 'Friday', 'Saturday',
] as const;
const MONTHS = [
  'Jan', 'Feb', 'Mar', 'Apr', 'May', 'Jun', 'Jul', 'Aug', 'Sep', 'Oct', 'Nov', 'Dec',
] as const;
const MONTHS_LONG = [
  'January', 'February', 'March', 'April', 'May', 'June',
  'July', 'August', 'September', 'October', 'November', 'December',
] as const;

/** U+2212 MINUS SIGN — the typographic minus the design uses for negative differentials. */
export const MINUS = '−';
/** U+2013 EN DASH — the "no score" glyph (DESIGN §5.3). */
export const EN_DASH = '–';
/** U+2014 EM DASH — the "no value at all" glyph in tables. */
export const EM_DASH = '—';

export interface DateParts {
  year: number;
  month: number;
  day: number;
  hour: number;
  minute: number;
  second: number;
}

/** Split a naive local timestamp or a plain date key. Throws on anything else. */
export function parseLocal(value: string): DateParts {
  const m = /^(\d{4})-(\d{2})-(\d{2})(?:[T ](\d{2}):(\d{2})(?::(\d{2}))?)?/.exec(value);
  if (!m) throw new Error(`format: not a local timestamp: ${value}`);
  return {
    year: Number(m[1]),
    month: Number(m[2]),
    day: Number(m[3]),
    hour: Number(m[4] ?? '0'),
    minute: Number(m[5] ?? '0'),
    second: Number(m[6] ?? '0'),
  };
}

/** 0 = Sunday. Computed through Date.UTC so no local zone can shift it. */
export function weekdayIndex(value: string): number {
  const { year, month, day } = parseLocal(value);
  return new Date(Date.UTC(year, month - 1, day)).getUTCDay();
}

/** 'Saturday' for a local date or timestamp. */
export function weekdayName(value: string): string {
  return WEEKDAYS_LONG[weekdayIndex(value)];
}

/**
 * Whole days since 1970-01-01 for a date key (a time suffix is ignored): integer arithmetic through
 * Date.UTC, so no local zone can shift it.
 */
export function dayNumber(dateKey: string): number {
  const { year, month, day } = parseLocal(dateKey);
  return Date.UTC(year, month - 1, day) / 86_400_000;
}

/** Whole days from `a` to `b` (YYYY-MM-DD): negative when `b` is earlier. */
export function dayDiff(a: string, b: string): number {
  return dayNumber(b) - dayNumber(a);
}

/** The date key `days` days after `dateKey` (before it when negative). */
export function shiftDateKey(dateKey: string, days: number): string {
  return new Date((dayNumber(dateKey) + days) * 86_400_000).toISOString().slice(0, 10);
}

/** 'YYYY-MM-DD' — the URL key for /scores/[date] (SPEC §4, DESIGN §1.1). */
export function isoDateKey(value: string): string {
  const { year, month, day } = parseLocal(value);
  return `${year}-${pad(month)}-${pad(day)}`;
}

function pad(n: number): string {
  return n < 10 ? `0${n}` : String(n);
}

/** 'Tue Sep 29' */
export function shortDate(value: string): string {
  const p = parseLocal(value);
  return `${WEEKDAYS[weekdayIndex(value)]} ${MONTHS[p.month - 1]} ${p.day}`;
}

/** 'Sep 29' */
export function monthDay(value: string): string {
  const p = parseLocal(value);
  return `${MONTHS[p.month - 1]} ${p.day}`;
}

/** 'Tuesday, September 29' */
export function longDate(value: string): string {
  const p = parseLocal(value);
  return `${WEEKDAYS_LONG[weekdayIndex(value)]}, ${MONTHS_LONG[p.month - 1]} ${p.day}`;
}

/** 'Sep 29, 2026' */
export function dateWithYear(value: string): string {
  const p = parseLocal(value);
  return `${MONTHS[p.month - 1]} ${p.day}, ${p.year}`;
}

/**
 * The five shapes a partial date takes in the hand-researched files (data/field-hockey/clubs.json's `asOf`,
 * lib/players/clubs-schema.ts `isAsOf`): a day, a month, a year, a season ("2025-26": the second year is
 * the first + 1) or a range of years ("2015-2018"). `YYYY-MM` is a month when MM is 01-12 and a
 * season otherwise, the order isAsOf reads it in; the two can only collide before 2012.
 */
export type PartialDateKind = 'day' | 'month' | 'year' | 'season' | 'range';

/** Which of the five shapes `value` is. Throws on anything else ("2025-27", "2025/26"). */
export function partialDateKind(value: string): PartialDateKind {
  if (/^\d{4}-(0[1-9]|1[0-2])-(0[1-9]|[12]\d|3[01])$/.test(value)) return 'day';
  if (/^\d{4}$/.test(value)) return 'year';
  const short = /^(\d{4})-(\d{2})$/.exec(value);
  if (short) {
    const [year, tail] = [Number(short[1]), Number(short[2])];
    if (tail >= 1 && tail <= 12) return 'month';
    if (tail === (year + 1) % 100) return 'season';
  }
  const range = /^(\d{4})-(\d{4})$/.exec(value);
  if (range && Number(range[1]) <= Number(range[2])) return 'range';
  throw new Error(`format: not a partial date: ${value}`);
}

/**
 * A partial date in words, pure string work like `dateWithYear`: 'Jul 8, 2026', 'Oct 2025',
 * '2025', '2025-26 season', '2015–2018' (an en dash between the years). Throws on any other shape.
 */
export function partialDate(value: string): string {
  switch (partialDateKind(value)) {
    case 'day':
      return dateWithYear(value);
    case 'month':
      return `${MONTHS[Number(value.slice(5, 7)) - 1]} ${value.slice(0, 4)}`;
    case 'year':
      return value;
    case 'season':
      return `${value} season`;
    case 'range':
      return value.replace('-', EN_DASH);
  }
}

/** The school year's words; anything else is printed as its number. */
export const GRADE_WORDS = { 9: 'Freshman', 10: 'Sophomore', 11: 'Junior', 12: 'Senior' } as const;

/** 'Freshman' … 'Senior' for grades 9-12, 'Grade 8' otherwise (the roster and the club pages). */
export function gradeWord(grade: number): string {
  return GRADE_WORDS[grade as keyof typeof GRADE_WORDS] ?? `Grade ${grade}`;
}

/** '4:00 PM' */
export function timeOfDay(value: string): string {
  const { hour, minute } = parseLocal(value);
  const suffix = hour < 12 ? 'AM' : 'PM';
  const h12 = hour % 12 === 0 ? 12 : hour % 12;
  return `${h12}:${pad(minute)} ${suffix}`;
}

/**
 * '5:30' — the clock face alone, for the narrow leading column of a dense row (DESIGN §3.3's
 * wireframe writes `5:30`, not `5:30 PM`). Every such row also carries the full `4:00 PM PT` in
 * its screen-reader sentence, and a scheduled game repeats it in the status label beside the
 * score, so the meridiem is never the only place the reader can find it.
 */
export function clockTime(value: string): string {
  const { hour, minute } = parseLocal(value);
  const h12 = hour % 12 === 0 ? 12 : hour % 12;
  return `${h12}:${pad(minute)}`;
}

/** '4:00 PM PT' — every time on the site is labelled PT (DESIGN §10.11). */
export function timeOfDayPT(value: string): string {
  return `${timeOfDay(value)} PT`;
}

/**
 * A league config clock time ('HH:MM', a play-in or a tournament game): '11:00' → '11 AM',
 * '16:30' → '4:30 PM'. Unlike `timeOfDay`, whole hours drop their ':00'.
 */
export function leagueClock(hhmm: string): string {
  const [h, m] = hhmm.split(':').map(Number);
  const h12 = h % 12 === 0 ? 12 : h % 12;
  return `${h12}${m ? `:${pad(m)}` : ''} ${h < 12 ? 'AM' : 'PM'}`;
}

/** '11 AM PT' — `leagueClock` labelled PT, as /playoffs prints it. */
export function leagueClockPT(hhmm: string): string {
  return `${leagueClock(hhmm)} PT`;
}

/** The value for a `<time datetime>` attribute. */
export function dateTimeAttr(game: Pick<Game, 'dateLocal' | 'dateUtc' | 'isTimeTba'>): string {
  return game.isTimeTba ? isoDateKey(game.dateLocal) : game.dateUtc;
}

/** 'Tue Sep 29, 4:00 PM PT', or just the date when the time is TBA. */
export function gameWhen(game: Pick<Game, 'dateLocal' | 'isTimeTba' | 'isDateTba'>): string {
  if (game.isDateTba) return 'Date TBA';
  if (game.isTimeTba) return `${shortDate(game.dateLocal)}, time TBA`;
  return `${shortDate(game.dateLocal)}, ${timeOfDayPT(game.dateLocal)}`;
}

/**
 * The canonical game order: oldest first by `dateLocal`; a contest id breaks a tie so the order never
 * depends on how the pipeline built the array.
 */
export function byDateThenId(
  a: { dateLocal: string; contestId: string },
  b: { dateLocal: string; contestId: string },
): number {
  return a.dateLocal.localeCompare(b.dateLocal) || a.contestId.localeCompare(b.contestId);
}

/** Cross-check and backfill rows oldest first by date key, then by contest id. */
export function byDateKey(
  a: { dateKey: string; contestId: string },
  b: { dateKey: string; contestId: string },
): number {
  return a.dateKey.localeCompare(b.dateKey) || a.contestId.localeCompare(b.contestId);
}

// ---------------------------------------------------------------- instants

/**
 * One formatter for every call, made at the first. Each `Intl.DateTimeFormat` holds about 30 KB outside the JavaScript
 * heap, where the garbage collector does not count it: one per call left 200 MB behind each time a process of the build
 * loaded the snapshot.
 */
let losAngeles: Intl.DateTimeFormat | undefined;
function losAngelesFormat(): Intl.DateTimeFormat {
  return (losAngeles ??= new Intl.DateTimeFormat('en-US', {
    timeZone: TIME_ZONE,
    year: 'numeric',
    month: '2-digit',
    day: '2-digit',
    hour: '2-digit',
    minute: '2-digit',
    second: '2-digit',
    hourCycle: 'h23',
  }));
}

/** An ISO UTC instant, expressed in America/Los_Angeles. This is the only Intl use here. */
export function zonedParts(instantIso: string): DateParts {
  const at = new Date(instantIso);
  if (Number.isNaN(at.getTime())) throw new Error(`format: not an instant: ${instantIso}`);
  const found: Record<string, string> = {};
  for (const part of losAngelesFormat().formatToParts(at)) {
    if (part.type !== 'literal') found[part.type] = part.value;
  }
  return {
    year: Number(found.year),
    month: Number(found.month),
    day: Number(found.day),
    hour: Number(found.hour),
    minute: Number(found.minute),
    second: Number(found.second),
  };
}

/** An ISO UTC instant → the naive America/Los_Angeles timestamp for it. */
export function toLocalTimestamp(instantIso: string): string {
  const p = zonedParts(instantIso);
  return `${p.year}-${pad(p.month)}-${pad(p.day)}T${pad(p.hour)}:${pad(p.minute)}:${pad(p.second)}`;
}

/** An ISO UTC instant → 'YYYY-MM-DD' in America/Los_Angeles. This is how "today" is derived. */
export function localDateKey(instantIso: string): string {
  const p = zonedParts(instantIso);
  return `${p.year}-${pad(p.month)}-${pad(p.day)}`;
}

/** 'Tue Sep 29, 4:00 PM PT' for a snapshot stamp. */
export function formatStamp(instantIso: string): string {
  const local = toLocalTimestamp(instantIso);
  return `${shortDate(local)}, ${timeOfDayPT(local)}`;
}

/** Whole hours between two instants — drives the >36 h stale-snapshot state (DESIGN §7.15). */
export function hoursBetween(aIso: string, bIso: string): number {
  return Math.abs(new Date(bIso).getTime() - new Date(aIso).getTime()) / 3_600_000;
}

/**
 * si.com's instant → our naive local timestamp and UTC instant; 16:00 local when si.com gives no time.
 * Typed by shape (a si.com row's `dateIso` and `dateKey`) so this module never loads the si.com
 * scraper: lib/crosscheck/backfill.ts builds an absent-fixture game with it and lib/jv/jv-merge.ts a
 * si.com-only JV game, the same way.
 */
export function datesOf(row: { dateIso: string; dateKey: string }): { dateLocal: string; dateUtc: string; dateKey: string; isTimeTba: boolean } {
  const hasTime = /T\d{2}:\d{2}/.test(row.dateIso);
  const instant = hasTime ? new Date(row.dateIso) : null;
  if (instant && !Number.isNaN(instant.getTime())) {
    const dateUtc = instant.toISOString().replace(/\.000Z$/, 'Z');
    const dateLocal = toLocalTimestamp(dateUtc);
    return { dateLocal, dateUtc, dateKey: dateLocal.slice(0, 10), isTimeTba: false };
  }
  const dateLocal = `${row.dateKey}T16:00:00`;
  // Pacific time is UTC-7 (PDT) or UTC-8 (PST); take whichever round-trips to 16:00 local.
  const dateUtc =
    [7, 8]
      .map((h) => new Date(Date.UTC(...ymd(row.dateKey), 16 + h)).toISOString().replace(/\.000Z$/, 'Z'))
      .find((iso) => toLocalTimestamp(iso) === dateLocal) ?? `${row.dateKey}T23:00:00Z`;
  return { dateLocal, dateUtc, dateKey: row.dateKey, isTimeTba: true };
}

/**
 * A Pacific wall-clock date and 'HH:MM' (a source that prints local times, like the San Diego Section's bracket
 * sheet) → the game's three date fields; a null time is time-TBA, stored at 16:00 local as datesOf stores it.
 */
export function datesAtLocal(dateKey: string, time: string | null): { dateLocal: string; dateUtc: string; dateKey: string; isTimeTba: boolean } {
  if (time === null) return datesOf({ dateIso: dateKey, dateKey });
  const [h, m] = time.split(':').map(Number);
  const dateLocal = `${dateKey}T${time}:00`;
  // Pacific time is UTC-7 (PDT) or UTC-8 (PST); take whichever round-trips to the wall clock.
  const dateUtc = [7, 8]
    .map((off) => new Date(Date.UTC(...ymd(dateKey), h + off, m)).toISOString().replace(/\.000Z$/, 'Z'))
    .find((iso) => toLocalTimestamp(iso) === dateLocal);
  // A wall-clock time that does not exist (the hour skipped when daylight time starts): no time is claimed.
  if (dateUtc === undefined) return datesOf({ dateIso: dateKey, dateKey });
  return { dateLocal, dateUtc, dateKey, isTimeTba: false };
}

function ymd(dateKey: string): [number, number, number] {
  const [y, m, d] = dateKey.split('-').map(Number);
  return [y, m - 1, d];
}

// ---------------------------------------------------------------- records & numbers

/**
 * Count copy with real plurals (SPEC §0.4): `plural(1, 'game')` → '1 game', `plural(3, 'game')` →
 * '3 games', `plural(2, 'loss', 'losses')` → '2 losses'. components/words/plural.ts re-exports it.
 */
export function plural(n: number, one: string, many: string = `${one}s`): string {
  return `${n} ${n === 1 ? one : many}`;
}

/**
 * Whether a game of this build's sport cannot end level (basketball: overtime is played until one team leads;
 * volleyball: a match is the best of five sets; `Sport.scoring.allowsTies` false). Read from the inlined SCVAL_SPORT (next.config.ts `env`, vite.config.ts
 * `define`), not from lib/sports/current, so this leaf never loads a sport definition into a client bundle
 * (docs/MULTI-SPORT.md, "Guards"); tests/sports.test.ts holds it to the sport's own `allowsTies`.
 */
export const SPORT_HAS_NO_TIES = process.env.SCVAL_SPORT === 'basketball' || process.env.SCVAL_SPORT === 'volleyball';

/**
 * What breaks a level score in a game that must have a winner, in this build's sport, when no section rule names
 * it (SectionConfig.shootout.words does for the Northern and San Diego Sections): field hockey's shootout, soccer's
 * kicks from the penalty mark. The same two grammatical shapes `shootoutPhrases` knows ('a shootout' is one event,
 * 'penalty kicks' a plural series: 'won on penalty kicks'). Basketball has none (its overtime runs until one team
 * leads); the field hockey words stand in and are never printed for it (a level basketball final is a score
 * MaxPreps has wrong, and the copy says that instead: components/game/game-view.ts). Read from the inlined
 * SCVAL_SPORT, as SPORT_HAS_NO_TIES is, so this leaf loads no sport definition; tests/sports.test.ts,
 * tests/soccer-deciders.test.ts and tests/basketball-deciders.test.ts hold these to `Sport.scoring`.
 */
// The VAL's middle school soccer (`val-soccer`) is soccer too.
const IS_SOCCER_BUILD = process.env.SCVAL_SPORT === 'soccer' || process.env.SCVAL_SPORT === 'val-soccer';
export const SPORT_TIEBREAK_WORDS = IS_SOCCER_BUILD ? 'penalty kicks' : 'a shootout';
/** The chip tag of a tiebreak win: 'SO', or soccer's 'PK'. The stored decider is 'SO' in every sport. */
export const SPORT_TIEBREAK_TAG = IS_SOCCER_BUILD ? 'PK' : 'SO';
/**
 * Whether the sport's overtime ends on the first score (field hockey: sudden victory in every league rule this
 * site reads), so a game cannot come out of it more than one goal apart. false for soccer (two full periods)
 * and basketball (full periods until one team leads), and for volleyball, which has no overtime.
 */
export const SPORT_OVERTIME_IS_SUDDEN_VICTORY =
  !IS_SOCCER_BUILD && process.env.SCVAL_SPORT !== 'basketball' && process.env.SCVAL_SPORT !== 'volleyball';
/**
 * Whether an overtime of the sport is counted in periods a reader names ('2 OT', 'double overtime'). false for
 * soccer: its overtime is one stage of two halves, which MaxPreps may record as 1 or 2 periods, so every soccer
 * overtime reads 'OT' / 'in overtime'.
 */
export const SPORT_COUNTS_OVERTIMES = process.env.SCVAL_SPORT !== 'soccer';

/**
 * 'W-L-T', e.g. '4-1-0'; 'W-L' ('4-1') in a sport with no ties. A tie that a source records anyway is never
 * hidden: the record then prints all three numbers.
 */
export function recordString(r: Record3 | { w: number; l: number; t: number }): string {
  // Written as one template so the client bundles stay at their budget (/teams' first-load JS is within bytes of it).
  return `${r.w}-${r.l}${SPORT_HAS_NO_TIES && !r.t ? '' : `-${r.t}`}`;
}

/**
 * '5 wins, 1 loss, 0 ties' — the record in words, for a screen-reader label. '4-1-0' read aloud
 * is "four minus one minus zero" in some voices and a date in others; the words are unambiguous.
 */
export function recordWords(r: Record3 | { w: number; l: number; t: number }): string {
  return `${plural(r.w, 'win')}, ${plural(r.l, 'loss', 'losses')}${SPORT_HAS_NO_TIES && !r.t ? '' : `, ${plural(r.t, 'tie')}`}`;
}

/** '+30' / '−24' / '0' — always signed, U+2212 for negatives (DESIGN §5.6). */
export function signedGd(gd: number | null): string {
  if (gd === null) return EM_DASH;
  if (gd === 0) return '0';
  return gd > 0 ? `+${gd}` : `${MINUS}${Math.abs(gd)}`;
}

/** '.625' / '1.000' / '.000' — the leading zero is dropped, sports-table convention. */
export function winPct(value: number): string {
  const s = value.toFixed(3);
  return s.startsWith('0.') ? s.slice(1) : s;
}

/** '0.0' for a genuine zero, em dash for nothing reported (DESIGN §8). */
export function perGame(total: number | null, gp: number): string {
  if (total === null || gp === 0) return EM_DASH;
  return (total / gp).toFixed(1);
}

/** '1st', '2nd', '3rd', '4th', '11th', '21st'. */
export function ordinal(n: number): string {
  const mod100 = n % 100;
  if (mod100 >= 11 && mod100 <= 13) return `${n}th`;
  switch (n % 10) {
    case 1:
      return `${n}st`;
    case 2:
      return `${n}nd`;
    case 3:
      return `${n}rd`;
    default:
      return `${n}th`;
  }
}

/** The rank cell: '1st', or an em dash for a team with no reported results (DESIGN §8). */
export function ordinalPlace(place: number, hasResults = true): string {
  return hasResults ? ordinal(place) : EM_DASH;
}

/**
 * A place in words, as a sentence or a screen reader says it: '7th', or 'tied for 7th' for a
 * shared place (a level place the league's tiebreakers do not settle).
 */
export function placeWords(place: number, shared: boolean): string {
  return shared ? `tied for ${ordinal(place)}` : ordinal(place);
}

/**
 * A place as the eye reads it, in the site's two notations: a table cell's `7` / `T7`, and a
 * pill's or a tile's `7th` / `T-7th`. The spoken form is always `placeWords`.
 */
export function placeMark(place: number, shared: boolean, form: 'table' | 'pill'): string {
  if (form === 'table') return shared ? `T${place}` : String(place);
  return shared ? `T-${ordinal(place)}` : ordinal(place);
}

/**
 * What kind of document a league's official schedule is, as a link label names it: the BVAL
 * sheet is a Google Doc, the rest are PDFs. A `Record` over every `OfficialSourceId`, so a new
 * source fails typecheck until someone classifies it. The /standings link
 * (`officialScheduleLabel`) and the /about health card (`officialSourceLabel`) both read it.
 */
const OFFICIAL_SOURCE_FORMAT: Readonly<Record<OfficialSourceId, 'PDF' | 'Google Doc'>> = {
  'scval-pdf': 'PDF',
  'bval-docx': 'Google Doc',
  'pcal-pdf': 'PDF',
  'mcal-pdf': 'PDF',
};

export function officialSourceFormat(source: OfficialSourceId): 'PDF' | 'Google Doc' {
  return OFFICIAL_SOURCE_FORMAT[source];
}

/** A real 0 is '0'; a null is an en dash (DESIGN §5.3). NEVER coerce. */
export function scoreGlyph(score: number | null): string {
  return score === null ? EN_DASH : String(score);
}

export const OUTCOME_WORDS: Record<Outcome, string> = { W: 'win', L: 'loss', T: 'tie' };

/** 'Last 5 league games: loss, loss, win.' — one sentence, never five letters (DESIGN §10.6). */
export function formStripLabel(last5: readonly Outcome[]): string {
  if (last5.length === 0) return 'No league results yet.';
  const words = last5.map((o) => OUTCOME_WORDS[o]).join(', ');
  return `Last ${plural(last5.length, 'league game')}, oldest first: ${words}.`;
}

/** 'W5' / 'L3' / 'T1' (the US sports-page order: result, then length), or an em dash. */
export function streakString(streak: { count: number; result: Outcome } | null): string {
  return streak ? `${streak.result}${streak.count}` : EM_DASH;
}

// ---------------------------------------------------------------- score rendering

/**
 * One side's W/L/T in a final, or null unless the game is final with both scores. THE single
 * derivation every outcome on the site goes through (standings, form, chips, series summaries):
 * a stored shootout tally decides when present; a decider 'SO' with complementary result flags
 * {W, L} (an EAL 1 v 1 win, a San Diego Section shootout win MaxPreps records as a level score, or a
 * level playoff final with the winner marked: no tally stored) takes that side's flag, and so does a forfeit
 * entered level with the winner marked; anything else is read off the score. Config-free on purpose: `decider` 'SO' is only ever written where a level score has a
 * winner (lib/pipeline/normalize.ts for two teams of a section whose `shootout` rule is set,
 * lib/postseason/level-final.ts for a game that must have one), so nothing here needs to know why.
 */
export function sideOutcome(
  game: Pick<Game, 'status' | 'home' | 'away' | 'decider' | 'shootout'>,
  side: 'home' | 'away',
): Outcome | null {
  if (game.status !== 'final' || game.home.score === null || game.away.score === null) return null;
  const [mine, theirs] = side === 'home' ? [game.home, game.away] : [game.away, game.home];
  if (game.shootout) {
    const [us, them] =
      side === 'home'
        ? [game.shootout.home, game.shootout.away]
        : [game.shootout.away, game.shootout.home];
    return us > them ? 'W' : 'L';
  }
  if (
    game.decider === 'SO' &&
    (mine.result === 'W' || mine.result === 'L') &&
    theirs.result === (mine.result === 'W' ? 'L' : 'W')
  ) {
    return mine.result;
  }
  const [us, them] = [mine.score as number, theirs.score as number];
  // A forfeit entered with no score (0-0) and the winner marked: a forfeit has a winner, the side marked W
  // (Andrew Hill v KIPP San Jose Collegiate, girls volleyball, Oct 16, 2026). A forfeit with a nominal score
  // (1-0) is read off it, as before.
  if (
    game.decider === 'FORFEIT' &&
    us === them &&
    (mine.result === 'W' || mine.result === 'L') &&
    theirs.result === (mine.result === 'W' ? 'L' : 'W')
  ) {
    return mine.result;
  }
  return us > them ? 'W' : us < them ? 'L' : 'T';
}

/**
 * The single place the never-0-0 rule lives (DESIGN §5.2). Nothing else in the UI should read
 * `home.score` / `away.score` directly. `outcome` is relative to the HOME side (`sideOutcome`).
 */
export function renderScore(g: Game): ScoreView {
  if (g.status === 'postponed') return { kind: 'postponed', newDate: null };
  if (g.status === 'score-pending') return { kind: 'unreported' };
  const outcome = sideOutcome(g, 'home');
  if (outcome === null || g.home.score === null || g.away.score === null) {
    return { kind: 'scheduled', time: g.isTimeTba ? null : timeOfDay(g.dateLocal) };
  }
  return {
    kind: 'final',
    home: g.home.score,
    away: g.away.score,
    outcome,
    decider: g.decider ?? 'REG',
    shootout: g.shootout,
  };
}

/**
 * The phrases copy builds around a section's shootout words (SectionConfig.shootout.words in
 * lib/league-config/sections.ts, which this client-safe module cannot import, so callers pass the words in):
 *
 *   words        noun        onPhrase          wonOn               decidedOn               decidedIt               win               tally
 *   '1 v 1s'     '1 v 1'     'on 1 v 1s'       'won on 1 v 1s'     'decided on 1 v 1s'     '1 v 1s decided it'     'a 1 v 1 win'     'the 1 v 1 tally'
 *   'a shootout' 'shootout'  'in a shootout'   'won in a shootout' 'decided by a shootout' 'a shootout decided it' 'a shootout win'  'the shootout tally'
 *
 * The Northern Section's words are a plural series of duels ("1 v 1s", NS Guidelines §VII.E.4), so a
 * team wins ON them, as every EAL string has always said (pinned by tests); the San Diego Section's
 * are one event with its article ("a shootout", SDFHOA 2026 procedures), so a team wins IN it. The
 * article is what tells the two apart: no other preposition table is needed while those are the only
 * two shapes, and a third section's words would be one of them.
 *
 * `inference` (SectionConfig.shootout.inference) decides what the phrases that describe ONE game may say.
 * 'verified' (the default; the Northern Section, whose box score shows an 'SO Win' column) gives the table
 * above, unchanged. 'unverified' (the San Diego Section: si.com and the Section's power rankings record
 * Mt. Carmel–Poway, Sep 11, as 2-0 where MaxPreps has 0-0 marked W and L) never says a shootout decided the
 * game, only that MaxPreps credits the win on a level score:
 *
 *   onPhrase 'on a level score'   wonOn 'credited with the win'   decidedOn 'credited as a win on a level score'
 *   decidedIt 'MaxPreps credits the win on a level score'
 *
 * noun, win, tally and pronoun do not describe what happened in a game ('no shootout winner flagged', 'may
 * have recorded a shootout win as a goal'), so they stay the rule's words. A sentence that states the RULE
 * ('a varsity game there outside a tournament is decided by a shootout', components/game/GameSources.tsx;
 * lib/crosscheck/backfill.ts's D24 note) calls this with the default: the rule is sourced whatever MaxPreps recorded.
 */
export interface ShootoutPhrases {
  /** '1 v 1' | 'shootout': the thing itself, singular, no article ('no 1 v 1 winner flagged'). */
  noun: string;
  /**
   * 'on 1 v 1s' | 'in a shootout': the phrase that follows a verb and a score, for a line that says
   * who won or lost without the word 'won' ('Earlier: lost 1–1 on 1 v 1s at home',
   * components/teams/team-view.ts). For a 'verified' section `wonOn` is 'won ' + this.
   */
  onPhrase: string;
  wonOn: string;
  decidedOn: string;
  decidedIt: string;
  win: string;
  tally: string;
  /** 'them' (the 1 v 1s) | 'it' (the shootout): 'si.com does not say who won them'. */
  pronoun: 'it' | 'them';
}

export function shootoutPhrases(words: string, inference: ShootoutInference = 'verified'): ShootoutPhrases {
  const single = /^an? /.exec(words);
  if (inference === 'unverified') {
    const noun = single ? words.slice(single[0].length) : words.replace(/s$/, '');
    return {
      noun,
      onPhrase: 'on a level score',
      wonOn: 'credited with the win',
      decidedOn: 'credited as a win on a level score',
      decidedIt: 'MaxPreps credits the win on a level score',
      win: single ? `${single[0]}${noun} win` : `a ${noun} win`,
      tally: `the ${noun} tally`,
      pronoun: single ? 'it' : 'them',
    };
  }
  if (single) {
    const noun = words.slice(single[0].length);
    return {
      noun,
      onPhrase: `in ${words}`,
      wonOn: `won in ${words}`,
      decidedOn: `decided by ${words}`,
      decidedIt: `${words} decided it`,
      win: `${single[0]}${noun} win`,
      tally: `the ${noun} tally`,
      pronoun: 'it',
    };
  }
  const noun = words.replace(/s$/, '');
  return {
    noun,
    onPhrase: `on ${words}`,
    wonOn: `won on ${words}`,
    decidedOn: `decided on ${words}`,
    decidedIt: `${words} decided it`,
    win: `a ${noun} win`,
    tally: `the ${noun} tally`,
    pronoun: 'them',
  };
}

/** The words a sentence uses when its caller names no section: the sport's own tiebreak ('a shootout'). */
const GENERIC_SHOOTOUT_WORDS = SPORT_TIEBREAK_WORDS;

/**
 * 'Saint Francis 7, Homestead 0, final.' — the screen-reader sentence (DESIGN §10.6). A final
 * decided by a shootout with no stored tally (decider 'SO') names the winner instead, in the words
 * of the section's rule (`shootoutWords`, SectionConfig.shootout.words: components/ui/describe-game.ts
 * passes them): 'Chico 1, Davis 1, final; Chico won on 1 v 1s.' for the EAL, '<home> 0, <away> 0,
 * final; <winner> won in a shootout.' for a section whose shootouts are verified. A caller that names
 * no section gets the generic 'won in a shootout', true of every 'SO' game. With `shootoutInference`
 * 'unverified' (the San Diego Section) it names no shootout: '<home> 0, <away> 0, final; <winner>
 * credited with the win (MaxPreps lists 0–0 with no tally).' The same words serve a level playoff final outside a
 * shootout section (components/ui/describe-game.ts `tiebreakRuleOf`). `quietOvertime` drops " after overtime"
 * (the view sets it when MaxPreps' overtime count cannot be right for the league).
 */
export function scoreSentence(
  g: Game,
  opts: { quietOvertime?: boolean; shootoutWords?: string | null; shootoutInference?: ShootoutInference | null } = {},
): string {
  const view = renderScore(g);
  switch (view.kind) {
    case 'final': {
      const head = `${g.home.name} ${view.home}, ${g.away.name} ${view.away}, final`;
      if (view.decider === 'SO' && view.shootout === null && view.outcome !== 'T') {
        const inference = opts.shootoutInference ?? 'verified';
        const { wonOn } = shootoutPhrases(opts.shootoutWords ?? GENERIC_SHOOTOUT_WORDS, inference);
        const winner = view.outcome === 'W' ? g.home.name : g.away.name;
        // A sport with no ties has no tally to miss: the level score itself is what MaxPreps has wrong.
        return inference === 'unverified'
          ? `${head}; ${winner} ${wonOn} (MaxPreps lists ${view.home}${EN_DASH}${view.away}${SPORT_HAS_NO_TIES ? '' : ' with no tally'}).`
          : `${head}; ${winner} ${wonOn}.`;
      }
      if (view.shootout && view.outcome !== 'T') {
        // A stored tally: say who won it and by what, winner's count first.
        const { wonOn } = shootoutPhrases(opts.shootoutWords ?? GENERIC_SHOOTOUT_WORDS);
        const winner = view.outcome === 'W' ? g.home.name : g.away.name;
        const [most, least] = [Math.max(view.shootout.home, view.shootout.away), Math.min(view.shootout.home, view.shootout.away)];
        return `${head}; ${winner} ${wonOn}, ${most}${EN_DASH}${least}.`;
      }
      return `${head}${
        !opts.quietOvertime && (view.decider === 'OT' || view.decider === '2OT') ? ' after overtime' : ''
      }${view.decider === 'FORFEIT' ? ' by forfeit' : ''}.`;
    }
    case 'unreported':
      return `${g.away.name} at ${g.home.name}: score not reported.`;
    case 'postponed':
      return `${g.away.name} at ${g.home.name}: postponed.`;
    case 'scheduled':
      return `${g.away.name} ${matchupJoiner(g)} ${g.home.name}: ${
        view.time ? `${view.time} PT` : 'time to be announced'
      }.`;
  }
}

/**
 * The word between the away and the home side of a matchup: 'vs' at a neutral site, 'at'
 * otherwise ('Fremont at Cupertino'). One team's own 'vs' / 'at' is `describeGame(...).versus`.
 */
export function matchupJoiner(game: Pick<Game, 'site'>): 'vs' | 'at' {
  return game.site === 'neutral' ? 'vs' : 'at';
}

const NUMBER_WORDS = [
  'zero', 'one', 'two', 'three', 'four', 'five', 'six', 'seven', 'eight', 'nine', 'ten',
] as const;

/** 'zero' … 'ten' for a whole number 0-10, its digits otherwise ('six', '49'). */
export function numberWord(n: number): string {
  return Number.isInteger(n) && n >= 0 && n <= 10 ? NUMBER_WORDS[n] : String(n);
}

const ORDINAL_WORDS = [
  'zeroth', 'first', 'second', 'third', 'fourth', 'fifth', 'sixth', 'seventh', 'eighth', 'ninth', 'tenth',
] as const;

/** 'zeroth' … 'tenth' for a whole number 0-10, `ordinal` otherwise ('fourth', '11th'). */
export function ordinalWord(n: number): string {
  return Number.isInteger(n) && n >= 0 && n <= 10 ? ORDINAL_WORDS[n] : ordinal(n);
}

/**
 * An inclusive span of two date keys with an en dash: 'Oct 30–31' within a month,
 * 'Oct 30–Nov 1' across one, 'Oct 30' when both are the same day.
 */
export function dateSpan(first: string, last: string): string {
  const a = parseLocal(first);
  const b = parseLocal(last);
  if (a.year === b.year && a.month === b.month) {
    return a.day === b.day ? monthDay(first) : `${monthDay(first)}${EN_DASH}${b.day}`;
  }
  return `${monthDay(first)}${EN_DASH}${monthDay(last)}`;
}

/**
 * 'A', 'A and B', 'A, B and C'; with `conj` 'or' every contender for one seat ('A, B or C'), and
 * with '&' the compact leader line ('A, B & C'). An empty list is ''.
 */
/**
 * The Next card's empty state, one wording for the team page (TeamNextGame) and the home page's pinned card
 * (MyTeamCard): 'No more games on Archbishop Mitty’s published schedule.' Client-safe, like the rest of this file.
 */
export function noMoreGamesSentence(name: string): string {
  return `No more games on ${name}\u2019s published schedule.`;
}

export function listWords(words: readonly string[], conj: 'and' | 'or' | '&' = 'and'): string {
  if (words.length <= 1) return words[0] ?? '';
  return `${words.slice(0, -1).join(', ')} ${conj} ${words[words.length - 1]}`;
}

/** A Google Maps search link for a street address, the Directions pill's target (GameRow, the team page, a bracket). */
export function mapsSearchHref(a: { street: string; city: string; region: string; postalCode: string }): string {
  return `https://www.google.com/maps/search/?api=1&query=${encodeURIComponent(`${a.street}, ${a.city}, ${a.region} ${a.postalCode}`)}`;
}
