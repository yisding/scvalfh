/**
 * The resolver behind data/players.json (src/ingest/player-registry/registry-schema.ts): every source's rows in,
 * one record per person out.
 *
 * Pure. It is handed `sightings` (one per row of one source: src/ingest/player-registry/registry-sources.ts turns
 * the data files into them), the curation file and the previous registry, and returns the file. It
 * reads nothing itself, so it runs the same on three made-up rows as on the committed data.
 *
 * WHO IS WHO, in the order the rules run:
 *
 *   1. A MaxPreps career id is a person: every row carrying one career id is one player, in any
 *      season, sport, school or level — as long as the rows' names could be one person's
 *      (`namesCompatible`: a shared last name, or the same first name and a slip in the last). An id
 *      listed under names that share nothing is carrying two people: a coach retyped a new player
 *      over last year's row (Piedmont Hills boys basketball, 2026-11: one id is "Nicolas Finuliar"
 *      on the 25-26 stat sheet and "Andrew Duong" on the 26-27 roster). The id then stays with the
 *      name it carries latest (the varsity roster's, within one season), the other rows are known by
 *      their names, and the id is listed for review. A row a person has said does not belong to its
 *      career (`rowSplits`) arrives here already without the id.
 *   2. Two careers on one team in one sport that share a name are one player when their class years
 *      do not contradict (the same year, a year apart, or one side giving none): MaxPreps keeps some
 *      players under two career records. They are joined, and listed for review. A pair whose class
 *      years are two or more apart, or that `distinct` names, stays two players.
 *   3. A row with no id (a school's own JV list, an all-league list) is matched by its name, and
 *      only inside its own team and sport: to the one player of that team with that name, when the
 *      class years do not contradict. No match makes a player known by name alone; two possible
 *      matches make one too, and a review item. `sameAs` settles what a rule cannot.
 *   4. Nothing is ever joined on a nickname or a near spelling. Those are only suggested
 *      (`possible-match`), by the rule src/domain/players/note-stats.ts already uses to read a coach's note.
 *
 * A "name" here is `nameKey`: letters only, case and accents folded, so "O'Brien-Smith",
 * "Obrien Smith" and "O’BRIEN SMITH" are one name. A stat sheet's "S. Lewis" is not a name and
 * matches nothing.
 *
 * IDS. A new player's id is `p` and the first ten hex digits of the SHA-256 of its first identifier
 * (a career id before a name), so a build from nothing gives the same ids every time. An id once in
 * the previous registry stays with the identifiers it had: a player who gains a career id keeps the
 * id she had under her name, and when two previous players become one, the id that founded the
 * larger claim stays and the other moves to `formerIds`.
 *
 * WHAT IS REBUILT. `built` names the (sport, season) pairs whose source files were read. Every
 * stint of those pairs comes from the sightings alone; every other stint is carried forward from the
 * previous registry untouched. That is how a season survives its files being overwritten by the
 * next one: the registry is rebuilt before the rollover, and keeps it after.
 *
 * WHAT A STINT SHOWS. Its observations are ordered by source (OBSERVATION_SOURCES, the level's own
 * MaxPreps page first), and each field is the first observation's that states it. Every other
 * observation that states something else is a conflict. A statement the overlay recorded as
 * rejected never decides anything. Positions disagree only when they share nothing once "Midfield"
 * and "M" are read as the same thing.
 */

import { createHash } from 'node:crypto';

import {
  PLAYER_LEVELS,
  PlayersFileSchema,
  countPlayers,
  identifierKey,
  type ClassOfConflict,
  type Observation,
  type Player,
  type PlayerIdentifier,
  type PlayerIdentity,
  type PlayerLevel,
  type PlayersFile,
  type ReviewItem,
  type Stint,
  type StintConflict,
} from './registry-schema';
import { OBSERVATION_SOURCES, type ObservationSource } from '../../domain/names/observation-sources';
import type { SportId } from '../../catalog/sports/current';
import { isPlaceholderName } from '../../domain/names/placeholder-name';
import { editDistance, fold, nameKey, nameTokens, slipApart } from '../../domain/names/name-compare';
import { chooseNames } from '../../domain/names/official-name';
import { namesWithParts, settleNameParts } from '../../domain/names/name-parts';
import type { RosterDrift } from '../../domain/players/roster-drift';

// ---------------------------------------------------------------- names and class years

/**
 * Whether two spellings could be one person's: the same name, a shared last name ("Cammie Pearce",
 * "Cameron Pearce"; a last name is never the other's first: "James Taylor" is not "Taylor Swift"),
 * first names that start alike with last names a slip apart ("Katie Keenan", "Kate Kennan"), or the same first
 * name with a last name cut to its initial ("Piper M", "Piper MacMahon").
 * "Andrew Duong" and "Nicolas Finuliar" could not. Used to notice that one MaxPreps career id is
 * carrying two people, and to keep an id from passing to another person; it never joins anything.
 */
export function namesCompatible(a: string, b: string): boolean {
  const ka = nameKey(a);
  const kb = nameKey(b);
  if (ka === '' || kb === '') return a.trim() === b.trim();
  if (ka === kb) return true;
  const x = nameTokens(a);
  const y = nameTokens(b);
  if (x.length === 0 || y.length === 0) return false;
  // A last name a coach cut to its initial ("Piper M", "Colby K."): the same first name, and the other's last name
  // starts with that letter ("Piper MacMahon").
  // Such a name has no last name to share ("Piper M" is not "Mia Piper"): this is the one way it matches.
  const ia = lastInitial(a);
  const ib = lastInitial(b);
  if (ia !== null && ib !== null) return x[0] === y[0] && ia === ib;
  if (ia !== null || ib !== null) {
    const [cut, whole, letter] = ia !== null ? [x, y, ia] : [y, x, ib as string];
    // Every first name the same ("Ana Maria L", "Ana Maria Lopez"), and the initial the next word's, the last
    // name's first: "Alissa B", "Alissa Bohling Lizarraga".
    return whole.length > cut.length && cut.every((w, k) => w === whole[k]) && whole[cut.length].startsWith(letter);
  }
  const lastX = x[x.length - 1];
  const lastY = y[y.length - 1];
  if (lastX === lastY) return true;
  // A multi-word last name written whole by one source and in part by another.
  if ((lastY.length >= 3 && x.slice(1).includes(lastY)) || (lastX.length >= 3 && y.slice(1).includes(lastX))) return true;
  return x[0].slice(0, 2) === y[0].slice(0, 2) && lastX.length >= 4 && lastY.length >= 4 && slipApart(lastX, lastY);
}

/** The letter a name's last word is, when it is only an initial ("Piper M", "Colby K."); null otherwise. */
export function lastInitial(name: string): string | null {
  const words = name.trim().split(/\s+/);
  const last = words.length >= 2 ? /^(\p{L})\.?$/u.exec(words[words.length - 1]) : null;
  return last ? fold(last[1]) : null;
}

/**
 * The same name words in another order ("Decker Alina", "Alina Decker"): a first and last name MaxPreps had the
 * other way round, swapped since by src/domain/names/confirmed-spellings.ts NAME_SPELLINGS. Could be one person, as
 * namesCompatible's names could: it keeps one career's rows together and lets an id pass; it never joins anything.
 */
export function sameWords(a: string, b: string): boolean {
  const keys = (n: string) => n.split(/\s+/).map(nameKey).filter(Boolean).sort().join(' ');
  return keys(a) !== '' && keys(a) === keys(b);
}

/**
 * Whether two spellings LOOK like one person's, for the review list only: more generous than
 * `namesCompatible`. The same words in another order, one name inside the other ("Paula Neira",
 * "Paula Neira Munoz"; "Wenhe (Angela) Zhang", "Wenhe Zhang"), a shared last name under first names
 * with the same initial ("Abby Martin", "Abigail Martin"), or a slip of the pen anywhere
 * ("Caityln Hughes", "Caitlyn Hughes").
 */
export function namesLookAlike(a: string, b: string): boolean {
  const ka = nameKey(a);
  const kb = nameKey(b);
  if (ka === '' || kb === '') return false;
  if (ka === kb) return true;
  const x = nameTokens(a);
  const y = nameTokens(b);
  if (x.length === 0 || y.length === 0) return false;
  const [small, large] = x.length <= y.length ? [x, y] : [y, x];
  if (small.length >= 2 && small.every((w) => large.includes(w))) return true;
  const lastX = x[x.length - 1];
  const lastY = y[y.length - 1];
  if (lastX === lastY && x[0][0] === y[0][0]) return true;
  if (x[0] === y[0] && lastX.length >= 4 && lastY.length >= 4 && slipApart(lastX, lastY)) return true;
  return Math.min(ka.length, kb.length) >= 8 && editDistance(ka, kb) <= 2;
}

/** "S. Lewis", "A. dawson", "S.Lewis": a stat sheet's initial-and-last-name, which identifies nobody. */
export function isShortName(name: string): boolean {
  return /^\p{L}\.\s*\p{L}/u.test(name);
}

/** The graduation year of a player in `grade` during `season`: in "26-27" a senior is class of 2027. */
export function classOfFor(season: string, grade: number): number {
  const m = /^(\d{2})-(\d{2})$/.exec(season);
  if (!m) throw new Error(`registry: cannot read season "${season}"`);
  return 2000 + Number(m[2]) + (12 - grade);
}

// ---------------------------------------------------------------- sightings

/** One row of one source: who it says it is, and what it says. */
export interface Sighting {
  sport: SportId;
  season: string;
  team: string;
  level: PlayerLevel;
  /** True when `level` is only where the source is filed (a stat sheet is a varsity sheet). */
  softLevel?: boolean;
  /** The MaxPreps career ids the row carries; empty for a row known by name alone. */
  careerIds: string[];
  /** careerId → MaxPreps' GUID for the same career, where the row gives it. */
  careerProfileIds?: Record<string, string>;
  /** `nameKey`s the row can be matched by. Empty when its only name is a short one. */
  nameKeys: string[];
  /** The roster's own name parts (kept for callers; the resolver reads the observations' names). */
  firstName?: string | null;
  lastName?: string | null;
  observations: Observation[];
}

