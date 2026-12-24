/**
 * A stats sheet's short form of a name ("A. Smith", #7), matched to the roster player it names.
 */

import { fold, nameKey } from '../names/name-compare';
import type { MergedPlayer } from './roster-row';

/**
 * "M. Meza": a stats sheet's first initial and last name, which a box-score line keeps when the stats run's join
 * missed.
 */
const SHORT_LINE = /^(\p{L})\.\s*(\S.*)$/u;

/**
 * The one varsity roster player a box-score line's short form ("A. Smith", #7) names: the same last name and
 * first initial under the roster's name or the list's own spelling of it, on the same number where both give
 * one. null when the line is not a short form, or when no player or two answer to it.
 */
export function rosterPlayerOf<P extends Pick<MergedPlayer, 'fullName' | 'listedAs' | 'jersey'>>(line: { name: string; jersey: string | null }, roster: readonly P[]): P | null {
  const m = SHORT_LINE.exec(line.name.trim());
  if (!m) return null;
  const initial = fold(m[1]);
  const last = nameKey(m[2]);
  const k = m[2].trim().split(/\s+/).length;
  const answers = (name: string) => {
    const words = name.trim().split(/\s+/);
    return words.length > k && fold(words[0]).startsWith(initial) && nameKey(words.slice(-k).join(' ')) === last;
  };
  const hits = roster.filter(
    (p) => (line.jersey === null || p.jersey === null || p.jersey === line.jersey) && [p.fullName, p.listedAs].some((n) => n !== null && answers(n)),
  );
  return hits.length === 1 ? hits[0] : null;
}
