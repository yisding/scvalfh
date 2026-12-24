import Link from 'next/link';

import ExternalLink from '../../ui/ExternalLink';
import SectionHeader from '../../ui/SectionHeader';
import { listWords } from '../../../core/words';
import { getHistoryBracketFor, getHistoryTournamentFor } from '../../../store/history/history';
import { bracketSectionName } from '../../../domain/history/history-rows';
import { type UnavailableLeagueHistory } from '../../../domain/history/history-schema';
import { TOC } from '../../../catalog/leagues/config/sections';
import { getLeague, getSection, isIndependentLeague, regionOf } from '../../../catalog/leagues/leagues';
import { SPORT } from '../../../catalog/sports/current';
import type { LeagueId } from '../../../model/ids';

export default function UnavailableLeague({
  leagueId,
  entry,
}: {
  leagueId: LeagueId;
  entry: UnavailableLeagueHistory;
  /** The archive's season ('2025-26'). */
  season: string;
}) {
  const league = getLeague(leagueId);
  // A league with no website of its own (EAL) links its section's page for the sport instead.
  const ownSite = league.officialUrl !== getSection(league.sectionId).officialUrl;
  // A document a league with no site of its own links is its section's (the San Diego Section's 2025
  // bracket sheet for its three conferences), so the card names the section as its publisher.
  const publisher = ownSite ? league.shortName : `the ${getSection(league.sectionId).name}`;
  // The CCS and San Diego Section brackets are on this page: the card says where.
  const bracket = isIndependentLeague(leagueId) ? null : getHistoryBracketFor(leagueId);
  // So is the Tournament of Champions, the Sunset's and the LA independents' postseason.
  const tournament = getHistoryTournamentFor(leagueId);
  return (
    <section
      id={leagueId}
      data-region-scope={regionOf(leagueId)}
      aria-label={league.name}
      className="sx-section sx-target min-w-0"
    >
      <SectionHeader kicker={isIndependentLeague(leagueId) ? league.name : league.shortName} />
      <p className="sx-empty">No standings available</p>
      <div className="max-w-prose">
        <p className="sx-note">{entry.reason}</p>
        {entry.alsoPublished?.length ? (
          <p className="sx-note">
            Official, from {publisher}:{' '}
            {entry.alsoPublished.map((doc, i) => (
              <span key={doc.url}>
                {i > 0 ? ' · ' : ''}
                <ExternalLink href={doc.url}>{doc.label}</ExternalLink>
              </span>
            ))}
            .
          </p>
        ) : null}
        {bracket ? (
          <p className="sx-note">
            The {bracketSectionName(bracket.id)}&rsquo;s 2025 playoff results are on this page:{' '}
            <a href={`#${bracket.id}`} className="sx-link">
              {getSection(bracket.id).briefLabel} playoffs
            </a>
            .
          </p>
        ) : null}
        {tournament ? (
          <p className="sx-note">
            The 2025 {TOC.name}, the postseason of{' '}
            {listWords(tournament.leagues.map((l) => `the ${getLeague(l).name}`))}, is on this page:{' '}
            <a href={`#${tournament.id}`} className="sx-link">
              {TOC.shortName} bracket
            </a>
            .
          </p>
        ) : null}
        <p className="sx-note">
          {/* A group of independents (DESIGN §24.10): its current table is this site's, under the group's name. */}
          {isIndependentLeague(leagueId) ? (
            <>
              Checked {entry.checkedOn}. This season&rsquo;s table of the {league.name} is on{' '}
              <Link href={`/standings/${leagueId}`} prefetch={false} className="sx-link">
                the {league.name} page
              </Link>{' '}
              and their section&rsquo;s {SPORT.noun} page is{' '}
            </>
          ) : (
            <>
              Checked {entry.checkedOn}. Current-season {league.shortName} standings are on{' '}
              <Link href={`/standings/${leagueId}`} prefetch={false} className="sx-link">
                the {league.shortName} standings page
              </Link>{' '}
              and {ownSite ? 'its official site is' : `its section’s ${SPORT.noun} page is`}{' '}
            </>
          )}
          <ExternalLink href={league.officialUrl}>{league.officialUrl.replace(/^https?:\/\/(www\.)?/, '')}</ExternalLink>.
        </p>
      </div>
    </section>
  );
}
