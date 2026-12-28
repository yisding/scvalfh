import Link from 'next/link';
import { notFound } from 'next/navigation';

import { HAS_NATIONAL_CLUBS } from '../../../../catalog/sports/features';
import { instagramUrl } from '../../../../domain/links/instagram';
import { plural } from '../../../../core/words';
import { siteClubLogo } from '../../../../store/tournaments/club-logos';
import { getClubInstagram } from '../../../../store/links/instagram';
import { nationalPageOfSiteClub } from '../../../../store/tournaments/national-club-directory';
import PageHeader from '../../../layout/PageHeader';
import ClubLogo from '../../../ui/ClubLogo';
import ExternalLink from '../../../ui/ExternalLink';
import SectionHeader from '../../../ui/SectionHeader';
import { clubEventLines } from '../../club-calendar/calendar-view';
import ClubTeams from '../../club-season/ClubTeams';
import { clubLeagueView, withoutTeamRows } from '../../club-season/club-league-view';
import RecruitingTabs from '../../recruiting/RecruitingTabs';
import ClubTournaments from '../../tournaments/clubs/ClubTournaments';
import type { NationalClubView } from '../../tournaments/clubs/club-page-view';
import { nationalClubView } from '../../tournaments/clubs/national-club-view';
import { TOURNAMENT_KINDS } from '../../../../domain/clubs/club-events-schema';
import TournamentCrumbs from '../../tournaments/crumbs/TournamentCrumbs';
import { NAV_LABELS } from '../../../words/nav-labels';
import { buildClubPageView } from '../club-view';
import ClubPlayers from '../ClubPlayers';
import ClubPrograms from '../ClubPrograms';
import ClubSources from '../ClubSources';

/**
 * /clubs/[slug] — the club's one page (DESIGN §17.1, §75.1): what it is, how its teams do at the tournaments, "who here
 * plays for this club, and how do we know?" (DATA-SOURCES §1.1j2), and what it runs. A club no tracked player is tied to
 * still gets its page, with an honest empty state (DESIGN §8): what the club is, what it runs and where that was read are
 * true whether or not a public page names a player here.
 *
 * Source order is reading order: identity, the way back to /clubs (a breadcrumb in field hockey's build, the recruiting
 * family's tabs with "Clubs" lit in the others), what the club is and its links, its tournaments (field hockey's:
 * src/site/features/tournaments/clubs/ClubTournaments.tsx, with a row of jumps at the top, since the page is long), the
 * players from the tracked rosters, its teams and programs, the events it hosts or is said to enter (§34), then where all
 * of it comes from.
 *
 * Privacy (DESIGN §17.2). Only players already on the tracked varsity rosters are named, each by the roster's own
 * spelling. A source's verbatim quote, an affiliation's basis and its confidence are not in the view
 * (src/site/shared/clubs/club-page.ts). The club record itself names no individual.
 *
 * The club's teams in the league (volleyball's build, DESIGN §17.7) come before its players, one section per season of
 * the NCVA event files. When the club's players are grouped by team (src/domain/clubs/club-team-groups.ts), a player
 * whose listing cites a team's league roster is listed under that team, and the players' section keeps the rest under
 * "No team page". In every other build `clubLeagueView` is null.
 *
 * Heading outline: h1 → (ClubTournaments', field hockey) → (h2 "<season> teams" → h3 per age group, volleyball) → h2
 * Players (→ an h3 per group, only when there are two; grouped by team: h3 No team page → an h4 per group when there are
 * two) → an h2 for each section above that has something to say → h2 Where this comes from (→ h3 labels).
 */
