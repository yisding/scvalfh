import Link from 'next/link';
import { notFound } from 'next/navigation';

import { getLeague, regionOf } from '../../../../catalog/leagues/leagues';
import { HAS_RECRUITING, LISTS_PLAYERS } from '../../../../catalog/sports/features';
import { plural } from '../../../../core/words';
import { getTeamSlugs } from '../../../../store/season/teams';
import JsonLd from '../../../metadata/JsonLd';
import { teamJsonLd } from '../../../metadata/structured-data';
import { CLUB_LIST_TITLE } from '../../../shared/clubs/club-list-title';
import LeagueHealthNote from '../../../ui/LeagueHealthNote';
import SectionHeader from '../../../ui/SectionHeader';
import { regionIdSuffix } from '../../../words/league-words';
import { FRESHMAN_LEVEL, SECOND_LEVEL } from '../../../words/level-words';
import TeamFreshmanGames from '../../levels/TeamFreshmanGames';
import TeamJvGames from '../../levels/TeamJvGames';
import TeamLevelRoster from '../../levels/TeamLevelRoster';
import { ladderLineAfter, ladderRow } from '../../standings/ladder-line';
import StandingsTable from '../../standings/standings-table/StandingsTable';
import { buildTeamPageParts, postseasonKicker, type TeamPageParts } from '../team-page-view';
import { buildTeamPageView, type TeamPageView } from '../team-view';
import TeamElo from '../TeamElo';
import TeamElsewhere from '../TeamElsewhere';
import TeamGameLog from '../TeamGameLog';
import TeamIdentity from '../TeamIdentity';
import TeamNextGame from '../TeamNextGame';
import TeamOfficialFixtures from '../TeamOfficialFixtures';
import TeamOtherSports from '../TeamOtherSports';
import TeamPlayerStats from '../TeamPlayerStats';
import TeamPlayoffLine from '../TeamPlayoffLine';
import TeamRoster from '../TeamRoster';
import TeamSchool from '../TeamSchool';
import TeamSplits from '../TeamSplits';
import TeamUnbeaten from '../TeamUnbeaten';

/**
 * The page's one tab row and its one sticky bar, on the page's own paper. Full-bleed on a phone, so rows scrolling
 * under it are covered edge to edge. Plain in-page anchors, no scroll-spy, so none is ever marked current.
 */
function TeamTabs() {
  return (
    <nav
      aria-label="Team sections"
      className="sx-chrome-top sx-print-hide sticky top-topbar z-10 -mx-gutter bg-bg px-gutter md:top-topbar-lg md:mx-0 md:px-0"
    >
      <ul className="sx-tabs">
        <li>
          <a href="#schedule" className="sx-tab">
            Schedule
          </a>
        </li>
        <li>
          <a href="#standings" className="sx-tab">
            Standings
          </a>
        </li>
        {/* A build that lists no players (the VAL) has no roster or stats section to jump to. */}
        {LISTS_PLAYERS ? (
          <>
            <li>
              <a href="#roster" className="sx-tab">
                Roster
              </a>
            </li>
            <li>
              <a href="#player-stats" className="sx-tab">
                Stats
              </a>
            </li>
          </>
        ) : null}
      </ul>
    </nav>
  );
}

