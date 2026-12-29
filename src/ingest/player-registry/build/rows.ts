/**
 * The rows the build works on: every sighting and every carried stint, with what a person has decided about them applied,
 * in one fixed order. Nothing after this depends on the order the rows arrived in.
 */

import { nameKey } from '../../../domain/names/name-compare';
import { PLAYER_LEVELS, type PlayerIdentity } from '../registry-schema';
import { sameTeam, type ReportDrift, type SameAs } from './decisions';
import { byText } from './keys';
import type { Sighting } from './sightings';

/** A sighting as the build works on it. */
export interface Row extends Sighting {
  /** The previous player a carried stint belonged to. */
  prev?: string;
  /** True when a person's `sameAs` decided who this row is: no rule second-guesses it. */
  curated?: boolean;
  /** Keys the row answered to before curation or the career guard changed them: only for keeping an id. */
  formerKeys: string[];
  /** The full names of a stat line that gives only an initial, from the registry before (previous-registry.ts). */
  knownAs?: readonly string[];
  /** True for a carried stint an earlier build already marked `gone`. */
  gone?: boolean;
}

export interface CuratedRows {
  rows: Row[];
  /** The `sameAs` entries the sources still support. */
  sameAs: SameAs[];
}

export function curatedRows(carried: readonly Row[], sightings: readonly Sighting[], identity: PlayerIdentity, drift: ReportDrift): CuratedRows {
  const rows = [...carried, ...sightings.map((s): Row => ({ ...withLastNames(s), formerKeys: [] }))]
    .map((s): Row => ({ ...s, nameKeys: [...new Set(s.nameKeys.filter((k) => k !== ''))].sort(), careerIds: [...new Set(s.careerIds)].sort() }))
    // A row with neither an id nor a usable name (a name with no Latin letter) names nobody.
    .filter((s) => s.careerIds.length > 0 || s.nameKeys.length > 0);
  const sameAs = supportedSameAs(rows, identity, drift);
  return { rows: inOneOrder(rows.map(curate(sameAs))), sameAs };
}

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

/**
 * The `sameAs` entries that still name a career some source lists. A curated career no source lists is curation drift
 * (decisions.ts BuildOptions.onDrift): a `sameAs` to it is left out, since tying a name to it would only make a player of
 * a career nobody lists; a `rowSplits` or `distinct` entry naming it has nothing to act on, and is reported.
 */
function supportedSameAs(rows: readonly Row[], identity: PlayerIdentity, drift: ReportDrift): SameAs[] {
  const known = new Set(rows.flatMap((s) => s.careerIds));
  const unlisted = (careerId: string) => `MaxPreps career ${careerId}, which no source lists`;
  const supported = identity.sameAs.filter((e) => {
    if (e.careerId === undefined || known.has(e.careerId)) return true;
    drift('sameAs', e, e.name, `sameAs ties this name to ${unlisted(e.careerId)}`);
    return false;
  });
  for (const e of identity.rowSplits) {
    if (!known.has(e.careerId)) drift('rowSplits', e, e.name, `rowSplits names ${unlisted(e.careerId)}`);
  }
  for (const e of identity.distinct) {
    for (const id of e.careerIds) if (!known.has(id)) drift('distinct', e, e.careerIds.join(' / '), `distinct names ${unlisted(id)}`);
  }
  return supported;
}

/** What `sameAs` says of a row known by name alone. A row with a career of its own is joined whole (link-careers.ts). */
function curate(sameAs: readonly SameAs[]): (row: Row) => Row {
  const byName = new Map(sameAs.map((e) => [`${e.sport} ${e.team} ${nameKey(e.name)}`, e]));
  return (s) => {
    if (s.careerIds.length > 0) return s;
    const hit = s.nameKeys.map((k) => byName.get(`${s.sport} ${s.team} ${k}`)).find((e) => e !== undefined);
    if (!hit) return s;
    const formerKeys = s.nameKeys.map((k) => `name:${s.sport}:${s.team}:${k}`);
    if (hit.careerId !== undefined) return { ...s, careerIds: [hit.careerId], curated: true, formerKeys };
    // A name on another school's lists: the row keeps its own name here, and is joined to that player whole.
    if (!sameTeam(hit)) return { ...s, curated: true };
    return { ...s, nameKeys: [nameKey(hit.isName as string)], curated: true, formerKeys };
  };
}

function inOneOrder(rows: readonly Row[]): Row[] {
  const orderKey = (s: Row) =>
    [s.sport, s.season, s.team, PLAYER_LEVELS.indexOf(s.level), s.careerIds.join(','), s.nameKeys.join(','), JSON.stringify(s.observations), s.prev ?? ''].join('\u0001');
  return rows
    .map((row) => ({ row, key: orderKey(row) }))
    .sort((a, b) => byText(a.key, b.key))
    .map((x) => x.row);
}
