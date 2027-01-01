import type { TeamSlug } from '../../../../model/ids';

import ExternalLink from '../../../ui/ExternalLink';
import { articleFor } from '../../../words/article';
import { membershipSource } from '../../../words/membership-words';

import { tableName } from './cells';
import type { StandingsRowData } from './types';

/**
 * The facts a table's rows need explained under it, one note each: why a place is shared, a team with
 * no results in a table that has some, a row MaxPreps publishes differently (`standing.mismatch`).
 *
 * `statedElsewhere`: teams whose MaxPreps difference the Notes block already states in its comparison
 * list (StandingsNotes). Their mismatch note is left out, so one fact is not said twice in one list in
 * two wordings.
 */
export function collectStandingsNotes({
  rows,
  statedElsewhere,
}: {
  rows: readonly StandingsRowData[];
  statedElsewhere?: readonly TeamSlug[];
}): React.ReactNode[] {
  const notes: React.ReactNode[] = [];
  // One note per TIED GROUP, not one per team: Cupertino's note and Homestead's note describe
  // the same coin flip. The note already cites Article VI §7, so it renders verbatim.
  const sharedGroups = new Map<string, React.ReactNode>();
  for (const row of rows) {
    if (!row.standing.tiebreak.shared) continue;
    const key = [row.standing.teamId, ...row.standing.tiebreak.tiedWith].sort().join('|');
    if (sharedGroups.has(key)) continue;
    sharedGroups.set(
      key,
      <>
        <b className="font-semibold text-ink">{row.team.name}</b>: {row.standing.tiebreak.note}
      </>,
    );
  }
  for (const note of sharedGroups.values()) notes.push(note);
  // Before the first result of the table every row is empty, and the division's own footnote says so once.
  const started = rows.some((row) => row.standing.hasReportedResults);
  for (const row of rows) {
    if (started && !row.standing.hasReportedResults) {
      // A league with no documents of its own (`official.mode: 'none'`) publishes no alignment, so
      // nothing says "official". "As MaxPreps lists it" only where MaxPreps' table for this division
      // lists the team (the EAL); otherwise the league's membership source is named (Newport
      // Harbor, Hilltop, Southwest: src/site/words/membership-words.ts).
      const table = tableName(row.team.division);
      const source = membershipSource(row.team.division, [row.team.slug]);
      const is =
        source.kind === 'maxpreps'
          ? `is in the ${table} table as MaxPreps lists it`
          : source.kind === 'official'
            ? `is in the official ${table} alignment`
            : `is ${articleFor(table)} ${table} team (${source.source})`;
      notes.push(
        `${row.team.name} ${is}, but has no result that counts in this table, so it has no record here.`,
      );
    }
    if (row.standing.mismatch && !statedElsewhere?.includes(row.team.slug)) {
      // The pipeline's detail ("overall record 3-2-3 vs MaxPreps 3-3-2") has no full stop.
      const detail = row.standing.mismatchDetail?.replace(/\.?$/, '.');
      notes.push(
        <>
          <span aria-hidden="true">&dagger;</span>
          <span className="sr-only"> Flagged:</span> {row.team.name}:{' '}
          {detail ?? 'our computation differs from MaxPreps.'} We show our own
          computation.{' '}
          {row.team.external.maxprepsTeamUrl ? (
            <ExternalLink href={row.team.external.maxprepsTeamUrl}>MaxPreps</ExternalLink>
          ) : null}
        </>,
      );
    }
  }
  return notes;
}
