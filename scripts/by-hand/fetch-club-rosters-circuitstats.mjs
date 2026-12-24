#!/usr/bin/env node
/**
 * Add the Nike EYBL and Under Armour Association (UAA) team rosters of the programs data/basketball/clubs.json has a
 * record for (Oakland Soldiers' EYBL teams) to data/basketball/club-rosters.json, from Circuit Stats
 * (www.circuitstats.com), so the high school basketball rosters can be compared with them as with The Passport's
 * (`pnpm compare-club-rosters:basketball`; README, "Club rosters in the other sports").
 *
 * Circuit Stats keeps box-score stats for the EYBL, UAA and adidas 3SSB Platinum circuits' 15U, 16U and 17U teams.
 * Its pages are plain HTML and its robots.txt allows every crawler: `/<circuit>/<age>/teams` lists a circuit's teams
 * in an age group, `/<circuit>/<age>/team/<slug>` a team's players (each with a box-score line; the paid part of the
 * site is the comparisons and leaders, not these pages). One request at a time, a second apart.
 *
 * A team page lists the players who recorded a box score in the circuit's season (spring and summer: the 2025-26
 * club season), by name only: no class year, school, hometown, jersey or player id. A row the site names with a
 * placeholder is counted in `hidden` (isPlaceholder). A team is compared on the classes
 * its age group admits (`classYears`): the circuits' age groups are by grade, so the 2026 17U teams are the class of
 * 2027, and the class below it is admitted too (a player playing up: on The Passport's 2025-26 rosters 23% of the 17U
 * rows are a class of 2028 player and 22% of the 16U rows a 2029 one). A player held back to a younger team is never
 * matched.
 *
 * Read: the EYBL and UAA teams (UAA's 15U second session too) whose name is that of a program clubs.json has a
 * record for. Not read: 3SSB (The Passport has its rosters with each player's class year, and
 * scripts/by-hand/fetch-club-rosters-passport.mjs reads them), and teams of programs with no record.
 *
 * The Circuit Stats teams and leagues of the file are replaced, and everything else in it (The Passport's teams,
 * `clubSlugs`, which is hand-kept) is left as it is; `pnpm fetch-club-rosters:basketball` carries these over in turn.
 *
 *   pnpm fetch-club-rosters:basketball-circuitstats             update data/basketball/club-rosters.json
 *   pnpm fetch-club-rosters:basketball-circuitstats --dry-run   fetch and count, write nothing
 */

import { readFileSync, writeFileSync } from 'node:fs';
import path from 'node:path';
import { fileURLToPath } from 'node:url';

import { carryForward } from '../lib/club-rosters-carry.mjs';

const ROOT = path.join(path.dirname(fileURLToPath(import.meta.url)), '..', '..');
const OUT = path.join(ROOT, 'data', 'basketball', 'club-rosters.json');
const DRY_RUN = process.argv.includes('--dry-run');
const SITE = 'https://www.circuitstats.com';
const PAUSE_MS = 1000;
/** The circuits' season the site carries (its pages say "2026 Season"): spring and summer 2026. */
const CIRCUIT_SEASON = 2026;
const FIRST_CLASS = 2027;
const LAST_CLASS = 2030;
/** Each list of teams read: the circuit, the age group, the list's path and its name. */
const LISTS = [
  { circuit: 'eybl', age: 15, list: '/eybl/u15/teams', name: 'Nike EYBL 15U' },
  { circuit: 'eybl', age: 16, list: '/eybl/u16/teams', name: 'Nike EYBL 16U' },
  { circuit: 'eybl', age: 17, list: '/eybl/u17/teams', name: 'Nike EYBL 17U' },
  { circuit: 'uaa', age: 15, list: '/uaa/u15/teams', name: 'Under Armour Association 15U' },
  { circuit: 'uaa', age: 15, list: '/uaa/u15/session2/teams', name: 'Under Armour Association 15U, session 2' },
  { circuit: 'uaa', age: 16, list: '/uaa/u16/teams', name: 'Under Armour Association 16U' },
  { circuit: 'uaa', age: 17, list: '/uaa/u17/teams', name: 'Under Armour Association 17U' },
];
/** A kept team of this source: its page is one of the site's circuit pages. */
const PAGE = /^https:\/\/www\.circuitstats\.com\/(eybl|uaa|3ssb)\//;

