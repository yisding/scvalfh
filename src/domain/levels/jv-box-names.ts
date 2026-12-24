/**
 * What a JV box score calls each player: the name the rosters show, as the varsity game pages do
 * (src/store/players/player-stats.ts withRosterNames), so one player is one name on the JV roster and the game page. A
 * box-score line keeps the name it was read with: MaxPreps' spelling, or a short form ("A. Smith") where the read could
 * not join it to MaxPreps' roster.
 *
 * Pure: no I/O.
 */

import { isFormName } from '../names/placeholder-name';
import type { MergedPlayer } from '../players/roster-row';
import { rosterPlayerOf } from '../players/short-lines';

type Named = Pick<MergedPlayer, 'fullName' | 'listedAs' | 'jersey'>;

/** Each spelling a squad's players are listed under → the name shown; null for one two players answer to. */
function spellingsOf(squad: readonly Named[]): ReadonlyMap<string, string | null> {
  const names = new Map<string, string | null>();
  const put = (spelling: string, shown: string) => names.set(spelling, names.has(spelling) && names.get(spelling) !== shown ? null : shown);
  for (const p of squad) put(p.fullName, p.fullName);
  for (const p of squad) if (p.listedAs !== null) put(p.listedAs, p.fullName);
  return names;
}

/**
 * The name for a line of a school's JV box scores, over the school's squads in the order they are asked (its JV, then its
 * varsity: a player called up or down). In each, the player whose spelling the line has, else the one its short form and
 * number fit. A spelling two players of a squad answer to names neither of them. A line nothing settles, and one under
 * MaxPreps' blank form text ("Player Name"), keeps its name.
 */
export function jvLineNamer(squads: ReadonlyArray<readonly Named[]>): (line: { name: string; jersey: string | null }) => string {
  const asked = squads.map((squad) => ({ squad, spellings: spellingsOf(squad) }));
  return (line) => {
    if (isFormName(line.name)) return line.name;
    for (const { squad, spellings } of asked) {
      const named = spellings.get(line.name);
      if (named === null) return line.name;
      const shown = named ?? rosterPlayerOf(line, squad)?.fullName;
      if (shown !== undefined) return shown;
    }
    return line.name;
  };
}
