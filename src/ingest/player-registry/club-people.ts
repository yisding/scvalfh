/**
 * The people of the club rosters (owner decision, 2026-12-14: "Let's give volleyball club players a full player
 * record in our data jsons like high school players"): every player a club's league roster in the kept copy names
 * (data/volleyball/club-rosters.json) who is on no school's list of this site, as a person of the player registry
 * (data/players.json), with an id that never changes, every spelling of her name, a stint a club season on her club
 * and a class year where one of her own pages gives it. What is filed under a person (her recruiting pages in
 * data/player-accounts.json, her high school as those pages give it in data/volleyball/club-people.json) follows her
 * by that id, as a school player's does.
 *
 * Built after the school registry (src/ingest/player-registry/registry-build.ts, which never reads a club stint) and appended to it
 * (src/ingest/player-registry/registry-file.ts `buildSettledRegistry`). Pure: every input is an argument.
 *
 * WHO IS A CLUB PERSON. A row of a club team's roster, of a club with a record (the copy's `clubSlugs`), that no club
 * tie cites: a tie of a school player (data/<sport>/clubs.json `memberships`) cites a row when one of its
 * `league-roster` sources is the team's roster and names her as the roster does (its `rosterName`, else the tie's
 * name; by `nameKey`). A cited row is that school player's, and is never anybody else's.
 *
 * ONE PERSON, SEVERAL ROWS. The rows of one club under one name (`nameKey`) are one person across the club seasons
 * (a 15s player of 2025-26 on the 16s of 2026-27), unless a season lists the name on two teams, or two rows' age
 * groups admit no class in common: then each team's row is a person of its own (the identifier names its roster), as
 * the club recruiting rule takes a name on two teams of a season for two girls. Rows of two clubs are never joined by
 * a rule; a person does it in data/volleyball/club-people.json (`alsoOn`, from a page that names both clubs).
 *
 * IDS. Each person's id is the previous registry's for any of her identifiers (the smallest, the others former ids),
 * else minted from her first identifier as the school resolver mints one (a hash, never reused). A previous club person
 * whose every row a club tie now cites is that school player now: her id becomes the school player's former id
 * (`absorbed`), so her pages follow her. One no row lists any more keeps her record, its stints marked `gone`.
 */

import { createHash } from 'node:crypto';

import { nameKey } from '../../domain/names/name-compare';
import { chooseNames } from '../../domain/names/official-name';
import { namesWithParts, settleNameParts } from '../../domain/names/name-parts';
import {
  identifierKey,
  type ClassOfConflict,
  type Observation,
  type Player,
  type PlayerIdentifier,
  type PlayersFile,
  type Stint,
} from './registry-schema';
import type { SportId } from '../../catalog/sports/current';

/** The kept copy, as far as the people are built from it (src/ingest/club-rosters/club-rosters.ts is its contract). */
export interface ClubPeopleCopy {
  leagues: ReadonlyArray<{ id: string; clubSeason?: string }>;
  clubSlugs: Readonly<Record<string, string>>;
  teams: ReadonlyArray<{
    league: string;
    division: string;
    url: string;
    clubId: string | number;
    players: ReadonlyArray<{ firstName: string; lastName: string; number?: number }>;
  }>;
}

/** A club tie of a school player, as far as it cites rows (data/<sport>/clubs.json `memberships`). */
export interface CitingTie {
  playerId: string;
  name: string;
  sources: ReadonlyArray<{ kind: string; url: string; rosterName?: string }>;
}

/** A person's own pages (data/player-accounts.json), for the class years they state. */
export interface ClubPersonAccounts {
  playerId: string;
  accounts: ReadonlyArray<{ platform: string; url: string; classOf: number | null }>;
}

export interface ClubPeopleInput {
  sport: SportId;
  copy: ClubPeopleCopy;
  ties: readonly CitingTie[];
  /** Rows a person has said are one club person's beside her own (data/volleyball/club-people.json `alsoOn`). */
  joins: ReadonlyArray<{ playerId: string; rows: ReadonlyArray<{ url: string; name: string }> }>;
  accounts: readonly ClubPersonAccounts[];
  /** The registry the club people were built beside last time, whole (its club people with it), or null. */
  previous: PlayersFile | null;
  /** Every id and former id of the school registry just built: a club person's id is never one of them. */
  taken: ReadonlySet<string>;
}

export interface ClubPeople {
  people: Player[];
  /** A previous club person's id → the school player whose club tie now cites every row of hers. */
  absorbed: Map<string, string>;
}