const sleep = (ms) => new Promise((r) => setTimeout(r, ms));
async function getHtml(url) {
  for (let attempt = 1; ; attempt += 1) {
    try {
      const res = await fetch(url, { headers: { accept: 'text/html' } });
      if (res.ok) {
        const body = await res.text();
        await sleep(PAUSE_MS);
        return body;
      }
      if (attempt >= 3 || (res.status < 500 && res.status !== 429)) throw new Error(`${res.status} ${url}`);
    } catch (e) {
      if (attempt >= 3) throw e;
    }
    await sleep(PAUSE_MS * 5 * attempt);
  }
}

const ENTITIES = { amp: '&', lt: '<', gt: '>', quot: '"', apos: "'", nbsp: ' ', rsquo: '’', lsquo: '‘', middot: '·', ndash: '–' };
export const unescapeHtml = (s) =>
  s
    .replace(/&#(\d+);/g, (_, n) => String.fromCodePoint(Number(n)))
    .replace(/&#x([0-9a-f]+);/gi, (_, n) => String.fromCodePoint(parseInt(n, 16)))
    .replace(/&([a-z]+);/gi, (m, n) => ENTITIES[n.toLowerCase()] ?? m)
    .replace(/\s+/g, ' ')
    .trim();

/**
 * A team list's teams: each card's page and name. A page without the list's cards (an error page served as 200) is
 * refused, so a failed read never replaces the kept teams.
 */
export function parseTeamList(html) {
  if (!html.includes('class="t-card"')) throw new Error('not a Circuit Stats team list: no team cards');
  return [...html.matchAll(/<a class="t-card" href="([^"]+)">.*?<div class="t-name">(.*?)<\/div>/gs)].map((m) => ({
    path: m[1],
    slug: m[1].split('/').at(-1),
    name: unescapeHtml(m[2]),
  }));
}

/**
 * A team page's players, as its box table lists them (the pinned Team Avg row has no player link). A link's text is
 * the name alone: a link holding markup is not read. A page without the box table is refused, as above; a table with
 * no player rows is an empty roster.
 */
