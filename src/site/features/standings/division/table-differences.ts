/**
 * Where a division's table and MaxPreps' differ, one item per fact: a team's differences together, and a reciprocal
 * place swap (A 1st and B 2nd here, the other way round there) as one item naming both teams. DifferenceSentences.tsx
 * words them.
 */

import type { Standing } from '../../../../model/standings';
import type { StandingsRowData } from '../standings-table/types';
import type { MismatchNote } from './comparison';

/** src/domain/standings/cross-check.ts `buildCrossCheck` field names: the place row starts with "place". */
const isPlaceField = (field: string) => field.startsWith('place');

export type FieldItem = Pick<MismatchNote, 'field' | 'ours' | 'theirs'>;

export interface FlagLine {
  slug: string;
  name: string;
  /** The place disagreement, when there is one: our place and MaxPreps' (null if it gives none). */
  place: { ours: number; theirs: number | null } | null;
  /** Every other field. */
  items: FieldItem[];
  urls: string[];
}

/** One line per team, keeping every field's figures. */
export function differencesByTeam(mismatches: MismatchNote[]): FlagLine[] {
  const lines = new Map<string, FlagLine>();
  for (const note of mismatches) {
    const line = lines.get(note.slug) ?? {
      slug: note.slug,
      name: note.name,
      place: null,
      items: [],
      urls: [],
    };
    const ours = Number(note.ours);
    if (isPlaceField(note.field) && Number.isInteger(ours)) {
      const theirs = Number(note.theirs);
      line.place = { ours, theirs: Number.isInteger(theirs) ? theirs : null };
    } else {
      line.items.push({ field: note.field, ours: note.ours, theirs: note.theirs });
    }
    if (!line.urls.includes(note.url)) line.urls.push(note.url);
    lines.set(note.slug, line);
  }
  return [...lines.values()];
}

type NoteItem =
  | { kind: 'swap'; key: string; a: FlagLine; b: FlagLine }
  | { kind: 'team'; key: string; line: FlagLine };

/** Pair every reciprocal place swap (A ours 1 / theirs 2, B ours 2 / theirs 1) into one item. */
export function pairSwaps(lines: FlagLine[]): NoteItem[] {
  const paired = new Set<string>();
  const items: NoteItem[] = [];
  for (const line of lines) {
    if (paired.has(line.slug)) continue;
    const p = line.place;
    const partner =
      p && p.theirs !== null && p.theirs !== p.ours
        ? lines.find(
            (other) =>
              other.slug !== line.slug &&
              !paired.has(other.slug) &&
              other.place?.ours === p.theirs &&
              other.place.theirs === p.ours,
          )
        : undefined;
    if (partner) {
      paired.add(line.slug);
      paired.add(partner.slug);
      const [a, b] = p!.ours < partner.place!.ours ? [line, partner] : [partner, line];
      items.push({ kind: 'swap', key: `${a.slug}+${b.slug}`, a, b });
    } else {
      items.push({ kind: 'team', key: line.slug, line });
    }
  }
  return items;
}

/** Win percentages to the three places both tables print, so .8333 and .833 are the same. */
const pct3 = (s: Standing) => Math.round(s.computed.winPct * 1000);

/**
 * Does MaxPreps' win-percentage ordering explain a place difference? Only if it points the same
 * way: MaxPreps puts the team LOWER than we do only if a team between the two places has a higher
 * win percentage, and HIGHER only if one has a lower percentage. A percentage that merely differs
 * does not establish the cause (the gap could be a game one table counts and the other does not),
 * and then no reason is given. Unknown (no rows, no MaxPreps place) claims nothing.
 */
export function winPctExplains(
  slug: string,
  place: { ours: number; theirs: number | null },
  rows: readonly StandingsRowData[],
): boolean {
  const theirs = place.theirs;
  if (theirs === null || theirs === place.ours) return false;
  const self = rows.find((r) => r.team.slug === slug)?.standing;
  if (!self) return false;
  const lo = Math.min(place.ours, theirs);
  const hi = Math.max(place.ours, theirs);
  const outranksOnPct = (other: Standing) =>
    theirs > place.ours ? pct3(other) > pct3(self) : pct3(other) < pct3(self);
  return rows.some(
    (r) =>
      r.team.slug !== slug &&
      r.standing.hasReportedResults &&
      r.standing.computed.place >= lo &&
      r.standing.computed.place <= hi &&
      outranksOnPct(r.standing),
  );
}
