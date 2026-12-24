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
import { NATIONAL_CLUBS_PATH } from '../../../../domain/club-rating/national-club-teams';
import { getRosters } from '../../../../store/players/rosters';
import PageHeader from '../../../layout/PageHeader';
import { OG_BASE, ROOT_OG_IMAGE } from '../../../metadata/site';
import ScopeBar from '../../../prefs/ScopeBar';
import { trackedRostersWords } from '../../../shared/clubs/tie-words';
import SectionHeader from '../../../ui/SectionHeader';
import { clubIndexLeagueLines, leagueClubsNote } from '../../club-season/club-league-view';
import { CLUB_FIND_TEAM_PATH } from '../../../shared/clubs/club-season-paths';
import RecruitingTabs from '../../recruiting/RecruitingTabs';
import ClubList from '../ClubList';
import { buildClubsIndexView } from '../clubs-index-view';

/** The page's title, and its og:title too: og:title never carries the site-name suffix (OG_BASE). */
const PAGE_TITLE = 'Club teams';

/** It takes the root OG card: there is no clubs card (DESIGN §17.6). */
export function clubsMetadata(): Metadata {
  return {
    title: PAGE_TITLE,
    description: `The youth ${SPORT.noun} clubs that players on the ${trackedRostersWords(getRosters().teams.length)} here play for, or played for, with a public source for every tie. Unofficial and incomplete.`,
    alternates: { canonical: '/clubs' },
    openGraph: { ...OG_BASE, ...ROOT_OG_IMAGE, title: PAGE_TITLE, url: '/clubs' },
  };
}

/**
 * /clubs — "Which clubs do players here play for?" (DESIGN §17.1, SPEC §1.1j2): the clubs of the build's clubs.json and,
 * for each, how many players on the tracked rosters a public page ties to it, current and earlier stated apart, and
 * from which schools. A 404 in the VAL's middle school build.
 *
 * Heading outline: the h1, then one h2 per region that has a club (src/domain/clubs/clubs-schema.ts CLUB_REGIONS).
 * Within a region, the clubs with the most tied players come first (DESIGN §17.5), and the clubs with none are one line
 * of names (../ClubList.tsx). How players are matched is said once, on /about (`/about#clubs-matched`), which the last
 * line links.
 *
 * Regions (DESIGN §24.12): each region's section carries its half of the site's `data-region-scope`
 * (CLUB_REGION_SITE_REGION), so a reader sees the clubs of their own half; `elsewhere` shows under both, and without
 * JavaScript every section renders, NorCal's first. Under the tabs, the region switch (`ScopeBar` with no league row and
 * no stamp, as on /leaders) and a link to /club-calendar (DESIGN §34).
 *
 * In volleyball's build (DESIGN §17.7; docs/MULTI-SPORT.md, "One club page", item 6) each club gains its teams in the
 * NCVA league, and one line per event after the regions counts the league's clubs with no record here, which are not
 * listed.
 *
 * The page is not in the nav; /teams, every team page's roster and /about link it.
 */
export function ClubsPage() {
  if (!HAS_RECRUITING) notFound();
  const view = buildClubsIndexView();
  // Volleyball's build: each club's teams in the NCVA league, and one line per event counting the clubs with no record
  // (src/site/features/club-season/club-league-view.ts; [] and nothing added in every other build).
  const notes = leagueClubsNote();
  const matchedRow = (
    <ul className="sx-linkrow mt-6">
      <li>
        <Link href="/about#clubs-matched" prefetch={false} className="sx-action">
          How players are matched
        </Link>
      </li>
    </ul>
  );
  const withLeague = (clubs: typeof view.regions[number]['clubs']) =>
    notes.length === 0 ? clubs : clubs.map((c) => ({ ...c, league: clubIndexLeagueLines(c.slug) }));

  return (
    <div className="pb-section-lg">
      <PageHeader title="Club teams">
        <RecruitingTabs current="clubs" />
      </PageHeader>
      {/* The region switch, as on /leaders: each club region below is one half's. */}
      {view.clubCount > 0 ? <ScopeBar /> : null}
      {HAS_CLUB_LEAGUE ? (
        // Volleyball's (DESIGN §46.5): the way to a team, then a jump to each area, since the list is thirteen phone
        // screens long. A branch of its own, so every other build renders the very tree it always did.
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
      ) : HAS_CLUB_CALENDAR || HAS_NATIONAL_CLUBS ? (
        <ul className="sx-linkrow">
          {HAS_CLUB_CALENDAR ? (
            <li>
              <Link href="/club-calendar" prefetch={false} className="sx-action whitespace-normal">
                Club calendar: when and where NorCal club teams play
              </Link>
            </li>
          ) : null}
          {/* Field hockey's (DESIGN §59): every club at the national tournaments, from any state. */}
          {HAS_NATIONAL_CLUBS ? (
            <li>
              <Link href={NATIONAL_CLUBS_PATH} prefetch={false} className="sx-action whitespace-normal">
                National clubs: every club at the tournaments
              </Link>
            </li>
          ) : null}
        </ul>
      ) : null}

      {/* A build whose clubs file holds no club yet (src/core/schema-primitives.ts isResearched): one plain line, as /commits has. */}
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

      {/* The league's notes go in one fragment with the last link row, so a build with none renders the very tree it
          always did (an empty list is a child of its own in the RSC payload, and every other build's pages stay byte
          for byte what they were). */}
      {notes.length > 0 ? (
        <>
          {notes.map((note) => (
            <p key={note} className="sx-note max-w-prose">
              {note}
            </p>
          ))}
          {matchedRow}
        </>
      ) : (
        matchedRow
      )}
    </div>
  );
}
