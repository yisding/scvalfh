import type { Metadata } from 'next';
import { SECOND_LEVEL } from '../../../words/level-words';
import Link from 'next/link';
import { notFound } from 'next/navigation';

import { BUILD_INSTANT } from '../../../layout/build-instant';
import LastUpdated from '../../../layout/LastUpdated';
import PageHeader from '../../../layout/PageHeader';
import { leagueChips, leagueHrefs } from '../../../prefs/league-chips';
import { OG_BASE } from '../../../metadata/site';
import ScopeBar from '../../../prefs/ScopeBar';
import GameList from '../../../shared/game-list/GameList';
import DivisionStandings from '../DivisionStandings';
import DivisionTabs from '../DivisionTabs';
import { buildStandingsPageView } from '../standings-page-view';
import { leaderClause } from '../leader-lines';
import { orderedOnWords } from '../rule-words';
import ExternalLink from '../../../ui/ExternalLink';
import { getLeagueSummary, type LeagueSummary } from '../../../../store/season/leagues';
import { getToday } from '../../../../store/season/snapshot';
import { getUpcoming } from '../../../../store/season/games';
import { longDate, shortDate } from '../../../../core/dates';
import { plural } from '../../../../core/words';
import { hasHistory } from '../../../../store/history/history';
import { scoresDayHref } from '../../../../catalog/sports/home';
import { getLeague } from '../../../../catalog/leagues/leagues';
import { leagueSportWords, standingsLabel } from '../../../../catalog/leagues/league-names';
import { SPORT } from '../../../../catalog/sports/current';
import type { Game } from '../../../../model/game';
import { ARCHIVE_PATH, ARCHIVE_SEASON } from '../../../../catalog/sports/current-season';

/**
 * /standings/<league> — "Where do WE stand?" (DESIGN §15.2, §15.7, §33): one league's full standings. Every division
 * on ONE page with a `#<division>` anchor each, since the page's job is comparison and anchors work without JavaScript
 * (DESIGN §1.2). From 1024 a main column and a 21rem rail; below that the rail follows the tables.
 *
 * The rail is the league's next game day, omitted once it has no game left (the tables keep their own cap). A
 * multi-division league has a division bar on a phone, sticky under the 48px top bar, so the page sets
 * `--sx-sticky-top: 6rem` for the table heads there. Last, the caveats and the links (PageFoot).
 *
 * The LA independents (DESIGN §24.10) get the same page: their table counts their games against each other, and the
 * title names the group, since its short name is an adjective. Following this URL never writes the remembered league
 * (the league row is in link mode).
 */
export function leagueStandingsMetadata(league: string): Metadata {
  const summary = getLeagueSummary(league);
  if (!summary) return { title: 'League not found' };
  const { leaders, views } = buildStandingsPageView(league);
  const through = views
    .map((v) => v.throughDate)
    .filter((d): d is string => d !== null)
    .sort()
    .at(-1);
  // The <title> names the sport, the page's h1 (standingsLabel) does not need to: a search result
  // has only the title to say this is field hockey, and "SCVAL standings" alone could be any sport.
  const title = `${summary.shortName} ${SPORT.noun} standings`;
  // A 'site' league publishes no points rule (the Sunset, the San Diego leagues): the points are this site's.
  const site = getLeague(summary.id).rules.orderScope === 'site';
  const description = `${leagueSportWords(summary.id)} standings, ordered on ${orderedOnWords(getLeague(summary.id), site)}. ${leaderClause(leaders)}.${
    through ? ` League games through ${shortDate(through)}.` : ''
  } Computed from published results; unofficial.`;
  return {
    title,
    description,
    alternates: { canonical: `/standings/${summary.id}` },
    openGraph: { ...OG_BASE, title, description, url: `/standings/${summary.id}` },
  };
}

/** The rail lists at most this many games of the league's next game day. */
const RAIL_GAMES = 5;

/** The league's next game day: its date (the way to that day's scores), its first games and the way to the schedule. */
function NextGames({ date, games, league }: { date: string; games: readonly Game[]; league: LeagueSummary }) {
  return (
    <aside className="sx-rail" aria-labelledby="next-games">
      <section className="sx-section max-lg:mt-10">
        <h2 id="next-games">Next games</h2>
        <div className="sx-strip">
          <h3 className="m-0 text-lead text-ink">
            <Link
              href={scoresDayHref(date, getToday())}
              prefetch={false}
              // Today's address here means the snapshot's day, not the reader's
              // (src/site/features/schedule/day-behind.ts).
              data-keep-day=""
              // A 36px target with a mouse, 44px on touch (the strip grows with it).
              className="inline-flex min-h-9 items-center pointer-coarse:min-h-11"
            >
              {longDate(date)}
            </Link>
          </h3>
          <div className="sx-strip-end">
            <span>{plural(games.length, 'game')}</span>
          </div>
        </div>
        <GameList games={games.slice(0, RAIL_GAMES)} showChips />
        <ul className="sx-linkrow">
          <li>
            <Link href={`/schedule/${league.id}`} prefetch={false} className="sx-action">
              {league.shortName} schedule
            </Link>
          </li>
        </ul>
      </section>
    </aside>
  );
}

