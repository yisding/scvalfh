import type { Metadata } from 'next';
import Link from 'next/link';
import { notFound } from 'next/navigation';

import { LEAGUE_IDS, getLeague } from '../../../../catalog/leagues/leagues';
import { GENDER_NAME, SPORT } from '../../../../catalog/sports/current';
import type { LeagueId } from '../../../../model/ids';
import { getFreshmanFetchedAt, hasFreshmanLevel } from '../../../../store/levels/freshman';
import LastUpdated from '../../../layout/LastUpdated';
import PageHeader from '../../../layout/PageHeader';
import { OG_BASE, ROOT_OG_IMAGE } from '../../../metadata/site';
import EmptyState from '../../../ui/EmptyState';
import SectionHeader from '../../../ui/SectionHeader';
import { FRESHMAN_LEVEL, SECOND_LEVEL } from '../../../words/level-words';
import { FRESHMAN } from '../freshman';
import { buildLeagueFreshmanHubView, buildLeagueFreshmanTeams, freshmanLeagues } from '../freshman-view';
import { LevelFootnote } from '../LevelFootnote';
import { LevelCalendarLink, LevelHubGames, LevelTeamIndex } from '../LevelHubParts';

/**
 * /freshman — "When does our freshman team play, and how did it do?" The freshman hub (girls soccer and boys
 * basketball): what the level is and where its games come from (`#about`), then one section per league with a listed
 * freshman game (`#<league>`): its latest freshman results and next freshman games, a link to its whole freshman
 * season (`/freshman/<league>`), and its schools with freshman games, each linked to its team page's freshman section.
 *
 * No tables: the site keeps no freshman standings, so the hub is games and records only. For the
 * same reason it is linked from /jv and from every team page with freshman games, not from the top navigation. A build
 * without the level (field hockey, volleyball, the VAL) renders this route as a 404.
 */
export function FreshmanHubPage() {
  if (!hasFreshmanLevel()) notFound();
  const leagues = freshmanLeagues(LEAGUE_IDS);
  const fetchedAt = getFreshmanFetchedAt();
  return (
    <div className="pb-section-lg">
      <PageHeader title={FRESHMAN_LEVEL.longTitle} />
      <section id="about" aria-labelledby="about-heading" className="sx-section sx-target">
        <h2 id="about-heading" className="sr-only">
          About freshman games
        </h2>
        <p className="m-0 max-w-prose text-body text-ink">
          Many schools field a freshman team beside their varsity and {SECOND_LEVEL.short}. Its games come from the
          freshman schedules coaches enter on MaxPreps, with a score from a school’s own site where MaxPreps has none,
          and they are kept apart: no varsity or {SECOND_LEVEL.short}{' '}
          record, table or rating counts them, and the site keeps no freshman standings. A record here is the team’s
          over the freshman games listed.
        </p>
        <ul className="sx-linkrow">
          <li>
            <Link href="/jv" prefetch={false} className="sx-action">
              {SECOND_LEVEL.short} standings and scores
            </Link>
          </li>
        </ul>
        {fetchedAt ? (
          <p className="sx-note">
            {/* Its own time: the freshman games are read apart, and can be days older than the rest. */}
            <LastUpdated at={fetchedAt} variant="dateline" />
          </p>
        ) : null}
      </section>
      {leagues.length === 0 ? (
        <EmptyState heading="No freshman games are listed yet">
          No school’s freshman schedule is on MaxPreps for this season yet.
        </EmptyState>
      ) : (
        leagues.map((id) => <LeagueSection key={id} id={id} />)
      )}
    </div>
  );
}

function LeagueSection({ id }: { id: LeagueId }) {
  const league = getLeague(id);
  const view = buildLeagueFreshmanHubView(id);
  return (
    <section id={id} aria-labelledby={`${id}-heading`} className="sx-section sx-target">
      <SectionHeader id={`${id}-heading`} kicker={league.shortName} action={{ href: `/freshman/${id}`, label: 'Schedule' }} />
      <div className="mt-5">
        <LevelHubGames level={FRESHMAN} view={view} idPrefix={`${id}-freshman`} />
        {view.schoolSiteScores > 0 ? <LevelFootnote level={FRESHMAN} marks={view} /> : null}
        <LevelCalendarLink level={FRESHMAN} view={view} leagueShort={league.shortName} />
      </div>
      <LevelTeamIndex level={FRESHMAN} teams={buildLeagueFreshmanTeams(id)} id={`${id}-freshman-teams`} leagueShort={league.shortName} />
    </section>
  );
}

const PAGE_TITLE = `${FRESHMAN_LEVEL.longTitle} schedules and scores`;

export const freshmanHubMetadata: Metadata = {
  title: PAGE_TITLE,
  description: `${GENDER_NAME} ${FRESHMAN_LEVEL.long} ${SPORT.noun}: every school’s freshman games from MaxPreps’ freshman schedules, the latest scores and the next games. Unofficial; no freshman standings.`,
  alternates: { canonical: '/freshman' },
  openGraph: { ...OG_BASE, ...ROOT_OG_IMAGE, title: PAGE_TITLE, url: '/freshman' },
};
