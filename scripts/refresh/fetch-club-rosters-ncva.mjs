#!/usr/bin/env tsx
/**
 * Keep a copy of the public team rosters of the NCVA's Girls Power League, the Northern California region's
 * girls club volleyball league: the high school volleyball rosters are compared with them
 * (`pnpm compare-club-rosters:volleyball`; README, "Club rosters in the other sports"), and since 2026-12-13 (owner
 * decision, DESIGN §43) a team's season page lists its roster from the copy (src/store/clubs/league-rosters.ts):
 *
 *   2026 NCVA Girls Power League (the 2025-26 club season, Jan-May 2026)   TM2Sign event 2136
 *   2027 NCVA Girls Power League (the 2026-27 club season, from Jan 2027)  TM2Sign event 2585
 *
 *   pnpm fetch-club-rosters:volleyball             rewrite data/volleyball/club-rosters.json
 *   pnpm fetch-club-rosters:volleyball --dry-run   fetch and count, write nothing
 *     --out <path>         write somewhere else; the file there is the one `clubSlugs` is carried over from
 *     --fetched-at <iso>   stamp the file, and its notes' dates, with this time (tests)
 *
 * The NCVA runs its events on TM2Sign (ncva.com's results link there). TM2Sign's public JSON API answers a
 * plain request with no login: `api/public/scheduler-teams?filter[event_id]=<event>` lists an event's teams
 * (name, club name, the USAV team code whose first letters give the age group, the team's USAV region), and
 * `api/public/scheduler-teams/<team>/roster` its players (first and last name, jersey) and staff. robots.txt
 * disallows the app's /app/event/ pages, not /api/public/. Read through src/ingest/sources/http.ts (the site's
 * descriptive User-Agent, a 15 s timeout, three tries of a 429, a 5xx, a timeout or a dropped connection; any
 * other 4xx, or an answer that is not JSON, fails at once), one request at a time, starts a second apart, a retry's too (src/ingest/sources/tm2sign.ts's `pacedFetch`); the addresses and the reading of a list are src/ingest/sources/tm2sign.ts's. Run with tsx as the volleyball
 * build, which `pnpm fetch-club-rosters:volleyball` does: the User-Agent names the build's site, so the entry
 * refuses any other. The file keeps its .mjs name, which is written into the file it writes.
 *
 * The team list is one request with no `page`, which the source answers whole (889 rows for the 2026 league on
 * 2026-12-06); should it answer a page, or the 100 rows an unpaged match list stops at, the list is read page by
 * page and held to its count.
 *
 * Read: the girls teams of the NCVA region (region NC, or a team with no region of a club that has NC teams),
 * in the age groups that can hold a player in high school in 2026-27 (below), and in any other age group the
 * league's event file keeps (src/domain/club-season/ncva-events.ts `ages`, by the event's id: the 2026 league's 18s, whose teams have
 * pages), kept for the pages and compared on the classes that can be playing up on it (below). A team listed twice is read once,
 * within one event (`readOnce` below; DATA-SOURCES §1.18, "What identifies a team"):
 *   - a USAV code (`alternate_identifier`) is read in one division: that of its first row by id that has a
 *     `club_team_id`, else of its first row. A row of the code in another division is not read: a 17s or 18s
 *     team's second row, in "18/17 League" beside its championship division (owner's decision, 2026-12-06: three
 *     such rows have no `club_team_id`, and their rosters answer empty);
 *   - a row with no `club_team_id` is not read when its code has a row with one, and only the first such row of a
 *     code is read when none has: the 2026 league's five 18s teams entered in "18 Championship" twice, first with
 *     no `club_team_id` and later with one (2026-12-12; the 2026 18s are not read, the 2027 ones are);
 *   - a row whose `club_team_id` was read already is not read, the rule the kept copy was first read by (a team
 *     entered twice in its own age group under two codes, as Danville 13 Mikey is, one roster; or under one code
 *     with two names, as Vibe 12's is, which was not looked into: the 12s are not read). The row that was read
 *     names each such row (`sameRoster`: their row ids), so the page of a team entered under the other code finds
 *     the one roster.
 * Two rows of one code in one division with two `club_team_id`s are two teams, both read (TuoCo Elite 13/14 and
 * 14s: one code, two rosters with no name in common). A row with no code is not read. Kept
 * per team: league, age group, name, club name, the roster's API address and the classes the age group admits;
 * per player: first and last name and, since 2026-12-13, her jersey number (for the team's page, DESIGN §43.5; never
 * compared). Not kept: staff, and any team id other than TM2Sign's. A roster is read by src/ingest/sources/tm2sign.ts's
 * `normalizeRoster`, which copies the players' two names and number and nothing else. A roster gives no class year,
 * position or school.
 *
 * The age group (USA Volleyball's age definition): in the season ending in year Y, an "A's" team is for
 * players born on or after July 1 of Y-A-1, and a player not playing up was born before July 1 of Y-A.
 * California's school-entry cutoff is September 1, so those players are in the classes of Y-A+17 (born July
 * or August of Y-A-1) and Y-A+18: a 16s team of the 2026 league is the classes of 2027 and 2028. A player
 * playing up (a younger player on an older team) is in a later class, which the comparison admits up to two classes
 * after the youngest of `classYears` (src/ingest/club-rosters/club-rosters.ts; owner's decision, 2026-12-14). The 2026 league's 18s (classes 2025 and 2026) have graduated, so a
 * player of theirs still in high school is one who played up: they are read for their pages and compared on the two
 * classes after theirs, 2027 and 2028 (owner's decision, 2026-12-13: 19 such players found on this season's or last
 * season's high school rosters, the classes of 2027 and 2028; `comparedClassYears`). The 2027 league's 13s (2031 and
 * 2032) are not read: its event file keeps the 14s to the 18s.
 *
 * `clubSlugs` (a TM2Sign club name → the club's slug in data/volleyball/clubs.json) is hand-kept in the file
 * and carried over, all but a name no team of the written copy has (carried teams count): when the source renames a
 * club, its old name's entry is dropped and printed, so the copy never maps a club it holds no team of (a test
 * refuses that), and the club names that are new and unmapped are printed. A person adds the new name to `clubSlugs` in
 * the committed copy by hand; the next fetch keeps it. A club with no entry is compared but never linked. The pages
 * print a kept player's two names on her team's season page and nothing else of the file (DESIGN §43).
 */