export function parseTeamPage(html) {
  if (!html.includes('class="box-table')) throw new Error('not a Circuit Stats team page: no box table');
  return [...html.matchAll(/<a class="player-link" href="\/player\/[^"]+">([^<]*)<\/a>/g)].map((m) => unescapeHtml(m[1]));
}

/**
 * The classes a circuit age group admits in a season: its own grade's (a 17U team of the 2026 season is the class of
 * 2027) and the one below it, playing up. 15U of 2026 is [2029, 2030].
 */
export function circuitClassYears(age, circuitSeason) {
  const own = circuitSeason + 18 - age;
  return [own, own + 1];
}

/** "Judah Van Ewijk" → Judah / Van Ewijk: the first word is the given name. */
export function splitName(full) {
  const i = full.indexOf(' ');
  return i === -1 ? { firstName: full, lastName: '' } : { firstName: full.slice(0, i), lastName: full.slice(i + 1) };
}

/**
 * A row the site names with a placeholder ("place place", 2026-11-29, Oakland Soldiers' 16U): a player it has no
 * name for. Counted in `hidden`, never kept. A real name has a capital letter.
 */
export const isPlaceholder = (name) => !/[A-Z]/.test(name);

const fold = (s) => s.toLowerCase().replace(/[^a-z0-9]+/g, ' ').trim();

async function main() {
  const clubs = JSON.parse(readFileSync(path.join(ROOT, 'data', 'basketball', 'clubs.json'), 'utf8')).clubs;
  const clubNames = clubs.flatMap((c) => [c.name, c.shortName, ...c.aliases]).filter(Boolean).map(fold);
  const isKnownProgram = (name) => clubNames.some((n) => fold(name) === n || fold(name).startsWith(`${n} `));
  const clubSeason = `${CIRCUIT_SEASON - 1}-${String(CIRCUIT_SEASON % 100).padStart(2, '0')}`;

  const leagues = [];
  const teams = [];
  for (const l of LISTS) {
    const id = `circuitstats-${l.list.split('/').filter((x) => x !== '' && x !== 'teams').join('-')}`;
    const listed = parseTeamList(await getHtml(`${SITE}${l.list}`));
    const wanted = listed.filter((t) => isKnownProgram(t.name));
    console.log(`${l.name}: ${listed.length} teams, ${wanted.length} of programs clubs.json has (${wanted.map((t) => t.name).join(', ') || 'none'})`);
    const classYears = circuitClassYears(l.age, CIRCUIT_SEASON).filter((y) => y >= FIRST_CLASS && y <= LAST_CLASS);
    for (const t of wanted) {
      const url = `${SITE}${t.path}`;
      const all = parseTeamPage(await getHtml(url));
      const names = all.filter((n) => !isPlaceholder(n));
      teams.push({
        league: id,
        division: `${l.age}U`,
        teamId: t.slug,
        teamName: `${t.name} ${l.circuit.toUpperCase()} ${l.age}U`,
        clubId: t.slug,
        clubName: t.name,
        url,
        classYears,
        hidden: all.length - names.length,
        tooYoung: 0,
        players: names.map((n) => ({ ...splitName(n), gradYear: null, position: null, playerType: null })),
      });
    }
    leagues.push({ id, name: `${l.name} (Circuit Stats, ${CIRCUIT_SEASON} season)`, url: `${SITE}${l.list}`, clubSeason });
  }

  // Read the file only now, after the network reads, and write it straight after with nothing awaited in between: a
  // Passport fetch that wrote while this one was reading is kept (scripts/by-hand/fetch-club-rosters-passport.mjs does the same).
  const file = JSON.parse(readFileSync(OUT, 'utf8'));
  const isOurs = (t) => PAGE.test(t.url);
  const used = new Set(teams.map((t) => t.league));
  const note = `Circuit Stats (pnpm fetch-club-rosters:basketball-circuitstats, scripts/fetch-club-rosters-circuitstats.mjs, read ${new Date().toISOString().slice(0, 10)}): the EYBL and UAA teams of programs clubs.json has a record for, each with the players who recorded a box score in the ${CIRCUIT_SEASON} circuit season (the ${clubSeason} club season). A name only; a team carries the classes its grade-based age group admits and the class below it (classYears).`;
  const kept = file.teams.filter((t) => !isOurs(t));
  // A team whose roster an earlier read listed and this one does not is kept (scripts/lib/club-rosters-carry.mjs).
  const carried = carryForward({
    previous: { fetchedAt: file.fetchedAt, teams: file.teams.filter(isOurs), leagues: file.leagues },
    teams,
    leagues: leagues.filter((l) => used.has(l.id)),
    readLeagues: new Set(file.teams.filter(isOurs).map((t) => t.league)),
    today: new Date().toISOString().slice(0, 10),
  });
  if (carried.emptied + carried.gone > 0) console.log(`Circuit Stats carried forward: ${carried.emptied} emptied, ${carried.gone} gone`);
  const carryNote = carried.note === null ? [] : [`Circuit Stats ${carried.note.charAt(0).toLowerCase()}${carried.note.slice(1)}`];
  const out = {
    ...file,
    fetchedAt: new Date().toISOString(),
    notes: [...file.notes.filter((n) => !n.startsWith('Circuit Stats ')), note, ...carryNote],
    leagues: [...file.leagues.filter((l) => !l.id.startsWith('circuitstats-')), ...carried.leagues],
    teams: [...kept, ...carried.teams],
  };
  out.counts = {
    teams: out.teams.length,
    players: out.teams.reduce((n, t) => n + t.players.length, 0),
    hidden: out.teams.reduce((n, t) => n + t.hidden, 0),
    tooYoung: out.teams.reduce((n, t) => n + t.tooYoung, 0),
    emptyTeams: out.teams.filter((t) => t.players.length === 0).length,
  };
  console.log(`Circuit Stats: ${teams.length} teams, ${teams.reduce((n, t) => n + t.players.length, 0)} players; file ${JSON.stringify(out.counts)}`);
  if (!DRY_RUN) writeFileSync(OUT, `${JSON.stringify(out, null, 1)}\n`);
}

if (process.argv[1] === fileURLToPath(import.meta.url)) {
  main().catch((e) => {
    console.error(e);
    process.exit(1);
  });
}
