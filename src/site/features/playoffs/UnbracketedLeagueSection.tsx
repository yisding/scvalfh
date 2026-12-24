import { SPORT } from '../../../catalog/sports/current';
import OutsideTournamentBracket from '../../shared/brackets/OutsideTournamentBracket';
import ExternalLink from '../../ui/ExternalLink';
import SectionHeader from '../../ui/SectionHeader';
import { spaced } from '../../ui/spaced';
import UnbracketedResults from './UnbracketedResults';
import type { UnbracketedLeague } from './unbracketed-view';

/**
 * One unbracketed league's section of /playoffs (`#eal`, the league row's target): its result, its games (as a bracket once
 * config holds the day's game schedule, else by day), the rule, its source and where to watch. Never a seed.
 *
 * The link words are held byte for byte by tests/site/routes/eal-views.test.ts: the EAL's rules document is the Northern
 * Section's Guidelines, which `SectionConfig.rulesSource.name` names with its years.
 */
export default function UnbracketedLeagueSection({ league }: { league: UnbracketedLeague }) {
  const { summary, ps, champion, bracket, results, showsResults } = league;
  return (
    <section id={summary.id} aria-labelledby={`${summary.id}-heading`} className="sx-section sx-target">
      <SectionHeader kicker={summary.shortName} id={`${summary.id}-heading`} meta={ps.name} />
      {champion ? <p className="m-0 mb-3 max-w-prose text-body text-ink">{champion}</p> : null}
      {bracket ? (
        <OutsideTournamentBracket view={bracket.view} name={ps.name} idPrefix={summary.id} basis={bracket.basis} source={bracket.source} />
      ) : showsResults ? (
        <UnbracketedResults view={results} idPrefix={summary.id} />
      ) : null}
      <p className="sx-note">{ps.note}</p>
      <p className="sx-note">
        {`${ps.citations.qualification}.`}{' '}
        <ExternalLink href={ps.sourceUrl}>{ps.sourceLabel ?? `${summary.section.name} Field Hockey Guidelines (PDF)`}</ExternalLink>
      </p>
      {/* How to watch: the listing's streams and the listing itself (config `streams`, `site.url`). */}
      {ps.streams.length > 0 || ps.site ? (
        <p className="sx-linkrow">
          {/* Spaced for the page's plain text (a search snippet); the flex row draws no space. */}
          {spaced([
            ...ps.streams.map((s) => (
              <ExternalLink key={s.href} href={s.href} className="sx-action">
                {`Stream: ${s.label}`}
              </ExternalLink>
            )),
            ps.site ? (
              <ExternalLink key="site" href={ps.site.url} className="sx-action">
                {`${summary.section.shortName === 'NS' ? 'CIFNS' : summary.section.shortName} ${SPORT.noun} on the NFHS Network`}
              </ExternalLink>
            ) : null,
          ])}
        </p>
      ) : null}
    </section>
  );
}
