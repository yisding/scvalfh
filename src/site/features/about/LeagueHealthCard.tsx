import { formatStamp } from '../../../core/dates';
import { officialSourceFormat } from '../../words/official-source-format';
import { plural } from '../../../core/words';
import type { LeagueHealth, LeagueRunState } from '../../../model/run-report';
import type { OfficialSourceId } from '../../../model/ids';
import ExternalLink from '../../ui/ExternalLink';

import type { HealthDivision } from './views/health';

/**
 * One league's data health on /about#health (SPEC §10.8): how the last run went for THIS league,
 * in words — its state, the MaxPreps league pages and whether their tables were read (counting
 * member rows only, with the division's known cause when MaxPreps' table differs on purpose, such
 * as a row for a non-member), the team schedule feeds
 * (`12 of 12 current`), the official schedule (`<source>: <n> fixtures, <m> matched, upstream
 * unchanged|revised`), counted results, official results still missing, and contests dropped on
 * purpose. The pipeline's reasons are plain sentences and render verbatim.
 *
 * A division whose league publishes no schedule document (`official.mode: 'none'`, the EAL) says so
 * (`No official schedule document.`) and prints the config's note on where its league games come
 * from; its Missing row counts the past games MaxPreps marks as league games with no counted result
 * (`missingLeaguePast`), in words that never say "official".
 *
 * A server component with plain props: the page reads `getLeagueHealth()`, `getSources({ league })`
 * and `getDropped()` and hands the numbers down. No hue and no box: the state is a word, and the
 * league is a plain sub-section under its h3 (DESIGN §33).
 */
export interface LeagueHealthCardProps {
  shortName: string;
  name: string;
  health: LeagueHealth;
  divisions: readonly HealthDivision[];
  /** Contests the pipeline removed on purpose that involve this league's teams. */
  dropped: number;
  /** Source rows for this league that were stale or failed in the last run. */
  problems: ReadonlyArray<{ label: string; status: string; error?: string }>;
  /** The league's region: the card's `data-region-scope` on /about (DESIGN-socal §2.4). */
  region?: 'norcal' | 'socal';
  className?: string;
}

const STATE_WORDS: Readonly<Record<LeagueRunState, string>> = {
  fresh: 'Current',
  partial: 'Current, with gaps',
  frozen: 'Carried from an earlier update',
  degraded: 'Partly carried from an earlier update',
};

const TABLE_WORDS = {
  ok: 'read in this update',
  carried: 'carried from an earlier update',
  missing: 'could not be read',
  skipped: 'not requested',
} as const;

/** 'MCAL schedule (PDF)' / 'BVAL schedule (Google Doc)'. Only for a league that publishes one (not mode 'none'). */
export function officialSourceLabel(shortName: string, source: OfficialSourceId): string {
  return `${shortName} schedule (${officialSourceFormat(source)})`;
}

type DocumentOfficial = Exclude<HealthDivision['official'], { mode: 'none' }>;

/** The schedule document's line: its link, then what the last run read from it. */
function OfficialLine({
  shortName,
  official: doc,
  health: official,
}: {
  shortName: string;
  official: DocumentOfficial;
  health: NonNullable<LeagueHealth['divisions'][number]['official']> | null;
}) {
  return (
    <p className="m-0 mt-1">
      <ExternalLink href={doc.url}>{officialSourceLabel(shortName, doc.source)}</ExternalLink>
      {official ? (
        <>
          : {plural(official.total, 'fixture', 'fixtures')}, {official.matched} matched,{' '}
          {doc.mode === 'live-pdf'
            ? 'read live each run'
            : official.revisedUpstream
              ? `upstream revised${doc.revisedOn ? ` since our copy (${doc.revisedOn})` : ''}`
              : 'unchanged at the source'}
          {official.carried ? ', carried from an earlier update' : ''}
        </>
      ) : (
        ': not read in this update'
      )}
    </p>
  );
}

