import Link from 'next/link';
import ExternalLink from '../../ui/ExternalLink';
import { Flag, SwapSentence, TeamLinks, TeamSentence } from './DifferenceSentences';
import type { ComparisonView, MismatchNote } from './division/comparison';
import type { MissingRowView } from './division/missing-results';
import { differencesByTeam, pairSwaps } from './division/table-differences';
import type { StandingsRowData } from './standings-table/types';

/**
 * A division's notes (DESIGN §9, §8, §33; SPEC §10.3): a plain list under the table that holds every
 * fact specific to THIS division, always visible, and nothing when there is nothing to say.
 *
 *  1. The table's own notes: shared places, the team with no results, any `standing.mismatch`.
 *  2. Missing official results (`id="missing-<division>"`): official fixtures dated before today
 *     with no counted result, each with si.com's score when si.com has one that the site's
 *     backfill rule did not publish (and why); postponed fixtures after them, never counted. A
 *     league with no schedule document (EAL) lists the past games MaxPreps marks as league games
 *     instead, and its intro never says "official".
 *  3. The comparison with MaxPreps' own published table: agreement is printed only when the
 *     division's trust is not informational, MaxPreps leaves no one out and no row differs —
 *     otherwise the known cause and each team MaxPreps leaves out, then the differing figures.
 *     A difference in a `full` division starts with the dagger its row carries in the table.
 *     The differences are plain sentences (DifferenceSentences.tsx).
 *  4. Division-specific footnotes (league games played with no score; no league results yet).
 *  5. Where the league games come from, ONLY for a league that publishes no schedule (EAL, the San
 *     Diego leagues): with a schedule document, its link below says it.
 *
 * Then one row of source links (`.sx-linkrow`): MaxPreps' table and the official schedule (labelled
 * by its source: PDF or Google Doc), each with the division in its accessible name.
 *
 * No heading, no box: the list sits under its table, inside the division's own section. It renders
 * once, outside the table.
 */
export interface StandingsNotesProps {
  /** The division heading, or the league's short name for a single-division league. */
  divisionLabel: string;
  /**
   * The division's rows, for the facts a mismatch sentence needs (is the place shared, do the win
   * percentages differ). Without them the sentences make no win-percentage claim.
   */
  rows?: readonly StandingsRowData[];
  /** `collectStandingsNotes(...).specific` without the footnotes. */
  tableNotes?: React.ReactNode[];
  mismatches: MismatchNote[];
  comparison: ComparisonView;
  missingId: string;
  missingIntro: string;
  missing: MissingRowView[];
  postponed: MissingRowView[];
  /** Division-specific footnotes, printed last. */
  footnotes?: string[];
  /** The MaxPreps league table for this division; absent when MaxPreps publishes none (the San Diego Section's Valley). */
  sourceUrl?: string;
  /**
   * Why there is no MaxPreps table to link (`crossCheckSkipReason`: 'MaxPreps publishes no table for this
   * division'), printed as a note in place of the link, so a missing link is said, not silent.
   */
  sourceSkipped?: string | null;
  /** The league's schedule document; null when it publishes none (EAL): no link is drawn. */
  officialSchedule: { href: string; label: string } | null;
  /** `Scheduled per <SHORT>`, or `League games as MaxPreps marks them (<SHORT> publishes no schedule)`. */
  scheduledPer: string;
  /** `<SHORT> ranks by points (<citation>), and so do we.` or the EAL's title-only wording (rule-words.ts `rankRuleText`). */
  rankRule: string;
  className?: string;
}

