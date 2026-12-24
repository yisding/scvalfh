/**
 * Writes data/soccer/official/pcal-2026.json, the PCAL's girls soccer official fixtures for 2026-27, from the text of
 * the league's four division schedules (tests/fixtures/official/source/pcal-soccer-girls-<division>-2026.txt:
 * `pdftotext -layout` (poppler 24.02) of each PDF linked from pcalathletics.org/girls-soccer/, byte for byte, read
 * 2026-12-13).
 *
 *   SCVAL_SPORT=soccer pnpm build-pcal-soccer-fixtures            write the file
 *   SCVAL_SPORT=soccer pnpm build-pcal-soccer-fixtures --check    exit 1 if the file differs
 *
 * Each document is a grid: a row of up to three date headings ("Tue Jan 5", "Thur Jan 7"), then that date's games
 * under each heading, one "<away> @ <home>" pair of the document's school codes a line, a BYE pairing marking the team
 * that sits out. The codes are the document's "Schools" list (`Santa Catalina(CAT)`), which is the division's
 * membership; they resolve through the league's own `officialCodes` only. Games are played "Back to Back: 4:00
 * JV/5:45 V for all", so each fixture carries a JV game at 4 PM the same day, except at the two hosts the line names:
 * Watsonville's home games are JV 5:00 and varsity 6:45 (Gabilan), and Pajaro Valley's are varsity 3:00 with the JV
 * game "to follow", its time not given (Mission). The Mission and Santa Lucia sheets add
 * the CCS play-in game (Mission #2 at Santa Lucia #1, Tue Feb 16), which is no league fixture.
 *
 * Deterministic and offline. Every division is checked with assertDoubleRoundRobin before anything is written, and
 * every date heading's weekday against its date.
 */

import { createHash } from 'node:crypto';
import { mkdirSync, readFileSync, writeFileSync } from 'node:fs';
import path from 'node:path';

import { getDivision } from '../../src/catalog/leagues/leagues';
import {
  OFFICIAL_BUNDLE_SCHEMA,
  bundleToFixtures,
  compareBundleFixtures,
  parseOfficialBundle,
  serializeBundle,
  type BundleFixture,
  type OfficialBundle,
} from '../../src/ingest/official/official-schema';
import { hasOfficialDocument } from '../../src/catalog/leagues/official-documents';
import { officialFixtureId } from '../../src/domain/games/official-fixture-id';
import { assertDoubleRoundRobin } from '../../src/ingest/official/validate';
import { SPORT_ID } from '../../src/catalog/sports/current';
import { officialSchedulePath } from '../../src/catalog/sports/all-seasons';
import { resolveOfficialName } from '../../src/catalog/teams/resolve-team';
import type { DivisionId } from '../../src/model/ids';
import { runCliIfMain } from '../lib/cli';

const REPO = path.resolve(import.meta.dirname, '..', '..');
const SOURCE_DIR = path.join(REPO, 'tests', 'fixtures', 'official', 'source');

/** The day the four documents were read and transcribed. */
export const TRANSCRIBED_ON = '2026-12-13';
/** The calendar year of every league date: league play runs January 4 to February 12, 2027. */
const YEAR = 2027;
/** "Back to Back: 4:00 JV/5:45 V for all", 24h. */
export const GAME_TIMES = { varsity: '17:45', jv: '16:00' } as const;

export interface PcalSoccerSource {
  division: DivisionId;
  file: string;
  /** sha256 of the PDF itself (the division's `bundledSha256`), not of this text. */
  sha256: string;
}

export const SOURCES: readonly PcalSoccerSource[] = [
  { division: 'gabilan', file: 'pcal-soccer-girls-gabilan-2026.txt', sha256: '954a441a6345a70416e4003217675090da73f4b745d271ab1d1581f2392ac5f4' },
  { division: 'mission', file: 'pcal-soccer-girls-mission-2026.txt', sha256: '64f9b3ab5e210eeb612e67537b485b30e55612eda339f9fd435c83fe0b6122b7' },
  { division: 'cypress', file: 'pcal-soccer-girls-cypress-2026.txt', sha256: '10db90fa6adec30f0c54a8f891bedf8d5fc8b071b3fda02b349fdd35edbd9672' },
  { division: 'santa-lucia', file: 'pcal-soccer-girls-santa-lucia-2026.txt', sha256: 'c92e72864cca9487f62f55dc54af9a2ac760d8eef1b23841713825b2f37d7a20' },
];

