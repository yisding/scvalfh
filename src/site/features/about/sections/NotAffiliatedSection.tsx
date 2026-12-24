import { CLUB_SEASON_BODIES } from '../../../metadata/site';
import { DisclaimerProse } from '../site-prose';
import SectionHeader from '../../../ui/SectionHeader';
import { listWords } from '../../../../core/words';
import type { AboutDisclaimer } from '../about-view';
import type { AboutNoDocument } from '../views/no-document';

/**
 * /about#not-affiliated: foundation's short disclaimer (`DisclaimerProse`, the footer's old line), then
 * every league and section by its full name, and what is the source of truth for anything that
 * matters competitively. A build that also follows a club season (volleyball's NCVA league, DESIGN §42.4) renders
 * `ClubNotAffiliated` instead: that season's bodies in full after Sports Illustrated (CLUB_SEASON_BODIES), the marks
 * belonging to schools and clubs (club names appear on its pages), and the NCVA's own results and standings as the
 * source of truth there. Every other build renders the JSX below, byte for byte the markup it always had
 * (tests/ui/club-scope-text).
 */
export function NotAffiliatedSection({ disclaimer, noDocument }: { disclaimer: AboutDisclaimer; noDocument: AboutNoDocument }) {
  if (CLUB_SEASON_BODIES.length > 0) return <ClubNotAffiliated disclaimer={disclaimer} noDocument={noDocument} />;
  const { tabled, sections } = disclaimer;
  const { norcal, socal } = noDocument;
  return (
    <section id="not-affiliated" className="sx-section">
      <SectionHeader kicker="Not affiliated" />
      <div className="sx-prose">
        <DisclaimerProse />
        <p>
          In full, that is {listWords(tabled.map((l) => `the ${l.name} (${l.shortName})`))}, the CIF{' '}
          {listWords(sections.map((s) => `${s.name} (${s.shortName})`))}, MaxPreps and Sports
          Illustrated; none of them endorses or operates this site. All team names, colors and marks belong
          to their respective schools. We cross-check the records here and publish every disagreement we
          find, but each
          league&rsquo;s own standings
          {norcal.leagues.length > 0 &&
            ` (or, for ${norcal.who}, which ${norcal.leagues.length === 1 ? 'publishes' : 'publish'} none, the scores ${norcal.leagues.length === 1 ? 'its' : 'their'} schools report for seeding under ${norcal.guidelines})`}{' '}
          are always the
          source of truth for anything that matters competitively, such as playoff seeding.
          {socal.leagues.length > 0 ? ` ${socal.competitive}` : null}
        </p>
      </div>
    </section>
  );
}

function ClubNotAffiliated({ disclaimer, noDocument }: { disclaimer: AboutDisclaimer; noDocument: AboutNoDocument }) {
  const { tabled, sections } = disclaimer;
  const { norcal, socal } = noDocument;
  return (
    <section id="not-affiliated" className="sx-section">
      <SectionHeader kicker="Not affiliated" />
      <div className="sx-prose">
        <DisclaimerProse />
        <p>
          In full, that is {listWords(tabled.map((l) => `the ${l.name} (${l.shortName})`))}, the CIF{' '}
          {listWords(sections.map((s) => `${s.name} (${s.shortName})`))},{' '}
          {listWords(['MaxPreps', 'Sports Illustrated', ...CLUB_SEASON_BODIES.map((b) => b.full)])}; none of them
          endorses or operates this site. All team names, colors and marks belong to their respective schools and
          clubs. We cross-check the records here and publish every disagreement we find, but each
          league&rsquo;s own standings
          {norcal.leagues.length > 0 &&
            ` (or, for ${norcal.who}, which ${norcal.leagues.length === 1 ? 'publishes' : 'publish'} none, the scores ${norcal.leagues.length === 1 ? 'its' : 'their'} schools report for seeding under ${norcal.guidelines})`}{' '}
          are always the source of truth for anything that matters competitively, such as playoff seeding.
          {socal.leagues.length > 0 ? ` ${socal.competitive}` : null}
          {' On the club season pages, the NCVA’s own results and standings are the source of truth for anything that matters competitively.'}
        </p>
      </div>
    </section>
  );
}

export default NotAffiliatedSection;
