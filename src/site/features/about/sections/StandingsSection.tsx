import { ordersByRecord } from '../../../../domain/standings/order';
import { EMPTY_RECORD } from '../../../words/score-words';
import SectionHeader from '../../../ui/SectionHeader';
import { listWords, numberWord } from '../../../../core/words';
import { leagueHeading } from '../../../../catalog/leagues/league-names';
import LeagueRules from '../LeagueRules';
import { leagueRef } from '../views/about-leagues';
import type { AboutStandings } from '../views/standings';

/**
 * /about#standings: how standings are computed, in one paragraph for every league, then each league's
 * rules block (`#rules-<league>`, the anchor standings footnotes link; src/site/features/about/LeagueRules.tsx).
 */
export function StandingsSection({ standings }: { standings: AboutStandings }) {
  const { siteOrdered, anyTableless, ruleLeagues, tabled, titleOnly, tableOrdered, perLeague } = standings;
  // Every league of this build orders its table on its league record (basketball): no points to describe.
  const byRecord = perLeague.length > 0 && perLeague.every(({ config }) => ordersByRecord(config.rules));
  return (
    <section id="standings" className="sx-section">
      <SectionHeader kicker={byRecord ? 'Standings & tiebreaks' : 'Standings, points & tiebreaks'} />
      <div className="sx-prose">
        <p>
          {/* The qualifiers appear only when they are needed, so a NorCal-only site reads as before:
              a league that publishes no rules is ordered by this site's stated rules, and a division
              MaxPreps has no table for (the San Diego Section's Valley) has nothing to compare. */}
          Each league&rsquo;s standings are computed from individual game results by that
          league&rsquo;s own rules
          {siteOrdered.length > 0 ? ' where it publishes them (otherwise by this site’s stated rules below)' : ''},
          then compared field by field against MaxPreps&rsquo; own published table
          {anyTableless ? ' wherever MaxPreps publishes one' : ''} (see{' '}
          <a href="#cross-check">
            the cross-check log
          </a>
          {`). A team with no reported results is not shown with a made-up ${EMPTY_RECORD} record.`}{' '}
          {byRecord ? (
            <>
              {tabled.length === 1 ? `${tabled[0].shortName} orders its tables` : 'Every league orders its tables'} on
              the league record, the share of league games won, so a team that has played fewer games is not
              behind for it; teams level on that record are separated by the league&rsquo;s own tiebreaks below.
            </>
          ) : (
            <>
          {/* DESIGN-socal §2.1.7: the Southern California leagues publish no points rule, so the
              sentence names the leagues that do award points, then says this site applies the same
              3-1-0 to the rest (never that their rules require it). */}
          {siteOrdered.length > 0
            ? listWords(ruleLeagues.map((l) => l.shortName))
            : tabled.length === 1
              ? tabled[0].shortName
              : `All ${numberWord(tabled.length)} leagues`}{' '}
          {tabled.length === 1 && siteOrdered.length === 0 ? 'awards' : 'award'} 3 points for a win and 1 for a tie
          {titleOnly.length === 0 ? (
            ' and order their tables by points'
          ) : (
            <>
              ; {listWords(tableOrdered.map((l) => l.shortName))} order their tables by points, and{' '}
              {listWords(titleOnly.map((l) => l.shortName))} {titleOnly.length === 1 ? 'uses' : 'use'} them
              only to decide {titleOnly.length === 1 ? 'its title and publishes' : 'their titles and publish'}{' '}
              no standings, so this site orders {titleOnly.length === 1 ? 'that table' : 'those tables'} by
              the same points
            </>
          )}
          {siteOrdered.length > 0
            ? `; ${listWords(siteOrdered.map(leagueRef))} publish no points rule, so this site applies the same 3-1-0`
            : null}
          ; they differ in which games count and how ties are broken.
            </>
          )}
        </p>
      </div>
      {perLeague.map(({ summary, config }) => (
        <section
          key={summary.id}
          id={`rules-${summary.id}`}
          data-region-scope={summary.region}
          className="mt-8"
          aria-labelledby={`rules-${summary.id}-heading`}
        >
          {/* A league inside the section is a group: headed by a strip, its parts by h4s. */}
          <SectionHeader
            strip
            id={`rules-${summary.id}-heading`}
            kicker={leagueHeading(summary.id)}
            className="mb-3 max-w-[47rem]"
          />
          <LeagueRules league={config} />
        </section>
      ))}
    </section>
  );
}

export default StandingsSection;