const MONTHS: Readonly<Record<string, number>> = { Jan: 1, Feb: 2 };
const WEEKDAYS: Readonly<Record<string, number>> = { Mon: 1, Tue: 2, Tues: 2, Wed: 3, Weds: 3, Thu: 4, Thur: 4, Thurs: 4, Fri: 5, Sat: 6 };
const DATE_HEADING = /\b(Mon|Tues?|Weds?|Thu(?:rs?)?|Fri|Sat)\s+(Jan|Feb)\s+(\d{1,2})\b/g;
const GAME = /\b([A-Z]{2,4})\s+@\s+([A-Z]{2,4})\b/g;

export interface ParsedPcalSoccer {
  division: DivisionId;
  /** The "Schools" list: each code and the document's own spelling of the school. */
  schools: ReadonlyArray<{ code: string; name: string }>;
  games: ReadonlyArray<{ date: string; away: string; home: string }>;
  times: { varsity: string; jv: string };
  /**
   * The "for all except <School> (<times>)" clauses of the game-times line: a host whose home games start at other
   * times. `jv` is null where the document gives no JV start ("JV to follow").
   */
  hostTimes: ReadonlyArray<{ school: string; varsity: string; jv: string | null }>;
}

const clock = (h: string, m: string, pm: boolean): string => `${String(Number(h) + (pm && Number(h) < 12 ? 12 : 0)).padStart(2, '0')}:${m}`;