/** A person's recruiting pages, as data/player-accounts.json files them: under an id of the previous registry. */
export interface AccountsInput {
  playerId: string;
  accounts: ReadonlyArray<{ platform: string; url: string; sports?: readonly string[]; classOf: number | null }>;
}

export interface BuildInput {
  previous: PlayersFile | null;
  identity: PlayerIdentity;
  /**
   * Each person's recruiting pages (data/player-accounts.json), by the id the previous registry gave her (or a
   * former one): each page's class year is a statement about her, added to her latest stint, in the page's
   * sport where she has one. Absent or empty: none.
   */
  accounts?: readonly AccountsInput[];
  /**
   * The (sport, season) pairs `sightings` covers: in full, or, with `sources`, only for those
   * sources (every other observation of the pair is carried forward from `previous`).
   */
  built: ReadonlyArray<{ sport: SportId; season: string; sources?: ObservationSource[] }>;
  sightings: readonly Sighting[];
  builtBy: string;
}

const pairKey = (sport: string, season: string) => `${sport} ${season}`;
/**
 * What an observation says, as one string: the same statement in two builds is the same string. A source's last name
 * (`lastName`) is left out: it only splits the name the observation already gives, and the registries before it
 * did not record it.
 */
const said = (o: Observation) => JSON.stringify(o, Object.keys(o).filter((k) => k !== 'lastName').sort());
const teamKey = (s: { sport: string; team: string }) => `${s.sport} ${s.team}`;
const byText = (a: string, b: string) => (a < b ? -1 : a > b ? 1 : 0);
/** Varsity before JV before the freshman team. */
const byLevel = (a: PlayerLevel, b: PlayerLevel) => PLAYER_LEVELS.indexOf(a) - PLAYER_LEVELS.indexOf(b);

/**
 * `s` with its row's last name on each observation that spells the name it ends in (src/domain/names/name-parts.ts rule
 * 3): a row's `lastName` is the source's, and an overlay's correction of the name may no longer end in it.
 */
function withLastNames(s: Sighting): Sighting {
  const last = s.lastName?.trim().replace(/\s+/g, ' ');
  if (!last) return s;
  const n = last.split(' ').length;
  const endsIn = (name: string) => {
    const words = name.trim().split(/\s+/);
    return words.length > n && nameKey(words.slice(-n).join(' ')) === nameKey(last);
  };
  return { ...s, observations: s.observations.map((o) => (o.name !== undefined && o.lastName === undefined && endsIn(o.name) ? { ...o, lastName: last } : o)) };
}

// ---------------------------------------------------------------- stints from observations

const SOURCE_RANK = new Map<ObservationSource, number>(OBSERVATION_SOURCES.map((s, i) => [s, i]));

/** A stint's observations in the order its fields are read: the level's own MaxPreps page first. */
function inPrecedence(observations: readonly Observation[], level: PlayerLevel): Observation[] {
  const rank = (o: Observation) => {
    if ((level === 'jv' && o.src === 'maxpreps-jv-roster') || (level === 'freshman' && o.src === 'maxpreps-freshman-roster')) return -1;
    return SOURCE_RANK.get(o.src) ?? OBSERVATION_SOURCES.length;
  };
  return observations
    .map((o, i) => ({ o, i }))
    .sort((a, b) => rank(a.o) - rank(b.o) || a.i - b.i)
    .map((x) => x.o);
}

/** What a position word means, by what it contains: the first match wins. */
const POSITION_RULES: ReadonlyArray<[RegExp, string]> = [
  [/keep|goal|^gk$|^g$|guard|^pg$|^sg$/, 'G'],
  [/mid|^m$|^mf$|^cm$|^dm$|^am$|^cam$|^cdm$/, 'M'],
  [/def|back|sweep|^d$|^cb$|^lb$|^rb$|^fb$/, 'D'],
  [/forw|attack|strik|wing|^f$|^st$|^cf$|^sf$|^pf$|^lw$|^rw$|^w$|^a$/, 'F'],
  [/^cent(er|re)$|^c$/, 'C'],
];

/** "Midfield/Defense" → {M, D}; "F, M" → {F, M}: what two sources' position words are compared as. */
export function positionCodes(positions: readonly string[]): Set<string> {
  const out = new Set<string>();
  for (const p of positions) {
    for (const part of p.split(/[/,&]|\bor\b|\band\b/i)) {
      const w = part.trim().toLowerCase();
      if (!w) continue;
      out.add(POSITION_RULES.find(([rule]) => rule.test(w))?.[1] ?? w.toUpperCase());
    }
  }
  return out;
}

function positionsDisagree(a: readonly string[], b: readonly string[]): boolean {
  const x = positionCodes(a);
  const y = positionCodes(b);
  if (x.size === 0 || y.size === 0) return false;
  return ![...x].some((c) => y.has(c));
}

/** One stint from the observations filed under it. */
function resolveStint(
  key: { season: string; sport: SportId; team: string; level: PlayerLevel },
  raw: readonly Observation[],
): Stint {
  const observations = inPrecedence(dedupe(raw), key.level);
  const deciding = observations.filter((o) => o.rejected !== true);
  // A stat sheet's name is rebuilt or abbreviated: any other source's spelling is read first.
  const named = [...observations.filter((o) => o.src !== 'maxpreps-stats'), ...observations.filter((o) => o.src === 'maxpreps-stats')];
  const name = named.find((o) => o.name !== undefined)?.name;
  if (name === undefined) {
    throw new Error(`registry: a stint of ${key.team} (${key.sport} ${key.season} ${key.level}) has no named observation`);
  }
  const grade = deciding.find((o) => o.grade !== undefined)?.grade ?? null;
  const jersey = deciding.find((o) => o.jersey !== undefined)?.jersey ?? null;
  const positions = deciding.find((o) => o.positions !== undefined)?.positions ?? [];
  const height = deciding.find((o) => o.height !== undefined)?.height ?? null;

  const conflicts: StintConflict[] = [];
  const seen = new Set<string>();
  const add = (field: StintConflict['field'], kept: string | null, other: string, o: Observation) => {
    const c: StintConflict = { field, kept, other, src: o.src, ...(o.kind ? { kind: o.kind } : {}), ...(o.url ? { url: o.url } : {}) };
    const k = JSON.stringify(c);
    if (seen.has(k)) return;
    seen.add(k);
    conflicts.push(c);
  };
  for (const o of observations) {
    if (o.grade !== undefined && o.grade !== grade) add('grade', grade === null ? null : String(grade), String(o.grade), o);
    if (o.jersey !== undefined && o.jersey !== jersey) add('jersey', jersey, o.jersey, o);
    if (o.height !== undefined && o.height !== height) add('height', height, o.height, o);
    // A rejected statement is a conflict whenever it is not word for word what the stint shows.
    const differs = o.rejected === true ? o.positions?.join(', ') !== positions.join(', ') : o.positions !== undefined && positionsDisagree(o.positions, positions);
    if (o.positions !== undefined && differs) add('positions', positions.length ? positions.join(', ') : null, o.positions.join(', '), o);
  }
  return {
    ...key,
    name,
    grade,
    jersey,
    positions: [...positions],
    height,
    captain: observations.some((o) => o.captain === true),
    observations,
    conflicts,
  };
}

function dedupe(observations: readonly Observation[]): Observation[] {
  const seen = new Set<string>();
  return observations.filter((o) => {
    const k = JSON.stringify(o, Object.keys(o).sort());
    if (seen.has(k)) return false;
    seen.add(k);
    return true;
  });
}

// ---------------------------------------------------------------- class years

interface ClassClaim {
  classOf: number;
  rejected: boolean;
  stint: Stint;
  o: Observation;
}

/** Every class year a player's observations imply, latest season first, varsity before JV. */
function classClaims(stints: readonly Stint[]): ClassClaim[] {
  const ordered = [...stints].sort(
    (a, b) => byText(b.season, a.season) || byLevel(a.level, b.level) || byText(a.sport, b.sport) || byText(a.team, b.team),
  );
  const claims: ClassClaim[] = [];
  for (const stint of ordered) {
    for (const o of stint.observations) {
      const rejected = o.rejected === true;
      if (o.grade !== undefined) claims.push({ classOf: classOfFor(stint.season, o.grade), rejected, stint, o });
      if (o.classOf !== undefined) claims.push({ classOf: o.classOf, rejected, stint, o });
    }
  }
  return claims;
}

/**
 * The graduation year most of a player's sources agree on. Each (season, sport, source) counts
 * once, so a roster page and its overlay are two voices and two rows of one page are one. A tie
 * goes to the latest season's best source. One stale roster (a coach who copied last year's grades
 * into this year's rows) is thus outvoted by last year's stat sheet and all-league list.
 */
function resolveClassOf(claims: readonly ClassClaim[]): number | null {
  const voices = new Map<number, Set<string>>();
  for (const c of claims) {
    if (c.rejected) continue;
    const who = `${c.stint.season} ${c.stint.sport} ${c.o.src} ${c.o.kind ?? ''}`;
    voices.set(c.classOf, (voices.get(c.classOf) ?? new Set()).add(who));
  }
  let best: number | null = null;
  for (const c of claims) {
    if (c.rejected) continue;
    if (best === null || (voices.get(c.classOf) as Set<string>).size > (voices.get(best) as Set<string>).size) best = c.classOf;
  }
  return best;
}

// ---------------------------------------------------------------- the build

