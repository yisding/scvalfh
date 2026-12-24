import type { Metadata } from 'next';
import Link from 'next/link';

import { SPORT_AUDIENCE } from '../../../../catalog/sports/current';
import { HAS_CLUB_LEAGUE, HAS_NATIONAL_CLUBS, HAS_RECRUITING } from '../../../../catalog/sports/features';
import { recordString } from '../../../../domain/games/record-words';
import { getCounts, getFetchedAt } from '../../../../store/season/snapshot';
import { getTeamSearchIndex } from '../../../../store/season/teams';
import { BUILD_INSTANT } from '../../../layout/build-instant';
import LastUpdated from '../../../layout/LastUpdated';
import PageHeader from '../../../layout/PageHeader';
import { OG_BASE, ROOT_OG_IMAGE, leaguesBySectionWords } from '../../../metadata/site';
import { leagueChips, leagueHrefs } from '../../../prefs/league-chips';
import ScopeBar from '../../../prefs/ScopeBar';
import TeamFinder from '../../../shared/search/TeamFinder';
import SectionHeader from '../../../ui/SectionHeader';
import TeamMonogram from '../../../ui/TeamMonogram';
import YourTeamStar from '../../../ui/YourTeamStar';
import { CLUB_LIST_TITLE } from '../../../shared/clubs/club-list-title';
import { CLUB_FIND_TEAM_PATH } from '../../../shared/clubs/club-season-paths';
import { buildTeamsByRegion, type TeamsLeagueGroup } from '../teams-index-view';

/** The page's title, and its og:title too: og:title never carries the site-name suffix (OG_BASE). */
const PAGE_TITLE = 'Teams';

export function teamsMetadata(): Metadata {
  return {
    title: PAGE_TITLE,
    description: `All ${getCounts().teams} ${SPORT_AUDIENCE} teams in ${leaguesBySectionWords('name')}, by league and division. Find your school.`,
    alternates: { canonical: '/teams' },
    openGraph: { ...OG_BASE, ...ROOT_OG_IMAGE, title: PAGE_TITLE, url: '/teams' },
  };
}

/** A team with no results is listed with no record beside it, never 0-0-0. */
function TeamItem({ team, standing }: TeamsLeagueGroup['divisions'][number]['rows'][number]) {
  return (
    <li
      data-team-slug={team.slug}
      data-team-tile={team.slug}
      className="relative flex min-h-11 items-center gap-2.5 border-b border-hairline px-2 py-1.5 hover:bg-surface-2"
    >
      <TeamMonogram team={team} size={24} />
      <span className="min-w-0 flex-1">
        <Link href={`/teams/${team.slug}`} prefetch={false} className="sx-rowlink text-body font-medium">
          {team.name}
        </Link>
        <YourTeamStar />
      </span>{' '}
      {standing.hasReportedResults ? (
        <span className="sx-num shrink-0 text-body text-ink-2">
          <span className="sr-only">League record </span>
          {recordString(standing.computed)}
        </span>
      ) : null}
    </li>
  );
}

/**
 * One league: an h2 (`id=<league>`), its team count beside it, and each division under an h3 strip (none for a
 * single-division league). The division wrapper carries the division's id unless that is the league's (PCAL, EAL), so
 * every anchor resolves and every id is unique.
 */
function LeagueGroup({ group, first }: { group: TeamsLeagueGroup; first: boolean }) {
  return (
    <section aria-labelledby={group.league.id} data-team-group="" className="sx-section" data-first={first ? '' : undefined}>
      <SectionHeader
        id={group.league.id}
        kicker={group.title.split(' — ')[0]}
        meta={[group.title.split(' — ')[1], group.meta].filter(Boolean).join(', ')}
        action={{ href: group.standingsHref, label: group.standingsLabel }}
      />
      {/* Only where a league's schools are not all in the section it plays in (EAL). */}
      {group.membershipNote ? <p className="sx-note mt-0 mb-3">{group.membershipNote}</p> : null}
      {group.divisions.map((division) => (
        <div
          key={division.division}
          id={division.anchorId ?? undefined}
          data-team-group=""
          className={division.heading ? 'sx-target mt-4 first-of-type:mt-0' : 'sx-target'}
        >
          {division.heading ? <h3 className="sx-strip">{division.heading}</h3> : null}
          <ul className="sx-auto m-0 list-none grid-cols-[repeat(auto-fill,minmax(min(100%,15rem),1fr))] p-0">
            {division.rows.map(({ team, standing }) => (
              <TeamItem key={team.slug} team={team} standing={standing} />
            ))}
          </ul>
        </div>
      ))}
    </section>
  );
}

