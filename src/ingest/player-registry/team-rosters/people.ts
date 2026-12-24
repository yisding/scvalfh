/**
 * Who a row is. The registry says (data/players.json): a MaxPreps row by its athlete id, a school list's row by its name on
 * that team's lists at that level. A row the registry knows nobody for is a line of its own, shown as the list gives it:
 * MaxPreps' "Player #11" stand-in, and a name two rows of one school list share under two numbers, which names neither.
 */

import type { SportId } from '../../../catalog/sports/current';
import { nameKey } from '../../../domain/names/name-compare';
import type { ObservationSource } from '../../../domain/names/observation-sources';
import type { SquadLevel } from '../../../domain/players/team-rosters-schema';
import type { Player, PlayersFile, Stint } from '../registry-schema';

/** The registry's player and stint a row belongs to. */
export interface Placed {
  player: Player;
  stint: Stint;
}

/** The registry's people of one team, by the keys a list's row has. */
export interface TeamPeople {
  /** The stint a MaxPreps row was read into. */
  byAthlete(athleteId: string | null): Placed | null;
  /** The one stint a name is on at a level; null when two people answer to it. */
  byName(level: SquadLevel, name: string): Placed | null;
}

/** The pages that list a squad: MaxPreps' roster page and the school's own list, at each level. */
export const ROSTER_PAGES: ReadonlySet<ObservationSource> = new Set([
  'maxpreps-roster',
  'maxpreps-jv-roster',
  'maxpreps-freshman-roster',
  'school-roster',
  'school-jv-roster',
  'school-freshman-roster',
  'assembled-roster',
]);

const NAMES_A_PLAYER: ReadonlySet<ObservationSource> = new Set([...ROSTER_PAGES, 'enrichment']);

/** Every team's people in one sport and season. */
export function peopleOf(registry: PlayersFile | null, sport: SportId, season: string): (team: string) => TeamPeople {
  const athletes = new Map<string, Placed>();
  const names = new Map<string, Placed | null>();
  for (const player of registry?.players ?? []) {
    for (const stint of player.stints) {
      // A stint no source lists any more is a row somebody else's now, or nobody's.
      if (stint.sport !== sport || stint.season !== season || stint.gone || stint.level === 'club') continue;
      const placed = { player, stint };
      for (const o of stint.observations) {
        if (o.athleteId) athletes.set(`${stint.team} ${o.athleteId}`, placed);
        if (o.name === undefined || !NAMES_A_PLAYER.has(o.src)) continue;
        const key = nameKey(o.name);
        if (key === '') continue;
        const k = `${stint.team} ${stint.level} ${key}`;
        const had = names.get(k);
        names.set(k, had === undefined || (had !== null && had.player.id === player.id) ? placed : null);
      }
    }
  }
  return (team) => ({
    byAthlete: (athleteId) => (athleteId === null ? null : (athletes.get(`${team} ${athleteId}`) ?? null)),
    byName: (level, name) => names.get(`${team} ${level} ${nameKey(name)}`) ?? null,
  });
}