/** Beside the main column from 768px, after it below. */
function TeamRail({ view, parts }: { view: TeamPageView; parts: TeamPageParts }) {
  const { team } = view;
  const { table } = parts;
  return (
    <aside className="sx-rail min-w-0" aria-label={`${team.name} standings and season`}>
      <section id="standings" className="sx-section sx-target" aria-labelledby="standings-heading">
        <h2 id="standings-heading">{view.divisionHeading ? `${view.divisionHeading} standings` : view.standingsLabel}</h2>
        <StandingsTable
          division={table.division}
          rows={table.rows}
          variant="mini"
          caption={table.caption}
          berthRuleAfter={ladderLineAfter(table.rows.map(ladderRow), table.ladderLine?.after) ?? undefined}
          self={team.slug}
        />
        <ul className="sx-linkrow">
          <li>
            <Link href={view.standingsHref} prefetch={false} className="sx-action">
              Full standings
            </Link>
          </li>
        </ul>
      </section>

      <section className="sx-section" aria-labelledby="form-heading">
        <h2 id="form-heading">Last 5 league games</h2>
        <TeamSplits view={view} />
      </section>

      <section id="postseason" className="sx-section sx-target" aria-labelledby="postseason-heading">
        <h2 id="postseason-heading">{postseasonKicker(view)}</h2>
        <TeamPlayoffLine view={view} />
      </section>

      <TeamUnbeaten view={view} />

      <TeamElo elo={view.elo} />

      <TeamSchool team={team} />

      <TeamOtherSports team={team} />

      <TeamElsewhere
        team={team}
        sblive={parts.sblive}
        history={parts.history}
        historySize={parts.historySize}
        historyScope={parts.historyScope}
        historyTied={parts.historyTied}
        officialSchedule={
          view.officialScheduleUrl ? { href: view.officialScheduleUrl, leagueShort: view.league.shortName } : null
        }
      />
    </aside>
  );
}

/** The one schedule, then the fixtures that exist only on the league's official schedule under their own strip. */
function TeamSchedule({ view, schedule }: { view: TeamPageView; schedule: TeamPageParts['schedule'] }) {
  const { team, officialFixtures } = view;
  return (
    <section id="schedule" className="sx-section sx-target" aria-labelledby="schedule-heading">
      <SectionHeader id="schedule-heading" kicker="Schedule" meta={schedule.length > 0 ? plural(schedule.length, 'game') : undefined} />
      <TeamGameLog games={schedule} perspective={team.slug} emptyHeading="No games listed" />
      {officialFixtures.length > 0 ? (
        <>
          <SectionHeader
            strip
            kicker={`On ${view.league.shortName}’s schedule only`}
            meta={plural(officialFixtures.length, 'game')}
            className="mt-4"
          />
          <TeamOfficialFixtures
            fixtures={officialFixtures}
            slug={team.slug}
            division={team.division}
            today={view.today}
          />
        </>
      ) : null}
    </section>
  );
}

/**
 * /teams/[slug] — "How is MY team doing?" (DESIGN §33). There is ONE source order at every width, so the DOM order
 * matches the visual order at every breakpoint:
 *
 *  - the header (`TeamIdentity`): logo, the name as the h1, the league and division, the record as figures, the pin
 *    state and the short Updated stamp; then the tab row, and the league's health note only while its data is behind;
 *  - main column: Next game, Schedule; the rail: the division's standings with this team's row bold, the last 5
 *    league games, the postseason picture, the opponents not beaten yet, the Elo rating, the school, its other sports,
 *    Elsewhere;
 *  - then one column again, full width: JV games, freshman games, player stats, roster, JV roster, freshman roster. The
 *    grid ends where the rail does, so the right third is never blank for thousands of pixels, and on a phone the rail
 *    comes before the long lists.
 *
 * A team with no results still gets this whole page: the header without figures, the schedule and every empty line
 * (DESIGN §8). `#player-stats` and `#roster` are on every team page in a build that lists players: each prints one
 * honest line when it has nothing. The postseason block's anchor is `#postseason` in every league, so an MCAL page
 * carries no CCS concept inside `<main>`.
 */