/**
 * /teams — "Find my school" (DESIGN §33). The directory: every team, by league and division, as a name list. Standings
 * live on /standings; each league's heading links its own.
 *
 * **Every team**: league membership is the registry's list from each league's official schedule, not the feed's rows,
 * and dropping a school because a source has no data for it is the single worst bug this site could ship (DESIGN
 * §12.1).
 *
 * The finder comes first under the title: this is also where the header's team search lands (`?q=`). With JavaScript it
 * toggles `hidden` on the server-rendered items (`[data-team-tile]`) and on any `[data-team-group]` wrapper left with
 * no visible team, and hides the league row while a query is typed. Without JavaScript the finder is not painted
 * (`sx-js-only`) and the list IS the page; the league row's `#<league>` anchors work either way.
 *
 * Regions (DESIGN §24.3): one `<div id="norcal|socal" data-region-scope>` per region inside `#team-list`, and the
 * scope stylesheet shows the reader's region; the finder stays outside them and searches every team, and while it is
 * searching both regions' lists show. The last section sits outside `#team-list`, so the finder never hides it.
 */
export function TeamsPage() {
  const regions = buildTeamsByRegion();

  return (
    <div className="pb-section-lg" data-teams-page="">
      {HAS_CLUB_LEAGUE ? (
        // Volleyball's (DESIGN §46.1): this page and the header's search hold the high school teams; a reader after a
        // club team is one link from its finder. A branch of its own, so the other builds' tree is what it was.
        <PageHeader title="Teams" meta="High school teams">
          <ul className="sx-linkrow">
            <li>
              <Link href={CLUB_FIND_TEAM_PATH} prefetch={false} className="sx-action whitespace-normal">
                Looking for a club team? Find a club team
              </Link>
            </li>
          </ul>
        </PageHeader>
      ) : (
        <PageHeader title="Teams" />
      )}

      {/* Client-rendered on the server too, so its field is in the first paint whenever JS runs
          (`html[data-js]` is stamped before paint); without JS it is not painted. */}
      <TeamFinder
        index={getTeamSearchIndex()}
        mode="filter"
        listId="team-list"
        hideWhileSearchingId="team-league-switcher"
        clubSearch={HAS_NATIONAL_CLUBS ? '/national-clubs' : undefined}
        className="max-w-[34rem]"
      />

      <div id="team-league-switcher" className="mt-3">
        <ScopeBar
          league={{ mode: 'anchor', label: 'Leagues', leagues: leagueChips(), hrefs: leagueHrefs(null) }}
          stamp={<LastUpdated at={getFetchedAt()} now={BUILD_INSTANT} variant="time" />}
        />
      </div>

      <div id="team-list">
        {regions.map((region) => {
          const groups = region.sections.flatMap((section) => section.leagues);
          return (
            <div key={region.id} id={region.id} data-region-scope={region.id}>
              {groups.map((group, index) => (
                <LeagueGroup key={group.league.id} group={group} first={index === 0} />
              ))}
            </div>
          );
        })}
      </div>

      {HAS_RECRUITING ? (
        <section className="sx-section" aria-labelledby="teams-more">
          <h2 id="teams-more">More</h2>
          <ul className="sx-linkrow">
            <li>
              <Link href="/commits" prefetch={false} className="sx-action">
                College commitments
              </Link>
            </li>
            <li>
              <Link href="/clubs" prefetch={false} className="sx-action">
                {CLUB_LIST_TITLE}
              </Link>
            </li>
            <li>
              <Link href="/recruiting" prefetch={false} className="sx-action">
                Recruiting by school
              </Link>
            </li>
          </ul>
        </section>
      ) : null}
    </div>
  );
}
