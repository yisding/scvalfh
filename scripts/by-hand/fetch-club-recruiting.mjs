/**
 * Writes data/volleyball/club-recruiting.json: the recruiting pages and college commitments a club team's season
 * page shows for a player of no tracked roster (DESIGN §43.6; owner decision, 2026-12-13). The file's contract and the
 * rule its pages read it by are src/domain/clubs/club-recruiting.ts; what is read of a page is
 * src/ingest/sources/sportsrecruits-club.ts.
 *
 *   pnpm fetch-club-recruiting:volleyball            read the lists and the profiles, write the file
 *   pnpm fetch-club-recruiting:volleyball --dry-run  the same, written nowhere
 *
 * WHAT IT READS, each address once, a second apart, one at a time:
 *   1. each club's public player list on SportsRecruits. Which list is which club is a person's finding, kept by hand
 *      in the file's own `lists` (a club, the list's address, the club's name there) and carried over: a list is
 *      added there once its club's website or its players show it is the NCVA club's.
 *   2. for each list player kept (`selectListed`: a name the list gives once, on one league roster of the club a
 *      season, in an age group that admits her class where the list gives one; the league rosters are the kept copy,
 *      data/volleyball/club-rosters.json, never read again here), her own public profile, for the college it says she
 *      has committed to and, where the list gave no class, for her class. A player is kept only when her profile
 *      gives the class the list gave (or, the list giving none, a class one of those teams admits); a profile that
 *      does not answer or disagrees leaves her out, and the run says so.
 *
 * It keeps a name, a class, a profile's address and a college. No photo, position, height, school, town or contact
 * is copied. The requests carry a plain browser's client name, as scripts/by-hand/fetch-club-rosters-field-hockey.mjs's
 * do for the same site.
 */

import { readFileSync, writeFileSync } from 'node:fs';
import path from 'node:path';
import { fileURLToPath } from 'node:url';

import { ClubRecruitingFileSchema, classesOfTeam } from '../../src/domain/clubs/club-recruiting';
import { admitsClass, parseAthleteHead, parseClubPlayerList, selectListed } from '../../src/ingest/sources/sportsrecruits-club';
import { SPORT_ID } from '../../src/catalog/sports/current';
import { runCliIfMain } from '../lib/cli';

const REPO = path.resolve(path.dirname(fileURLToPath(import.meta.url)), '..', '..');
const OUT = path.join(REPO, 'data', 'volleyball', 'club-recruiting.json');
const ROSTERS = path.join(REPO, 'data', 'volleyball', 'club-rosters.json');
const PAUSE_MS = 1000;
const UA = 'Mozilla/5.0 (X11; Linux x86_64) AppleWebKit/537.36 (KHTML, like Gecko) Chrome/131.0 Safari/537.36';

const USAGE = 'usage: pnpm fetch-club-recruiting:volleyball [--dry-run]';

/**
 * The teams of each club with a record on the kept league rosters, by the club's slug: what `selectListed` compares a
 * list with. A team's classes are its kept division's ("18s"), which can be narrower than the page's, read from every
 * age group the team entered (an 18s team also in an 18/17 league:
 * src/site/features/club-season/league/team-season-roster.ts `seasonRoster`); the fetch is the stricter of the two, so
 * the page never shows a player the fetch would not keep.
 * @param {{ leagues: { id: string, clubSeason?: string }[], clubSlugs: Record<string, string>, teams: { league: string,
 * division: string, clubId: string | number, url: string, players: { firstName: string, lastName: string }[] }[] }}
 * copy
 * @returns {Map<string, import('../../src/ingest/sources/sportsrecruits-club').RosterTeam[]>}
 */
export function rosterTeams(copy) {
  const seasonOf = new Map(copy.leagues.map((l) => [l.id, l.clubSeason]));
  /** @type {Map<string, import('../../src/ingest/sources/sportsrecruits-club').RosterTeam[]>} */
  const out = new Map();
  for (const t of copy.teams) {
    const club = copy.clubSlugs[`tm2-${t.clubId}`];
    const season = seasonOf.get(t.league);
    const age = /^(\d+)s$/.exec(t.division);
    const classes = season && age ? classesOfTeam(season, [Number(age[1])]) : null;
    if (!club || !season || !classes) continue;
    const team = { season, url: t.url, classes, names: t.players.map((p) => `${p.firstName} ${p.lastName}`.trim()) };
    out.set(club, [...(out.get(club) ?? []), team]);
  }
  return out;
}

