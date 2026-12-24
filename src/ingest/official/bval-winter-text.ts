/**
 * The text of a BVAL winter division schedule (boys basketball, girls soccer, girls volleyball) → its official
 * fixtures. Each document is the field hockey one's shape (src/ingest/official/bval-text.ts): a header (league, season,
 * sport, `<DIVISION> DIVISION`, the team list, chair, game times, the `BVAL MEETINGS` lines, which contain `@` and
 * are not games), then date headings (`Wednesday, January 6th`) each followed by `Away @ Home [time note]` lines,
 * dated notes (`CCS Sportsmanship Game ONLY`, `CCS Seeding Meeting`), and the footer's revision date (`10/12/26`).
 * Volleyball's Santa Teresa and West Valley documents end with the play-in for the league's last automatic berth
 * (`Santa Teresa 2nd Place @ West Valley Division Champion (…)`): a pairing of places, not a fixture
 * (src/catalog/leagues/config/volleyball/bval.ts `pairings`), so it is passed over by PLACE_PAIRING_RE.
 *
 * Times. A game with no note is played at the document's GAME TIMES (BVAL_WINTER_GAME_TIMES). A note gives the
 * day's two starts, JV first unless it labels them ("4p/615p", "6/730": JV 4:00 and varsity 6:15, JV 6:00 and
 * varsity 7:30; "V 5p/JV 7p", "JV 4p/V 6p"), or a varsity start alone ("V 6pm", "V 430p", "4p VAR"), which only a
 * game against a team the header marks "(NO JV)" has (soccer's Gunderson): that game has no JV game, nor has any
 * other game of that team. A note this reads no other way throws, so a new form is read by a person first.
 *
 * Read by src/ingest/official/transcribe/bval-winter.ts (the bundled copy, from the transcribed text) and by the cron's
 * official step (src/ingest/pipeline/steps/official-step.ts), which reads a division's live document whenever BVAL has revised
 * it after our copy.
 */

import { type BundleFixture } from './official-schema';
import { officialFixtureId } from '../../domain/games/official-fixture-id';
import type { SportId } from '../../catalog/sports/current';
import { resolveOfficialName } from '../../catalog/teams/resolve-team';
import type { DivisionId } from '../../model/ids';

export interface GameTimes {
  varsity: string;
  jv: string;
}

export type BvalWinterSport = Extract<SportId, 'basketball' | 'soccer' | 'volleyball'>;

/** Each winter document's GAME TIMES line, 24h. */
export const BVAL_WINTER_GAME_TIMES: Readonly<Record<BvalWinterSport, GameTimes>> = {
  // "GAME TIMES: JV @ 5:30pm / Varsity @ 7:00pm"
  basketball: { varsity: '19:00', jv: '17:30' },
  // "GAME TIMES: JV – 5:00pm; VARSITY – 7:00pm (unless stated below)"
  soccer: { varsity: '19:00', jv: '17:00' },
  // "GAME TIMES: JV @ 5:30PM, Varsity @ 7:00PM"
  volleyball: { varsity: '19:00', jv: '17:30' },
};

const GAME_TIMES_LINE_RE = /^\s*GAME TIMES:(.*)$/im;
const LEVEL_TIME_RE = (level: 'JV' | 'VARSITY') => new RegExp(`\\b${level}\\b[^0-9]*?(\\d{1,2})(?::(\\d{2}))?\\s*([ap])m\\b`, 'i');

/**
 * The document's own `GAME TIMES` line, 24h: "JV @ 5:30pm / Varsity @ 7:00pm", "JV – 5:00pm; VARSITY – 7:00pm
 * (unless stated below)", "JV @ 5:30PM, Varsity @ 7:00PM", "VARSITY – 5:00pm, JV – 6:15pm". Throws when the
 * document has no such line or it gives no JV or no varsity start, so a revised header is never read past.
 */
