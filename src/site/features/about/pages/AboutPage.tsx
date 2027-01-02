import type { Metadata } from 'next';

import { READS_SBLIVE } from '../../../../catalog/leagues/leagues';
import { HAS_MAXPREPS, SPORT_AUDIENCE } from '../../../../catalog/sports/current';
import PageHeader from '../../../layout/PageHeader';
import { DATA_CORRECTIONS_URL, OG_BASE, ROOT_OG_IMAGE } from '../../../metadata/site';
import ScopeBar from '../../../prefs/ScopeBar';
import ExternalLink from '../../../ui/ExternalLink';
import { buildAboutView } from '../about-view';
import AboutJumpList from '../AboutJumpList';
import LeagueSiteAbout from '../LeagueSiteAbout';
import BackfillsSection from '../sections/BackfillsSection';
import ClubRankingsSection from '../sections/ClubRankingsSection';
import CollegeRankingsSection from '../sections/CollegeRankingsSection';
import ContactSection from '../sections/ContactSection';
import ConventionsSection from '../sections/ConventionsSection';
import CrossCheckSection from '../sections/CrossCheckSection';
import DroppedSection from '../sections/DroppedSection';
import FreshnessSection from '../sections/FreshnessSection';
import HealthSection from '../sections/HealthSection';
import JvSection from '../sections/JvSection';
import NotAffiliatedSection from '../sections/NotAffiliatedSection';
import PostseasonSection from '../sections/PostseasonSection';
import PrivacySection from '../sections/PrivacySection';
import RatingsSection from '../sections/RatingsSection';
import RecruitingSection from '../sections/RecruitingSection';
import SourcesSection from '../sections/SourcesSection';
import StandingsSection from '../sections/StandingsSection';

/** The page's title, and its og:title too: og:title never carries the site-name suffix (OG_BASE). */
const PAGE_TITLE = 'About & sources';

export function aboutMetadata(): Metadata {
  return {
    title: PAGE_TITLE,
    description: 'How each league’s standings are computed, where the data comes from, and every disagreement with the sources.',
    alternates: { canonical: '/about' },
    openGraph: { ...OG_BASE, ...ROOT_OG_IMAGE, title: PAGE_TITLE, url: '/about' },
  };
}

/**
 * `/about` (DESIGN §3.10): where the data comes from for every league, how each league's standings are
 * computed, each league's data health, every si.com backfill (on a build that reads it), every contest dropped on purpose, the published
 * cross-checks, the update cadence, privacy and the not-affiliated disclaimer.
 *
 * It is the one home of method text (DESIGN §33): the other pages link its anchors and say none of it themselves. The
 * anchors are stable: `#standings`, `#rules-<league>` (the standings footnotes'), `#ratings`, `#club-rankings` and
 * `#college-rankings` (field hockey), `#playoffs`, `#updates`, `#corrections`, `#sources`, `#jv`, and `#recruiting` with its
 * `#clubs-coverage`, `#clubs-matched`, `#commits-coverage` and `#commits-matched`.
 *
 * The page is a composition: ../about-view.ts reads the data once and works out the sentences more than one section
 * shares; each `<section>` is a server component under ../sections/, in page order, taking its slice of the view.
 *
 * Layout (DESIGN §33): the title with the long Updated line under it (the one page that shows it there), a
 * three-sentence summary, then, from 1024, the sections beside a rail that holds the section index; below 1024 the
 * index is a row of links between the summary and the first section. One index in the DOM, placed by the grid. Under
 * the title, the region switch (`ScopeBar` with no league row and no stamp, as on /leaders): each league's source,
 * rules, health and cross-check block carries its region's `data-region-scope`.
 */
export function AboutPage() {
  // A build read from a league's own site (the VAL) has an About of its own: nothing here is MaxPreps' or a section's.
  if (!HAS_MAXPREPS) return <LeagueSiteAbout />;
  const view = buildAboutView();
  const { teams, leagueWords } = view.lede;

  return (
    <div className="pb-section-lg">
      <PageHeader title="About" stamp />
      {/* The region switch, as on /leaders: each league's blocks below are one region's. */}
      <ScopeBar />

      {/* What it is, where the scores come from, how to report a mistake. */}
      <p className="mt-4 mb-0 max-w-prose text-body text-ink">
        This is an unofficial, fan-built scoreboard for the {teams} {SPORT_AUDIENCE} teams in {leagueWords}. Scores,
        schedules and rosters come from MaxPreps, checked against {READS_SBLIVE ? 'si.com, ' : ''}cifsshome.org and each league&rsquo;s own
        documents, and every disagreement between them is published below. To report a mistake, post it in the{' '}
        <ExternalLink href={DATA_CORRECTIONS_URL}>Data errors thread on our forum</ExternalLink>.
      </p>

      {/* Main + rail from 1024 (one column below it: the 400px main column `.sx-cols` gives at 768 is
          too narrow for the source rows). DOM order is the phone's: the index, then the sections. */}
      <div className="sx-cols max-lg:block">
        <AboutJumpList items={view.jumpList} className="mt-4 lg:col-start-2 lg:row-start-1 lg:mt-5" />

        <div className="min-w-0 lg:col-start-1 lg:row-start-1">
          <SourcesSection sources={view.sources} />
          <StandingsSection standings={view.standings} />
          <RatingsSection />
          <ClubRankingsSection />
          <CollegeRankingsSection />
          <HealthSection leagues={view.health} />
          <ConventionsSection shootoutSections={view.shootoutSections} />
          <CrossCheckSection crossCheck={view.crossCheck} />
          {READS_SBLIVE ? <BackfillsSection backfilled={view.backfilled} shootoutSections={view.shootoutSections} /> : null}
          <JvSection jv={view.jv} />
          <DroppedSection dropped={view.dropped} />
          <FreshnessSection freshness={view.freshness} />
          <PostseasonSection postseason={view.postseason} />
          <RecruitingSection commitCount={view.sources.commitCount} />
          <PrivacySection />
          <ContactSection noDocument={view.noDocument} />
          <NotAffiliatedSection disclaimer={view.disclaimer} noDocument={view.noDocument} />
        </div>
      </div>
    </div>
  );
}