/**
 * @param {readonly string[]} argv
 * @param {(url: string) => Promise<string | null>} [getText] the test seam: a page's text, or null when it does not
 * answer
 * @param {() => string} [now]
 * @returns {Promise<number>}
 */
export async function main(argv, getText = fetchText, now = () => new Date().toISOString()) {
  if (argv.includes('--help')) {
    console.log(USAGE);
    return 0;
  }
  const unknown = argv.filter((a) => a !== '--dry-run');
  if (unknown.length > 0) throw new Error(`${USAGE} (unknown: ${unknown.join(' ')})`);
  const previous = ClubRecruitingFileSchema.parse(JSON.parse(readFileSync(OUT, 'utf8')));
  const teams = rosterTeams(JSON.parse(readFileSync(ROSTERS, 'utf8')));
  const fetchedAt = now();
  const lists = [];
  const players = [];
  const leftOut = [];
  for (const list of previous.lists) {
    const html = await getText(list.url);
    if (html === null) throw new Error(`${list.url} did not answer: nothing is written, so the kept file stands`);
    const listed = parseClubPlayerList(html);
    if (listed.length === 0) throw new Error(`${list.url} lists no player: the page changed, or the list was emptied; nothing is written`);
    lists.push({ ...list, listed: listed.length });
    const rows = selectListed(listed, teams.get(list.club) ?? []);
    console.log(`${list.club}: ${listed.length} listed, ${rows.length} profiles to read`);
    for (const row of rows) {
      const p = row.player;
      const page = await getText(p.url);
      const head = page === null ? null : parseAthleteHead(page);
      // Her class is the list's, which her profile must give too; a row with none takes her profile's, which a team
      // that lists her name must admit.
      const classYear = p.classYear ?? head?.classYear ?? null;
      const why =
        head === null
          ? 'no public profile at the list’s address'
          : classYear === null
            ? 'neither the list nor her profile gives a class'
            : head.classYear !== classYear
              ? `her profile gives ${head.classYear ?? 'no class'}`
              : !admitsClass(row, classYear)
                ? 'no team that lists her name admits her profile’s class'
                : null;
      if (head === null || classYear === null || why !== null) {
        leftOut.push(`${list.club}: ${p.name} (${p.classYear ?? 'no class listed'}): ${why}`);
        continue;
      }
      players.push({ club: list.club, name: p.name, classYear, url: p.url, ...(head.commitment ? { commitment: head.commitment } : {}) });
    }
  }
  const file = ClubRecruitingFileSchema.parse({ builtBy: previous.builtBy, fetchedAt, notes: previous.notes, lists, players });
  for (const line of leftOut) console.log(`left out: ${line}`);
  console.log(JSON.stringify({ lists: lists.length, listed: lists.reduce((n, l) => n + l.listed, 0), players: players.length, committed: players.filter((p) => p.commitment).length, leftOut: leftOut.length }));
  if (!argv.includes('--dry-run')) writeFileSync(OUT, `${JSON.stringify(file, null, 1)}\n`);
  return 0;
}

/** @param {number} ms */
const sleep = (ms) => new Promise((r) => setTimeout(r, ms));

/**
 * A page's text, a second after the request; null for a page that is not there (404, 410). Retried twice on a
 * network error, a 429 or a 5xx, further apart each time.
 * @param {string} url
 * @returns {Promise<string | null>}
 */
async function fetchText(url) {
  for (let attempt = 1; ; attempt += 1) {
    /**
     * The status of a response that was refused; null when the request or the reading of its body failed.
     * @type {number | null}
     */
    let status = null;
    try {
      const res = await fetch(url, { headers: { 'user-agent': UA } });
      if (res.ok) {
        const body = await res.text();
        await sleep(PAUSE_MS);
        return body;
      }
      status = res.status;
    } catch (e) {
      // A network error, or a body that broke off part-way (the status was 200): tried again like any other.
      if (attempt >= 3) throw e;
    }
    if (status === 404 || status === 410) {
      await sleep(PAUSE_MS);
      return null;
    }
    if (status !== null && (attempt >= 3 || (status < 500 && status !== 429))) throw new Error(`${status} ${url}`);
    await sleep(PAUSE_MS * 5 * attempt);
  }
}

runCliIfMain(import.meta.url, (argv) => {
  if (SPORT_ID !== 'volleyball') throw new Error(`run it as pnpm fetch-club-recruiting:volleyball (SCVAL_SPORT=volleyball; this is ${SPORT_ID})`);
  return main(argv);
});