export function LeagueHealthCard({ shortName, name, health, divisions, dropped, problems, region, className }: LeagueHealthCardProps) {
  const feeds = health.teamFeeds;
  const counted = health.divisions.reduce((n, d) => n + d.countedFinals, 0);
  const backfilled = health.divisions.reduce((n, d) => n + d.backfilled, 0);
  const missing = health.divisions.reduce((n, d) => n + (d.official?.missingPast ?? d.missingLeaguePast ?? 0), 0);
  // Every division without a schedule document (EAL): nothing it lists is "official".
  const noDocument = divisions.length > 0 && divisions.every((d) => d.official.mode === 'none');
  const [one, many] = noDocument
    ? ['league result', 'league results']
    : ['official league result', 'official league results'];
  return (
    <article
      data-region-scope={region}
      className={['mt-6 min-w-0', className].filter(Boolean).join(' ')}
      aria-label={`${shortName} data health`}
    >
      <header>
        <div className="sx-strip">
          <h3 className="m-0 text-lead text-ink">{shortName}</h3>
        </div>
        <p className="m-0 mt-2 text-cell text-ink-2">{name}</p>
      </header>
      <dl className="m-0 mt-2 grid grid-cols-[auto_minmax(0,1fr)] gap-x-4 gap-y-1 text-cell">
        <dt className="text-ink-2">State</dt>
        <dd className="m-0 text-ink">
          {STATE_WORDS[health.state]}
          {health.state !== 'fresh' && health.lastFreshAt ? (
            <span className="text-ink-2">, last current {formatStamp(health.lastFreshAt)}</span>
          ) : null}
        </dd>

        <dt className="text-ink-2">Team schedules</dt>
        <dd className="m-0 text-ink-2">
          {feeds.ok} of {feeds.total} current
          {feeds.carried > 0 ? `, ${feeds.carried} carried` : ''}
          {feeds.failed > 0 ? `, ${feeds.failed} failed` : ''}
        </dd>

        <dt className="text-ink-2">Counted results</dt>
        <dd className="m-0 text-ink-2">
          {plural(counted, 'league result', 'league results')}
          {backfilled > 0 ? `, ${backfilled} from si.com` : ''}
        </dd>

        <dt className="text-ink-2">Missing</dt>
        <dd className="m-0 text-ink-2">
          {missing === 0
            ? `No ${one} is missing`
            : `${plural(missing, one, many)} past their date with no counted result`}
        </dd>

        <dt className="text-ink-2">Dropped</dt>
        <dd className="m-0 text-ink-2">
          {dropped === 0 ? 'Nothing dropped' : `${plural(dropped, 'contest', 'contests')} dropped on purpose`} (
          <a href="#dropped" className="sx-link">
            list
          </a>
          )
        </dd>
      </dl>

      <ul className="m-0 mt-4 list-none space-y-3 p-0 text-cell text-ink-2">
        {divisions.map((d) => {
          const h = health.divisions.find((x) => x.divisionId === d.id);
          const official = h?.official ?? null;
          const where = d.heading ? `${d.heading}: ` : '';
          return (
            <li key={d.id}>
              <p className="m-0">
                {where}
                {d.maxprepsUrl === null ? (
                  // No table at all (the San Diego Section's Valley): nothing to link or compare.
                  <>{d.skipReason ?? 'MaxPreps publishes no table for this division'}; the cross-check is skipped.</>
                ) : (
                  <>
                    <ExternalLink href={d.maxprepsUrl}>MaxPreps table</ExternalLink>{' '}
                    {h ? TABLE_WORDS[h.reportedTable] : 'not reported'}
                    {h && h.reportedRows !== null ? ` (${plural(d.memberRows, 'member row', 'member rows')})` : ''}.
                  </>
                )}
              </p>
              {d.knownCause ? <p className="m-0 mt-1">{d.knownCause}</p> : null}
              {d.official.mode === 'none' ? (
                <p className="m-0 mt-1">{d.official.published ? '' : 'No official schedule document. '}{d.official.note}</p>
              ) : (
                <OfficialLine shortName={shortName} official={d.official} health={official} />
              )}
            </li>
          );
        })}
      </ul>

      {health.reasons.length > 0 ? (
        <div className="mt-4 sx-inset text-cell text-ink-2" role="note">
          {health.reasons.map((reason) => (
            <p key={reason} className="m-0">
              {reason}
            </p>
          ))}
        </div>
      ) : null}

      {problems.length > 0 ? (
        <ul className="m-0 mt-3 list-disc space-y-1 pl-5 text-cell text-ink-2">
          {problems.map((p) => (
            <li key={`${p.label}-${p.status}`}>
              {p.label}: {p.status}
              {p.error ? ` (${p.error})` : ''}
            </li>
          ))}
        </ul>
      ) : null}
    </article>
  );
}

export default LeagueHealthCard;
