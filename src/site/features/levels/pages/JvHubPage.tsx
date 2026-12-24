import type { Metadata } from 'next';
import Link from 'next/link';

import { LEAGUES, LEAGUES_PROPER, regionOf } from '../../../../catalog/leagues/leagues';
import { GENDER_NAME, HAS_MAXPREPS, SPORT } from '../../../../catalog/sports/current';
import { listWords } from '../../../../core/words';
import { hasFreshmanLevel } from '../../../../store/levels/freshman';
import { getFetchedAt } from '../../../../store/season/snapshot';
import { BUILD_INSTANT } from '../../../layout/build-instant';
import LastUpdated from '../../../layout/LastUpdated';
import PageHeader from '../../../layout/PageHeader';
import { OG_BASE, ROOT_OG_IMAGE } from '../../../metadata/site';
import { leagueChips, leagueHrefs } from '../../../prefs/league-chips';
import ScopeBar from '../../../prefs/ScopeBar';
import SectionHeader from '../../../ui/SectionHeader';
import { FRESHMAN_LEVEL, MAIN_LEVEL, SECOND_LEVEL } from '../../../words/level-words';
import { JV } from '../jv';
import { buildJvTablesView } from '../jv-standings-view';
import { buildLeagueJvHubView, buildLeagueJvTeams } from '../jv-view';
import JvStandings from '../JvStandings';
import { LevelFootnote } from '../LevelFootnote';
import { LevelCalendarLink, LevelHubGames, LevelTeamIndex } from '../LevelHubParts';

/**
 * /jv — "Where does our JV stand, how did it do, and when does it play?" The JV hub: every league's JV tables,
 * computed (src/domain/levels/jv-standings.ts) and unofficial, one section per league (`#scval`, …), one block per
 * division (`#de-anza`, …); under them the league's latest JV results and next JV games, a link to its whole JV season
 * (`/jv/<league>`), and every school's JV team. Each league's section carries its region's `data-region-scope`
 * (DESIGN-socal §2.4), so the reader's region shows; a deep link into the other region opens it
 * (src/site/prefs/league-scope-css.ts).
 *
 * Its own page rather than a section of `/standings/<league>`: those pages carry the varsity tables at their weight
 * budget, and the JV tables are a different kind of claim (no league publishes one in season; a JV league game is
 * identified by its varsity counterpart; a table appears only once enough of its games have a score), which /about#jv
 * states once. Each league standings page links here (`/jv#<league>`), and a team page's JV header links its division
 * (`/jv#<division>`).
 *
 * The LA independents (DESIGN §24.10) get a JV section like a league's: a JV game between two of them whose varsity
 * counterpart counts for the group's table is a JV league game here.
 */
export function JvHubPage() {
  return (
    <div className="pb-section-lg">
      <PageHeader title={SECOND_LEVEL.short} />
      {/* The league row: anchors to each league's section, the region switch and the short stamp. Each league's
          section is region-scoped (DESIGN-socal §2.4). */}
      <ScopeBar
        league={{ mode: 'anchor', label: 'Leagues', leagues: leagueChips(), hrefs: leagueHrefs(null) }}
        stamp={<LastUpdated at={getFetchedAt()} now={BUILD_INSTANT} variant="time" />}
      />
      {/* The freshman level's hub (girls soccer and boys basketball): linked from here, not from the top navigation. */}
      {hasFreshmanLevel() ? (
        <ul className="sx-linkrow">
          <li>
            <Link href="/freshman" prefetch={false} className="sx-action">
              {FRESHMAN_LEVEL.longTitle} games
            </Link>
          </li>
        </ul>
      ) : null}
      {LEAGUES.map((league, index) => (
        <section
          key={league.id}
          id={league.id}
          data-region-scope={regionOf(league.id)}
          aria-labelledby={`${league.id}-heading`}
          className="sx-section"
          // The first league of each region is the first block the reader sees: the other region's is hidden.
          data-first={index === 0 || regionOf(LEAGUES[index - 1].id) !== regionOf(league.id) ? '' : undefined}
        >
          <SectionHeader
            id={`${league.id}-heading`}
            kicker={league.shortName}
            action={{ href: `/standings/${league.id}`, label: `${MAIN_LEVEL.short} standings` }}
          />
          <JvStandings views={buildJvTablesView(league.id)} multi={league.divisions.length > 1} />
          <LeagueGames league={league} />
          <LevelTeamIndex level={JV} teams={buildLeagueJvTeams(league.id)} id={`${league.id}-jv-teams`} leagueShort={league.shortName} />
        </section>
      ))}
    </div>
  );
}

/** A league's latest JV results and next JV games; nothing for a league with no listed JV game. */
function LeagueGames({ league }: { league: (typeof LEAGUES)[number] }) {
  const view = buildLeagueJvHubView(league.id);
  if (view.games === 0) return null;
  return (
    <div className="mt-5">
      <LevelHubGames level={JV} view={view} idPrefix={`${league.id}-jv`} />
      {view.latest.length > 0 || view.next.length > 0 ? <LevelFootnote level={JV} marks={view} /> : null}
      <LevelCalendarLink level={JV} view={view} leagueShort={league.shortName} />
    </div>
  );
}

const SHORT_NAMES = listWords(LEAGUES_PROPER.map((l) => l.shortName));
const PAGE_TITLE = `${SECOND_LEVEL.short} standings and scores`;

export const jvHubMetadata: Metadata = {
  title: PAGE_TITLE,
  description: `${GENDER_NAME} ${SECOND_LEVEL.long} ${SPORT.noun} for ${SHORT_NAMES}: unofficial ${SECOND_LEVEL.short} standings computed from ${HAS_MAXPREPS ? 'MaxPreps’' : 'the league’s own'} ${SECOND_LEVEL.short} results, the latest ${SECOND_LEVEL.short} scores, the next ${SECOND_LEVEL.short} games and every school’s ${SECOND_LEVEL.short} team.`,
  alternates: { canonical: '/jv' },
  openGraph: { ...OG_BASE, ...ROOT_OG_IMAGE, title: PAGE_TITLE, url: '/jv' },
};