/** Union-find over row indices, keeping each cluster's members. */
class Clusters {
  private readonly parent: number[];
  /** root → its members, in index order. */
  readonly members: Map<number, number[]>;
  constructor(n: number) {
    this.parent = Array.from({ length: n }, (_, i) => i);
    this.members = new Map(this.parent.map((i) => [i, [i]]));
  }
  find(i: number): number {
    let r = i;
    while (this.parent[r] !== r) r = this.parent[r];
    while (this.parent[i] !== r) [i, this.parent[i]] = [this.parent[i], r];
    return r;
  }
  /** Joins two clusters; the smaller index stays the root. */
  union(a: number, b: number): void {
    const x = this.find(a);
    const y = this.find(b);
    if (x === y) return;
    const [keep, drop] = x < y ? [x, y] : [y, x];
    this.parent[drop] = keep;
    const merged = [...(this.members.get(keep) as number[]), ...(this.members.get(drop) as number[])].sort((p, q) => p - q);
    this.members.set(keep, merged);
    this.members.delete(drop);
  }
}

const hashId = (key: string, n: number): string => `p${createHash('sha256').update(n === 0 ? key : `${key}#${n}`).digest('hex').slice(0, 10)}`;

function mintId(key: string, taken: ReadonlySet<string>): string {
  for (let n = 0; ; n += 1) {
    const id = hashId(key, n);
    if (!taken.has(id)) return id;
  }
}

/** Career ids first, then names: the order a player's identifiers are listed and its id is founded in. */
function compareIdentifiers(a: PlayerIdentifier, b: PlayerIdentifier): number {
  if (a.kind !== b.kind) return a.kind === 'maxpreps-career' ? -1 : 1;
  return byText(identifierKey(a), identifierKey(b));
}

/** A sighting as the build works on it. */
interface Row extends Sighting {
  /** The previous player a carried stint belonged to. */
  prev?: string;
  /** True when a person's `sameAs` decided who this row is: no rule second-guesses it. */
  curated?: boolean;
  /** Keys the row answered to before curation or the career guard changed them: only for keeping an id. */
  formerKeys: string[];
  /** True for a carried stint an earlier build already marked `gone`. */
  gone?: boolean;
}

const ROSTER_SOURCES: ReadonlySet<ObservationSource> = new Set(['maxpreps-roster', 'maxpreps-jv-roster', 'maxpreps-freshman-roster', 'school-roster', 'school-jv-roster', 'school-freshman-roster', 'assembled-roster']);

/** What a build may say beside the file it returns. */
export interface BuildOptions {
  /**
   * Told of each data/player-identity.json entry the sources no longer support (src/domain/players/roster-drift.ts): a
   * `sameAs`, `rowSplits` or `distinct` career no source lists, a `names` entry that fits no player. A roster
   * refresh makes these (a coach re-entering a roster, MaxPreps dropping a duplicate row) with no edit of the
   * curation file, so they are left out and reported rather than failing the build, and with it the refresh's
   * rosters. scripts/checks/roster-drift.ts fails a pull request whose own entries drift (a mistyped career id).
   */
  onDrift?: (d: RosterDrift) => void;
}

/**
 * The previous registry as the school resolver reads it: with no club stint (`level: 'club'`) and no person known only
 * by a club's league roster (src/ingest/player-registry/club-people.ts builds those, after this build, from the club rosters), and
 * the ids of the people it left out. A club person's pages (data/player-accounts.json) are hers, not a school row's.
 */
export function withoutClubPeople(previous: PlayersFile | null): { previous: PlayersFile | null; clubIds: Set<string> } {
  if (previous === null) return { previous, clubIds: new Set() };
  const clubIds = new Set<string>();
  const players: Player[] = [];
  for (const p of previous.players) {
    const stints = p.stints.filter((s) => s.level !== 'club');
    const identifiers = p.identifiers.filter((i) => i.kind !== 'club-roster');
    if (stints.length === 0 || identifiers.length === 0) {
      for (const id of [p.id, ...p.formerIds]) clubIds.add(id);
      continue;
    }
    players.push(stints.length === p.stints.length && identifiers.length === p.identifiers.length ? p : { ...p, stints, identifiers });
  }
  return { previous: players.length === previous.players.length && clubIds.size === 0 ? previous : { ...previous, players }, clubIds };
}

