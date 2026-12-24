/**
 * Goals, assists and saves a coach wrote in MaxPreps' game note rather than on the stats sheet. The store adds them to the
 * MaxPreps numbers (src/domain/players/note-stats.ts); here every line they changed is marked, and each noted game is
 * listed with the note as written, so a reader can tell the two sources apart.
 */

import { shortDate } from '../../../../core/dates';
import { listWords, numberWord } from '../../../../core/words';
import type { NoteCredit, NoteStatKind } from '../../../../domain/players/note-stats';
import type { PlayerStatLine } from '../../../../domain/players/player-stats-schema';
import { shownNameOf } from '../../../../store/players/rosters';

/** One game whose note added to the numbers, in the words the section prints. */
export interface NotedGame {
  key: string;
  /** "Wed Sep 30 vs Fremont". */
  game: string;
  /** "a goal each for A and B", "two goals for A". */
  added: string;
  /** The note as MaxPreps publishes it. */
  note: string;
}

/** The credits' players, by the keys a stat line carries. */
export function notedKeys(credits: readonly NoteCredit[], kinds: ReadonlyArray<NoteStatKind>): Set<string> {
  return new Set(
    credits
      .filter((c) => kinds.some((k) => c[k] > 0))
      .flatMap((c) => [c.careerId, c.athleteId].filter((k): k is string => k !== null)),
  );
}

/** Whether a noted player's line is this one. */
export const isNoted = (keys: Set<string>, p: PlayerStatLine) =>
  (p.careerId !== null && keys.has(p.careerId)) || (p.athleteId !== null && keys.has(p.athleteId));

function count(n: number, one: string, many: string): string {
  return n === 1 ? `${/^[aeiou]/.test(one) ? 'an' : 'a'} ${one}` : `${numberWord(n)} ${many}`;
}

const KIND_WORDS: Record<NoteStatKind, [string, string]> = {
  goals: ['goal', 'goals'],
  assists: ['assist', 'assists'],
  saves: ['save', 'saves'],
};

/** "a goal each for A and B", "two goals for A", "seven saves for C". */
function addedWords(credits: readonly NoteCredit[], kind: NoteStatKind): string | null {
  const [one, many] = KIND_WORDS[kind];
  const byCount = new Map<number, string[]>();
  for (const c of credits) if (c[kind] > 0) byCount.set(c[kind], [...(byCount.get(c[kind]) ?? []), shownNameOf(c.fullName)]);
  const parts = [...byCount].map(([n, names]) =>
    names.length > 1 ? `${count(n, one, many)} each for ${listWords(names)}` : `${count(n, one, many)} for ${names[0]}`,
  );
  return parts.length ? listWords(parts) : null;
}

/** The games the notes added to, one line each, oldest first. */
export function notedGames(credits: readonly NoteCredit[]): NotedGame[] {
  const byGame = new Map<string, NoteCredit[]>();
  for (const c of credits) byGame.set(c.contestId, [...(byGame.get(c.contestId) ?? []), c]);
  return [...byGame.values()]
    .sort((a, b) => a[0].dateKey.localeCompare(b[0].dateKey))
    .map((cs) => {
      const [first] = cs;
      return {
        key: first.contestId,
        game: `${shortDate(first.dateKey)} ${first.site === 'away' ? 'at' : 'vs'} ${first.opponent}`,
        added: listWords(
          (['goals', 'assists', 'saves'] as const).map((k) => addedWords(cs, k)).filter((w): w is string => w !== null),
        ),
        note: first.note,
      };
    });
}