/**
 * The caveats a reader of the table needs, then one row of links: the method, the playoffs, JV, last season, the
 * league's own sites.
 */
function PageFoot({ caveats, playoffs, league }: { caveats: readonly string[]; playoffs: string | null; league: LeagueSummary }) {
  return (
    <div className="mt-10">
      {caveats.map((line) => (
        <p key={line} className="sx-note">
          {line}
        </p>
      ))}
      <ul className="sx-linkrow">
        <li>
          <Link href="/about#standings" prefetch={false} className="sx-action">
            How standings are calculated
          </Link>
        </li>
        {playoffs ? (
          <li>
            <Link href={playoffs} prefetch={false} className="sx-action">
              Playoffs
            </Link>
          </li>
        ) : null}
        <li>
          <Link href={`/jv#${league.id}`} prefetch={false} className="sx-action">
            {`${league.shortName} ${SECOND_LEVEL.short} standings`}
          </Link>
        </li>
        {/* Only a league with published 2025-26 standings (`hasHistory` decides) has a finished
            season to compare with (DESIGN §15.2). */}
        {hasHistory(league.id) ? (
          <li>
            <Link href={`${ARCHIVE_PATH}#${league.id}`} prefetch={false} className="sx-action">
              {`${ARCHIVE_SEASON} final standings`}
            </Link>
          </li>
        ) : null}
        {league.links.map((link) => (
          <li key={link.href}>
            {/* A league document's name can be longer than a phone is wide: let it wrap. */}
            <ExternalLink href={link.href} className="sx-action whitespace-normal">
              {link.label}
            </ExternalLink>
          </li>
        ))}
      </ul>
    </div>
  );
}

export function LeagueStandingsPage({ league }: { league: string }) {
  const summary = getLeagueSummary(league);
  if (!summary) notFound();
  const data = buildStandingsPageView(summary.id);
  const multi = summary.divisions.length > 1;
  const tabs = data.views.map((view) => ({ href: `#${view.division}`, label: view.kicker }));

  // The league's next game day: every game on the first date that has one, in start-time order.
  const upcoming = getUpcoming(Number.MAX_SAFE_INTEGER, { league: summary.id });
  const nextDate = upcoming[0]?.dateKey ?? null;
  const nextGames = upcoming.filter((game) => game.dateKey === nextDate);

  // A league that publishes no standings, or no points rule: whose order this is, in one line.
  const ownOrder = getLeague(summary.id).rules.orderScope !== 'table' ? (data.views[0]?.rankRule ?? null) : null;
  const caveats = [...data.unevenGp, ownOrder, data.membershipNote].filter((line): line is string => Boolean(line));
  const playoffs = data.views[0]?.playoffsHref ?? null;

  const tables = data.views.map((view, index) => (
    <DivisionStandings key={view.division} view={view} showHealth={index === 0} first={index === 0 && !data.notice} />
  ));

  return (
    /* Multi-division: the sticky table heads park under the 48px top bar plus the 48px division
       bar on phone (6rem); from md there is no division bar. Single-division: no bar, so the root
       offset stands. */
    <div
      className={
        multi
          ? 'pb-section-lg [--sx-sticky-top:6rem] md:[--sx-sticky-top:var(--spacing-topbar-lg)]'
          : 'pb-section-lg'
      }
    >
      <PageHeader title={standingsLabel(summary.id)} />

      {/* The page league's region only, plus All → the index (DESIGN §24.3). */}
      <ScopeBar
        region={false}
        league={{
          mode: 'link',
          includeAll: true,
          label: 'Leagues',
          leagues: leagueChips(summary.region),
          current: summary.id,
          hrefs: leagueHrefs('/standings', summary.region),
        }}
        stamp={<LastUpdated at={data.asOf} now={BUILD_INSTANT} variant="time" />}
      />

      {multi ? <DivisionTabs variant="bar" tabs={tabs} /> : null}

      {data.notice ? (
        <div className="sx-inset mt-5 max-w-prose">
          <p className="m-0 font-semibold text-ink">{data.notice.heading}</p>
          <p className="mb-0">{data.notice.body}</p>
        </div>
      ) : null}

      {nextDate ? (
        // `sx-cols` is two columns from 768; this page keeps one until 1024, where the table has room.
        <div className="sx-cols max-lg:block">
          <div className="min-w-0">{tables}</div>
          <NextGames date={nextDate} games={nextGames} league={summary} />
        </div>
      ) : (
        tables
      )}

      <PageFoot caveats={caveats} playoffs={playoffs} league={summary} />
    </div>
  );
}