export function buildRegistry(input: BuildInput, { onDrift = () => {} }: BuildOptions = {}): PlayersFile {
  const { identity } = input;
  // The club people (src/ingest/player-registry/club-people.ts) are built after this, from the club rosters: never read here.
  const { previous, clubIds } = withoutClubPeople(input.previous);
  /** Reports a curation entry the sources no longer support. `section` names its list in the file. */
  const drift = (section: 'sameAs' | 'rowSplits' | 'distinct' | 'names', e: { sport: string; team: string; name?: string }, who: string, what: string) =>
    onDrift({ file: 'player-identity', teamSlug: e.team, who, key: identityDriftKey(section, e.sport, e.name ?? who), what, leftOut: 'record' });
  const builtPairs = new Set(input.built.map((b) => pairKey(b.sport, b.season)));
  if (builtPairs.size !== input.built.length) throw new Error('registry: a (sport, season) pair is listed twice under built');
  /** pair → the sources read afresh for it; absent for a pair rebuilt in full. */
  const toppedUp = new Map(input.built.flatMap((b) => (b.sources ? [[pairKey(b.sport, b.season), new Set(b.sources)] as const] : [])));
  const fullyBuilt = (sport: string, season: string) => builtPairs.has(pairKey(sport, season)) && !toppedUp.has(pairKey(sport, season));
  const distinct = new Set(
    identity.distinct.flatMap((d) => [`${d.careerIds[0]}|${d.careerIds[1]}`, `${d.careerIds[1]}|${d.careerIds[0]}`]),
  );
  for (const s of input.sightings) {
    const pair = pairKey(s.sport, s.season);
    if (!builtPairs.has(pair)) {
      throw new Error(`registry: a sighting is for ${s.sport} ${s.season}, which is not one of the pairs being built`);
    }
    const only = toppedUp.get(pair);
    const stray = only ? s.observations.find((o) => !only.has(o.src)) : undefined;
    if (stray) throw new Error(`registry: ${s.sport} ${s.season} is only topped up, but a sighting carries a ${stray.src} observation`);
  }

  // ---- 0. what the previous registry holds for the pairs this build does not rebuild
  const carried: Row[] = [];
  for (const p of previous?.players ?? []) {
    const careers = p.identifiers.flatMap((i) => (i.kind === 'maxpreps-career' ? [i] : []));
    const names = p.identifiers.flatMap((i) => (i.kind === 'name' ? [i] : []));
    for (const stint of p.stints) {
      const pair = pairKey(stint.sport, stint.season);
      const afresh = toppedUp.get(pair);
      if (builtPairs.has(pair) && !afresh) continue;
      // A recruiting page is no row's: it is added to the player afresh every build (5c, below).
      const observations = (afresh ? stint.observations.filter((o) => !afresh.has(o.src)) : stint.observations).filter((o) => o.src !== 'profile');
      if (observations.length === 0) continue;
      const own = names.filter((n) => n.sport === stint.sport && n.team === stint.team).map((n) => n.name);
      const spelled = observations.flatMap((o) => (o.name && !isShortName(o.name) ? [nameKey(o.name)] : []));
      // Two careers a person has since said are two people: the stint stays with the first.
      const ids = careers.map((c) => c.careerId);
      const kept = ids.filter((id, i) => !ids.slice(0, i).some((earlier) => distinct.has(`${earlier}|${id}`)));
      carried.push({
        sport: stint.sport,
        season: stint.season,
        team: stint.team,
        level: stint.level,
        careerIds: kept,
        careerProfileIds: Object.fromEntries(careers.flatMap((c) => (c.careerProfileId ? [[c.careerId, c.careerProfileId]] : []))),
        nameKeys: [...new Set([...own, ...spelled])],
        observations,
        prev: p.id,
        formerKeys: [],
        ...(stint.gone ? { gone: true } : {}),
      });
    }
  }

  // ---- 1. curation, then one fixed order: nothing below depends on the order rows arrived in
  const rows: Row[] = [...carried, ...input.sightings.map((s): Row => ({ ...withLastNames(s), formerKeys: [] }))]
    .map((s): Row => ({ ...s, nameKeys: [...new Set(s.nameKeys.filter((k) => k !== ''))].sort(), careerIds: [...new Set(s.careerIds)].sort() }))
    // A row with neither an id nor a usable name (a name with no Latin letter) names nobody.
    .filter((s) => s.careerIds.length > 0 || s.nameKeys.length > 0);
  // A curated career no source lists is curation drift (BuildOptions.onDrift): a sameAs to it is left out, since
  // tying a name to it would only make a player of a career nobody lists; a rowSplit or a distinct pair naming it
  // has nothing to act on, and is reported.
  const knownCareers = new Set(rows.flatMap((s) => (s.curated ? [] : s.careerIds)));
  const unlisted = (careerId: string) => `MaxPreps career ${careerId}, which no source lists`;
  const liveSameAs = identity.sameAs.filter((e) => {
    if (e.careerId === undefined || knownCareers.has(e.careerId)) return true;
    drift('sameAs', e, e.name, `sameAs ties this name to ${unlisted(e.careerId)}`);
    return false;
  });
  for (const e of identity.rowSplits) {
    if (!knownCareers.has(e.careerId)) drift('rowSplits', e, e.name, `rowSplits names ${unlisted(e.careerId)}`);
  }
  for (const e of identity.distinct) {
    for (const id of e.careerIds) if (!knownCareers.has(id)) drift('distinct', e, e.careerIds.join(' / '), `distinct names ${unlisted(id)}`);
  }
  const sameAs = new Map(liveSameAs.map((e) => [`${e.sport} ${e.team} ${nameKey(e.name)}`, e]));
  /** Whether an `isName` entry names a player of its own team and sport (no `isTeam`/`isSport` elsewhere). */
  const sameTeam = (e: PlayerIdentity['sameAs'][number]) => (e.isTeam ?? e.team) === e.team && (e.isSport ?? e.sport) === e.sport;
  const all: Row[] = rows
    .map((s): Row => {
      // A row with a career of its own is joined after the careers are (below), not rewritten here.
      if (s.careerIds.length > 0) return s;
      const hit = s.nameKeys.map((k) => sameAs.get(`${s.sport} ${s.team} ${k}`)).find((e) => e !== undefined);
      if (!hit) return s;
      const formerKeys = s.nameKeys.map((k) => `name:${s.sport}:${s.team}:${k}`);
      if (hit.careerId !== undefined) return { ...s, careerIds: [hit.careerId], curated: true, formerKeys };
      // A name on another school's lists: the row keeps its own name here, and is joined to that player whole (below).
      if (!sameTeam(hit)) return { ...s, curated: true };
      return { ...s, nameKeys: [nameKey(hit.isName as string)], curated: true, formerKeys };
    });
  const orderKey = (s: Row) =>
    [s.sport, s.season, s.team, PLAYER_LEVELS.indexOf(s.level), s.careerIds.join(','), s.nameKeys.join(','), JSON.stringify(s.observations), s.prev ?? ''].join('\u0001');
  all.sort((a, b) => byText(orderKey(a), orderKey(b)));

  // ---- 2. one career id, one player — unless the id is carrying two people
  type PendingReview = Omit<ReviewItem, 'players' | 'seasons'> & { rows: number[] };
  const reviews: PendingReview[] = [];
  const fullNames = (s: Sighting): string[] => [...new Set(s.observations.flatMap((o) => (o.name && !isShortName(o.name) ? [o.name] : [])))];
  const spelling = (i: number): string => fullNames(all[i])[0] ?? all[i].observations.find((o) => o.name)?.name ?? '?';
  const withCareer = new Map<string, number[]>();
  all.forEach((s, i) => {
    for (const id of s.careerIds) withCareer.set(id, [...(withCareer.get(id) ?? []), i]);
  });
  /** Rows taken off career ids: index → the ids they no longer carry. */
  const takenOff = new Map<number, Set<string>>();
  const takeOff = (i: number, careerId: string) => takenOff.set(i, (takenOff.get(i) ?? new Set()).add(careerId));
  /** careerId → its rows by person, the id's keeper first. */
  const groupsOf = new Map<string, number[][]>();
  for (const careerId of [...withCareer.keys()].sort()) {
    const indices = withCareer.get(careerId) as number[];
    // What a person decided is not second-guessed: a curated row goes with the id's keeper.
    const namedRows = indices.filter((i) => !all[i].curated && fullNames(all[i]).length > 0);
    // Rows whose names could be one person's are one group.
    const fits = (i: number, g: number[], whole: boolean) =>
      g.some((j) =>
        fullNames(all[i]).some((a) =>
          fullNames(all[j]).some((b) => (!whole || (lastInitial(a) === null && lastInitial(b) === null)) && (namesCompatible(a, b) || sameWords(a, b))),
        ),
      );
    const initialOnly = (i: number) => fullNames(all[i]).every((n) => lastInitial(n) !== null);
    const groups: number[][] = [];
    for (const i of namedRows.filter((r) => !initialOnly(r))) {
      const joins = groups.filter((g) => fits(i, g, true));
      const merged = [...joins.flat(), i].sort((p, q) => p - q);
      for (const g of joins) groups.splice(groups.indexOf(g), 1);
      groups.push(merged);
    }
    // A last name cut to its initial ("Piper M") never bridges two groups: it could be "Piper Miller" or "Piper
    // MacMahon", and says nothing of which. It goes with the one group it could be, else with the one group of
    // names like it, else on its own.
    for (const i of namedRows.filter(initialOnly)) {
      const joins = groups.filter((g) => fits(i, g, false));
      const home = joins.length === 1 ? joins : joins.filter((g) => g.every(initialOnly));
      if (home.length === 1) home[0].splice(0, home[0].length, ...[...home[0], i].sort((p, q) => p - q));
      else groups.push([i]);
    }
    if (groups.length <= 1) continue;
    // MaxPreps' record under this id is whoever it lists latest; on a tie, the varsity roster's row.
    const latest = (g: number[]) => g.map((i) => all[i].season).sort().at(-1) as string;
    const onVarsityPage = (g: number[]) => g.some((i) => all[i].observations.some((o) => o.src === 'maxpreps-roster'));
    const label = (g: number[]) => g.flatMap((i) => fullNames(all[i])).sort((a, b) => byText(nameKey(a), nameKey(b)) || byText(a, b))[0];
    groups.sort((a, b) => byText(latest(b), latest(a)) || Number(onVarsityPage(b)) - Number(onVarsityPage(a)) || byText(nameKey(label(a)), nameKey(label(b))));
    groupsOf.set(careerId, groups);
    for (const g of groups.slice(1)) for (const i of g) takeOff(i, careerId);
    const first = all[groups[0][0]];
    reviews.push({
      kind: 'career-two-names',
      sport: first.sport,
      team: first.team,
      names: groups.map(label),
      rows: groups.map((g) => g[0]),
      note:
        `MaxPreps career ${careerId} is listed as ${groups.map((g) => `${label(g)} (${[...new Set(g.map((i) => all[i].season))].sort().join(', ')})`).join(' and as ')}, ` +
        `names that share nothing: read as ${groups.length} players, and the career id stays with ${label(groups[0])}. A coach who retypes a name over last year's row leaves this behind.`,
    });
  }
  // A row with only a short name goes with the named rows of its own season, else with the id's
  // keeper; a curated row goes with the keeper.
  for (const [careerId, groups] of groupsOf) {
    for (const i of withCareer.get(careerId) as number[]) {
      if (groups.some((g) => g.includes(i))) continue;
      const s = all[i];
      const sameSeason = groups.filter((g) => g.some((j) => all[j].sport === s.sport && all[j].season === s.season));
      const short = s.observations.find((o) => o.name)?.name;
      const lastWord = short ? nameTokens(short).at(-1) : undefined;
      const byLast = sameSeason.filter((g) => lastWord !== undefined && g.some((j) => fullNames(all[j]).some((n) => nameTokens(n).includes(lastWord))));
      const home = s.curated ? groups[0] : sameSeason.length === 1 ? sameSeason[0] : byLast.length === 1 ? byLast[0] : groups[0];
      if (home !== groups[0]) takeOff(i, careerId);
      home.push(i);
    }
  }
  for (const [i, ids] of takenOff) {
    const s = all[i];
    all[i] = {
      ...s,
      careerIds: s.careerIds.filter((id) => !ids.has(id)),
      careerProfileIds: Object.fromEntries(Object.entries(s.careerProfileIds ?? {}).filter(([id]) => !ids.has(id))),
      // Known from here on by the names it carries.
      nameKeys: [...new Set([...s.nameKeys, ...fullNames(s).map(nameKey)].filter((k) => k !== ''))].sort(),
      // …and still answering, for its id's sake, to the career it was read under.
      formerKeys: [...s.formerKeys, ...[...ids].map((id) => `mp:${id}`)],
    };
  }

  const clusters = new Clusters(all.length);
  const firstWithCareer = new Map<string, number>();
  all.forEach((s, i) => {
    for (const id of s.careerIds) {
      const first = firstWithCareer.get(id);
      if (first === undefined) firstWithCareer.set(id, i);
      else clusters.union(first, i);
    }
  });
  // The rows taken off an id stay together, person by person.
  for (const groups of groupsOf.values()) for (const g of groups.slice(1)) for (const i of g.slice(1)) clusters.union(g[0], i);
  // What a person decided about a name whose rows have a career of their own ("Addy Paradiso",
  // under this year's id, is last year's "Addison Paradiso"): the two records are joined whole.
  // A player who changed schools is the same: a name on one school's lists tied to a career or a name at another.
  for (const e of liveSameAs) {
    const named = (name: string, sport: string = e.sport, team: string = e.team) =>
      all.flatMap((s, i) => (s.sport === sport && s.team === team && s.nameKeys.includes(nameKey(name)) ? [i] : []));
    const from = named(e.name);
    const to =
      e.careerId !== undefined
        ? [firstWithCareer.get(e.careerId)].flatMap((i) => (i === undefined ? [] : [i]))
        : named(e.isName as string, e.isSport ?? e.sport, e.isTeam ?? e.team);
    if (to.length === 0) {
      // A name on another school's lists that no source lists (a careerId no source lists was reported above).
      if (e.isName !== undefined && !sameTeam(e)) {
        drift('sameAs', e, e.name, `sameAs ties this name to "${e.isName}" on ${e.isSport ?? e.sport} ${e.isTeam}'s lists, which no source lists`);
      }
      continue;
    }
    for (const i of from) clusters.union(to[0], i);
  }
  // A previous player known by name alone stays one player, whatever teams her stints were on.
  const nameOnlyBefore = new Set((previous?.players ?? []).filter((p) => p.identifiers.every((i) => i.kind === 'name')).map((p) => p.id));
  const firstOfPrev = new Map<string, number>();
  all.forEach((s, i) => {
    if (s.prev === undefined || !nameOnlyBefore.has(s.prev) || s.careerIds.length > 0) return;
    const first = firstOfPrev.get(s.prev);
    if (first === undefined) firstOfPrev.set(s.prev, i);
    else clusters.union(first, i);
  });

  const members = clusters.members;
  /** The class years a set of rows implies, rejected statements left out. */
  const classYears = (indices: readonly number[]): Set<number> => {
    const out = new Set<number>();
    for (const i of indices) {
      for (const o of all[i].observations) {
        if (o.rejected === true) continue;
        if (o.grade !== undefined) out.add(classOfFor(all[i].season, o.grade));
        if (o.classOf !== undefined) out.add(o.classOf);
      }
    }
    return out;
  };
  /**
   * The widest gap between two sets of class years; 0 when either gives none. Widest, not
   * narrowest: three careers a year apart each are not one player spanning three classes.
   */
  const classGap = (a: ReadonlySet<number>, b: ReadonlySet<number>): number => {
    let gap = 0;
    for (const x of a) for (const y of b) gap = Math.max(gap, Math.abs(x - y));
    return gap;
  };

  // ---- 3. names, one team at a time
  const byTeamName = new Map<string, number[]>();
  all.forEach((s, i) => {
    for (const k of s.nameKeys) {
      const key = `${teamKey(s)} ${k}`;
      byTeamName.set(key, [...(byTeamName.get(key) ?? []), i]);
    }
  });
  for (const key of [...byTeamName.keys()].sort()) {
    const indices = byTeamName.get(key) as number[];
    const { sport, team } = all[indices[0]];
    const hasCareer = (root: number) => (members.get(root) as number[]).some((i) => all[i].careerIds.length > 0);
    const careersOf = (root: number) => [...new Set((members.get(root) as number[]).flatMap((i) => all[i].careerIds))].sort();
    const careerRoots = () => [...new Set(indices.map((i) => clusters.find(i)))].filter(hasCareer).sort((a, b) => a - b);

    // Two careers under one name on one team: each joins the first earlier one it does not contradict.
    const settled: number[] = [];
    for (const start of careerRoots()) {
      const root = clusters.find(start);
      if (settled.some((r) => clusters.find(r) === root)) continue;
      let joined = false;
      for (const earlier of settled) {
        const base = clusters.find(earlier);
        const a = careersOf(base);
        const b = careersOf(root);
        if (a.some((x) => b.some((y) => distinct.has(`${x}|${y}`)))) continue;
        const gap = classGap(classYears(members.get(base) as number[]), classYears(members.get(root) as number[]));
        const merged = gap <= 1;
        reviews.push({
          kind: 'same-name-two-careers',
          sport,
          team,
          names: [...new Set([spelling(earlier), spelling(start)])],
          rows: [earlier, start],
          note: merged
            ? `MaxPreps careers ${a.join(', ')} and ${b.join(', ')} are listed under one name on this team (one of the spellings may be the overlay's) and their class years do not contradict: treated as one player.`
            : `MaxPreps careers ${a.join(', ')} and ${b.join(', ')} are listed under one name on this team, but their class years are ${gap} apart: kept as two players.`,
        });
        if (merged) {
          clusters.union(base, root);
          joined = true;
          break;
        }
      }
      if (!joined) settled.push(start);
    }

    // Rows with no id.
    const loose = indices.filter((i) => !hasCareer(clusters.find(i)));
    for (const i of loose) {
      if (hasCareer(clusters.find(i))) continue;
      const own = classYears(members.get(clusters.find(i)) as number[]);
      const candidates = careerRoots();
      // A row a person tied to this name is not held to the class years.
      const fits = all[i].curated ? candidates : candidates.filter((r) => classGap(classYears(members.get(r) as number[]), own) <= 1);
      if (fits.length === 1) {
        clusters.union(fits[0], i);
      } else if (candidates.length === 1) {
        reviews.push({
          kind: 'name-class-mismatch',
          sport,
          team,
          names: [spelling(i)],
          rows: [i, candidates[0]],
          note: `A ${all[i].observations[0].src} row of ${all[i].season} with this name gives a class year two or more years from this team's player of the same name: kept apart.`,
        });
      } else if (candidates.length > 1) {
        reviews.push({
          kind: 'name-ambiguous',
          sport,
          team,
          names: [spelling(i)],
          rows: [i, ...candidates],
          note: `A ${all[i].observations[0].src} row of ${all[i].season} with this name fits ${fits.length} of this team's ${candidates.length} players of that name: not joined to any.`,
        });
      }
    }
    // What is left under this name with no id is one player known by name.
    const left = indices.filter((i) => !hasCareer(clusters.find(i)));
    for (const i of left.slice(1)) clusters.union(left[0], i);
    if (left.length > 1) {
      const years = [...classYears(members.get(clusters.find(left[0])) as number[])];
      if (years.length > 0 && Math.max(...years) - Math.min(...years) >= 2) {
        reviews.push({
          kind: 'name-class-mismatch',
          sport,
          team,
          names: [spelling(left[0])],
          rows: [left[0]],
          note: `Rows with this name and no id give class years ${Math.min(...years)} to ${Math.max(...years)}: filed as one player known by name, who may be two.`,
        });
      }
    }
  }

  // ---- 4. players
  interface Draft {
    root: number | null;
    identifiers: PlayerIdentifier[];
    /** The identifiers' keys: what the player is known by. */
    primary: string[];
    /** Every other key its rows answer or answered to: only for keeping an id. */
    secondary: string[];
    /** Every full spelling its rows carry. */
    spellings: string[];
    stints: Stint[];
  }
  const drafts: Draft[] = [];
  for (const [root, indices] of [...members]) {
    const careerIds = [...new Set(indices.flatMap((i) => all[i].careerIds))].sort();
    const profileOf = (id: string) => indices.flatMap((i) => (all[i].careerProfileIds?.[id] ? [all[i].careerProfileIds?.[id] as string] : [])).sort()[0] ?? null;
    const careers: PlayerIdentifier[] = careerIds.map((careerId) => ({ kind: 'maxpreps-career', careerId, careerProfileId: profileOf(careerId) }));
    const nameIds = new Map<string, PlayerIdentifier>();
    const everyName = new Set<string>();
    for (const i of indices) {
      for (const k of all[i].nameKeys) {
        const id: PlayerIdentifier = { kind: 'name', sport: all[i].sport, team: all[i].team, name: k };
        everyName.add(identifierKey(id));
        if (all[i].careerIds.length === 0) nameIds.set(identifierKey(id), id);
      }
    }
    const names = [...nameIds.values()].sort(compareIdentifiers);
    const identifiers = careers.length > 0 ? careers : names;
    if (identifiers.length === 0) {
      throw new Error(`registry: ${spelling(indices[0])} (${all[indices[0]].team}) has neither a career id nor a name to be known by`);
    }
    const primary = identifiers.map(identifierKey);

    // A soft level (a stat sheet is filed under varsity) gives way to the squad a roster lists the
    // player on that team that season: the highest one, when her own level's roster does not.
    const listed = new Set(
      indices
        .filter((i) => !all[i].softLevel && all[i].observations.some((o) => ROSTER_SOURCES.has(o.src)))
        .map((i) => `${pairKey(all[i].sport, all[i].season)} ${all[i].team} ${all[i].level}`),
    );
    const levelOf = (s: Sighting): PlayerLevel => {
      if (!s.softLevel) return s.level;
      const at = (level: PlayerLevel) => listed.has(`${pairKey(s.sport, s.season)} ${s.team} ${level}`);
      return at(s.level) ? s.level : (PLAYER_LEVELS.find(at) ?? s.level);
    };
    const grouped = new Map<string, { key: Parameters<typeof resolveStint>[0]; observations: Observation[]; gone: boolean }>();
    for (const i of indices) {
      const s = all[i];
      const key = { season: s.season, sport: s.sport, team: s.team, level: levelOf(s) };
      const k = `${key.season} ${key.sport} ${key.team} ${PLAYER_LEVELS.indexOf(key.level)}`;
      const entry = grouped.get(k) ?? { key, observations: [], gone: true };
      entry.observations.push(...s.observations);
      // A stint stays `gone` only while nothing but its own carried row speaks for it.
      entry.gone = entry.gone && s.gone === true;
      grouped.set(k, entry);
    }
    const stints = [...grouped.keys()].sort().map((k): Stint => {
      const { key, observations, gone } = grouped.get(k) as { key: Parameters<typeof resolveStint>[0]; observations: Observation[]; gone: boolean };
      return { ...resolveStint(key, observations), ...(gone ? { gone: true as const } : {}) };
    });
    drafts.push({
      root,
      identifiers,
      primary,
      secondary: [...new Set([...everyName, ...indices.flatMap((i) => all[i].formerKeys)])].filter((k) => !primary.includes(k)).sort(),
      spellings: [...new Set(indices.flatMap((i) => fullNames(all[i])))],
      stints,
    });
  }
  drafts.sort((a, b) => compareIdentifiers(a.identifiers[0], b.identifiers[0]));

  // ---- 5. ids: an id stays with the person it named
  const prevPlayers = previous?.players ?? [];
  const owner = new Map<string, Draft>();
  for (const d of drafts) for (const k of d.primary) owner.set(k, d);
  // The same words in another order could be the same person too (sameWords).
  const couldBe = (d: Draft, p: Player) =>
    d.spellings.length === 0 || d.spellings.some((a) => p.names.some((b) => namesCompatible(a, b) || sameWords(a, b)));
  const sharesName = (d: Draft, p: Player) => d.spellings.some((a) => p.names.some((b) => nameKey(a) === nameKey(b)));
  // The drafts that answer to each key, in `drafts`' order: a previous player is claimed only by a draft that shares
  // one of her keys, so only those are asked (asking every draft of every player is millions of comparisons).
  const draftIndex = new Map<Draft, number>(drafts.map((d, i) => [d, i]));
  const answering = new Map<string, Draft[]>();
  for (const d of drafts) for (const k of [...d.primary, ...d.secondary]) answering.set(k, [...(answering.get(k) ?? []), d]);
  /** Each previous player → the one draft that is still her. */
  const heirOf = new Map<string, Draft>();
  for (const p of prevPlayers) {
    const keys = p.identifiers.map(identifierKey);
    const first = identifierKey([...p.identifiers].sort(compareIdentifiers)[0]);
    const sharing = [...new Set(keys.flatMap((k) => answering.get(k) ?? []))].sort((a, b) => draftIndex.get(a)! - draftIndex.get(b)!);
    const claimants = sharing.filter(
      (d) =>
        (d.primary.some((k) => keys.includes(k)) ||
          // A name the draft only used to answer to counts while nobody else is known by it; a career
          // id its rows were taken off always does (the id's new holder is somebody else by definition).
          d.secondary.some((k) => keys.includes(k) && (k.startsWith('mp:') || owner.get(k) === undefined || owner.get(k) === d))) &&
        // An id never passes to a row that could not be the same person (a retyped roster slot).
        couldBe(d, p),
    );
    if (claimants.length === 0) continue;
    const rank = (d: Draft) => [sharesName(d, p) ? 0 : 1, d.primary.includes(first) ? 0 : 1, d.primary.some((k) => keys.includes(k)) ? 0 : 1];
    claimants.sort((a, b) => {
      const [x, y] = [rank(a), rank(b)];
      return x[0] - y[0] || x[1] - y[1] || x[2] - y[2] || b.stints.length - a.stints.length || compareIdentifiers(a.identifiers[0], b.identifiers[0]);
    });
    heirOf.set(p.id, claimants[0]);
  }
  // A person's `sameAs` reaches a player no source lists any more. It ties a name on one school's lists to a career
  // at another (a player who changed schools); when the first school has dropped her row before the join was made,
  // there is no row there to join, only the previous registry's record of her. That record's heir is the career's
  // player, so her stint there stays with her (marked `gone`, below) and her id is not left to a ghost.
  for (const e of liveSameAs) {
    if (e.careerId === undefined) continue;
    const to = owner.get(`mp:${e.careerId}`);
    if (!to) continue;
    for (const p of prevPlayers) {
      if (heirOf.has(p.id)) continue;
      const named = p.names.some((n) => nameKey(n) === nameKey(e.name));
      if (named && p.stints.some((s) => s.sport === e.sport && s.team === e.team) && couldBe(to, p)) heirOf.set(p.id, to);
    }
  }
  const inherited = new Map<Draft, Player[]>();
  for (const p of prevPlayers) {
    const d = heirOf.get(p.id);
    if (d) inherited.set(d, [...(inherited.get(d) ?? []), p]);
  }
  const idOf = new Map<Draft, string>();
  const formerOf = new Map<Draft, Set<string>>();
  const taken = new Set(prevPlayers.flatMap((p) => [p.id, ...p.formerIds]));
  for (const [d, ps] of inherited) {
    // The record with the most behind it keeps its id; the others' become former ids.
    const [keep, ...rest] = [...ps].sort(
      (a, b) => b.stints.length - a.stints.length || Number(b.identifiers[0].kind === 'maxpreps-career') - Number(a.identifiers[0].kind === 'maxpreps-career') || byText(a.id, b.id),
    );
    idOf.set(d, keep.id);
    formerOf.set(d, new Set([...keep.formerIds, ...rest.flatMap((p) => [p.id, ...p.formerIds])]));
  }
  // A player split back out of a merged record takes back the id she was founded under. She was part
  // of that record if it held one of her rows (the same statement in the same stint) or one of her
  // identifiers; a namesake who merely hashes to the same id was not, and gets a new one.
  const sayKey = (st: Stint, o: Observation) => `${st.season} ${st.sport} ${st.team} ${st.level} ${said(o)}`;
  const heldBy = new Map<string, Set<string>>();
  for (const p of prevPlayers) {
    for (const st of p.stints) for (const o of st.observations) heldBy.set(sayKey(st, o), (heldBy.get(sayKey(st, o)) ?? new Set()).add(p.id));
  }
  const wasPartOf = (d: Draft, p: Player) =>
    p.identifiers.some((i) => d.primary.includes(identifierKey(i))) || d.stints.some((st) => st.observations.some((o) => heldBy.get(sayKey(st, o))?.has(p.id)));
  for (const d of drafts) {
    if (idOf.has(d)) continue;
    const natural = hashId(d.primary[0], 0);
    const source = prevPlayers.find((p) => (p.id === natural || p.formerIds.includes(natural)) && wasPartOf(d, p));
    const holder = source ? heirOf.get(source.id) : undefined;
    if (source && holder && holder !== d) {
      const former = formerOf.get(holder) as Set<string>;
      if (former.has(natural)) {
        former.delete(natural);
        idOf.set(d, natural);
        continue;
      }
      // The record that stays has been living under her id: it goes back to its own, if it has one.
      const own = hashId(holder.primary[0], 0);
      if (idOf.get(holder) === natural && former.has(own)) {
        former.delete(own);
        idOf.set(holder, own);
        idOf.set(d, natural);
        continue;
      }
    }
    const id = mintId(d.primary[0], taken);
    taken.add(id);
    idOf.set(d, id);
  }

  // ---- 5b. a season being rebuilt does not forget who was in it
  // A stint a previous build held for a pair this build reads in full, and that no source lists any
  // more, is kept as it was and marked `gone`. A player with nothing else left is kept whole.
  const stintKey = (s: Stint) => `${s.season} ${s.sport} ${s.team} ${s.level}`;
  // A stint whose rows are still in the sources, on whichever record, is not lost: when a join is
  // undone the stint goes back to the other player, it does not vanish.
  // (Keys in one order: the previous file's are sorted, a fresh row's are not.)
  const stillListed = new Set(drafts.flatMap((d) => d.stints.flatMap((s) => s.observations.map((o) => `${stintKey(s)} ${said(o)}`))));
  for (const p of prevPlayers) {
    // MaxPreps' "Player #4" (src/domain/names/placeholder-name.ts; "null Player #4" before the roster read
    // dropped the "null") was never a person, so there is nobody to remember.
    if (p.names.every((n) => isPlaceholderName(n.replace(/^null\s+/, '')))) continue;
    // A recruiting page is no row's: it is added afresh below (5c), never kept on a stint no source lists any more.
    const lost = p.stints
      .filter((s) => fullyBuilt(s.sport, s.season) && !s.observations.some((o) => stillListed.has(`${stintKey(s)} ${said(o)}`)))
      .map((s) => ({ ...s, observations: s.observations.filter((o) => o.src !== 'profile') }))
      .filter((s) => s.observations.some((o) => o.name !== undefined));
    if (lost.length === 0) continue;
    const heir = heirOf.get(p.id);
    if (heir) {
      const has = new Set(heir.stints.map(stintKey));
      for (const s of lost) if (!has.has(stintKey(s))) heir.stints.push({ ...s, gone: true });
      heir.stints.sort((a, b) => byText(a.season, b.season) || byText(a.sport, b.sport) || byText(a.team, b.team) || byLevel(a.level, b.level));
      continue;
    }
    // Nobody is her any more. She keeps her identifiers if they are free; if somebody else now holds
    // one (a coach retyped another player over her row, and she is in no file to be told apart by),
    // she is known from here on by her name on the teams she was on.
    const own = p.identifiers.map(identifierKey);
    const byName = [...new Map(
      lost
        .flatMap((s) => p.names.filter((n) => !isShortName(n) && nameKey(n) !== '').map((n): PlayerIdentifier => ({ kind: 'name', sport: s.sport, team: s.team, name: nameKey(n) })))
        .map((i) => [identifierKey(i), i] as const),
    ).values()].sort(compareIdentifiers);
    const identifiers = own.some((k) => owner.has(k)) ? byName.filter((i) => !owner.has(identifierKey(i))) : p.identifiers;
    if (identifiers.length === 0) continue;
    const primary = identifiers.map(identifierKey);
    const ghost: Draft = {
      root: null,
      identifiers,
      primary,
      secondary: [],
      spellings: p.names,
      stints: lost.map((s) => ({ ...s, gone: true as const })),
    };
    for (const k of primary) owner.set(k, ghost);
    drafts.push(ghost);
    idOf.set(ghost, p.id);
    formerOf.set(ghost, new Set(p.formerIds));
  }

  // ---- 5c. each person's recruiting pages, filed under her id: their class years are statements about her
  // A page goes on her latest stint (in the page's sport where she has one there, varsity first), so that it
  // speaks for the season it was read in; an id no previous player had or retired is somebody nobody knows. Her
  // record is the one that now holds the id, or holds it as a former id (a join), else the heir of the previous
  // player it named: after a join is undone the id goes back to the person it was founded under, and so do her pages.
  const prevById = new Map(prevPlayers.flatMap((p) => [p.id, ...p.formerIds].map((id) => [id, p] as const)));
  const holderOf = new Map<string, Draft>();
  for (const d of drafts) {
    const id = idOf.get(d);
    if (id !== undefined) holderOf.set(id, d);
  }
  for (const d of drafts) for (const f of formerOf.get(d) ?? []) if (!holderOf.has(f)) holderOf.set(f, d);
  for (const person of input.accounts ?? []) {
    // A club person's pages are hers (src/ingest/player-registry/club-people.ts), whatever this build makes of the school rows.
    if (clubIds.has(person.playerId)) continue;
    const prev = prevById.get(person.playerId);
    if (!prev && !holderOf.has(person.playerId)) throw new Error(`registry: data/player-accounts.json files pages under ${person.playerId}, which is no player of the registry`);
    const d = holderOf.get(person.playerId) ?? (prev ? heirOf.get(prev.id) : undefined);
    if (!d || d.stints.length === 0) continue;
    for (const a of person.accounts) {
      const order = [...d.stints].sort(
        (x, y) =>
          byText(y.season, x.season) ||
          Number(!(a.sports ?? []).includes(x.sport)) - Number(!(a.sports ?? []).includes(y.sport)) ||
          byLevel(x.level, y.level) || byText(x.sport, y.sport) || byText(x.team, y.team),
      );
      const at = d.stints.indexOf(order[0]);
      const st = d.stints[at];
      const said: Observation = { src: 'profile', kind: a.platform, url: a.url, ...(a.classOf !== null && a.classOf >= 2020 && a.classOf <= 2040 ? { classOf: a.classOf } : {}) };
      d.stints[at] = { ...resolveStint({ season: st.season, sport: st.sport, team: st.team, level: st.level }, [...st.observations, said]), ...(st.gone ? { gone: true as const } : {}) };
    }
  }

  // ---- 6. the records
  const namesDecided = new Map<string, Array<PlayerIdentity['names'][number]>>();
  for (const e of identity.names) {
    const k = `${e.sport} ${e.team} ${nameKey(e.name)}`;
    namesDecided.set(k, [...(namesDecided.get(k) ?? []), e]);
  }
  const namesUsedBy = new Map<PlayerIdentity['names'][number], string[]>();
  const players: Player[] = drafts.map((d) => {
    const ordered = [...d.stints].sort(
      (a, b) => byText(b.season, a.season) || byLevel(a.level, b.level) || byText(a.sport, b.sport) || byText(a.team, b.team),
    );
    // A stint's name is a stat sheet's only when no other source of the stint spells one.
    const fromSheetOnly = (s: Stint) => s.observations.every((o) => o.name === undefined || o.src === 'maxpreps-stats');
    const spelled = [(ordered.find((s) => !fromSheetOnly(s)) ?? ordered[0]).name];
    const keys = new Set([nameKey(spelled[0])]);
    const offer = (candidate: string, onlyIfNewKey: boolean) => {
      if (spelled.includes(candidate)) return;
      if (onlyIfNewKey && keys.has(nameKey(candidate))) return;
      spelled.push(candidate);
      keys.add(nameKey(candidate));
    };
    for (const s of ordered) for (const o of s.observations) if (o.name && o.src !== 'maxpreps-stats') offer(o.name, false);
    // A stat sheet's rebuilt or abbreviated name is listed only when no other source spells that name.
    for (const s of ordered) for (const o of s.observations) if (o.name && o.src === 'maxpreps-stats' && !isShortName(o.name)) offer(o.name, true);
    // The official name, and what every other spelling is (src/domain/names/official-name.ts).
    const decided = [...new Set(spelled.flatMap((n) => [...new Set(d.stints.map(teamKey))].flatMap((t) => namesDecided.get(`${t} ${nameKey(n)}`) ?? [])))];
    if (decided.length > 1) {
      throw new Error(`registry: data/player-identity.json names gives ${decided.length} entries for one player (${decided.map((e) => e.name).join(', ')}): give one`);
    }
    for (const e of decided) namesUsedBy.set(e, [...(namesUsedBy.get(e) ?? []), spelled[0]]);
    const seenAs = d.stints.flatMap((s) =>
      s.observations.flatMap((o) =>
        o.name
          ? [{ name: o.name, src: o.src, season: s.season, ...(o.lastName !== undefined ? { lastName: o.lastName } : {}), ...(o.src === 'assembled-roster' && o.url ? { url: o.url } : {}) }]
          : [],
      ),
    );
    const choice = chooseNames(spelled, seenAs, decided[0]);
    // The site's own name, part by part (src/domain/names/name-parts.ts): `name` is its plain spelling.
    const nameParts = settleNameParts(choice.name, seenAs, choice.aliases, decided[0]?.parts);
    const { name, names, aliases } = namesWithParts(choice.name, choice.aliases, nameParts);

    const claims = classClaims(d.stints);
    const classOf = resolveClassOf(claims);
    const classOfConflicts: ClassOfConflict[] = [];
    const seen = new Set<string>();
    for (const c of claims) {
      if (c.classOf === classOf) continue;
      const conflict: ClassOfConflict = {
        classOf: c.classOf,
        season: c.stint.season,
        sport: c.stint.sport,
        team: c.stint.team,
        level: c.stint.level,
        src: c.o.src,
        ...(c.o.kind ? { kind: c.o.kind } : {}),
        ...(c.o.url ? { url: c.o.url } : {}),
      };
      const k = JSON.stringify(conflict);
      if (seen.has(k)) continue;
      seen.add(k);
      classOfConflicts.push(conflict);
    }
    return {
      id: idOf.get(d) as string,
      formerIds: [...(formerOf.get(d) ?? [])].sort(),
      name,
      nameParts,
      names,
      aliases,
      classOf,
      classOfConflicts,
      identifiers: d.identifiers,
      stints: d.stints,
    };
  });
  for (const e of identity.names) {
    const by = namesUsedBy.get(e) ?? [];
    // No player any more: the name left every source (curation drift), and the entry has nothing to decide.
    if (by.length === 0) {
      drift('names', e, e.name, 'names gives the official name of a player no source lists under this name');
      continue;
    }
    if (by.length !== 1) {
      throw new Error(
        `registry: data/player-identity.json names "${e.name}" (${e.sport} ${e.team}) fits ${by.length === 0 ? 'no player' : `${by.length} players (${by.join(', ')})`}: name one player by a spelling her lists use`,
      );
    }
  }
  const idOfRoot = new Map(drafts.flatMap((d) => (d.root === null ? [] : [[d.root, idOf.get(d) as string] as const])));
  const idOfRow = (i: number) => idOfRoot.get(clusters.find(i)) as string;

  // ---- 7. what a person should look at
  const seasonsOf = (ids: readonly string[]) => {
    const byId = new Map(players.map((p) => [p.id, p]));
    return [...new Set(ids.flatMap((id) => byId.get(id)?.stints.map((s) => s.season) ?? []))].sort();
  };
  const review: ReviewItem[] = reviews.map(({ rows, ...r }) => {
    const ids = [...new Set(rows.map(idOfRow))];
    return { ...r, seasons: [...new Set(rows.flatMap((i) => (members.get(clusters.find(i)) as number[]).map((j) => all[j].season)))].sort(), players: ids };
  });
  const settledPairs = settledBy(identity);
  review.push(...lookAlikes(players, seasonsOf, settledPairs));
  // An item about seasons this build did not read cannot be found again: it is kept, for the players still here.
  const sameItem = (a: ReviewItem, b: ReviewItem) => a.kind === b.kind && a.sport === b.sport && a.team === b.team && [...a.names].sort().join('|') === [...b.names].sort().join('|');
  const nowId = new Map(players.flatMap((p) => [p.id, ...p.formerIds].map((id) => [id, p.id] as const)));
  for (const old of previous?.review ?? []) {
    if (old.seasons.every((season) => fullyBuilt(old.sport, season))) continue;
    // Found afresh every build over every player, carried seasons included: an old one is stale, never carried.
    if (old.kind === 'possible-transfer') continue;
    if (review.some((r) => sameItem(r, old))) continue;
    // A pair a person has since said is two people is settled, whichever season it was found in.
    const pairKinds: ReadonlyArray<ReviewItem['kind']> = ['possible-match', 'same-name-other-sport'];
    const [first, second = first] = old.names;
    if (pairKinds.includes(old.kind) && settledPairs.has(settledKey(old.kind === 'possible-match' ? old.sport : null, old.team, first, second))) continue;
    const ids = [...new Set(old.players.flatMap((id) => (nowId.has(id) ? [nowId.get(id) as string] : [])))];
    // Two players since found to be one, or gone: nothing left to decide.
    if (ids.length !== new Set(old.players).size) continue;
    review.push({ ...old, players: ids });
  }
  review.sort(
    (a, b) =>
      byText(a.kind, b.kind) || byText(a.sport, b.sport) || byText(a.team, b.team) || byText(a.names.join('|'), b.names.join('|')) ||
      byText(a.players.join('|'), b.players.join('|')) || byText(a.note, b.note),
  );
  const unique = review.filter((r, i) => i === 0 || JSON.stringify(r) !== JSON.stringify(review[i - 1]));

  players.sort((a, b) => byText(a.id, b.id));
  const file: PlayersFile = {
    builtBy: input.builtBy,
    notes: NOTES,
    built: [...input.built].map((b) => ({ sport: b.sport, season: b.season, ...(b.sources ? { sources: [...b.sources].sort() } : {}) })).sort((a, b) => byText(a.sport, b.sport) || byText(a.season, b.season)),
    counts: countPlayers(players, unique.length),
    review: unique,
    players,
  };
  const checked = PlayersFileSchema.safeParse(file);
  if (!checked.success) {
    throw new Error(
      `registry: the built file does not validate:\n${checked.error.issues.slice(0, 12).map((i) => `  ${i.path.join('.') || '(root)'}: ${i.message}`).join('\n')}`,
    );
  }
  return checked.data;
}

