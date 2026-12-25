import type { Metadata } from 'next';
import Link from 'next/link';
import { notFound } from 'next/navigation';

import { SPORT } from '../../../../catalog/sports/current';
import {
  HAS_CLUB_CALENDAR,
  HAS_CLUB_LEAGUE,
  HAS_NATIONAL_CLUBS,
  HAS_RECRUITING,
} from '../../../../catalog/sports/features';
import { getRosters } from '../../../../store/players/rosters';
import PageHeader from '../../../layout/PageHeader';
import { OG_BASE, ROOT_OG_IMAGE } from '../../../metadata/site';
import ScopeBar from '../../../prefs/ScopeBar';
import { CLUB_LIST_TITLE } from '../../../shared/clubs/club-list-title';
import { trackedRostersWords } from '../../../shared/clubs/tie-words';
import SectionHeader from '../../../ui/SectionHeader';
import { plural } from '../../../../core/words';
import { clubIndexLeagueLines, leagueClubsNote } from '../../club-season/club-league-view';
import { CLUB_FIND_TEAM_PATH } from '../../../shared/clubs/club-season-paths';
import RecruitingFoot from '../../recruiting/RecruitingFoot';
import RecruitingTabs from '../../recruiting/RecruitingTabs';
import RankingsLink from '../../tournaments/RankingsLink';
import TournamentTabs from '../../tournaments/TournamentTabs';
import ClubLists from '../../tournaments/clubs/ClubLists';
import ClubList from '../ClubList';
import { buildClubsIndexView } from '../clubs-index-view';

/** It takes the root OG card: there is no clubs card (DESIGN §17.6). */
export function clubsMetadata(): Metadata {
  const players = `players on the ${trackedRostersWords(getRosters().teams.length)} here play for, or played for, with a public source for every tie`;
  return {
    title: CLUB_LIST_TITLE,
    description: HAS_NATIONAL_CLUBS
      ? `California’s youth ${SPORT.noun} clubs by area: how many tournaments each has played, and which ${players}. Unofficial and incomplete.`
      : `The youth ${SPORT.noun} clubs that ${players}. Unofficial and incomplete.`,
    alternates: { canonical: '/clubs' },
    // og:title never carries the site-name suffix (OG_BASE).
    openGraph: { ...OG_BASE, ...ROOT_OG_IMAGE, title: CLUB_LIST_TITLE, url: '/clubs' },
  };
}

/**
 * /clubs — "Which clubs do players here play for?" (DESIGN §17.1, DATA-SOURCES §1.1j2): the clubs of the build's
 * clubs.json and, for each, how many players on the tracked rosters a public page ties to it, current and earlier
 * stated apart, and from which schools. A 404 in the VAL's middle school build.
 *
 * Heading outline: the h1, then one h2 per region that has a club (src/domain/clubs/clubs-schema.ts CLUB_REGIONS).
 * Within a region, the clubs with the most tied players come first (DESIGN §17.5), and the clubs with none are one line
 * of names (../ClubList.tsx). How players are matched is said once, on /about (`/about#clubs-matched`), which the last
 * line links.
 *
 * Regions (DESIGN §24.12): each region's section carries its half of the site's `data-region-scope`
 * (CLUB_REGION_SITE_REGION), so a reader sees the clubs of their own half; `elsewhere` shows under both, and without
 * JavaScript every section renders, NorCal's first. Under the tabs, the region switch (`ScopeBar` with no league row
 * and no stamp, as on /leaders) and a link to /club-calendar (DESIGN §34).
 *
 * In field hockey's build (DESIGN §75.3) it is "California clubs", one of the two lists of clubs, under the tournaments'
 * tab row with a switch to the other states' (/national-clubs); each club has how many tournaments it has played, and the
 * recruiting pages are links at the foot.
 *
 * In volleyball's build (DESIGN §17.7) each club gains its teams in the NCVA league, and one line per event after the
 * regions counts the league's clubs with no record here, which are not listed.
 *
 * It is in the More sheet and the footer in field hockey's build and in no nav in the others; /teams, every team page's
 * roster and /about link it.
 */