import { existsSync, readFileSync, writeFileSync } from 'node:fs';
import path from 'node:path';
import { fileURLToPath } from 'node:url';

import { parseFetchedAtFlag } from '../../src/ingest/pipeline/cli-flags';
import { NCVA_EVENTS } from '../../src/domain/club-season/ncva-events';
import { clubKey } from '../../src/ingest/club-rosters/club-rosters';
import { HttpClient } from '../../src/ingest/sources/http';
import {
  TM2_SPACING_MS,
  UNPAGED_MATCH_ROWS,
  eventUrl,
  pacedFetch,
  parseListPage,
  readPaged,
  rosterUrl,
  teamsUrl,
  tm2signJson,
} from '../../src/ingest/sources/tm2sign/requests';
import { normalizeRoster, usavAge } from '../../src/ingest/sources/tm2sign/normalize';
import { SPORT_ID } from '../../src/catalog/sports/current';
import { runCliIfMain } from '../lib/cli';
import { carryForward, withCarryNote } from '../lib/club-rosters-carry.mjs';

/**
 * The `clubSlugs` a written copy keeps: the previous copy's entries for the clubs its teams (carried ones too) still
 * name. `dropped`: the previous entries of a club no team names now (the source renamed it, or it left the league);
 * `unmapped`: the clubs no team of the previous copy named that have no entry (new to the league, or a new name).
 * @param {Record<string, string>} previous
 * @param {Array<{ clubId: string | number, url: string }>} previousTeams
 * @param {Array<{ clubId: string | number, url: string }>} teams
 */
