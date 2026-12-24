/**
 * What a line shows for number, grade, positions and height, and every statement that says something else.
 *
 * For each field, the first of these that states it is shown:
 *
 *   1. the list of record's own row (rows, for a player it lists twice)
 *   2. what a person recorded from another public page (the overlay's fills, as the registry holds them)
 *   3. the other list's row for the same player
 *
 * A person can mark a page as right where the list is wrong, and that decides first (`preferMarked`). Every other statement
 * that differs is kept as a conflict, and so is each disagreement a person recorded, unless the line now shows that very
 * value: then it is settled, and gone.
 */

import type { Cite, LineConflict, LineField } from '../../../domain/players/team-rosters-schema';
import { positionsDisagree } from '../positions';
import type { Observation } from '../registry-schema';
import { PAGE_SRC, citeOf, citeWithList, srcOf, type LineSources } from './line-sources';
import { heightOf, type Entry, type ListRow } from './list-rows';

export interface LineValues {
  shown: Record<LineField, string | null>;
  from: Record<LineField, Cite | null>;
  positions: string[];
  conflicts: LineConflict[];
}

/** What a row or an observation says for one field. */
interface Statement {
  field: LineField;
  value: string;
  positions?: readonly string[];
}

/** `recordUrl` is the page of the list of record this player's row is read from. */
export function valuesOfLine(rows: Entry, sources: LineSources, recordCite: Cite, recordUrl: string | null): LineValues {
  const observations = rows[0].placed?.stint.observations ?? [];
  const values = new Values(sources, recordUrl);
  const laterRows = values.readRecord(rows, recordCite);
  values.fillGaps(observations);
  values.preferMarked(observations);
  values.keepDisagreements(laterRows, observations);
  return values.line;
}

const statementsOfRow = (row: ListRow): Statement[] => [
  ...(row.jersey !== null ? [{ field: 'jersey' as const, value: row.jersey }] : []),
  ...(row.grade !== null ? [{ field: 'grade' as const, value: String(row.grade) }] : []),
  ...(row.positions.length > 0 ? [{ field: 'positions' as const, value: row.positions.join(', '), positions: row.positions }] : []),
  ...(row.height !== null ? [{ field: 'height' as const, value: row.height }] : []),
];

function statementsOf(o: Observation): Statement[] {
  const height = heightOf(o.height);
  return [
    ...(o.jersey !== undefined ? [{ field: 'jersey' as const, value: o.jersey }] : []),
    ...(o.grade !== undefined ? [{ field: 'grade' as const, value: String(o.grade) }] : []),
    ...(o.positions !== undefined ? [{ field: 'positions' as const, value: o.positions.join(', '), positions: o.positions }] : []),
    ...(height !== null ? [{ field: 'height' as const, value: height }] : []),
  ];
}

/** One line's values while they are being settled; the methods run in the order `valuesOfLine` calls them. */
class Values {
  readonly line: LineValues = {
    shown: { jersey: null, grade: null, positions: null, height: null },
    from: { jersey: null, grade: null, positions: null, height: null },
    positions: [],
    conflicts: [],
  };
  /** The fields a statement decided by being marked: not disagreements with the line. */
  private readonly decided = new Map<Observation, Set<LineField>>();
  private readonly recordSrc: Cite['src'];
  private readonly otherSrc: Cite['src'] | null;
  /** The list of record, as a conflict cites it. */
  private readonly listCite: Cite;

  constructor(private readonly sources: LineSources, recordUrl: string | null) {
    this.recordSrc = srcOf(sources.record, sources.level);
    this.otherSrc = sources.other && srcOf(sources.other, sources.level);
    this.listCite = { src: this.recordSrc, ...(recordUrl ? { url: recordUrl } : {}) };
  }

  private take({ field, value, positions }: Statement, cite: Cite): void {
    this.line.shown[field] = value;
    this.line.from[field] = cite;
    if (field === 'positions') this.line.positions = [...(positions ?? [])];
  }

  /**
   * The list of record's own row. A list that names the player twice is one line, with the first row's value for each
   * field; what a later row says differently is a disagreement of the list with itself, and is returned to be kept.
   */
  readRecord(rows: Entry, cite: Cite): Statement[] {
    const later: Statement[] = [];
    for (const statement of rows.flatMap(statementsOfRow)) {
      const { field, value } = statement;
      if (this.line.shown[field] === null) this.take(statement, cite);
      else if (value !== this.line.shown[field]) later.push(statement);
    }
    return later;
  }

