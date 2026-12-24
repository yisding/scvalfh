/**
 * What the registry before says to this build: its school players, and the stints of theirs that no file is read for now.
 */

import { nameKey } from '../../../domain/names/name-compare';
import type { Player, PlayersFile } from '../registry-schema';
import type { AreDistinct } from './decisions';
import { isShortName } from './name-rules';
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