export function keptClubSlugs(previous, previousTeams, teams) {
  const named = new Set(teams.map((t) => clubKey(t)));
  const before = new Set(previousTeams.map((t) => clubKey(t)));
  const clubSlugs = Object.fromEntries(Object.entries(previous).filter(([k]) => named.has(k)));
  const dropped = Object.keys(previous).filter((k) => !named.has(k)).sort();
  const unmapped = [...named].filter((k) => !(k in clubSlugs) && !before.has(k)).sort();
  return { clubSlugs, dropped, unmapped };
}

const OUT = path.join(path.dirname(fileURLToPath(import.meta.url)), '..', '..', 'data', 'volleyball', 'club-rosters.json');
const USAGE = 'Usage: pnpm fetch-club-rosters:volleyball [--dry-run] [--out <path>] [--fetched-at <iso>]';

/** The high school season the copy is for. */
const SEASON = '26-27';
const SEASON_CLASSES = { first: 2027, last: 2030 };

const LEAGUES = [
  { id: 'ncva-power-2026', eventId: 2136, seasonEnd: 2026, clubSeason: '2025-26', name: '2026 NCVA Girls Power League (the 2025-26 club season)' },
  { id: 'ncva-power-2027', eventId: 2585, seasonEnd: 2027, clubSeason: '2026-27', name: '2027 NCVA Girls Power League (the 2026-27 club season)' },
];

/**
 * Whether the league's event file keeps a team of this age, by the event's id (src/domain/club-season/ncva-events.ts): such a team has
 * a season page, which lists its roster, whether or not the age group holds a class in high school this season.
 * @param {number} eventId
 * @param {number} age
 */
export function eventKeepsAge(eventId, age) {
  return NCVA_EVENTS.some((e) => e.eventId === eventId && age >= e.ages.min && age <= e.ages.max);
}

/**
 * The rows the read-once rule leaves unread because a row that is read has their registered team (`club_team_id`)
 * under another code: read row id → those rows' ids, in id order. A row of the read row's own code (a 17s team's
 * second row) is the same team wherever a team is found by its code, and is not named; a row with no `club_team_id`
 * is in neither side.
 * @template {{ id: number, alternate_identifier: string, club_team_id: number | null }} T
 * @param {readonly T[]} eligible
 * @param {ReadonlySet<number>} read the ids `readOnce` kept
 * @returns {Map<number, number[]>}
 */
export function sameRosterRows(eligible, read) {
  /** @type {Map<number, T>} */
  const readOf = new Map();
  for (const t of eligible) if (read.has(t.id) && t.club_team_id != null) readOf.set(t.club_team_id, t);
  /** @type {Map<number, number[]>} */
  const out = new Map();
  for (const t of [...eligible].sort((a, b) => a.id - b.id)) {
    if (read.has(t.id) || t.club_team_id == null) continue;
    const of = readOf.get(t.club_team_id);
    if (of === undefined || of.alternate_identifier === t.alternate_identifier) continue;
    out.set(of.id, [...(out.get(of.id) ?? []), t.id]);
  }
  return out;
}

/** The classes an age group admits in the season ending in `seasonEnd` (see the header). */
export function ageGroupClassYears(age, seasonEnd) {
  return [seasonEnd - age + 17, seasonEnd - age + 18];
}

/**
 * The classes in high school this season a team of the age group is compared on: those its age group admits;
 * where all of them have graduated (the 2026 league's 18s), the two classes after them, the players playing up one
 * or two years (see the header). Empty for an age group too young for high school.
 * @param {number} age
 * @param {number} seasonEnd
 * @param {{ first: number; last: number }} season
 */
export function comparedClassYears(age, seasonEnd, season) {
  const [first, last] = ageGroupClassYears(age, seasonEnd);
  const years = last < season.first ? [last + 1, last + 2] : [first, last];
  return years.filter((y) => y >= season.first && y <= season.last);
}

/**
 * The command line (see USAGE). An unknown flag, or a flag missing its value, throws.
 * @param {readonly string[]} argv
 * @returns {{ out: string; dryRun: boolean; fetchedAt: string | null; help: boolean }}
 */
