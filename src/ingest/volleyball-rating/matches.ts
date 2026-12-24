/**
 * The matches a volleyball club rating reads: every captured event of data/volleyball/ranking-results/ as one list, each
 * team known by its USA Volleyball code within a season (./team-code.ts). For scripts and tests (node:fs); no page imports it.
 *
 * - A forfeit does not count: a match in which one side never scored a point tells who came, not who is better.
 * - A set won by more than the rules allow was typed wrong (`19-252`, `24-262`): the winner is read as stopping where a
 *   set ends, at 25, or 15 in a deciding set, or two points clear past that.
 * - A match two events both hold (a league weekend kept by two companies) counts once.
 * - A team with no code takes the code of the one team of that season printed under the same name; about two in three
 *   such teams have one. Failing that it is the team its club, age and name make it, at every event of the season; and a
 *   team whose club is not known either is a team of its own at each event.
 */

import { readdirSync, readFileSync } from 'node:fs';
import path from 'node:path';

import { isHomeClub, NOT_A_CLUB, PRINTED_CLUBS, SAME_CLUB, UNCODED_CLUBS } from './home-clubs';
import { VolleyballResultsSchema, type VolleyballResults } from './results-schema';
import { readCode } from './team-code';

export const RESULTS_DIR = 'data/volleyball/ranking-results';
export const REPO_ROOT = path.resolve(import.meta.dirname, '..', '..', '..');

export interface RatedTeam {
  /** Its season and code; or, with no code, its season, club, age and name; or, with no club either, its season, event and place in the event's list. */
  key: string;
  season: string;
  code: string | null;
  /** The age group it is registered in, or, with no code, the age its name or division prints; null when neither does. */
  age: number | null;
  /** Its club, by code and region (TeamCode.club) or ./home-clubs.ts's own name for it, or null when none is known. */
  club: string | null;
  number: number | null;
  /** True for a team of the region the rating ranks. */
  home: boolean;
  /** Its name as last printed. */
  name: string | null;
}

export interface RatedMatch {
  event: string;
  season: string;
  /** YYYY-MM-DD. */
  date: string;
  teams: [RatedTeam, RatedTeam];
  /** Each set's points, the first team's first. */
  sets: [number, number][];
}

export interface RatedResults {
  events: { id: string; name: string; season: string; url: string }[];
  /** By day, then in the events' own order. */
  matches: RatedMatch[];
  teams: Map<string, RatedTeam>;
  /** Every club's printed names, by how often each is printed, the most frequent first; the latest season's before others. */
  clubNames: Map<string, string>;
}

/** A printed name for comparison: case, punctuation and spacing are written differently at each event. */
const plain = (s: string) => s.toLowerCase().replace(/[^a-z0-9]+/g, ' ').trim();

/** The age a division or a team name prints first: `16 Open`, `U14`, `Vision 15 Gold`. */
function printedAge(text: string | null): number | null {
  const m = /(?:^|[^0-9])(1[0-8])(?![0-9])/.exec(text ?? '');
  return m ? Number(m[1]) : null;
}

/** A set as it can have been played: past 25 (15 in a deciding set) a set ends two points clear. */
export function readSet([a, b]: readonly [number, number], deciding: boolean): [number, number] {
  const [most, least] = [Math.max(a, b), Math.min(a, b)];
  if (most <= 25 || most - least <= 2) return [a, b];
  const end = Math.max(deciding ? 15 : 25, least + 2);
  return a > b ? [end, b] : [a, end];
}

function clubOf(code: string): string | null {
  const { club } = readCode(code);
  return NOT_A_CLUB.has(club) ? null : (SAME_CLUB[club] ?? club);
}

export function readResultFiles(root: string = REPO_ROOT): VolleyballResults[] {
  const dir = path.join(root, RESULTS_DIR);
  return readdirSync(dir)
    .filter((f) => f.endsWith('.json'))
    .sort()
    .map((f) => {
      const file = VolleyballResultsSchema.parse(JSON.parse(readFileSync(path.join(dir, f), 'utf8')));
      if (`${file.id}.json` !== f) throw new Error(`volleyball rating: ${f} holds event ${file.id}`);
      return file;
    });
}