/** "2025-26" → "25-26", the registry's season. */
export function registrySeason(clubSeason: string): string | null {
  const m = /^20(\d{2})-(\d{2})$/.exec(clubSeason);
  return m ? `${m[1]}-${m[2]}` : null;
}

/**
 * The classes an age group admits in a club season ("16s" of "2025-26": the classes of 2027 and 2028), by USA
 * Volleyball's July 1 age definition and California's September 1 school cutoff, with two classes younger for a
 * player playing up (src/domain/clubs/club-recruiting.ts `classesOfTeam`, the same rule). null for an age group of no age.
 */
export function classesOfDivision(clubSeason: string, division: string): { first: number; last: number } | null {
  const m = /^(\d{4})-\d{2}$/.exec(clubSeason);
  const age = /^(\d+)s$/.exec(division);
  if (!m || !age) return null;
  const ends = Number(m[1]) + 1;
  return { first: ends + 17 - Number(age[1]), last: ends + 18 - Number(age[1]) + 2 };
}

/** One roster row of a club team. */
interface Row {
  club: string;
  clubSeason: string;
  season: string;
  url: string;
  name: string;
  /** The roster's last name, where the name has a first name before it (src/domain/names/name-parts.ts rule 3). */
  lastName: string | null;
  key: string;
  number: number | null;
  classes: { first: number; last: number } | null;
}

const byText = (a: string, b: string) => (a < b ? -1 : a > b ? 1 : 0);
const hashId = (key: string, n: number): string => `p${createHash('sha256').update(n === 0 ? key : `${key}#${n}`).digest('hex').slice(0, 10)}`;
const rowKey = (url: string, key: string) => `${url}\n${key}`;

/** Every row of a club with a record, in the copy's order. */
function rowsOf(copy: ClubPeopleCopy): Row[] {
  const seasonOf = new Map(copy.leagues.map((l) => [l.id, l.clubSeason ?? null]));
  return copy.teams.flatMap((t) => {
    const club = copy.clubSlugs[`tm2-${t.clubId}`];
    const clubSeason = seasonOf.get(t.league) ?? null;
    const season = clubSeason === null ? null : registrySeason(clubSeason);
    if (!club || clubSeason === null || season === null) return [];
    const classes = classesOfDivision(clubSeason, t.division);
    return t.players.flatMap((p) => {
      const name = `${p.firstName} ${p.lastName}`.replace(/\s+/g, ' ').trim();
      const key = nameKey(name);
      if (key === '') return [];
      const last = p.lastName.replace(/\s+/g, ' ').trim();
      const lastName = last !== '' && p.firstName.trim() !== '' ? last : null;
      return [{ club, clubSeason, season, url: t.url, name, lastName, key, number: p.number ?? null, classes }];
    });
  });
}

/**
 * The rows a club tie cites, each → the school player whose tie it is, or null when ties of two players cite it: the
 * row is no club person's either way, and nobody's to take a club person's id from.
 */
export function citedRows(ties: readonly CitingTie[]): Map<string, string | null> {
  const out = new Map<string, string | null>();
  for (const t of ties) {
    for (const s of t.sources) {
      if (s.kind !== 'league-roster') continue;
      const key = nameKey(s.rosterName ?? t.name);
      if (key === '') continue;
      const k = rowKey(s.url, key);
      out.set(k, out.has(k) && out.get(k) !== t.playerId ? null : t.playerId);
    }
  }
  return out;
}

const overlap = (a: Row['classes'], b: Row['classes']) => a === null || b === null || (a.first <= b.last && b.first <= a.last);

/** A club's rows of one name, split into people (the header's rule). */
function splitGroup(rows: readonly Row[]): { rows: Row[]; identifier: PlayerIdentifier & { kind: 'club-roster' } }[] {
  const { club, key } = rows[0];
  const urlsBySeason = new Map<string, Set<string>>();
  for (const r of rows) (urlsBySeason.get(r.season) ?? urlsBySeason.set(r.season, new Set()).get(r.season)!).add(r.url);
  const twoTeams = [...urlsBySeason.values()].some((u) => u.size > 1);
  const apart = rows.some((a) => rows.some((b) => !overlap(a.classes, b.classes)));
  if (!twoTeams && !apart) return [{ rows: [...rows], identifier: { kind: 'club-roster', sport: 'volleyball', club, name: key } }];
  const byUrl = new Map<string, Row[]>();
  for (const r of rows) (byUrl.get(r.url) ?? byUrl.set(r.url, []).get(r.url)!).push(r);
  return [...byUrl].map(([url, list]) => ({ rows: list, identifier: { kind: 'club-roster', sport: 'volleyball', club, name: key, roster: url } }));
}

