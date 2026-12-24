/**
 * A difference from MaxPreps' table in a plain sentence, with our figure and theirs (StandingsNotes.tsx). The
 * cross-check log's raw field names ("place (we order on points, …)") are for /about#cross-check; here they are words.
 *
 *  - A place swap names both teams, because it is one fact: MaxPreps ranks by win percentage, the league by points
 *    (`rankRule`, from the league's citations).
 *  - A lone place difference reads "3rd here, 4th on MaxPreps", and only claims the win-percentage reason when the win
 *    percentages involved explain it (`winPctExplains`).
 *  - A place we hold LEVEL says so, in the US sports-page words the table's `T` stands for: "tied for 7th here;
 *    MaxPreps puts it 8th". What settles the tie is the tied group's own note (`tiebreak.note`), earlier in the same
 *    list.
 */

import { ordinal } from '../../../core/words';
import ExternalLink from '../../ui/ExternalLink';
import { SCORE_UNITS } from '../../words/score-words';
import type { FieldItem, FlagLine } from './division/table-differences';
import { winPctExplains } from './division/table-differences';
import type { StandingsRowData } from './standings-table/types';

/** The log's terse field names, in words. Anything unknown is printed as it comes. */
const FIELD_WORDS: Record<string, string> = {
  'league record': 'league record',
  'overall record': 'overall record',
  'league goals for': `league ${SCORE_UNITS} scored`,
  'league goals against': `league ${SCORE_UNITS} conceded`,
  'win pct': 'league win percentage',
};

/** "league record 1-3-2 here, 1-4-2 on MaxPreps; …" */
function FieldPhrases({ items }: { items: FieldItem[] }) {
  return (
    <>
      {items.map((item, i) => (
        <span key={i}>
          {i > 0 ? '; ' : null}
          {FIELD_WORDS[item.field] ?? item.field} <span className="text-ink">{item.ours}</span> here,{' '}
          <span className="text-ink">{item.theirs}</span> on MaxPreps
        </span>
      ))}
    </>
  );
}

/** The dagger a differing row carries in the table (standings-table/cells.tsx FlagMark). */
export function Flag() {
  return <>&dagger; </>;
}

const Name = ({ children }: { children: React.ReactNode }) => (
  <b className="font-semibold text-ink">{children}</b>
);

/** A lone team: its place sentence (if any), then any other fields. */
export function TeamSentence({
  line,
  rows,
  rankRule,
}: {
  line: FlagLine;
  rows: readonly StandingsRowData[];
  rankRule: string;
}) {
  const p = line.place;
  const shared = rows.find((r) => r.team.slug === line.slug)?.standing.tiebreak.shared ?? false;
  const reason = p ? winPctExplains(line.slug, p, rows) : false;
  return (
    <>
      <Name>{line.name}</Name>:{' '}
      {p ? (
        shared ? (
          <>
            tied for {ordinal(p.ours)} here
            {p.theirs === null ? '; MaxPreps gives no place' : `; MaxPreps puts it ${ordinal(p.theirs)}`}
            .
          </>
        ) : (
          <>
            {ordinal(p.ours)} here,{' '}
            {p.theirs === null ? 'no place on MaxPreps' : `${ordinal(p.theirs)} on MaxPreps`}.
          </>
        )
      ) : null}
      {p && reason ? <> MaxPreps ranks by win percentage. {rankRule}</> : null}
      {line.items.length > 0 ? (
        <>
          {p ? ' Also ' : null}
          <FieldPhrases items={line.items} />. We publish our own computation.
        </>
      ) : null}
    </>
  );
}

/** "Saint Francis (1st) and St. Ignatius (2nd): MaxPreps lists them the other way round because …" */
export function SwapSentence({
  a,
  b,
  rows,
  rankRule,
}: {
  a: FlagLine;
  b: FlagLine;
  rows: readonly StandingsRowData[];
  rankRule: string;
}) {
  const reason = winPctExplains(a.slug, a.place!, rows);
  return (
    <>
      <Name>{a.name}</Name> ({ordinal(a.place!.ours)}) and <Name>{b.name}</Name> (
      {ordinal(b.place!.ours)}): MaxPreps lists them the other way round
      {reason ? ' because it ranks by win percentage' : null}. {rankRule}
      {[a, b]
        .filter((line) => line.items.length > 0)
        .map((line) => (
          <span key={line.slug}>
            {' '}
            {line.name}: <FieldPhrases items={line.items} />.
          </span>
        ))}
    </>
  );
}

/** A per-team MaxPreps link only when it is NOT the division table linked below. */
export function TeamLinks({ lines, sourceUrl }: { lines: FlagLine[]; sourceUrl?: string }) {
  const urls = [...new Set(lines.flatMap((line) => line.urls))].filter((url) => url !== sourceUrl);
  return (
    <>
      {urls.map((url) => (
        <span key={url}>
          {' '}
          <ExternalLink href={url} className="sx-link">
            MaxPreps table
          </ExternalLink>
        </span>
      ))}
    </>
  );
}
