/**
 * A side's box score for one game with what the game note adds: the entries its tables are built from.
 *
 * Some coaches write goals, assists and saves in MaxPreps' note for the game instead of the box score. The game page
 * adds what the team page adds, exactly: the credits src/domain/players/note-stats.ts keeps after its guards (a name on
 * one roster only, no more goals or assists than the side scored, nothing the coach also entered for the game, nothing
 * that cannot be checked, and no noted goal at all for a team whose entries and notes together pass its goals scored).
 * Each is added to the player's line, or to a line of its own (a side with no box score can have a table from its note
 * alone).
 */

import type { NoteCredit } from '../../../../domain/players/note-stats';
import type { BoxScore, BoxScoreLine, FieldStatKey, GoalieStatKey } from '../../../../domain/players/player-stats-schema';
import type { TeamSlug } from '../../../../model/ids';
import { shownNameOf } from '../../../../store/players/rosters';

/** A box score line, with whether a game note added to its field stats and to its goalkeeping. */
export type Line = BoxScoreLine & { noted: { field: boolean; goalkeeping: boolean } };
/** A side's box score with its note credits added: what the tables are built from. */
export interface Entries {
  tracked: BoxScore['tracked'];
  players: Line[];
}

const lastWord = (name: string) => name.trim().split(/\s+/).pop()!.toLowerCase();
/** "E. Borges": the stats sheet's short form, which a line keeps when the roster join missed. */
const SHORT_NAME = /^(\p{L})\.\s/u;

/** The line is the credited player: the roster's name, or the sheet's short form of it on the same jersey. */
function samePlayer(line: BoxScoreLine, c: NoteCredit): boolean {
  if (line.name === c.fullName) return true;
  const initial = SHORT_NAME.exec(line.name)?.[1];
  return (
    initial !== undefined &&
    c.jersey !== null &&
    line.jersey === c.jersey &&
    initial.toLowerCase() === c.fullName.trim()[0]?.toLowerCase() &&
    lastWord(line.name) === lastWord(c.fullName)
  );
}

/**
 * `box` (if any) with `credits` added: a credit goes to the credited player's line (samePlayer),
 * else to a line of its own. null when there is neither.
 */
export function withCredits(box: BoxScore | undefined, credits: readonly NoteCredit[]): Entries | null {
  if (!box && !credits.length) return null;
  const field = new Set<FieldStatKey>(box?.tracked.field ?? []);
  const goalie = new Set<GoalieStatKey>(box?.tracked.goalkeeping ?? []);
  const players: Line[] = (box?.players ?? []).map((p) => ({
    ...p,
    field: p.field ? { ...p.field } : null,
    goalkeeping: p.goalkeeping ? { ...p.goalkeeping } : null,
    noted: { field: false, goalkeeping: false },
  }));
  for (const c of credits) {
    let line = players.find((p) => samePlayer(p, c));
    if (!line) {
      line = {
        name: c.fullName,
        jersey: c.jersey,
        field: null,
        goalkeeping: null,
        noted: { field: false, goalkeeping: false },
      };
      players.push(line);
    }
    for (const kind of ['goals', 'assists'] as const) {
      if (c[kind] === 0) continue;
      field.add(kind);
      line.field = { ...line.field, [kind]: (line.field?.[kind] ?? 0) + c[kind] };
      line.noted.field = true;
    }
    if (c.saves > 0) {
      goalie.add('saves');
      line.goalkeeping = { ...line.goalkeeping, saves: (line.goalkeeping?.saves ?? 0) + c.saves };
      line.noted.goalkeeping = true;
    }
  }
  return { tracked: { field: [...field], goalkeeping: [...goalie] }, players };
}

/**
 * `box` with each line named as the site shows the player (shownNameOf: the roster's name with its
 * nickname, never another spelling). Done after the credits are joined, which match on the roster's name.
 */
export function shownNames(box: Entries | null, slug: TeamSlug): Entries | null {
  return box && { ...box, players: box.players.map((p) => ({ ...p, name: shownNameOf(p.name, slug) })) };
}