/** RosterDrift.key of a data/player-identity.json entry: its list, sport and name (or, for `distinct`, its careers). */
export function identityDriftKey(section: string, sport: string, name: string): string {
  return `${section} ${sport} ${nameKey(name)}`;
}

/**
 * The key a `notSame` decision is found by. Two different names are a pair inside one sport's team,
 * so the sport is part of it; one name twice is the same name at one school in two sports, so it is
 * not (`sport` null).
 */
function settledKey(sport: SportId | null, team: string, a: string, b: string): string {
  return `${sport ?? '*'} ${team} ${[nameKey(a), nameKey(b)].sort().join(' ')}`;
}

/** The key a `notSame` across two schools is found by: each side's sport, school and name, in one order. */
function settledAcrossKey(a: { sport: string; team: string; name: string }, b: { sport: string; team: string; name: string }): string {
  return `x ${[`${a.sport} ${a.team} ${nameKey(a.name)}`, `${b.sport} ${b.team} ${nameKey(b.name)}`].sort().join(' | ')}`;
}

/** Every pair a person has said is two people, under both keys it can be asked by. */
function settledBy(identity: PlayerIdentity): Set<string> {
  return new Set(
    identity.notSame.map((e) =>
      e.otherTeam !== undefined
        ? settledAcrossKey({ sport: e.sport, team: e.team, name: e.names[0] }, { sport: e.otherSport ?? e.sport, team: e.otherTeam, name: e.names[1] })
        : settledKey(nameKey(e.names[0]) === nameKey(e.names[1]) ? null : e.sport, e.team, e.names[0], e.names[1]),
    ),
  );
}

