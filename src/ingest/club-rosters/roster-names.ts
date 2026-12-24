/**
 * Rules 1 and 3 of the league-roster rule (compare-club-rosters.ts): the rows of a kept copy under a high school player's name,
 * under another form of it, and whether the name is on another school's rows too.
 */

import type { ClubsView } from '../../domain/clubs/clubs-schema';
import { nameKey } from '../../domain/names/name-compare';
import { formKeys, isAnotherFormOf, judgedOneWith, surnameRespelled } from '../player-registry/name-forms';
import { clubKey, rosterName, type ClubRostersFile } from './club-rosters';
import type { NameForm, RosterHit, SchoolRow } from './compare-row';

export interface RosterNames {
  /** The roster rows under a row's own name. */
  named: (row: SchoolRow) => RosterHit[];
  /** The roster rows under another form of it. */
  otherForms: (row: SchoolRow) => RosterHit[];
  /** Whether another tracked school has a claim to the name, or, under another form of it, to one of the roster rows. */
  isElsewhere: (row: SchoolRow, nameForm: NameForm, hits: readonly RosterHit[]) => boolean;
}

const add = <K, V>(map: Map<K, V[]>, key: K, value: V) => map.set(key, [...(map.get(key) ?? []), value]);
const keyOf = (hit: RosterHit) => nameKey(rosterName(hit.player));

/** Every row of the copy by the name the roster gives it. A roster superseded by the team's Hudl one is not compared. */
function hitsByName(file: ClubRostersFile): Map<string, RosterHit[]> {
  const out = new Map<string, RosterHit[]>();
  for (const team of file.teams) {
    if (team.supersededBy !== undefined) continue;
    const club = file.clubSlugs[clubKey(team)] ?? null;
    for (const player of team.players) {
      const key = nameKey(rosterName(player));
      if (key !== '') add(out, key, { team, player, club });
    }
  }
  return out;
}

/** The roster rows a high school row's name is another form of, found through the keys the two names must share (`formKeys`). */
function formFinder(byName: ReadonlyMap<string, RosterHit[]>): (row: SchoolRow) => RosterHit[] {
  const first = new Map<string, RosterHit[]>();
  const surname = new Map<string, RosterHit[]>();
  const last = new Map<string, RosterHit[]>();
  const put = (map: Map<string, RosterHit[]>, key: string | null, hit: RosterHit) => {
    if (key !== null && key !== '') add(map, key, hit);
  };
  for (const hit of [...byName.values()].flat()) {
    const keys = formKeys(rosterName(hit.player));
    put(first, keys.first, hit);
    put(surname, keys.surname, hit);
    put(last, keys.last, hit);
  }
  return ({ fullName, shownName }) => {
    const own = nameKey(fullName);
    if (own === '') return [];
    const keys = formKeys(fullName);
    const candidates = new Set([
      ...(keys.first === null ? [] : (first.get(keys.first) ?? [])),
      ...(surname.get(keys.surname) ?? []),
      ...(last.get(keys.surname) ?? []),
      ...(surname.get(keys.last) ?? []),
      // A judged pair need share no key.
      ...judgedOneWith(fullName).flatMap((judged) => byName.get(judged) ?? []),
    ]);
    const isForm = (name: string) => isAnotherFormOf(fullName, name) || (shownName !== undefined && isAnotherFormOf(shownName, name));
    return [...candidates].filter((hit) => keyOf(hit) !== own && isForm(rosterName(hit.player)));
  };
}

/** `notSame` (clubs.json): the roster rows a person has decided are not a player, never hers under any form of the name. */
export function rosterNames(file: ClubRostersFile, rows: readonly SchoolRow[], notSame: NonNullable<ClubsView['notSame']>): RosterNames {
  const byName = hitsByName(file);
  const schools = new Map<string, Set<string>>();
  for (const row of rows) {
    const key = nameKey(row.fullName);
    schools.set(key, (schools.get(key) ?? new Set()).add(row.teamSlug));
  }
  const ruledOut = new Set(notSame.map((n) => `${n.playerId}\n${n.url}\n${nameKey(n.rosterName)}`));
  const canBe = (row: SchoolRow, hit: RosterHit) => row.playerId === null || !ruledOut.has(`${row.playerId}\n${hit.team.url}\n${keyOf(hit)}`);

  // A roster row under some tracked row's own name is that row's, and is never offered to another at the same school; at
  // another school it is a name at two schools.
  const formsOf = formFinder(byName);
  const claimants = new Map<RosterHit, SchoolRow[]>();
  for (const row of rows) {
    for (const hit of formsOf(row)) if (canBe(row, hit) && !schools.get(keyOf(hit))?.has(row.teamSlug)) add(claimants, hit, row);
  }
  // A row that shares the roster row's surname (a nickname, a spelling of the first name, a middle name) comes before one
  // that shares only the first name and has a surname a slip apart: where a roster row has both, the second kind is dropped.
  const others = new Map<SchoolRow, RosterHit[]>();
  const claimedBy = new Map<RosterHit, Set<string>>();
  for (const [hit, all] of claimants) {
    const bySurname = all.filter((row) => !surnameRespelled(row.fullName, rosterName(hit.player)));
    const kept = bySurname.length > 0 ? bySurname : all;
    claimedBy.set(hit, new Set(kept.map((row) => row.teamSlug)));
    for (const row of kept) add(others, row, hit);
  }

  return {
    named: (row) => {
      const key = nameKey(row.fullName);
      return key === '' ? [] : (byName.get(key) ?? []).filter((hit) => canBe(row, hit));
    },
    otherForms: (row) => others.get(row) ?? [],
    isElsewhere: (row, nameForm, hits) =>
      (schools.get(nameKey(row.fullName))?.size ?? 0) > 1 ||
      (nameForm === 'other' && hits.some((hit) => (schools.get(keyOf(hit))?.size ?? 0) > 0 || (claimedBy.get(hit)?.size ?? 0) > 1)),
  };
}