/** One division's document text: its schools, its games by date, and its game times. */
export function parsePcalSoccerText(division: DivisionId, text: string): ParsedPcalSoccer {
  const lines = text.split('\n');
  // The schools list runs from "Schools (n):" to the line before "THIS IS A DOUBLE ROUND ROBIN".
  const start = lines.findIndex((l) => /^Schools \(\d+\):/.test(l));
  const end = lines.findIndex((l, i) => i > start && /DOUBLE ROUND ROBIN/.test(l));
  if (start < 0 || end < 0) throw new Error(`${division}: no "Schools" list`);
  const listed = lines.slice(start, end).join(' ').replace(/^Schools \(\d+\):/, '');
  const schools = [...listed.matchAll(/([A-Z][A-Za-z .'-]*?)\s*\(([A-Z]{2,4})\)/g)].map((m) => ({ code: m[2], name: m[1].trim() }));
  // The heading's own count is no check: Mission's "Schools (8)" counts its BYE, Santa Lucia's "Schools (7)" does not.
  if (schools.length === 0) throw new Error(`${division}: the "Schools" list names no school`);

  const timesLine = lines.find((l) => /Back to Back:/.test(l));
  const t = timesLine ? /Back to Back:\s*(\d{1,2}):(\d{2})\s*JV\s*\/\s*(\d{1,2}):(\d{2})\s*V for all/.exec(timesLine) : null;
  if (!t) throw new Error(`${division}: no "Back to Back: <JV>/<V> for all" game times`);
  const times = { jv: clock(t[1], t[2], true), varsity: clock(t[3], t[4], true) };
  const hostTimes = readHostTimes(division, (timesLine as string).slice(t.index + t[0].length));

  let columns: Array<{ at: number; date: string }> = [];
  const games: Array<{ date: string; away: string; home: string }> = [];
  for (const line of lines) {
    const headings = [...line.matchAll(DATE_HEADING)];
    const pairs = [...line.matchAll(GAME)];
    for (const g of pairs) {
      if (columns.length === 0) throw new Error(`${division}: "${g[0]}" before any date heading`);
      if (g[1] === 'BYE' || g[2] === 'BYE') continue;
      const at = g.index ?? 0;
      const column = columns.reduce((best, c) => (Math.abs(c.at - at) < Math.abs(best.at - at) ? c : best));
      games.push({ date: column.date, away: g[1], home: g[2] });
    }
    // A heading row starts a new grid row. A heading on a line that also holds games (the play-in's "Tues Feb 16"
    // beside the last games) names no league date of those games.
    if (headings.length > 0 && pairs.length === 0) {
      columns = headings.map((h) => {
        const month = MONTHS[h[2]];
        const day = Number(h[3]);
        const date = `${YEAR}-${String(month).padStart(2, '0')}-${String(day).padStart(2, '0')}`;
        const weekday = new Date(`${date}T12:00:00Z`).getUTCDay();
        if (weekday !== WEEKDAYS[h[1]]) throw new Error(`${division}: "${h[0]}" is not a ${h[1]} in ${YEAR}`);
        return { at: h.index ?? 0, date };
      });
    }
  }
  return { division, schools, games, times, hostTimes };
}

/**
 * What follows "V for all" on the game-times line: nothing, or " except <School> (<clause>)" (Gabilan: "except
 * Watsonville (JV 5:00; V 6:45)"; Mission: "except Pajaro Valley (3:00 V; JV to follow)"). Each clause part is
 * "JV h:mm", "V h:mm", "h:mm JV", "h:mm V" or "JV to follow"; every start is an afternoon or evening one.
 */
export function readHostTimes(division: DivisionId, rest: string): ParsedPcalSoccer['hostTimes'] {
  const tail = rest.trim();
  if (tail === '') return [];
  const out: Array<{ school: string; varsity: string; jv: string | null }> = [];
  const re = /([A-Z][A-Za-z .'-]*?)\s*\(([^)]*)\)/g;
  const body = /^except\s+/.exec(tail);
  if (!body) throw new Error(`${division}: unreadable game times after "V for all": "${tail}"`);
  const clauses = tail.slice(body[0].length);
  for (const m of clauses.matchAll(re)) {
    let varsity: string | null = null;
    let jv: string | null = null;
    let jvFollows = false;
    for (const part of m[2].split(';').map((x) => x.trim())) {
      const a = /^(JV|V)\s+(\d{1,2}):(\d{2})$/.exec(part) ?? null;
      const b = /^(\d{1,2}):(\d{2})\s+(JV|V)$/.exec(part) ?? null;
      const start = a ? { level: a[1], at: clock(a[2], a[3], true) } : b ? { level: b[3], at: clock(b[1], b[2], true) } : null;
      if (start?.level === 'V') varsity = start.at;
      else if (start) jv = start.at;
      else if (/^JV to follow$/i.test(part)) jvFollows = true;
      else throw new Error(`${division}: unreadable game-time exception "${part}" for ${m[1]}`);
    }
    if (varsity === null || (jv === null && !jvFollows)) throw new Error(`${division}: incomplete game times for ${m[1]}: "${m[2]}"`);
    out.push({ school: m[1].trim(), varsity, jv });
  }
  const leftover = clauses.replace(re, ' ').replace(/\band\b|[\s,]/g, '');
  if (out.length === 0 || leftover !== '') {
    throw new Error(`${division}: unreadable game-time exceptions: "${clauses}"`);
  }
  return out;
}

/** A parsed division's fixtures, each side resolved through the PCAL's own codes and named as the document names it. */
export function fixturesOf(parsed: ParsedPcalSoccer): BundleFixture[] {
  const nameOf = new Map(parsed.schools.map((s) => [s.code, s.name]));
  const resolve = (code: string) => {
    const t = resolveOfficialName('pcal', code);
    if (!t) throw new Error(`${parsed.division}: cannot resolve "${code}"`);
    if (t.division !== parsed.division) throw new Error(`${parsed.division}: "${code}" is ${t.slug}, a ${t.division} team`);
    return t;
  };
  const listed = parsed.schools.map((s) => resolve(s.code).slug).sort();
  const playing = [...new Set(parsed.games.flatMap((g) => [resolve(g.away).slug, resolve(g.home).slug]))].sort();
  if (listed.join() !== playing.join()) throw new Error(`${parsed.division}: the schools list ${listed.join(', ')}, the games ${playing.join(', ')}`);
  // A host's own times: the exception names the school, which the PCAL's names resolve (its codes are the grid's).
  const hostTimes = new Map(
    parsed.hostTimes.map((h) => {
      const t = resolveOfficialName('pcal', h.school);
      if (!t) throw new Error(`${parsed.division}: cannot resolve the game-time exception's "${h.school}"`);
      if (!listed.includes(t.slug)) throw new Error(`${parsed.division}: the game-time exception's "${h.school}" is not in the division`);
      return [t.slug, h] as const;
    }),
  );
  return parsed.games.map((g) => {
    const away = resolve(g.away);
    const home = resolve(g.home);
    const times = hostTimes.get(home.slug) ?? parsed.times;
    return {
      id: officialFixtureId(parsed.division, g.date, { slug: away.slug, name: away.name }, { slug: home.slug, name: home.name }),
      division: parsed.division,
      date: g.date,
      originalDate: null,
      time: times.varsity,
      away: g.away,
      home: g.home,
      awayName: nameOf.get(g.away) ?? g.away,
      homeName: nameOf.get(g.home) ?? g.home,
      jv: { date: g.date, time: times.jv },
    };
  });
}

export function buildBundle(readSource: (file: string) => string = (f) => readFileSync(path.join(SOURCE_DIR, f), 'utf8')): OfficialBundle {
  if (SPORT_ID !== 'soccer') throw new Error('build-pcal-soccer-fixtures: run with SCVAL_SPORT=soccer');
  const fixtures: BundleFixture[] = [];
  const documents: OfficialBundle['documents'] = [];
  for (const src of SOURCES) {
    const config = getDivision(src.division);
    if (!hasOfficialDocument(config)) throw new Error(`${src.division} has no official document`);
    if (config.official.bundledSha256 !== src.sha256) throw new Error(`${src.division}: bundledSha256 is not the document's`);
    const parsed = parsePcalSoccerText(src.division, readSource(src.file));
    if (parsed.times.varsity !== GAME_TIMES.varsity || parsed.times.jv !== GAME_TIMES.jv) {
      throw new Error(`${src.division}: the document's times are varsity ${parsed.times.varsity}, JV ${parsed.times.jv}`);
    }
    documents.push({ division: src.division, url: config.official.revisionCheckUrl ?? config.official.scheduleUrl, sha256: src.sha256, revisionMarker: null });
    fixtures.push(...fixturesOf(parsed));
  }
  const bundle: OfficialBundle = {
    schema: OFFICIAL_BUNDLE_SCHEMA,
    league: 'pcal',
    source: 'pcal-pdf',
    transcribedOn: TRANSCRIBED_ON,
    documents,
    fixtures: fixtures.sort(compareBundleFixtures),
    events: [],
  };
  const parsed = parseOfficialBundle(bundle, 'pcal');
  const rows = bundleToFixtures(parsed);
  for (const src of SOURCES) assertDoubleRoundRobin(rows.filter((f) => f.division === src.division), src.division);
  return parsed;
}

export async function main(argv: readonly string[] = process.argv.slice(2)): Promise<number> {
  const rel = officialSchedulePath('soccer', 'pcal');
  let text: string;
  try {
    text = serializeBundle(buildBundle());
  } catch (e) {
    console.error((e as Error).message);
    return 1;
  }
  const out = path.join(REPO, rel);
  const sha = createHash('sha256').update(text).digest('hex').slice(0, 12);
  if (argv.includes('--check')) {
    let current: string | null = null;
    try {
      current = readFileSync(out, 'utf8');
    } catch {
      current = null;
    }
    if (current !== text) {
      console.error(`${rel} differs from the transcription (${sha}); run SCVAL_SPORT=soccer pnpm build-pcal-soccer-fixtures`);
      return 1;
    }
    console.log(`${rel} is up to date (${sha})`);
    return 0;
  }
  mkdirSync(path.dirname(out), { recursive: true });
  writeFileSync(out, text);
  console.log(`wrote ${rel} (${sha})`);
  return 0;
}

runCliIfMain(import.meta.url, main);