export function ClubPage({ slug }: { slug: string }) {
  const built = buildClubPageView(slug);
  if (!built) notFound();
  // The club's teams in the NCVA league and its players grouped by them (volleyball's build; null in every other build
  // and for a club with no league team): when grouped, the players' section keeps the rows on no team with a page here.
  const league = clubLeagueView(slug, built.groups.flatMap((g) => g.rows.map((r) => ({ key: r.key, status: r.statusKind }))));
  const view = league?.grouped ? withoutTeamRows(built, league.rest) : built;
  const players = (
    <section aria-labelledby="players" className="sx-section">
      <SectionHeader
        id="players"
        kicker="Players from tracked high school rosters"
        meta={view.playerCount > 0 ? plural(view.playerCount, 'player') : undefined}
      />
      <ClubPlayers view={view} underTeams={league?.underTeams} />
    </section>
  );
  // Field hockey's: the club at the tournaments. What it plays next is there, so the calendar's list below keeps the
  // leagues, play days and sessions its pages say it runs or enters.
  const national = nationalPageOfSiteClub(slug);
  const tournaments = national ? nationalClubView(national.slug) : null;
  const events = clubEventLines(slug, tournaments ? (e) => !TOURNAMENT_KINDS.has(e.kind) : undefined);
  const instagram = getClubInstagram(slug);
  const logo = siteClubLogo(slug);

  return (
    <div className="pb-section-lg">
      {HAS_NATIONAL_CLUBS ? <TournamentCrumbs crumbs={[{ label: NAV_LABELS.tournaments, href: '/tournaments' }, { label: NAV_LABELS.californiaClubs, href: '/clubs' }]} /> : null}
      <PageHeader
        title={view.name}
        lead={logo ? <ClubLogo logo={logo} name={view.name} size={64} /> : undefined}
        meta={
          view.fullName || view.regionLabel || view.facts.length > 0 ? (
            <>
              {view.fullName ? <span>{view.fullName}</span> : null}
              {view.regionLabel ? <span>{view.regionLabel}</span> : null}
              {view.facts.map((fact) => (
                <span key={fact}>{fact}</span>
              ))}
            </>
          ) : undefined
        }
      >
        {tournaments ? (
          <Jumps tournaments={tournaments} players={view.playerCount > 0} programs={view.programs.length > 0} />
        ) : HAS_NATIONAL_CLUBS ? null : (
          <RecruitingTabs current="clubs" exact={false} />
        )}
      </PageHeader>

      <p className="mt-4 mb-0 max-w-prose text-body text-ink-2">{view.description}</p>
      {view.website || instagram ? (
        <ul className="sx-linkrow">
          {view.website ? (
            <li>
              {/* Free to wrap: a long club name must not run past a 320px screen. */}
              <ExternalLink href={view.website} className="sx-action whitespace-normal">
                {view.name} website
              </ExternalLink>
            </li>
          ) : null}
          {instagram ? (
            <li>
              <ExternalLink href={instagramUrl(instagram.handle)} className="sx-action">
                Instagram
              </ExternalLink>
            </li>
          ) : null}
        </ul>
      ) : null}

      {/* The league's sections go in one fragment with the players' section, so a build with none carries nothing of
          them: an absent child is still a child in the RSC payload. */}
      {league ? (
        <>
          {league.seasons.map((season) => (
            <ClubTeams key={season.id} season={season} />
          ))}
          {players}
        </>
      ) : tournaments ? (
        <>
          <ClubTournaments view={tournaments} />
          {players}
        </>
      ) : (
        players
      )}

      {view.programs.length > 0 ? (
        <section aria-labelledby="programs" className="sx-section">
          <SectionHeader id="programs" kicker="Teams and programs" meta={`As listed ${view.checkedOn}`} />
          <ClubPrograms programs={view.programs} shared={view.programsSource} />
        </section>
      ) : null}

      {events.length > 0 ? (
        <section aria-labelledby="events" className="sx-section">
          <SectionHeader id="events" kicker={tournaments ? 'Leagues and play days' : 'Tournaments and leagues'} action={{ href: '/club-calendar', label: 'Club calendar' }} />
          <ul className="sx-auto m-0 list-none p-0">
            {events.map((e) => (
              <li key={e.id} className="min-w-0 border-b border-hairline py-1.5">
                <Link href={e.href} prefetch={false} className="text-body font-semibold">
                  {e.name}
                </Link>
                {' '}
                <span className="flex flex-wrap gap-x-3 text-cell text-ink-2">
                  <span>{e.role}</span> <span>{e.when}</span>
                </span>
              </li>
            ))}
          </ul>
        </section>
      ) : null}

      <section aria-labelledby="sources" className="sx-section">
        <SectionHeader id="sources" kicker="Where this comes from" />
        <ClubSources view={view} />
      </section>
    </div>
  );
}

/** The parts of a page that has the club's tournaments, each with something in it. */
function Jumps({ tournaments, players, programs }: { tournaments: NationalClubView; players: boolean; programs: boolean }) {
  const [newest] = tournaments.seasons;
  const jumps = [
    { id: 'next', label: 'Next' },
    ...(newest ? [{ id: `season-${newest.season}`, label: 'Results' }] : []),
    ...(players ? [{ id: 'players', label: 'Players' }] : []),
    ...(programs ? [{ id: 'programs', label: 'Programs' }] : []),
    { id: 'sources', label: 'Sources' },
  ];
  return (
    <nav aria-label="On this page" className="sx-print-hide">
      <ul className="sx-tabs">
        {jumps.map((j) => (
          <li key={j.id}>
            <a href={`#${j.id}`} className="sx-tab">
              {j.label}
            </a>
          </li>
        ))}
      </ul>
    </nav>
  );
}