/** The rows a registry person was on, as `rowKey`s. */
function rowKeysOf(p: Player, stints: readonly Stint[] = p.stints): string[] {
  return stints.flatMap((s) => s.observations.filter((o) => o.src === 'club-roster' && o.url && o.name).map((o) => rowKey(o.url!, nameKey(o.name!))));
}

/** Union-find over people, for the joins a person made. */
function joinPeople<T>(items: T[], pairs: ReadonlyArray<[number, number]>): T[][] {
  const parent = items.map((_, i) => i);
  const find = (i: number): number => (parent[i] === i ? i : (parent[i] = find(parent[i])));
  for (const [a, b] of pairs) {
    const [x, y] = [find(a), find(b)];
    if (x !== y) parent[Math.max(x, y)] = Math.min(x, y);
  }
  const groups = new Map<number, T[]>();
  items.forEach((it, i) => (groups.get(find(i)) ?? groups.set(find(i), []).get(find(i))!).push(it));
  return [...groups.values()];
}

/** The classes a person's pages state: the one most give (the smaller year on a tie: pages carry no read date), and each other. */
function classOfPages(stints: readonly Stint[]): { classOf: number | null; conflicts: ClassOfConflict[] } {
  const claims = stints.flatMap((s) => s.observations.flatMap((o) => (o.classOf !== undefined ? [{ s, o }] : [])));
  if (claims.length === 0) return { classOf: null, conflicts: [] };
  const count = new Map<number, number>();
  for (const c of claims) count.set(c.o.classOf!, (count.get(c.o.classOf!) ?? 0) + 1);
  const classOf = [...count].sort((a, b) => b[1] - a[1] || a[0] - b[0])[0][0];
  const seen = new Set<string>();
  const conflicts = claims.flatMap(({ s, o }): ClassOfConflict[] => {
    if (o.classOf === classOf) return [];
    const c: ClassOfConflict = { classOf: o.classOf!, season: s.season, sport: s.sport, team: s.team, level: s.level, src: o.src, ...(o.kind ? { kind: o.kind } : {}), ...(o.url ? { url: o.url } : {}) };
    const k = JSON.stringify(c);
    if (seen.has(k)) return [];
    seen.add(k);
    return [c];
  });
  return { classOf, conflicts };
}

/** A club stint: one club season on one club, from its roster rows, with her pages' statements where it is her latest. */
function stintOf(sport: SportId, season: string, club: string, observations: Observation[]): Stint {
  const named = observations.find((o) => o.src === 'club-roster' && o.name) ?? observations[0];
  const jersey = observations.find((o) => o.src === 'club-roster' && o.jersey !== undefined)?.jersey ?? null;
  const conflicts = observations
    .filter((o) => o.src === 'club-roster' && o.jersey !== undefined && o.jersey !== jersey)
    .map((o) => ({ field: 'jersey' as const, kept: jersey, other: o.jersey!, src: o.src, ...(o.url ? { url: o.url } : {}) }));
  return {
    season,
    sport,
    team: club,
    level: 'club',
    name: named.name!,
    grade: null,
    jersey,
    positions: [],
    height: null,
    captain: false,
    observations,
    conflicts,
  };
}