export function StandingsNotes({
  divisionLabel,
  rows = [],
  tableNotes = [],
  mismatches,
  comparison,
  missingId,
  missingIntro,
  missing,
  postponed,
  footnotes = [],
  sourceUrl,
  sourceSkipped = null,
  officialSchedule,
  scheduledPer,
  rankRule,
  className,
}: StandingsNotesProps) {
  const items = pairSwaps(differencesByTeam(mismatches));
  const hasList =
    tableNotes.length > 0 ||
    missing.length + postponed.length > 0 ||
    comparison.agreement !== null ||
    comparison.knownCause !== null ||
    comparison.leftOut.length > 0 ||
    items.length > 0 ||
    footnotes.length > 0 ||
    sourceSkipped !== null ||
    officialSchedule === null;
  if (!hasList && !sourceUrl && !officialSchedule) return null;
  return (
    <div className={className}>
      {hasList ? (
        <ul aria-label={`Notes: ${divisionLabel}`} className="sx-note list-none space-y-1 p-0">
          {tableNotes.map((note, i) => (
            <li key={`table-${i}`}>{note}</li>
          ))}
          {missing.length + postponed.length > 0 ? (
            <li id={missingId} className="sx-target">
              {missing.length > 0 ? missingIntro : null}
              <ul className="m-0 list-none p-0">
                {[...missing, ...postponed].map((row) => (
                  <li key={row.key}>
                    <time dateTime={row.dateKey} className="text-ink">
                      {row.dateLabel}
                    </time>{' '}
                    {row.href ? (
                      <Link href={row.href} prefetch={false} className="sx-link">
                        {row.matchup}
                      </Link>
                    ) : (
                      row.matchup
                    )}
                    {' '}
                    {row.sbliveNote ? <span className="block">{row.sbliveNote}</span> : null}
                  </li>
                ))}
              </ul>
            </li>
          ) : null}
          {/* Agreement comes ONLY from the view's comparison (SPEC §10.3): an empty mismatch list
              is not agreement where MaxPreps leaves a team out or is informational only. */}
          {comparison.agreement ? <li>{comparison.agreement}</li> : null}
          {comparison.knownCause ? <li>{comparison.knownCause}</li> : null}
          {comparison.leftOut.map((line) => (
            <li key={line}>{line}</li>
          ))}
          {comparison.agreement
            ? null
            : items.map((item) => (
                <li key={item.key}>
                  {/* The dagger only in a `full` division; elsewhere a difference is an annotation. */}
                  {comparison.flag ? <Flag /> : null}
                  {item.kind === 'swap' ? (
                    <>
                      <SwapSentence a={item.a} b={item.b} rows={rows} rankRule={rankRule} />
                      <TeamLinks lines={[item.a, item.b]} sourceUrl={sourceUrl} />
                    </>
                  ) : (
                    <>
                      <TeamSentence line={item.line} rows={rows} rankRule={rankRule} />
                      <TeamLinks lines={[item.line]} sourceUrl={sourceUrl} />
                    </>
                  )}
                </li>
              ))}
          {footnotes.map((note) => (
            <li key={note}>{note}</li>
          ))}
          {sourceSkipped ? <li>{sourceSkipped}, so there is nothing to compare these records with.</li> : null}
          {/* With a schedule document its link says where the league games come from. */}
          {officialSchedule === null ? <li>{scheduledPer}.</li> : null}
        </ul>
      ) : null}
      {sourceUrl || officialSchedule ? (
        <ul className="sx-linkrow">
          {sourceUrl ? (
            <li>
              <ExternalLink href={sourceUrl} className="sx-action">
                {/* Wrapped: `.sx-action` is inline-flex, which trims the spaces around the sr-only
                    span if the words are bare flex items ("MaxPrepstable"). */}
                <span>
                  MaxPreps <span className="sr-only">{divisionLabel} </span>table
                </span>
              </ExternalLink>
            </li>
          ) : null}
          {/* The division name is in the accessible name only: the block already sits under its
              heading, but a links list read out of context would show two identical names. */}
          {officialSchedule ? (
            <li>
              <ExternalLink href={officialSchedule.href} className="sx-action">
                <span>
                  {officialSchedule.label}
                  <span className="sr-only"> for {divisionLabel}</span>
                </span>
              </ExternalLink>
            </li>
          ) : null}
        </ul>
      ) : null}
    </div>
  );
}

export default StandingsNotes;
