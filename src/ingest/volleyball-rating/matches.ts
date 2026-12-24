/**
 * The matches a volleyball club rating reads: every captured event of data/volleyball/ranking-results/ as one list, each
 * team known within a season by its USA Volleyball code and its printed name (./same-team.ts). For scripts and tests
 * (node:fs); no page imports it.
 *
 * - A forfeit does not count: a match in which one side never scored a point tells who came, not who is better.
 * - A set won by more than the rules allow was typed wrong (`19-252`, `24-262`): the winner is read as stopping where a
 *   set ends, at 25, or 15 in a deciding set, or two points clear past that.
 * - A match two events both hold (a league weekend kept by two companies) counts once.
 * - A team's age is the one its name and its division both print, else its code's: a few clubs type an older team's code for
 *   a younger one (`SF Tremors 15 Wolverines` under a 17s code, playing the 15s).
 * - A team with no code of its own and no age in its name is the team its club, age and name make it, at every event of the
 *   season; and one whose club is not known either is a team of its own at each event.
 */

import { readdirSync, readFileSync } from 'node:fs';
import path from 'node:path';

import { isHomeClub, NOT_A_CLUB, PRINTED_CLUBS, SAME_CLUB, UNCODED_CLUBS } from './home-clubs';
import { VolleyballResultsSchema, type VolleyballResults } from './results-schema';
import { sameTeams, wordsOf, type TeamRow } from './same-team';
import { readCode } from './team-code';

export const RESULTS_DIR = 'data/volleyball/ranking-results';
export const REPO_ROOT = path.resolve(import.meta.dirname, '..', '..', '..');

export interface RatedTeam {
  /** Its season, and its code, club or event with as much of its name as tells it from every other. */
  key: string;
  season: string;
  /** The code it is best known by, or null. */
  code: string | null;
  /** The age group it plays in; null when neither its code, its name nor its division gives one. */
  age: number | null;
  /** Its club, by code and region (TeamCode.club) or ./home-clubs.ts's own name for it, or null when none is known. */
  club: string | null;
  /** Its number within the club's age group, by its code; null when the code is better known as another team's. */
  number: number | null;
  /** True for a team of the region the rating ranks. */
  home: boolean;
  /** Its name as most often printed. */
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

/** The ages a division or a team name prints: `16 Open`, `U14`, `Vision 15 Gold`, `14/13 Gold Regionals`. */
const printedAges = (text: string | null): number[] => [...(text ?? '').matchAll(/(?<![0-9])1[0-8](?![0-9])/g)].map(([age]) => Number(age));

/** The oldest of them: a team of 13s and 14s plays as 14s. */
function printedAge(text: string | null): number | null {
  const ages = printedAges(text);
  return ages.length > 0 ? Math.max(...ages) : null;
}

/** The key with the most votes; of two with as many, the first in order. */
function most<T extends string | number>(votes: ReadonlyMap<T, number>): T | null {
  return [...votes].sort((x, y) => y[1] - x[1] || (x[0] < y[0] ? -1 : 1))[0]?.[0] ?? null;
}
const vote = <T>(votes: Map<T, number>, key: T, times: number) => votes.set(key, (votes.get(key) ?? 0) + times);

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
  const rows = new Map<VolleyballResults, RatedTeam[]>();
  for (const season of new Set(files.map((f) => f.season))) seatTeams(files.filter((f) => f.season === season), names.clubOf, teams, rows);
  const matches: RatedMatch[] = [];
  const heldBy = new Map<string, string>();
  for (const file of files) {
    const own = rows.get(file)!;
    for (const [date, , a, b, score] of file.matches) {
      const [one, two] = [own[a]!, own[b]!];
      const printed = score.split(' ').map((s) => s.split('-').map(Number) as [number, number]);
      const sets = printed.map((s, i) => readSet(s, i >= 2 && i === printed.length - 1));
      if (one === two || sets.every(([x]) => x === 0) || sets.every(([, y]) => y === 0)) continue;
      const id = [date, ...[one.key, two.key].sort(), ...sets.map((s) => [...s].sort((x, y) => x - y).join('-'))].join('|');
      const holder = heldBy.get(id);
      if (holder !== undefined && holder !== file.id) continue;
      heldBy.set(id, file.id);
      matches.push({ event: file.id, season: file.season, date, teams: [one, two], sets });
    }
  }
  matches.sort((x, y) => (x.date < y.date ? -1 : x.date > y.date ? 1 : 0));
  return { events: files.map(({ id, name, season, url }) => ({ id, name, season, url })), matches, teams, clubNames: names.clubNames };
}

/** What one team's rows print, by how many matches they played under each. */
interface Seen {
  code: Map<string, number>;
  name: Map<string, number>;
  club: Map<string, number>;
  age: Map<number, number>;
  division: Map<number, number>;
  /** The row it was first met in, for a team nothing else tells from the others. */
  at: string;
}