export function ClubsPage() {
  if (!HAS_RECRUITING) notFound();
  const view = buildClubsIndexView();
  // Volleyball's build: each club's teams in the NCVA league, and one line per event counting the clubs with no record
  // (src/site/features/club-season/club-league-view.ts; [] and nothing added in every other build).
  const notes = leagueClubsNote();
  const foot = <RecruitingFoot current="clubs" about="/about#clubs-matched" label="How players are matched" />;
  const withLeague = (clubs: typeof view.regions[number]['clubs']) =>
    notes.length === 0 ? clubs : clubs.map((c) => ({ ...c, league: clubIndexLeagueLines(c.slug) }));

  return (
    <div className="pb-section-lg">
      <PageHeader title={CLUB_LIST_TITLE} meta={HAS_NATIONAL_CLUBS ? <span>{plural(view.clubCount, 'club')}</span> : undefined}>
        {HAS_NATIONAL_CLUBS ? <TournamentTabs current="clubs" /> : <RecruitingTabs current="clubs" />}
      </PageHeader>
      {/* The region switch, as on /leaders: each club region below is one half's. */}
      {HAS_NATIONAL_CLUBS ? <ClubLists current="california" /> : view.clubCount > 0 ? <ScopeBar /> : null}
      <RankingsLink />
      {HAS_CLUB_LEAGUE ? (
        // Volleyball's (DESIGN §46.5): the way to a team, then a jump to each area, since the list is thirteen phone
        // screens long. A branch of its own, so every other build's page carries nothing of it.
        <>
          <ul className="sx-linkrow">
            <li>
              <Link href={CLUB_FIND_TEAM_PATH} prefetch={false} className="sx-action whitespace-normal">
                Find a club team
              </Link>
            </li>
            <li>
              <Link href="/club-calendar" prefetch={false} className="sx-action whitespace-normal">
                Club calendar: when and where NorCal club teams play
              </Link>
            </li>
          </ul>
          <nav aria-label="Clubs by area" className="sx-print-hide">
            <ul className="sx-linkrow">
              {view.regions.map((region) => (
                <li key={region.id} data-region-scope={region.siteRegion ?? undefined}>
                  <a href={`#${region.id}`} className="sx-action whitespace-normal">
                    {region.heading}
                  </a>
                </li>
              ))}
            </ul>
          </nav>
        </>
      ) : HAS_CLUB_CALENDAR && !HAS_NATIONAL_CLUBS ? (
        <ul className="sx-linkrow">
          <li>
            <Link href="/club-calendar" prefetch={false} className="sx-action whitespace-normal">
              Club calendar: when and where NorCal club teams play
            </Link>
          </li>
        </ul>
      ) : null}

      {/* A build whose clubs file holds no club yet (src/core/schema-primitives.ts isResearched): one plain line, as
          /commits has. */}
      {view.clubCount === 0 ? <p className="sx-empty mt-4">No club is listed yet.</p> : null}

      {view.regions.map((region, i) => (
        <section
          key={region.id}
          aria-labelledby={region.id}
          data-region-scope={region.siteRegion ?? undefined}
          data-first={view.regions.findIndex((r) => r.siteRegion === region.siteRegion) === i ? '' : undefined}
          className="sx-section"
        >
          <SectionHeader id={region.id} kicker={region.heading} meta={region.meta} />
          <ClubList clubs={withLeague(region.clubs)} />
        </section>
      ))}

      {/* The league's notes go in one fragment with the last link row, so a build with none carries nothing of them:
          an empty list is a child of its own in the RSC payload. */}
      {notes.length > 0 ? (
        <>
          {notes.map((note) => (
            <p key={note} className="sx-note max-w-prose">
              {note}
            </p>
          ))}
          {foot}
        </>
      ) : (
        foot
      )}
    </div>
  );
}
