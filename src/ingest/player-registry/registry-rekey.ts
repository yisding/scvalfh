/**
 * Keying what is filed by person to the registry as it now is: every hand-kept file that names a player does so by her
 * registry id, and a rebuild may retire an id or correct a name. An id the registry never gave is an error, since what
 * is filed under it would be about nobody.
 */

import { nameKey } from '../../domain/names/name-compare';
import { isAnotherFormOf } from './name-forms';
import type { PlayersFile } from './registry-schema';

/** Every id the registry has given a player, current or former → the player now. */
export function currentPlayers(file: PlayersFile): Map<string, PlayersFile['players'][number]> {
  return new Map(file.players.flatMap((p) => [p.id, ...p.formerIds].map((id) => [id, p] as const)));
}

export type PersonRecord = { playerId: string; name: string };

/**
 * The player a record filed by person is about now: the one its id names, current or former, unless a wrong join of
 * two teammates was undone and the id stayed with the other one. Then the id's player goes by another name altogether
 * and exactly one teammate goes by the record's, and the record is that teammate's: what it holds was found for the
 * name (soccer 2026-12-21: a senior's club tie went to the freshman MaxPreps had listed under her name). A name that
 * was only corrected has no such teammate, and the record follows its id. Undefined for an id the registry never gave.
 */
export function playerOfRecord(record: PersonRecord, file: PlayersFile, now = currentPlayers(file)): PlayersFile['players'][number] | undefined {
  const p = now.get(record.playerId);
  if (!p || [p.name, ...p.names].some((n) => nameKey(n) === nameKey(record.name) || isAnotherFormOf(n, record.name))) return p;
  const teams = new Set(p.stints.map((s) => s.team));
  const named = file.players.filter(
    (q) => q !== p && [q.name, ...q.names].some((n) => nameKey(n) === nameKey(record.name)) && q.stints.some((s) => teams.has(s.team)),
  );
  return named.length === 1 ? named[0] : p;
}

/**
 * Records filed by person (a club membership, a commitment) keyed to the registry as it now is: an id the registry
 * has since retired becomes the id that stayed, and `name` the person's official name (`playerOfRecord`). Two records that become one
 * person's under one `same` key (one club; a commitment) are one: the first, with the other's sources it lacks.
 * Throws on an id the registry never gave, and on two that cannot be one (two colleges for one person).
 */
export function rekeyRecords<R extends PersonRecord & { sources: ReadonlyArray<{ url: string }> }>(
  records: readonly R[],
  file: PlayersFile,
  label: string,
  same: (r: R) => string,
  merge: (had: R, rec: R) => R = (had, rec) => ({ ...had, sources: [...had.sources, ...rec.sources.filter((x) => !had.sources.some((y) => y.url === x.url))] }),
): R[] {
  const now = currentPlayers(file);
  const out = new Map<string, R>();
  for (const r of records) {
    const p = playerOfRecord(r, file, now);
    if (!p) throw new Error(`${label}: ${r.playerId} (${r.name}) is no player of the registry`);
    const rec = { ...r, playerId: p.id, name: p.name };
    const key = `${p.id} ${same(rec)}`;
    const had = out.get(key);
    if (!had) {
      out.set(key, rec);
      continue;
    }
    out.set(key, merge(had, rec));
  }
  return [...out.values()];
}

/** Records that only name a person (a clubs file's `notSame`): each under her current id and official name. Throws on an id the registry never gave. */
export function rekeyPeople<R extends PersonRecord>(records: readonly R[], file: PlayersFile, label: string): R[] {
  const now = currentPlayers(file);
  return records.map((r) => {
    const p = playerOfRecord(r, file, now);
    if (!p) throw new Error(`${label}: ${r.playerId} (${r.name}) is no player of the registry`);
    return { ...r, playerId: p.id, name: p.name };
  });
}