/** One season's teams, added to `teams`, and for each of its files the team of each row, added to `rows`. */
function seatTeams(files: readonly VolleyballResults[], clubNamed: (printed: string) => string | null, teams: Map<string, RatedTeam>, rows: Map<VolleyballResults, RatedTeam[]>): void {
  const all = files.flatMap((file) => {
    const own = file.teams.map(([code, name, club], row) => ({ code, name, club: club === null ? null : clubNamed(club), file, event: file.id, days: new Set<string>(), played: new Map<number, number>(), place: `${file.id}#${row}`, row }));
    for (const [date, division, ...sides] of file.matches) {
      for (const side of [sides[0], sides[1]]) {
        own[side]!.days.add(date);
        vote(own[side]!.played, division, 1);
      }
    }
    for (const r of own) if (r.club !== null) r.place = `${r.club}|${printedAge(file.divisions[most(r.played)!]!)}`;
    return own satisfies TeamRow[];
  });
  const seen: Seen[] = [];
  const places = sameTeams(all);
  for (const [i, r] of all.entries()) {
    const s = (seen[places[i]!] ??= { code: new Map(), name: new Map(), club: new Map(), age: new Map(), division: new Map(), at: `${r.file.id}#${r.row}` });
    const own = printedAge(r.name);
    for (const [division, times] of r.played) {
      if (r.code) vote(s.code, r.code, times);
      if (r.name) vote(s.name, r.name, times);
      if (r.club !== null) vote(s.club, r.club, times);
      const ages = printedAges(r.file.divisions[division]!);
      if (own !== null && ages.includes(own)) vote(s.age, own, times);
      if (ages.length > 0) vote(s.division, Math.max(...ages), times);
    }
  }

  const made = seen.map((s) => {
    const name = most(s.name);
    const printed = most(s.age);
    const club = most(s.club);
    // Of a team's codes, the one of its age and its club before the one most used: the others are other teams'.
    const fit = (code: string) => (readCode(code).age === printed ? 2 : 0) + (clubOf(code) === club ? 1 : 0);
    const best = Math.max(...[...s.code.keys()].map(fit));
    const code = most(new Map([...s.code].filter(([c]) => fit(c) === best)));
    return { s, name, code, times: code ? s.code.get(code)! : 0, age: printed ?? (code ? readCode(code).age : (printedAge(name) ?? most(s.division))), club: code ? clubOf(code) : club };
  });
  const holder = new Map<string, (typeof made)[number]>();
  for (const m of made) if (m.code !== null && m.times > (holder.get(m.code)?.times ?? 0)) holder.set(m.code, m);
  const keys = new Set<string>();
  const seated = made.map((m): RatedTeam => {
    const { code, name, age, club } = m;
    const words = wordsOf(name).join(' ');
    const { season } = files[0]!;
    const own = code !== null && holder.get(code) === m;
    let key = `${season}|${code === null ? (club === null ? m.s.at : `${club}|${age}|${words}`) : own ? code : `${code}|${words}`}`;
    if (keys.has(key)) key += `|${m.s.at}`;
    keys.add(key);
    const team = { key, season, code, age, club, number: own ? readCode(code).number : null, home: isHomeClub(club), name };
    teams.set(key, team);
    return team;
  });
  for (const file of files) rows.set(file, []);
  for (const [i, r] of all.entries()) rows.get(r.file)![r.row] = seated[places[i]!]!;
}

export const readRatedMatches = (root: string = REPO_ROOT): RatedResults => rateableMatches(readResultFiles(root));

/** What the coded teams' printed club names say: which club each name is, and how each club is best named. */
function printedNames(files: readonly VolleyballResults[]) {
  const clubs = new Map<string, Map<string, number>>();
  const printed = new Map<string, Map<string, { season: string; times: number }>>();
  for (const file of files) {
    for (const [code, , club] of file.teams) {
      const own = code && club ? clubOf(code) : null;
      if (own === null || club === null) continue;
      clubs.set(plain(club), vote(clubs.get(plain(club)) ?? new Map<string, number>(), own, 1));
      const spellings = printed.get(own) ?? new Map<string, { season: string; times: number }>();
      const spelling = spellings.get(club) ?? { season: file.season, times: 0 };
      spellings.set(club, { season: file.season > spelling.season ? file.season : spelling.season, times: spelling.times + 1 });
      printed.set(own, spellings);
    }
  }
  const best = <T>(entries: Iterable<[string, T]>, after: (x: T, y: T) => number) => [...entries].sort((x, y) => after(x[1], y[1]) || (x[0] < y[0] ? -1 : 1))[0]![0];
  return {
    clubOf(club: string): string | null {
      const found = clubs.get(plain(club));
      return found ? most(found) : (PRINTED_CLUBS[plain(club)] ?? null);
    },
    clubNames: new Map([...Object.entries(UNCODED_CLUBS), ...[...printed].map(([club, spellings]): [string, string] => [club, best(spellings, (x, y) => (x.season < y.season ? 1 : x.season > y.season ? -1 : y.times - x.times))])]),
  };
}
