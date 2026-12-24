/**
 * A team's last results, in words.
 */

import { EM_DASH, plural } from '../../core/words';
import type { Outcome } from '../../model/game';

export const OUTCOME_WORDS: Record<Outcome, string> = { W: 'win', L: 'loss', T: 'tie' };

/** 'Last 5 league games: loss, loss, win.' — one sentence, never five letters (DESIGN §10.6). */
export function formStripLabel(last5: readonly Outcome[]): string {
  if (last5.length === 0) return 'No league results yet.';
  const words = last5.map((o) => OUTCOME_WORDS[o]).join(', ');
  return `Last ${plural(last5.length, 'league game')}, oldest first: ${words}.`;
}

/** 'W5' / 'L3' / 'T1' (the US sports-page order: result, then length), or an em dash. */
export function streakString(streak: { count: number; result: Outcome } | null): string {
  return streak ? `${streak.result}${streak.count}` : EM_DASH;
}

/** 'game' / 'games' for a count printed separately (`{n} {gameWord(n)}`), never "1 games". */
export function gameWord(n: number): string {
  return n === 1 ? 'game' : 'games';
}

/** The accessible name of a team's form strip: 'Del Mar last 1 league game' / '… last 5 league games'. */
export function formStripName(teamName: string, count: number): string {
  return `${teamName} last ${plural(count, 'league game')}`;
}