/** Whether a person has said that two players at two schools are two people (`notSame` with `otherTeam`). */
function transferSettled(settled: ReadonlySet<string>, a: Player, b: Player): boolean {
  const sides = (p: Player) => [...new Map(p.stints.flatMap((s) => p.names.map((name) => [`${s.sport} ${s.team} ${name}`, { sport: s.sport, team: s.team, name }] as const))).values()];
  return sides(a).some((x) => sides(b).some((y) => x.team !== y.team && settled.has(settledAcrossKey(x, y))));
}

/** The class years a player's accepted observations imply. */
function classYearsOf(p: Player): Set<number> {
  return new Set(classClaims(p.stints).flatMap((c) => (c.rejected ? [] : [c.classOf])));
}

/**
 * Pairs of players a person should look at: two players of one team whose names look like one
 * person's, and one name at one school in two sports. Never joined here.
 *
 * A pair one list names side by side (two rows of one roster page, two lines of one stat sheet) is
 * two people unless they wear the same number there, so those are left out: sisters are not a
 * question.
 */
function lookAlikes(players: readonly Player[], seasonsOf: (ids: readonly string[]) => string[], settled: ReadonlySet<string>): ReviewItem[] {
  const out: ReviewItem[] = [];
  const isSettled = (sport: SportId | null, team: string, a: Player, b: Player) =>
    a.names.some((x) => b.names.some((y) => settled.has(settledKey(sport, team, x, y))));
  const gap = (a: Player, b: Player) => {
    let g = 0;
    for (const x of classYearsOf(a)) for (const y of classYearsOf(b)) g = Math.max(g, Math.abs(x - y));
    return g;
  };
  const careers = (p: Player) => p.identifiers.flatMap((i) => (i.kind === 'maxpreps-career' ? [i.careerId] : []));
  const lists = (p: Player, sport: string, team: string) =>
    new Map(p.stints.filter((s) => s.sport === sport && s.team === team).flatMap((s) => s.observations.map((o) => [`${s.season} ${s.level} ${o.src}`, o.jersey] as const)));
  const fullOf = (p: Player) => p.names.filter((n) => !isShortName(n));

  const byTeam = new Map<string, Player[]>();
  const bySchoolName = new Map<string, Player[]>();
  for (const p of players) {
    for (const t of new Set(p.stints.map((s) => `${s.sport} ${s.team}`))) byTeam.set(t, [...(byTeam.get(t) ?? []), p]);
    for (const team of new Set(p.stints.map((s) => s.team))) {
      for (const k of new Set(fullOf(p).map(nameKey))) if (k) bySchoolName.set(`${team} ${k}`, [...(bySchoolName.get(`${team} ${k}`) ?? []), p]);
    }
  }
  for (const t of [...byTeam.keys()].sort()) {
    const [sport, team] = t.split(' ') as [SportId, string];
    const roster = byTeam.get(t) as Player[];
    for (let i = 0; i < roster.length; i += 1) {
      for (let j = i + 1; j < roster.length; j += 1) {
        const [a, b] = [roster[i], roster[j]];
        // One name outright is the name rules' business (they joined it, or listed why not).
        const keysA = new Set(fullOf(a).map(nameKey));
        if (fullOf(b).some((y) => keysA.has(nameKey(y)))) continue;
        const pair = fullOf(a).flatMap((x) => fullOf(b).map((y) => [x, y] as const)).find(([x, y]) => namesLookAlike(x, y));
        if (!pair || gap(a, b) > 1 || isSettled(sport, team, a, b)) continue;
        const [la, lb] = [lists(a, sport, team), lists(b, sport, team)];
        const together = [...la.keys()].filter((k) => lb.has(k));
        const sameNumber = together.some((k) => la.get(k) !== undefined && la.get(k) === lb.get(k));
        if (together.length > 0 && !sameNumber) continue;
        const numbers = (p: Player) => new Set(p.stints.filter((s) => s.sport === sport && s.team === team && s.jersey).map((s) => s.jersey as string));
        const shared = [...numbers(a)].filter((n) => numbers(b).has(n));
        out.push({
          kind: 'possible-match',
          sport,
          team,
          seasons: seasonsOf([a.id, b.id]),
          names: [pair[0], pair[1]],
          players: [a.id, b.id],
          note:
            `"${pair[0]}" (${seasonsOf([a.id]).join(', ')}) and "${pair[1]}" (${seasonsOf([b.id]).join(', ')}) may be one player of this team` +
            (shared.length ? `; both wear #${shared.sort().join(', #')}` : '') +
            (careers(a).length && careers(b).length ? '; each has its own MaxPreps career id' : '') +
            `: not joined. If they are one, say so in data/player-identity.json sameAs.`,
        });
      }
    }
  }
  for (const k of [...bySchoolName.keys()].sort()) {
    const same = bySchoolName.get(k) as Player[];
    for (let i = 0; i < same.length; i += 1) {
      for (let j = i + 1; j < same.length; j += 1) {
        const [a, b] = [same[i], same[j]];
        const team = k.slice(0, k.indexOf(' '));
        const sportsA = new Set(a.stints.filter((s) => s.team === team).map((s) => s.sport));
        const sportsB = new Set(b.stints.filter((s) => s.team === team).map((s) => s.sport));
        if ([...sportsA].some((s) => sportsB.has(s)) || gap(a, b) > 1 || isSettled(null, team, a, b)) continue;
        out.push({
          kind: 'same-name-other-sport',
          sport: [...sportsA].sort()[0],
          team,
          seasons: seasonsOf([a.id, b.id]),
          names: [...new Set([a.name, b.name])],
          players: [a.id, b.id],
          note: `${a.name} (${[...sportsA].sort().join(', ')}) and ${b.name} (${[...sportsB].sort().join(', ')}) share a name at this school and no MaxPreps career id in common: a name is never joined across sports, so they are two records.`,
        });
      }
    }
  }

  // One name at two schools, never in the same season: a player who changed schools, or two people. Names are
  // never joined across schools, so the pair is only listed. A season at both schools (in any sports) is two
  // people at once, and not a question.
  const byName = new Map<string, Player[]>();
  for (const p of players) for (const k of new Set(fullOf(p).map(nameKey))) if (k) byName.set(k, [...(byName.get(k) ?? []), p]);
  const schoolSeasons = (p: Player) => {
    const out = new Map<string, Set<string>>();
    for (const s of p.stints) out.set(s.team, (out.get(s.team) ?? new Set()).add(s.season));
    return out;
  };
  /** Whether the player's class year (when known) is one a high school roster of each of `seasons` can hold. */
  const inHighSchool = (p: Player, seasons: ReadonlySet<string>) =>
    p.classOf === null || [...seasons].every((season) => p.classOf! >= classOfFor(season, 12) && p.classOf! <= classOfFor(season, 9));
  const seen = new Set<string>();
  for (const k of [...byName.keys()].sort()) {
    const same = byName.get(k) as Player[];
    for (let i = 0; i < same.length; i += 1) {
      for (let j = i + 1; j < same.length; j += 1) {
        const [a, b] = [same[i], same[j]];
        const pairId = [a.id, b.id].sort().join(' ');
        if (seen.has(pairId)) continue;
        const [sa, sb] = [schoolSeasons(a), schoolSeasons(b)];
        // A school both played at is the same-school rules' business.
        if ([...sa.keys()].some((t) => sb.has(t))) continue;
        const seasonsA = new Set([...sa.values()].flatMap((x) => [...x]));
        const seasonsB = new Set([...sb.values()].flatMap((x) => [...x]));
        if ([...seasonsA].some((x) => seasonsB.has(x))) continue;
        // No high school career spans more than four seasons.
        const starts = [...seasonsA, ...seasonsB].map((x) => Number(x.slice(0, 2)));
        if (Math.max(...starts) - Math.min(...starts) > 3) continue;
        if (gap(a, b) > 1 || transferSettled(settled, a, b)) continue;
        // A class year outside a season's four high school classes (a graduate, an eighth-grader) is two people.
        if (!inHighSchool(a, seasonsB) || !inHighSchool(b, seasonsA)) continue;
        seen.add(pairId);
        // The earlier school first.
        const [early, late] = [...seasonsA].sort()[0] <= [...seasonsB].sort()[0] ? [a, b] : [b, a];
        const where = (p: Player) =>
          [...new Map(p.stints.map((s) => [`${s.team} ${s.sport}`, s] as const)).values()]
            .map((s) => `${s.team} ${s.sport} ${[...new Set(p.stints.filter((x) => x.team === s.team && x.sport === s.sport).map((x) => x.season))].sort().join(', ')}`)
            .join('; ');
        const firstStint = [...early.stints].sort((x, y) => byText(x.season, y.season))[0];
        out.push({
          kind: 'possible-transfer',
          sport: firstStint.sport,
          team: firstStint.team,
          seasons: seasonsOf([early.id, late.id]),
          names: [...new Set([early.name, late.name])],
          players: [early.id, late.id],
          note:
            `${early.name} (${where(early)}) and ${late.name} (${where(late)}) share a name, never play in the same season and their class years do not contradict` +
            `${careers(early).length && careers(late).length ? '; each has its own MaxPreps career id' : ''}: a player who changed schools, or two people. Not joined: ` +
            `if one, say so in data/player-identity.json sameAs (the earlier school's name, the later one's career or name); if two, in notSame with otherTeam.`,
        });
      }
    }
  }
  return out;
}