export function parseGameTimes(text: string): GameTimes {
  const line = GAME_TIMES_LINE_RE.exec(text);
  if (!line) throw new Error('no "GAME TIMES:" line');
  const read = (level: 'JV' | 'VARSITY'): string => {
    const m = LEVEL_TIME_RE(level).exec(line[1]);
    if (!m) throw new Error(`unreadable GAME TIMES line "${line[0].trim()}"`);
    const hour = (Number(m[1]) % 12) + (m[3].toLowerCase() === 'p' ? 12 : 0);
    return `${pad(hour)}:${m[2] ?? '00'}`;
  };
  return { varsity: read('VARSITY'), jv: read('JV') };
}

const WEEKDAYS = ['Sunday', 'Monday', 'Tuesday', 'Wednesday', 'Thursday', 'Friday', 'Saturday'];
const MONTHS = ['January', 'February', 'March', 'April', 'May', 'June', 'July', 'August', 'September', 'October', 'November', 'December'];
const DATE_HEADING_RE = new RegExp(`^(${WEEKDAYS.join('|')}),\\s+(${MONTHS.join('|')})\\s+(\\d{1,2})(?:st|nd|rd|th)?$`);
const DIVISION_RE = /^([A-Z. ]+) DIVISION$/;
const REVISION_RE = /^(\d{1,2}\/\d{1,2}\/\d{2})$/;
/** `Away @ Home` and an optional time note, which starts at a digit or a `V ` / `JV ` label (and may touch the name). */
const GAME_RE = /^([A-Za-z.' ]+?)\s*@\s*([A-Za-z.' ]+?)\s*((?:J?V\s*)?\d[\w/: ]*)?$/;

/** A pairing of two divisions' places ("Santa Teresa 2nd Place @ West Valley Division Champion (…)"), not a fixture. */
const PLACE_PAIRING_RE = /\b\d(?:st|nd|rd|th) Place @ .+ Champion\b/;

const pad = (n: number) => String(n).padStart(2, '0');

/** "615p", "6:30pm", "4", "730" → 24h; every start on these schedules is an afternoon or evening one. */
export function clock(token: string): string {
  const m = /^(\d{1,4})(?::(\d{2}))?\s*(?:p|pm)?$/i.exec(token.trim());
  if (!m) throw new Error(`unreadable time "${token}"`);
  let hour: number;
  let minute: number;
  if (m[2] !== undefined) {
    hour = Number(m[1]);
    minute = Number(m[2]);
  } else if (m[1].length <= 2) {
    hour = Number(m[1]);
    minute = 0;
  } else {
    hour = Number(m[1].slice(0, -2));
    minute = Number(m[1].slice(-2));
  }
  if (hour < 1 || hour > 12 || minute > 59) throw new Error(`unreadable time "${token}"`);
  return `${pad(hour < 12 ? hour + 12 : hour)}:${pad(minute)}`;
}

/** A game's time note → its varsity start and its JV start (null: the note gives none). */
export function readTimeNote(note: string): { varsity: string; jv: string | null } {
  const parts = note.split('/').map((p) => p.trim()).filter((p) => p.length > 0);
  const labelled = parts.map((p) => {
    const pre = /^(JV|V)\s*(.+)$/.exec(p);
    if (pre) return { level: pre[1] as 'V' | 'JV', time: clock(pre[2]) };
    const post = /^(.+?)\s+VAR$/.exec(p);
    if (post) return { level: 'V' as const, time: clock(post[1]) };
    return { level: null, time: clock(p) };
  });
  if (labelled.length === 2) {
    const [a, b] = labelled;
    if (a.level === null && b.level === null) return { jv: a.time, varsity: b.time };
    const v = labelled.find((x) => x.level === 'V');
    const jv = labelled.find((x) => x.level === 'JV');
    if (v && jv) return { varsity: v.time, jv: jv.time };
  }
  if (labelled.length === 1 && labelled[0].level === 'V') return { varsity: labelled[0].time, jv: null };
  throw new Error(`unreadable time note "${note}"`);
}

export interface ParsedDivision {
  division: DivisionId;
  /** The header's team list, verbatim minus a trailing `*` or "(NO JV)". */
  teams: string[];
  /** Teams the header marks "(NO JV)". */
  noJv: string[];
  revisedOn: string | null;
  games: Array<{ date: string; away: string; home: string; note: string | null }>;
}

