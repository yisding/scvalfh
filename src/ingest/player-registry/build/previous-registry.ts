/**
 * What the registry before says to this build: its school players, the stints of theirs that no file is read for now, and
 * who a line of a stat sheet is about once nothing else lists her.
 */

import { nameKey } from '../../../domain/names/name-compare';
import type { Player, PlayersFile } from '../registry-schema';
import { MAX_CLASS_GAP, classGap, classYearsOfRows } from './class-years';
import type { AreDistinct } from './decisions';
import { teamKey } from './keys';
import { fullNames, isShortFor, isShortName } from './name-rules';
import type { Row } from './rows';
import type { BuildScope } from './scope';

/**
 * The previous registry as the school resolver reads it: with no club stint (`level: 'club'`) and no person known only
 * by a club's league roster (../club-people.ts builds those, after this build, from the club rosters), and the ids of the
 * people it left out. A club person's pages (data/player-accounts.json) are hers, not a school row's.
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

/** One row for each previous stint, or part of one, that no source read by this build speaks for (scope.ts). */
export function carriedRows(players: readonly Player[], scope: BuildScope, areDistinct: AreDistinct): Row[] {
  return players.flatMap((p) => {
    const careers = p.identifiers.flatMap((i) => (i.kind === 'maxpreps-career' ? [i] : []));
    const names = p.identifiers.flatMap((i) => (i.kind === 'name' ? [i] : []));
    // Two careers a person has since said are two people: the stint stays with the first.
    const ids = careers.map((c) => c.careerId);
    const careerIds = ids.filter((id, i) => !ids.slice(0, i).some((earlier) => areDistinct(earlier, id)));
    return p.stints.flatMap((stint): Row[] => {
      const { sport, season, team, level } = stint;
      const afresh = scope.toppedUpFrom(sport, season);
      if (scope.includes(sport, season) && !afresh) return [];
      // A recruiting page is no row's: it is added to the player afresh every build (recruiting-pages.ts).
      const observations = stint.observations.filter((o) => o.src !== 'profile' && !afresh?.has(o.src));
      if (observations.length === 0) return [];
      const own = names.filter((n) => n.sport === sport && n.team === team).map((n) => n.name);
      const spelled = observations.flatMap((o) => (o.name && !isShortName(o.name) ? [nameKey(o.name)] : []));
      return [
        {
          sport,
          season,
          team,
          level,
          careerIds: [...careerIds],
          careerProfileIds: Object.fromEntries(careers.flatMap((c) => (c.careerProfileId ? [[c.careerId, c.careerProfileId]] : []))),
          nameKeys: [...new Set([...own, ...spelled])],
          observations,
          prev: p.id,
          formerKeys: [],
          ...(stint.gone ? { gone: true } : {}),
        },
      ];
    });
  });
}

/**
 * The rows, each stat line that is all a season has of a career on a team under the names the registry before has for that
 * career. A line gives an initial and a last name, which joins nobody: once the roster page has dropped her, the rows that
 * have only her name would be somebody else's, and a career that was another player's last year would make the two one.
 *
 * A line that could not be short for any of the names is somebody else's (MaxPreps gives a career to another player). And
 * a name is matched on the team only when it is hers alone there: a line has no grade to tell her from a teammate of the
 * same name by.
 */
export function withNamesBefore(rows: readonly Row[], previous: readonly Player[]): Row[] {
  const byCareer = new Map(previous.flatMap((p) => p.identifiers.flatMap((i) => (i.kind === 'maxpreps-career' ? [[i.careerId, p] as const] : []))));
  const careersOf = (r: Row) => r.careerIds.map((id) => `${teamKey(r)} ${r.season} ${id}`);
  const named = new Set(rows.filter((r) => !r.curated && fullNames(r).length > 0).flatMap(careersOf));
  const isHersAlone = namesakes(rows, previous);
  return rows.map((r): Row => {
    const line = r.observations.find((o) => o.name !== undefined)?.name;
    const p = r.careerIds.map((id) => byCareer.get(id)).find((q) => q !== undefined);
    if (line === undefined || p === undefined || fullNames(r).length > 0 || careersOf(r).some((c) => named.has(c))) return r;
    if (!p.names.some((n) => isShortFor(line, n))) return r;
    const knownAs = p.names.filter((n) => !isShortName(n));
    return { ...r, knownAs, nameKeys: [...new Set([...r.nameKeys, ...knownAs.map(nameKey).filter((k) => k !== '' && isHersAlone(p, r, k))])].sort() };
  });
}

/**
 * Whether a name is `p`'s alone on the team of `r`: no other player had it there, and no row there gives it a class year
 * that contradicts hers.
 */
function namesakes(rows: readonly Row[], previous: readonly Player[]): (p: Player, r: Row, key: string) => boolean {
  const players = new Map<string, Set<Player>>();
  for (const p of previous) for (const team of new Set(p.stints.map(teamKey))) for (const n of p.names) add(players, `${team} ${nameKey(n)}`, p);
  const listed = new Map<string, Set<Row>>();
  for (const r of rows) for (const k of r.nameKeys) add(listed, `${teamKey(r)} ${k}`, r);
  return (p, r, key) => {
    const name = `${teamKey(r)} ${key}`;
    const years = classYearsOfRows(p.stints);
    return (
      [...(players.get(name) ?? [])].every((q) => q === p) &&
      [...(listed.get(name) ?? [])].every((q) => classGap(classYearsOfRows([q]), years) <= MAX_CLASS_GAP)
    );
  };
}

function add<V>(sets: Map<string, Set<V>>, key: string, value: V): void {
  const set = sets.get(key);
  if (set) set.add(value);
  else sets.set(key, new Set([value]));
}
