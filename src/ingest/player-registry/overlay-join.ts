/**
 * Which roster row a record of data/<sport>/rosters-enrichment.json is about.
 *
 * A record is about a person on a team. It carries the MaxPreps row it was written against (`athleteId`, and
 * the row's `fullName`) and, once `pnpm build-players` has stamped it, the person's registry id (`playerId`).
 * MaxPreps reissues a row's id whenever a coach re-enters a roster and respells its name whenever one is
 * corrected, so the row keys alone lose the record at the next refresh. The person does not change:
 *
 *   1. A record whose `athleteId` is a row of the team under the record's own `fullName` is that row's.
 *      (What the join was before records carried a person, and still the only rule for one that carries none.)
 *   2. Any other record follows its person: to the row the registry read into her (she is the row's owner),
 *      and, while a refresh is being read and the registry has not seen the new rows yet, to the one row
 *      nobody owns that carries her MaxPreps career or one of her names.
 *
 * A record that named a numbered stand-in ("Player #12", `name`) follows its person only onto a row that is
 * still a stand-in or that MaxPreps now names as the record did: any other name is MaxPreps saying the number
 * is somebody else's.
 *
 * Who a person is stays the registry's business (src/ingest/player-registry/registry-build.ts, data/player-identity.json):
 * a row it holds to be another person's is never a record's by rule 2.
 *
 * Used by src/ingest/player-registry/registry-sources.ts (with the previous registry: what the overlay's statements are read
 * onto), src/ingest/player-registry/team-rosters-build.ts (with the registry just built: what is reported as drift) and
 * scripts/refresh/build-players.ts (which rewrites a record's row keys to the row it followed its person to).
 */

import { nameKey } from '../../domain/names/name-compare';
import type { PlayersFile } from './registry-schema';

/** What the join reads of a person: her current id, every spelling of her name, her MaxPreps careers. */
export interface OverlayPerson {
  id: string;
  nameKeys: ReadonlySet<string>;
  careerIds: ReadonlySet<string>;
}

export interface OverlayPeople {
  /** The person an id names, current or former; null for an id the registry never gave. */
  person(playerId: string): OverlayPerson | null;
  /** The current id of the person a MaxPreps row of a team's season is read into; null for a row the registry does not hold. */
  ownerOf(scope: OverlayScope, athleteId: string): string | null;
}

export interface OverlayScope {
  sport: string;
  season: string;
  team: string;
}

const NOBODY: OverlayPeople = { person: () => null, ownerOf: () => null };

/** The registry as the join reads it. With no registry (the first build ever, a test of rule 1 alone) nobody is known. */
export function overlayPeople(file: Pick<PlayersFile, 'players'> | null): OverlayPeople {
  if (file === null) return NOBODY;
  const people = new Map<string, OverlayPerson>();
  const owners = new Map<string, string>();
  for (const p of file.players) {
    const person: OverlayPerson = {
      id: p.id,
      nameKeys: new Set(p.names.map(nameKey)),
      careerIds: new Set(p.identifiers.flatMap((i) => (i.kind === 'maxpreps-career' ? [i.careerId] : []))),
    };
    for (const id of [p.id, ...p.formerIds]) people.set(id, person);
    for (const s of p.stints) {
      // A stint no source lists any more is a row somebody else's now (a career passed on, a row respelled).
      if (s.gone) continue;
      for (const o of s.observations) if (o.athleteId) owners.set(`${s.sport} ${s.season} ${s.team} ${o.athleteId}`, p.id);
    }
  }
  return {
    person: (id) => people.get(id) ?? null,
    ownerOf: (scope, athleteId) => owners.get(`${scope.sport} ${scope.season} ${scope.team} ${athleteId}`) ?? null,
  };
}

/** A row of the team's MaxPreps varsity page, as the join reads it. */
export interface OverlayJoinRow {
  athleteId: string | null;
  /** null for a row whose career is not its player's (data/player-identity.json rowSplits), as for one with none. */
  careerId: string | null;
  fullName: string;
  /** MaxPreps' "Player #12": a number, not a name (src/domain/names/placeholder-name.ts). */
  placeholder: boolean;
}

export interface OverlayJoinRecord {
  athleteId: string;
  playerId?: string | null;
  fullName: string;
  name?: { value: string } | null;
}

export interface OverlayJoin<R> {
  /** Index of a row in `rows` → the record about it. */
  byRow: Map<number, R>;
  /** Each record that joined → its row's index, and by which rule: its own row keys, or its person. */
  placed: Map<R, { row: number; via: 'row' | 'person' }>;
  /** The records no row answers to, in file order, and why. */
  unplaced: Array<{ record: R; what: string }>;
}

/** One team's records joined to its rows (see the header). */
export function joinOverlay<R extends OverlayJoinRecord>(scope: OverlayScope, rows: readonly OverlayJoinRow[], records: readonly R[], people: OverlayPeople): OverlayJoin<R> {
  const byRow = new Map<number, R>();
  const placed = new Map<R, { row: number; via: 'row' | 'person' }>();
  const unplaced: Array<{ record: R; what: string }> = [];
  const byId = new Map(rows.flatMap((r, i) => (r.athleteId === null ? [] : [[r.athleteId, i] as const])));
  const place = (record: R, row: number, via: 'row' | 'person') => {
    byRow.set(row, record);
    placed.set(record, { row, via });
  };

  for (const record of records) {
    const i = byId.get(record.athleteId);
    if (i !== undefined && rows[i].fullName === record.fullName && !byRow.has(i)) place(record, i, 'row');
  }

  for (const record of records) {
    if (placed.has(record)) continue;
    const own = byId.get(record.athleteId);
    const person = record.playerId ? people.person(record.playerId) : null;
    let target = -1;
    if (person) {
      const free = rows.map((_, i) => i).filter((i) => !byRow.has(i));
      const ownerOf = (i: number) => (rows[i].athleteId === null ? null : people.ownerOf(scope, rows[i].athleteId as string));
      const hers = free.filter((i) => ownerOf(i) === person.id);
      if (hers.length > 0) {
        target = own !== undefined && hers.includes(own) ? own : hers[0];
      } else {
        const open = free.filter((i) => ownerOf(i) === null && !rows[i].placeholder);
        const byName = open.filter((i) => person.nameKeys.has(nameKey(rows[i].fullName)));
        const byCareer = open.filter((i) => rows[i].careerId !== null && person.careerIds.has(rows[i].careerId as string));
        const both = byName.filter((i) => byCareer.includes(i));
        if (both.length === 1) target = both[0];
        else if (byName.length === 1) target = byName[0];
        else if (byName.length === 0 && byCareer.length === 1) target = byCareer[0];
      }
      if (target >= 0 && record.name && !rows[target].placeholder && nameKey(rows[target].fullName) !== nameKey(record.name.value)) target = -1;
    }
    if (target >= 0) {
      place(record, target, 'person');
      continue;
    }
    unplaced.push({
      record,
      what: own === undefined ? `athleteId ${record.athleteId} is not a MaxPreps row of this team` : `MaxPreps spells this player "${rows[own].fullName}"`,
    });
  }
  return { byRow, placed, unplaced };
}