function parseArgs(argv) {
  /** @type {{ out: string; dryRun: boolean; fetchedAt: string | null; help: boolean }} */
  const args = { out: OUT, dryRun: false, fetchedAt: null, help: false };
  for (let i = 0; i < argv.length; i++) {
    const flag = argv[i];
    const value = () => {
      const v = argv[++i];
      if (v === undefined || v.startsWith('--')) throw new Error(`${flag} needs a value\n${USAGE}`);
      return v;
    };
    if (flag === '--out') args.out = path.resolve(value());
    else if (flag === '--dry-run') args.dryRun = true;
    // Written as UTC whatever offset it was given in: the file's schema takes no other form.
    else if (flag === '--fetched-at') args.fetchedAt = new Date(parseFetchedAtFlag(value())).toISOString();
    else if (flag === '--help') args.help = true;
    else throw new Error(`unknown flag ${flag}\n${USAGE}`);
  }
  return args;
}

/**
 * The rows to read of one event's team rows, each team once, in id order (the header's rule). Pure: it reads only
 * each row's `id`, `alternate_identifier`, `event_division_id` and `club_team_id`, and every row must have a code.
 * @template {{ id: number, alternate_identifier: string, event_division_id: number, club_team_id: number | null }} T
 * @param {readonly T[]} rows
 * @returns {T[]}
 */
export function readOnce(rows) {
  const sorted = [...rows].sort((a, b) => a.id - b.id);
  // A code's division: that of its first row by id with a club_team_id, else of its first row. The row with the
  // id is the registered team; a row without one beside it is the same team entered by hand, and reads empty.
  /** @type {Map<string, number>} */
  const codeDivision = new Map();
  /** @type {Set<string>} the codes with a row that has a club_team_id */
  const registered = new Set();
  for (const t of sorted) {
    if (t.club_team_id == null || registered.has(t.alternate_identifier)) continue;
    registered.add(t.alternate_identifier);
    codeDivision.set(t.alternate_identifier, t.event_division_id);
  }
  for (const t of sorted) if (!codeDivision.has(t.alternate_identifier)) codeDivision.set(t.alternate_identifier, t.event_division_id);
  const seenClubTeams = new Set();
  /** @type {Set<string>} the unregistered codes whose one row is taken */
  const seenBare = new Set();
  const kept = [];
  for (const t of sorted) {
    if (codeDivision.get(t.alternate_identifier) !== t.event_division_id) continue;
    if (t.club_team_id == null) {
      if (registered.has(t.alternate_identifier) || seenBare.has(t.alternate_identifier)) continue;
      seenBare.add(t.alternate_identifier);
    } else {
      if (seenClubTeams.has(t.club_team_id)) continue;
      seenClubTeams.add(t.club_team_id);
    }
    kept.push(t);
  }
  return kept;
}

/**
 * Every team row of an event: one unpaged request, which the source answers whole; page by page if it does not
 * (an envelope, or exactly the rows an unpaged match list stops at).
 * @param {(url: string) => Promise<unknown>} get
 * @param {number} eventId
 * @returns {Promise<any[]>}
 */
async function teamRows(get, eventId) {
  const unpaged = parseListPage(await get(teamsUrl(eventId)));
  if (unpaged.page === null && unpaged.rows.length !== UNPAGED_MATCH_ROWS) return unpaged.rows;
  return readPaged((page) => teamsUrl(eventId, page), get);
}

/**
 * @param {readonly string[]} argv
 * @param {typeof fetch} [fetchImpl] the test seam (HttpClient's)
 * @param {(ms: number) => Promise<void>} [sleep] the test seam for the pacing and the client's backoff
 * @param {() => number} [now] the test seam for the pacing's clock (performance.now)
 * @returns {Promise<number>}
 */