/**
 * `startYear` is the calendar year the season's school year starts in (src/catalog/sports/all-seasons.ts `seasonStartYear`): the
 * document prints no year, so a date from July on is that year's and an earlier one the next year's.
 */
export function parseDivisionText(division: DivisionId, text: string, startYear: number): ParsedDivision {
  const lines = text.split('\n').map((l) => l.trim()).filter((l) => l.length > 0);
  const out: ParsedDivision = { division, teams: [], noJv: [], revisedOn: null, games: [] };
  let state: 'preamble' | 'teams' | 'header' | 'body' = 'preamble';
  let date: string | null = null;
  for (const line of lines) {
    if (state === 'preamble') {
      if (DIVISION_RE.test(line)) state = 'teams';
      continue;
    }
    if (state === 'teams') {
      if (/^CHAIRPERSON:/i.test(line)) {
        state = 'header';
        continue;
      }
      const noJv = /\(NO JV\)/i.test(line);
      const name = line.replace(/\(NO JV\)/i, '').replace(/\*+$/, '').trim();
      out.teams.push(name);
      if (noJv) out.noJv.push(name);
      continue;
    }
    const heading = DATE_HEADING_RE.exec(line);
    if (heading) {
      state = 'body';
      const month = MONTHS.indexOf(heading[2]) + 1;
      const year = month >= 7 ? startYear : startYear + 1;
      date = `${year}-${pad(month)}-${pad(Number(heading[3]))}`;
      const weekday = WEEKDAYS[new Date(`${date}T12:00:00Z`).getUTCDay()];
      if (weekday !== heading[1]) throw new Error(`${division}: "${line}" — ${date} is a ${weekday}`);
      continue;
    }
    if (state !== 'body') continue;
    const rev = REVISION_RE.exec(line);
    if (rev) {
      out.revisedOn = rev[1];
      continue;
    }
    if (!line.includes('@')) continue; // dated notes: "CCS Seeding Meeting", "(must be approved by CCS)", footnotes
    if (PLACE_PAIRING_RE.test(line)) continue;
    const game = GAME_RE.exec(line);
    if (!game || date === null) throw new Error(`${division}: unreadable game line "${line}"`);
    out.games.push({ date, away: game[1].trim(), home: game[2].trim(), note: game[3]?.trim() || null });
  }
  return out;
}

/** The division's fixtures, each with its JV game where the schedule has one. */
export function fixturesOf(defaults: GameTimes, parsed: ParsedDivision): BundleFixture[] {
  const resolve = (name: string) => {
    const t = resolveOfficialName('bval', name);
    if (!t) throw new Error(`${parsed.division}: cannot resolve "${name}"`);
    if (t.division !== parsed.division) throw new Error(`${parsed.division}: "${name}" is ${t.slug}, a ${t.division} team`);
    return t;
  };
  // The header's team list is the division's membership: every member, and nothing else.
  const listed = parsed.teams.map((n) => resolve(n).slug).sort();
  const registry = [...new Set(parsed.games.flatMap((g) => [resolve(g.away).slug, resolve(g.home).slug]))].sort();
  if (listed.join() !== registry.join()) throw new Error(`${parsed.division}: the header lists ${listed.join(', ')}, the games ${registry.join(', ')}`);
  const noJv = new Set(parsed.noJv.map((n) => resolve(n).slug));
  return parsed.games.map((g) => {
    const away = resolve(g.away);
    const home = resolve(g.home);
    const times = g.note === null ? { ...defaults } : readTimeNote(g.note);
    const jvGame = !noJv.has(away.slug) && !noJv.has(home.slug);
    if (jvGame && times.jv === null) throw new Error(`${parsed.division} ${g.date}: "${g.note}" gives no JV start for ${away.slug} @ ${home.slug}`);
    return {
      id: officialFixtureId(parsed.division, g.date, { slug: away.slug, name: away.name }, { slug: home.slug, name: home.name }),
      division: parsed.division,
      date: g.date,
      originalDate: null,
      time: times.varsity,
      away: away.slug,
      home: home.slug,
      awayName: g.away,
      homeName: g.home,
      ...(jvGame ? { jv: { date: g.date, time: times.jv } } : {}),
    };
  });
}