  /** What the list of record leaves out: the overlay's fills, then the other list. */
  fillGaps(observations: readonly Observation[]): void {
    const fills = observations.filter((o) => o.src === 'enrichment' && o.rejected !== true);
    const otherList = observations.filter((o) => o.src === this.otherSrc);
    for (const o of [...fills, ...otherList]) {
      for (const s of statementsOf(o)) if (this.line.shown[s.field] === null) this.take(s, citeWithList(o, this.sources));
    }
  }

  /**
   * A value a person marked as the right one is shown in place of the list's own, and the list's becomes the conflict.
   *
   * A grade, because the list it came from still shows last season's (the overlay's `rosterBehind`): only while the list's
   * is exactly the one below. That is the list of record's grade, or MaxPreps' roster's of this level where a school's list
   * of record gives none. Once the list catches up the disagreement is settled like any other; if the list moves anywhere
   * else it is an ordinary conflict again, since the page no longer explains what the list shows.
   *
   * Any field, because the page is right and the list is not (the overlay's `preferred`), while the list of record shows a
   * value of its own.
   */
  preferMarked(observations: readonly Observation[]): void {
    const { shown, from } = this.line;
    const gradeIsAList = from.grade !== null && [this.recordSrc, PAGE_SRC.maxpreps[this.sources.level]].includes(from.grade.src);
    const behind = observations.find((o) => o.src === 'enrichment' && o.behind === true && o.grade !== undefined);
    if (behind?.grade !== undefined && gradeIsAList && behind.grade === Number(shown.grade) + 1) {
      this.prefer({ field: 'grade', value: String(behind.grade) }, behind, 'listBehind');
    }
    for (const o of observations) {
      if (o.src !== 'enrichment' || o.preferred !== true) continue;
      for (const s of statementsOf(o)) {
        const shownFrom = from[s.field];
        if (s.value !== shown[s.field] && shownFrom?.src === this.recordSrc && shownFrom.preferred !== true) this.prefer(s, o, 'listOverruled');
      }
    }
  }

  private prefer(statement: Statement, o: Observation, how: 'listBehind' | 'listOverruled'): void {
    const { field, value } = statement;
    const was = this.line.from[field];
    // The list the replaced value came from: the list of record, or (a grade only) MaxPreps' under a school's list.
    const cite = was && was.src !== this.recordSrc ? { src: was.src, ...(was.url ? { url: was.url } : {}) } : this.listCite;
    this.line.conflicts.push({ field, kept: value, other: this.line.shown[field] as string, ...cite, [how]: true });
    this.take(statement, { ...citeOf(o), preferred: true });
    this.decided.set(o, (this.decided.get(o) ?? new Set()).add(field));
  }

  /**
   * Every statement that differs from the line, once: the list of record's later rows, the overlay's (a fill the list has
   * since given another value for among them) and the other list's. Two sources' position words disagree only when they
   * share nothing ("Midfield" and "M" are one position); a disagreement a person recorded is kept as recorded.
   */
  keepDisagreements(laterRows: readonly Statement[], observations: readonly Observation[]): void {
    const { shown, positions, conflicts } = this.line;
    const samePosition = (s: Statement) => s.field === 'positions' && !positionsDisagree(s.positions ?? [], positions);
    const seen = new Set<string>();
    const disagree = ({ field, value: other }: Statement, cite: Cite) => {
      if (other === shown[field]) return;
      // The list's own value a person's statement replaced is that conflict already, not a second one.
      if (conflicts.some((x) => x.field === field && x.other === other && x.src === cite.src && (x.listBehind === true || x.listOverruled === true))) return;
      const c: LineConflict = { field, kept: shown[field], other, src: cite.src, ...(cite.kind ? { kind: cite.kind } : {}), ...(cite.url ? { url: cite.url } : {}) };
      const k = JSON.stringify(c);
      if (seen.has(k)) return;
      seen.add(k);
      conflicts.push(c);
    };
    for (const s of laterRows) if (!samePosition(s)) disagree(s, this.listCite);
    for (const o of observations) {
      if (o.src !== 'enrichment' && o.src !== this.otherSrc) continue;
      for (const s of statementsOf(o)) {
        if (this.decided.get(o)?.has(s.field) || (o.rejected !== true && samePosition(s))) continue;
        disagree(s, citeWithList(o, this.sources));
      }
    }
  }
}