export async function main(argv, fetchImpl = globalThis.fetch, sleep = undefined, now = undefined) {
  const args = parseArgs(argv);
  if (args.help) {
    console.log(USAGE);
    return 0;
  }
  // The pacing is the paced fetch's, which spaces every attempt a second apart, retries included; the client's
  // own gate would space only the first try of each address, so it is left at 0, one request at a time.
  const paced = pacedFetch(fetchImpl, { spacingMs: TM2_SPACING_MS, ...(sleep ? { sleep } : {}), ...(now ? { now } : {}) });
  const http = new HttpClient({ concurrency: 1, spacingMs: 0, onLog: (line) => console.log(line), fetchImpl: paced, ...(sleep ? { sleep } : {}) });
  /** @param {string} url */
  const get = (url) => tm2signJson(http, url);
  // Each read is the clock's, as before, unless --fetched-at pins it.
  const stamp = () => args.fetchedAt ?? new Date().toISOString();
  const previous = existsSync(args.out) ? JSON.parse(readFileSync(args.out, 'utf8')) : null;
  const teams = [];
  const notes = [];
  /** @type {Set<string>} `<league>#<row id>`: the rows a league still lists that the read-once rule leaves unread */
  const unread = new Set();
  for (const league of LEAGUES) {
    const all = await teamRows(get, league.eventId);
    const ncClubs = new Set(all.filter((t) => t.region === 'NC').map((t) => t.club_name));
    const eligible = [];
    for (const t of all) {
      const age = usavAge(t.alternate_identifier);
      if (age === null) continue;
      if (!(t.region === 'NC' || ((t.region === null || t.region === '') && ncClubs.has(t.club_name)))) continue;
      const [first, last] = ageGroupClassYears(age, league.seasonEnd);
      // No class of its own in high school this season: read only where the league's event file keeps the age (its
      // teams have pages), and compared on the classes playing up on it (`comparedClassYears`).
      if ((last < SEASON_CLASSES.first || first > SEASON_CLASSES.last) && !eventKeepsAge(league.eventId, age)) continue;
      eligible.push({ t, age, classYears: comparedClassYears(age, league.seasonEnd, SEASON_CLASSES) });
    }
    const once = new Set(readOnce(eligible.map(({ t }) => t)).map((t) => t.id));
    const wanted = eligible.filter(({ t }) => once.has(t.id)).sort((a, b) => a.t.id - b.t.id);
    for (const { t } of eligible) if (!once.has(t.id)) unread.add(`${league.id}#${t.id}`);
    const sameRoster = sameRosterRows(eligible.map(({ t }) => t), once);
    let read = 0;
    let filled = 0;
    for (const { t, age, classYears } of wanted) {
      const url = rosterUrl(t.id);
      const roster = await get(url);
      read += 1;
      /** @type {ReturnType<typeof normalizeRoster>} */
      let named;
      try {
        named = normalizeRoster(roster);
      } catch (err) {
        // An answer that is not a roster stops the run, so it is never written as a team with no players.
        throw new Error(`tm2sign: ${url} did not answer a roster`, { cause: err });
      }
      const players = named.map(({ firstName, lastName, number }) => ({
        firstName,
        lastName,
        gradYear: null,
        position: null,
        playerType: null,
        ...(number !== null ? { number } : {}),
      }));
      if (players.length > 0) filled += 1;
      teams.push({
        league: league.id,
        division: `${age}s`,
        teamId: t.id,
        teamName: t.name,
        clubId: t.club_name,
        clubName: t.club_name,
        url,
        classYears,
        ...(sameRoster.has(t.id) ? { sameRoster: sameRoster.get(t.id) } : {}),
        hidden: 0,
        tooYoung: 0,
        players,
      });
      if (read % 50 === 0) console.log(`${league.id}: ${read}/${wanted.length} rosters read, ${filled} with players`);
    }
    console.log(`${league.id}: ${read} rosters read, ${filled} with players`);
    notes.push(`${league.name}: ${read} teams read on ${new Date(stamp()).toISOString().slice(0, 10)}, ${filled} listing players.`);
  }
  const leagueEntries = LEAGUES.map((l) => ({ id: l.id, name: l.name, eventId: l.eventId, url: eventUrl(l.eventId), clubSeason: l.clubSeason }));
  // A row the rule leaves unread is the same team as a row that was read, so it is not a team the league dropped:
  // it is never carried forward, whatever an earlier copy read from it.
  const carried = carryForward({
    previous: previous && { ...previous, teams: (previous.teams ?? []).filter((t) => !unread.has(`${t.league}#${t.teamId}`)) },
    teams,
    leagues: leagueEntries,
    readLeagues: new Set(LEAGUES.map((l) => l.id)),
    today: new Date(stamp()).toISOString().slice(0, 10),
  });
  teams.splice(0, teams.length, ...carried.teams);
  if (carried.emptied + carried.gone > 0) console.log(`carried forward: ${carried.emptied} emptied, ${carried.gone} gone`);
  const slugs = keptClubSlugs(previous?.clubSlugs ?? {}, previous?.teams ?? [], teams);
  if (slugs.dropped.length > 0) console.log(`clubSlugs: dropped ${slugs.dropped.length} club name${slugs.dropped.length === 1 ? '' : 's'} no team of the copy has now: ${slugs.dropped.join(', ')}`);
  if (slugs.unmapped.length > 0) console.log(`clubSlugs: ${slugs.unmapped.length} new club name${slugs.unmapped.length === 1 ? '' : 's'} with no record mapped: ${slugs.unmapped.join(', ')}`);
  const counts = {
    teams: teams.length,
    players: teams.reduce((n, t) => n + t.players.length, 0),
    hidden: 0,
    tooYoung: 0,
    emptyTeams: teams.filter((t) => t.players.length === 0).length,
  };
  const file = {
    builtBy:
      'pnpm fetch-club-rosters:volleyball (scripts/fetch-club-rosters-ncva.mjs): the public team rosters of the NCVA Girls Power League, read from TM2Sign\'s public API (the NCVA\'s own event system). clubSlugs is kept by hand and carried over.',
    fetchedAt: stamp(),
    season: SEASON,
    notes: [
      'A kept copy of the public team rosters of the NCVA Girls Power League (USA Volleyball\'s Northern California region), so a high school roster can be compared with them (pnpm compare-club-rosters:volleyball) without reading the league\'s pages again. Rendered since 2026-12-13 (owner decision): a team\'s season page lists its players by the two names and the jersey number kept here, and nothing else of the file is shown.',
      'A TM2Sign roster gives each player\'s first and last name and jersey, and nothing else: no class year, position or school. A team is compared on the classes its age group admits (classYears; USA Volleyball\'s July 1 age definition and California\'s September 1 school cutoff), and a player playing up on an older team is matched up to two classes after them (lib/players/club-rosters.ts, since 2026-12-14); a team whose own classes have all graduated is compared on the two classes after them (below).',
      'Kept per player: first and last name and, since 2026-12-13, her jersey number (shown on her team\'s page; never compared). Not kept: staff, and the 2027 league\'s 13s and younger, which hold no player in high school in 2026-27 and have no page (a 13s team of the 2026 league holds the class of 2030 born in July or August 2012 only). The 2026 league\'s 18s (the classes of 2025 and 2026) have graduated: they are kept for their teams\' pages and compared on the classes of 2027 and 2028, the players who played up on them (owner decision, 2026-12-13).',
      ...withCarryNote(notes, carried.note),
    ],
    leagues: carried.leagues,
    clubSlugs: slugs.clubSlugs,
    counts,
    teams,
  };
  console.log(JSON.stringify(counts));
  if (!args.dryRun) writeFileSync(args.out, `${JSON.stringify(file, null, 1)}\n`);
  return 0;
}

runCliIfMain(import.meta.url, (argv) => {
  if (SPORT_ID !== 'volleyball') {
    throw new Error(
      `run it as pnpm fetch-club-rosters:volleyball (SCVAL_SPORT=volleyball; this is ${SPORT_ID}): the requests name the build's site in their User-Agent`,
    );
  }
  return main(argv);
});