export function rateableMatches(files: readonly VolleyballResults[]): RatedResults {
  const names = printedNames(files);
  const teams = new Map<string, RatedTeam>();
  const matches: RatedMatch[] = [];
  const heldBy = new Map<string, string>();
  for (const file of files) {
    const { season } = file;
    const own = file.teams.map(([code, name, club], i): RatedTeam => {
      const known = code ?? names.codeOf(season, name!);
      const clubKey = known ? clubOf(known) : names.clubOf(club);
      const age = known ? readCode(known).age : printedAge(name);
      const key = `${season}|${known ?? (clubKey ? `${clubKey}|${age}|${plain(name!)}` : `${file.id}#${i}`)}`;
      const before = teams.get(key);
      if (before) {
        if (name) before.name = name;
        return before;
      }
      const team: RatedTeam = {
        key,
        season,
        code: known,
        age,
        club: clubKey,
        number: known ? readCode(known).number : null,
        home: isHomeClub(clubKey),
        name,
      };
      teams.set(key, team);
      return team;
    });
    for (const [date, division, a, b, score] of file.matches) {
      const [one, two] = [own[a]!, own[b]!];
      const printed = score.split(' ').map((s) => s.split('-').map(Number) as [number, number]);
      const sets = printed.map((s, i) => readSet(s, i >= 2 && i === printed.length - 1));
      if (one === two || sets.every(([x]) => x === 0) || sets.every(([, y]) => y === 0)) continue;
      for (const t of [one, two]) t.age ??= printedAge(file.divisions[division]!);
      const id = [date, ...[one.key, two.key].sort(), ...sets.map((s) => [...s].sort((x, y) => x - y).join('-'))].join('|');
      const holder = heldBy.get(id);
      if (holder !== undefined && holder !== file.id) continue;
      heldBy.set(id, file.id);
      matches.push({ event: file.id, season, date, teams: [one, two], sets });
    }
  }
  matches.sort((x, y) => (x.date < y.date ? -1 : x.date > y.date ? 1 : 0));
  return { events: files.map(({ id, name, season, url }) => ({ id, name, season, url })), matches, teams, clubNames: names.clubNames };
}

export const readRatedMatches = (root: string = REPO_ROOT): RatedResults => rateableMatches(readResultFiles(root));

/** What the coded teams' printed names say of the others: a team name's one code in a season, a club name's club. */
function printedNames(files: readonly VolleyballResults[]) {
  const codes = new Map<string, Set<string>>();
  const clubs = new Map<string, Map<string, number>>();
  const printed = new Map<string, Map<string, { season: string; times: number }>>();
  for (const file of files) {
    for (const [code, name, club] of file.teams) {
      if (!code) continue;
      if (name) {
        const key = `${file.season}|${plain(name)}`;
        codes.set(key, (codes.get(key) ?? new Set()).add(code));
      }
      if (club) {
        const own = clubOf(code);
        if (own === null) continue;
        const seen = clubs.get(plain(club)) ?? new Map<string, number>();
        clubs.set(plain(club), seen.set(own, (seen.get(own) ?? 0) + 1));
        const spellings = printed.get(own) ?? new Map<string, { season: string; times: number }>();
        const spelling = spellings.get(club) ?? { season: file.season, times: 0 };
        spellings.set(club, { season: file.season > spelling.season ? file.season : spelling.season, times: spelling.times + 1 });
        printed.set(own, spellings);
      }
    }
  }
  const best = <T>(entries: Iterable<[string, T]>, after: (x: T, y: T) => number) => [...entries].sort((x, y) => after(x[1], y[1]) || (x[0] < y[0] ? -1 : 1))[0]![0];
  return {
    codeOf(season: string, name: string): string | null {
      const found = codes.get(`${season}|${plain(name)}`);
      return found?.size === 1 ? [...found][0]! : null;
    },
    clubOf(club: string | null): string | null {
      const found = club ? clubs.get(plain(club)) : undefined;
      return found ? best(found, (x, y) => y - x) : (PRINTED_CLUBS[plain(club ?? '')] ?? null);
    },
    clubNames: new Map([...Object.entries(UNCODED_CLUBS), ...[...printed].map(([club, spellings]): [string, string] => [club, best(spellings, (x, y) => (x.season < y.season ? 1 : x.season > y.season ? -1 : y.times - x.times))])]),
  };
}
