/** Keying data/volleyball/club-people.json to the registry: one record a club person, and none lost. */

import type { ClubPlayerRecord } from './club-people-schema';
import { CLUB_PEOPLE_FILE } from './club-people-schema';
import { rekeyRecords } from './registry-rekey';
import type { PlayersFile } from './registry-schema';

/**
 * Two records of data/volleyball/club-people.json that became one person's (an `alsoOn` join of two people already
 * researched): one, with what each says. A school or a commitment only one of them gives is kept; two that differ
 * cannot be one person's: null, and the caller sets the second aside (`settleClubPersonRecords`). Their rows, sources
 * and bases are put together.
 */
export function mergeClubPersonRecords(had: ClubPlayerRecord, rec: ClubPlayerRecord): ClubPlayerRecord | null {
  const differ = <T>(a: T | null, b: T | null) => a !== null && b !== null && JSON.stringify(a) !== JSON.stringify(b);
  if (differ(had.school, rec.school) || differ(had.commitment, rec.commitment)) return null;
  const alsoOn = [...(had.alsoOn ?? []), ...(rec.alsoOn ?? []).filter((x) => !(had.alsoOn ?? []).some((y) => y.url === x.url && y.name === x.name))];
  return {
    ...had,
    school: had.school ?? rec.school,
    commitment: had.commitment ?? rec.commitment,
    ...(alsoOn.length > 0 ? { alsoOn } : {}),
    confidence: had.confidence === 'high' && rec.confidence === 'high' ? 'high' : 'medium',
    sources: [...had.sources, ...rec.sources.filter((x) => !had.sources.some((y) => y.url === x.url))],
    basis: had.basis === rec.basis ? had.basis : `${had.basis} ${rec.basis}`,
  };
}

/**
 * data/volleyball/club-people.json's records keyed to the registry as it now is, never failing the build (a refresh
 * runs it: scripts/refresh/refresh-player-registry.sh). One record a club person: two that became one person's are merged
 * (`mergeClubPersonRecords`). A record is set aside in `toMove`, with a line in `moved` saying why, when its person
 * is a school player's now (a club tie took her rows), or when it is the second of two of one person's that disagree;
 * that second one's `alsoOn` joins stay on the kept record as well, so the next build still joins her rows.
 * Records already set aside stay, re-keyed, until a person moves what they hold and deletes them.
 */
export function settleClubPersonRecords(
  players: readonly ClubPlayerRecord[],
  toMove: readonly ClubPlayerRecord[],
  file: PlayersFile,
): { players: ClubPlayerRecord[]; toMove: ClubPlayerRecord[]; moved: string[] } {
  const byId = (a: ClubPlayerRecord, b: ClubPlayerRecord) => (a.playerId < b.playerId ? -1 : a.playerId > b.playerId ? 1 : 0);
  // Each record on its own (a key no other record has), so that nothing is merged before it is looked at.
  const each = (records: readonly ClubPlayerRecord[]) => records.flatMap((r) => rekeyRecords([r], file, CLUB_PEOPLE_FILE, () => 'one'));
  const clubOnly = new Set(file.players.filter((p) => p.stints.length > 0 && p.stints.every((s) => s.level === 'club')).map((p) => p.id));
  const kept = new Map<string, ClubPlayerRecord>();
  const aside = [...each(toMove)];
  const moved: string[] = [];
  const what = (r: ClubPlayerRecord) =>
    `school ${r.school?.name ?? 'none'}, commitment ${r.commitment?.college ?? 'none'}, sources ${r.sources.map((x) => x.url).join(' ') || 'none'}`;
  for (const r of each(players)) {
    if (!clubOnly.has(r.playerId)) {
      aside.push(r);
      moved.push(`${CLUB_PEOPLE_FILE}: ${r.playerId} (${r.name}) is a school player's now: the record is set aside in toMove (${what(r)}). Move what it holds to his files, then delete it.`);
      continue;
    }
    const had = kept.get(r.playerId);
    const merged = had === undefined ? r : mergeClubPersonRecords(had, r);
    if (merged === null) {
      aside.push(r);
      // Her joins are who she is, not a disputed fact: they stay on the kept record, which the next build reads
      // (src/ingest/player-registry/registry-file.ts readClubPeople reads no set-aside record), so she is not split in two.
      const joins = [...(had!.alsoOn ?? []), ...(r.alsoOn ?? []).filter((x) => !(had!.alsoOn ?? []).some((y) => y.url === x.url && y.name === x.name))];
      if (joins.length > 0) kept.set(r.playerId, { ...had!, alsoOn: joins });
      moved.push(`${CLUB_PEOPLE_FILE}: ${r.playerId} (${r.name}) has two records that disagree on her school or commitment: the second is set aside in toMove (${what(r)}). Settle which is right, then delete it.`);
      continue;
    }
    kept.set(r.playerId, merged);
  }
  return { players: [...kept.values()].sort(byId), toMove: aside.sort(byId), moved };
}