export function TeamPage({ slug }: { slug: string }) {
  const view = buildTeamPageView(slug);
  if (!view) notFound();

  const { team } = view;
  const parts = buildTeamPageParts(view);
  const { roster, jv, jvStanding, jvRoster, freshman, freshmanRoster, playerStats, rosterCount } = parts;

  return (
    <div className="pb-section-lg">
      <JsonLd data={teamJsonLd(team, getLeague(team.league))} />
      <TeamIdentity view={view} knownSlugs={getTeamSlugs()} />
      <TeamTabs />
      <LeagueHealthNote leagueId={team.league} className="mt-4" />

      <div className="sx-cols">
        <div className="min-w-0">
          <TeamNextGame card={view.nextCard} league={view.league} bracketHref={parts.bracketHref} />
          <TeamSchedule view={view} schedule={parts.schedule} />
        </div>
        <TeamRail view={view} parts={parts} />
      </div>

      {/* The JV list comes after the varsity schedule and before the players: it is the same
          school's other team, and none of its games feeds a varsity figure. */}
      {jv ? (
        <section id="jv" className="sx-section sx-target" aria-labelledby="jv-heading">
          <SectionHeader
            id="jv-heading"
            kicker={`${SECOND_LEVEL.short} games`}
            meta={jvStanding?.line ?? (jv.rows.length > 0 && jv.record ? jv.record : undefined)}
            action={jvStanding ? { href: jvStanding.href, label: `${SECOND_LEVEL.short} standings` } : undefined}
          />
          <TeamJvGames view={jv} />
        </section>
      ) : null}

      {/* The freshman games (girls soccer and boys basketball), after the JV's: the school's third team, apart from
          both. Only a school with a listed freshman game has the section. */}
      {freshman ? (
        <section id="freshman" className="sx-section sx-target" aria-labelledby="freshman-heading">
          <SectionHeader
            id="freshman-heading"
            kicker={`${FRESHMAN_LEVEL.longTitle} games`}
            meta={freshman.record ?? undefined}
            action={{ href: '/freshman', label: 'All freshman games' }}
          />
          <TeamFreshmanGames view={freshman} slug={team.slug} />
        </section>
      ) : null}

      {/* A build that lists no players (the VAL's middle schools) has no player stats or roster section. */}
      {playerStats && LISTS_PLAYERS ? (
        <section id="player-stats" className="sx-section sx-target" aria-labelledby="player-stats-heading">
          <SectionHeader
            id="player-stats-heading"
            kicker="Player stats"
            action={{ href: `/leaders#players${regionIdSuffix(regionOf(team.league))}`, label: 'Leaders' }}
          />
          <TeamPlayerStats view={playerStats} />
        </section>
      ) : null}

      {roster && LISTS_PLAYERS ? (
        <section id="roster" className="sx-section sx-target" aria-labelledby="roster-heading">
          <SectionHeader
            id="roster-heading"
            kicker="Roster"
            meta={rosterCount > 0 ? plural(rosterCount, 'player') : undefined}
            action={HAS_RECRUITING ? { href: '/clubs', label: CLUB_LIST_TITLE } : undefined}
          />
          <TeamRoster view={roster} />
        </section>
      ) : null}

      {/* The JV roster, last: only a school some source lists JV players for has the section. */}
      {jvRoster && LISTS_PLAYERS ? (
        <section id="jv-roster" className="sx-section sx-target" aria-labelledby="jv-roster-heading">
          <SectionHeader
            id="jv-roster-heading"
            kicker={`${SECOND_LEVEL.short} roster`}
            meta={jvRoster.rows.length > 0 ? plural(jvRoster.rows.length, 'player') : undefined}
          />
          {/* Shown in full, as the varsity roster above is: no disclosure to open. */}
          <TeamLevelRoster view={jvRoster} />
        </section>
      ) : null}

      {/* The freshman roster, after the JV's: only a school some source lists freshman players for has the section. */}
      {freshmanRoster && LISTS_PLAYERS ? (
        <section id="freshman-roster" className="sx-section sx-target" aria-labelledby="freshman-roster-heading">
          <SectionHeader
            id="freshman-roster-heading"
            kicker={`${FRESHMAN_LEVEL.short} roster`}
            meta={freshmanRoster.rows.length > 0 ? plural(freshmanRoster.rows.length, 'player') : undefined}
          />
          <TeamLevelRoster view={freshmanRoster} />
        </section>
      ) : null}
    </div>
  );
}