export function buildClubPeople(input: ClubPeopleInput): ClubPeople {
  const { sport } = input;
  const cited = citedRows(input.ties);
  const all = rowsOf(input.copy);
  const free = all.filter((r) => !cited.has(rowKey(r.url, r.key)));
  const listed = new Set(all.map((r) => rowKey(r.url, r.key)));

  // ---- the people, by club and name
  const groups = new Map<string, Row[]>();
  for (const r of free) {
    const k = `${r.club}\n${r.key}`;
    (groups.get(k) ?? groups.set(k, []).get(k)!).push(r);
  }
  const drafts = [...groups.keys()].sort().flatMap((k) => splitGroup(groups.get(k)!));

  // ---- curated joins (a page naming both clubs): the person filed under `playerId`, and each row she is also on
  const previousPlayers = input.previous?.players ?? [];
  const prevClub = previousPlayers.filter((p) => p.identifiers.some((i) => i.kind === 'club-roster'));
  // A key → every previous person who held it: a gone person and a later namesake can share one.
  const prevByKey = new Map<string, Player[]>();
  for (const p of prevClub) for (const i of p.identifiers) prevByKey.set(identifierKey(i), [...(prevByKey.get(identifierKey(i)) ?? []), p]);
  const prevById = new Map(prevClub.flatMap((p) => [p.id, ...p.formerIds].map((id) => [id, p] as const)));
  // Her rows, too: a second player of her name on another team of the club that season splits her identifier
  // (club and name, then club, name and roster), and the rows she was on are what is still hers.
  const prevByRow = new Map<string, Player>();
  for (const p of prevClub) for (const k of rowKeysOf(p)) prevByRow.set(k, p);
  const draftOfRow = new Map<string, number>();
  drafts.forEach((d, i) => d.rows.forEach((r) => draftOfRow.set(rowKey(r.url, r.key), i)));
  const pairs: Array<[number, number]> = [];
  for (const j of input.joins) {
    const owner = prevById.get(j.playerId);
    if (!owner) continue;
    // Her draft: the one of her identifier, else (a second player of her name split it) the one holding a row she
    // was on that is not one the join names, so a joined row never stands in for her.
    const joined = new Set(j.rows.map((r) => rowKey(r.url, nameKey(r.name))));
    const own = (i: number) => i >= 0 && drafts[i].rows.some((r) => !joined.has(rowKey(r.url, r.key)));
    const byIdentifier = owner.identifiers.map((i) => drafts.findIndex((d) => identifierKey(d.identifier) === identifierKey(i))).find(own);
    const byRow = rowKeysOf(owner)
      .filter((k) => !joined.has(k))
      .map((k) => draftOfRow.get(k))
      .find((i) => i !== undefined);
    const mine = byIdentifier ?? byRow;
    if (mine === undefined) continue;
    for (const r of j.rows) {
      const other = draftOfRow.get(rowKey(r.url, nameKey(r.name)));
      if (other !== undefined) pairs.push([mine, other]);
    }
  }
  const people = joinPeople(drafts, pairs);

  // ---- ids
  const taken = new Set(input.taken);
  const used = new Set<string>();
  const accountsOf = new Map<string, ClubPersonAccounts['accounts']>();
  for (const a of input.accounts) accountsOf.set(a.playerId, [...(accountsOf.get(a.playerId) ?? []), ...a.accounts]);
  const out: Player[] = [];
  const claimed = new Set<string>();
  for (const group of people) {
    const identifiers = group.map((d) => d.identifier).sort((a, b) => byText(identifierKey(a), identifierKey(b)));
    // By identifier only a previous person none of whose rows the copy still lists outside this group: a row of hers
    // a school tie now cites, or another draft holds, is hers there, and a namesake's new row never takes her id.
    // Nor one whose pages give a class an age group of this group's rows has no place for: after her rows are gone,
    // a namesake on a team of another age is somebody else, and her pages stay hers.
    const mine = new Set(group.flatMap((d) => d.rows.map((r) => rowKey(r.url, r.key))));
    const groupRows = group.flatMap((d) => d.rows);
    const fits = (p: Player) => p.classOf === null || groupRows.every((r) => r.classes === null || (r.classes.first <= p.classOf! && p.classOf! <= r.classes.last));
    const byIdentifier = identifiers
      .flatMap((i) => prevByKey.get(identifierKey(i)) ?? [])
      .filter((p) => rowKeysOf(p).every((k) => mine.has(k) || !listed.has(k)) && fits(p));
    const byRow = group.flatMap((d) => d.rows.flatMap((r) => (prevByRow.has(rowKey(r.url, r.key)) ? [prevByRow.get(rowKey(r.url, r.key))!] : [])));
    const before = [...new Set(byIdentifier.length > 0 ? byIdentifier : byRow)].filter((p) => !taken.has(p.id) && !used.has(p.id));
    before.sort((a, b) => byText(a.id, b.id));
    let id: string;
    if (before.length > 0) id = before[0].id;
    else {
      let n = 0;
      // Never an id a previous person holds: hers to keep, or to hand on to the school player who took her rows.
      const unheld = (x: string) => !taken.has(x) && !used.has(x) && !prevById.has(x);
      while (!unheld(hashId(identifierKey(identifiers[0]), n))) n += 1;
      id = hashId(identifierKey(identifiers[0]), n);
    }
    used.add(id);
    for (const p of before) claimed.add(p.id);
    const formerIds = [...new Set(before.flatMap((p) => [p.id, ...p.formerIds]))].filter((x) => x !== id && !taken.has(x)).sort();
    for (const f of formerIds) used.add(f);

    // Her stints: a club season on a club, from its rows.
    const rows = group.flatMap((d) => d.rows);
    const bySeason = new Map<string, { season: string; club: string; obs: Observation[] }>();
    for (const r of [...rows].sort((a, b) => byText(a.season, b.season) || byText(a.url, b.url))) {
      const k = `${r.season}\n${r.club}`;
      const e = bySeason.get(k) ?? bySeason.set(k, { season: r.season, club: r.club, obs: [] }).get(k)!;
      e.obs.push({
        src: 'club-roster',
        url: r.url,
        name: r.name,
        ...(r.lastName !== null ? { lastName: r.lastName } : {}),
        ...(r.number !== null ? { jersey: String(r.number) } : {}),
      });
    }
    const stints = [...bySeason.values()].map((e) => stintOf(sport, e.season, e.club, e.obs));
    // Her pages (data/player-accounts.json, filed under any of her ids): each a statement on her latest stint.
    const pages = [id, ...formerIds].flatMap((x) => accountsOf.get(x) ?? []);
    if (pages.length > 0) {
      const latest = stints.reduce((a, b, i) => (byText(stints[a].season, b.season) < 0 ? i : a), 0);
      const st = stints[latest];
      const said = pages.map((a): Observation => ({ src: 'profile', kind: a.platform, url: a.url, ...(a.classOf !== null && a.classOf >= 2020 && a.classOf <= 2040 ? { classOf: a.classOf } : {}) }));
      stints[latest] = stintOf(sport, st.season, st.team, [...st.observations, ...said]);
    }
    // A club season of hers no row of the kept copy lists any more, while another row still makes her: kept, gone,
    // as the school registry keeps a stint whose rows are gone. A season whose row a school player's tie now cites is
    // his, and not carried, even where the refreshed copy no longer lists the row the tie cites.
    for (const p of before) {
      for (const st of p.stints) {
        if (stints.some((x) => x.season === st.season && x.team === st.team)) continue;
        const rows = rowKeysOf(p, [st]);
        if (rows.length === 0 || rows.some((k) => listed.has(k) || cited.has(k))) continue;
        stints.push({ ...st, gone: true });
      }
    }
    stints.sort((a, b) => byText(a.season, b.season) || byText(a.team, b.team));
    out.push(personOf(id, formerIds, identifiers, stints));
  }

  // ---- previous club people no row of a club names any more as hers
  const absorbed = new Map<string, string>();
  for (const p of prevClub) {
    if (claimed.has(p.id) || used.has(p.id) || taken.has(p.id)) continue;
    // Each of her rows is now a school player's, by a club tie that cites it: she is that player.
    const rowsWere = rowKeysOf(p);
    const owners = new Set(rowsWere.map((k) => cited.get(k)));
    const owner = owners.size === 1 ? [...owners][0] : undefined;
    if (owner !== undefined && owner !== null && rowsWere.length > 0) {
      for (const x of [p.id, ...p.formerIds]) absorbed.set(x, owner);
      continue;
    }
    // Nobody is her: she keeps her record, as the school registry keeps a player whose rows are gone.
    used.add(p.id);
    for (const f of p.formerIds) used.add(f);
    out.push({ ...p, stints: p.stints.map((s) => ({ ...s, gone: true as const })) });
  }
  out.sort((a, b) => byText(a.id, b.id));
  return { people: out, absorbed };
}

/** A club person's record from her ids and stints (src/ingest/player-registry/registry-schema.ts PlayerSchema). */
function personOf(id: string, formerIds: string[], identifiers: PlayerIdentifier[], stints: Stint[]): Player {
  const ordered = [...stints].sort((a, b) => byText(b.season, a.season));
  const spelled: string[] = [];
  for (const s of ordered) for (const o of s.observations) if (o.name && !spelled.includes(o.name)) spelled.push(o.name);
  const seen = stints.flatMap((s) =>
    s.observations.flatMap((o) => (o.name ? [{ name: o.name, src: o.src, season: s.season, ...(o.lastName !== undefined ? { lastName: o.lastName } : {}) }] : [])),
  );
  const choice = chooseNames(spelled, seen);
  // The site's own name, part by part (src/domain/names/name-parts.ts).
  const nameParts = settleNameParts(choice.name, seen, choice.aliases);
  const { name, names, aliases } = namesWithParts(choice.name, choice.aliases, nameParts);
  const { classOf, conflicts } = classOfPages(stints);
  return {
    id,
    formerIds,
    name,
    nameParts,
    names,
    aliases,
    classOf,
    classOfConflicts: conflicts,
    identifiers,
    stints,
  };
}