const NOTES = [
  'One record per person across every sport and season this repository holds. Internal: no page reads this file.',
  'A player is identified by a MaxPreps career id where one is known, otherwise by a name on one team\'s lists. Rows are joined on a career id (unless it is listed under names that could not be one person\'s), or on an identical name inside one team and sport when their class years do not contradict; never on a nickname or a near spelling (those are listed under review as possible-match), and never on a name at another school (listed as possible-transfer).',
  'A stint is one player on one team in one season of one sport at one level; its fields are the first of its observations to state them, in the order MaxPreps roster page, overlay, school JV list, stat sheet, all-league list, recruiting profile. Every other statement that differs is listed under conflicts. A stint marked gone is one no source lists any more, kept as an earlier build left it.',
  'name is the player\'s official name: the fullest of her spellings (never a nickname or a part of another), then the clean one, the one more sources give, the one with its accents, and the one from the more official source (lib/players/official-name.ts). aliases lists every other spelling as a nickname, previous name, short form, spelling or variant.',
  'classOf is the graduation year most of the player\'s sources imply (a tie goes to the latest season\'s best source); classOfConflicts lists every statement implying another year.',
  'Stints of a (sport, season) not named under built are carried forward from the previous build as they were. What a person has decided about who is who, and what a player is called, lives in data/player-identity.json; this file is never edited by hand.',
];
