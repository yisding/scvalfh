import Link from 'next/link';
import { notFound } from 'next/navigation';

import { HAS_CLUB_RESULTS } from '../../../../catalog/sports/features';
import { instagramUrl } from '../../../../domain/links/instagram';
import { plural } from '../../../../core/words';
import { getClubInstagram } from '../../../../store/links/instagram';
import { pastTeamsForClub } from '../../../../store/tournaments/past-results';
import PageHeader from '../../../layout/PageHeader';
import ExternalLink from '../../../ui/ExternalLink';
import SectionHeader from '../../../ui/SectionHeader';
import { clubEventLines } from '../../club-calendar/calendar-view';
import ClubTeams from '../../club-season/ClubTeams';
import { clubLeagueView, withoutTeamRows } from '../../club-season/club-league-view';
import RecruitingTabs from '../../recruiting/RecruitingTabs';
import { buildClubResults } from '../../tournaments/archive/past-results-view';
import TeamTieLinks from '../../tournaments/archive/TeamTieLinks';
import { clubLiveEventLinks, nationalClubLinks } from '../club-links';
import { buildClubPageView } from '../club-view';
import ClubPlayers from '../ClubPlayers';
import ClubPrograms from '../ClubPrograms';
import ClubSources from '../ClubSources';

/**
 * /clubs/[slug] — "Who here plays for this club, and how do we know?" (DESIGN §17.1, SPEC §1.1j2). A club no tracked
 * player is tied to still gets its page, with an honest empty state (DESIGN §8): what the club is, what it runs and
 * where that was read are true whether or not a public page names a player here.
 *
 * Source order is reading order: identity, the recruiting family's tabs with "Clubs" lit (the way back to /clubs, which
 * is not in the nav), what the club is and its links, the players from the tracked rosters, the club's teams and
 * programs, its recent results (§44, §51.3, §58: each team links its row on the division page), the tournaments and
 * leagues it hosts or is said to enter (§34), then where all of it comes from.
 *
 * Privacy (DESIGN §17.2). Only players already on the tracked varsity rosters are named, each by the roster's own
 * spelling. A source's verbatim quote, an affiliation's basis and its confidence are not in the view
 * (src/site/shared/clubs/club-page.ts). The club record itself names no individual.
 *
 * The club's teams in the league (volleyball's build, DESIGN §17.7; docs/MULTI-SPORT.md, "One club page", item 6) come
 * before its players, one section per season of the NCVA event files. When the club's players are grouped by team
 * (src/domain/clubs/club-team-groups.ts), a player whose listing cites a team's league roster is listed under that team,
 * and the players' section keeps the rest under "No team page". In every other build `clubLeagueView` is null.
 *
 * Heading outline: h1 → (h2 "<season> teams" → h3 per age group, volleyball) → h2 Players (→ an h3 per group, only when
 * there are two; grouped by team: h3 No team page → an h4 per group when there are two) → an h2 for each section above
 * that has something to say → h2 Where this comes from (→ h3 labels).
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
  const events = clubEventLines(slug);
  const instagram = getClubInstagram(slug);
  const links = [...clubLiveEventLinks(slug), ...nationalClubLinks(slug, view.name)];

  // Last season's results (DESIGN §44): the club's teams at the archived editions, newest first, its joint squads'
  // (§51.3) among them, each labelled with the other club.
  const results = HAS_CLUB_RESULTS ? buildClubResults(pastTeamsForClub(slug), slug) : [];

  return (
    <div className="pb-section-lg">
      <PageHeader
        title={view.name}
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
        <RecruitingTabs current="clubs" exact={false} />
      </PageHeader>

      <p className="mt-4 mb-0 max-w-prose text-body text-ink-2">{view.description}</p>
      {view.website || instagram || links.length > 0 ? (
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
          {links.map((link) => (
            <li key={link.key}>
              <Link href={link.href} prefetch={false} className="sx-action whitespace-normal">
                {link.label}
              </Link>
            </li>
          ))}
        </ul>
      ) : null}

      {/* The league's sections go in one fragment with the players' section, so a build with none renders the very
          tree it always did (an absent child is still a child in the RSC payload, and every other build's club pages
          stay byte for byte what they were). */}
      {league ? (
        <>
          {league.seasons.map((season) => (
            <ClubTeams key={season.id} season={season} />
          ))}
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

      {results.length > 0 ? (
        <section aria-labelledby="last-season" className="sx-section">
          <SectionHeader id="last-season" kicker="Recent results" action={{ href: '/tournaments#last-season', label: 'Club results' }} />
          <ul className="m-0 list-none p-0">
            {results.map((r) => (
              <li key={r.key} className="min-w-0 border-b border-hairline py-2">
                <Link href={r.teamHref} prefetch={false} className="inline-flex min-h-6 items-center text-body font-semibold">
                  {r.team}
                </Link>{' '}
                <span className="flex flex-wrap gap-x-3 text-cell text-ink-2">
                  {r.jointWith ? (
                    <>
                      <TeamTieLinks tie={{ clubs: r.jointWith, joint: true }} lead="Joint squad with" className="inline-flex min-h-6 items-center" />{' '}
                    </>
                  ) : null}
                  <Link href={r.editionHref} prefetch={false} className="inline-flex min-h-6 items-center">
                    {r.edition}
                  </Link>{' '}
                  <span>{r.division}</span> {r.record ? <span>{r.record}</span> : null}{' '}
                  {r.finish ? <span className="font-semibold text-ink">{r.finish}</span> : null}{' '}
                  {r.rosterHref ? (
                    <Link href={r.rosterHref} prefetch={false} className="inline-flex min-h-6 items-center">
                      <span>
                        <span className="sr-only">{r.team}: </span>
                        Roster
                      </span>
                    </Link>
                  ) : null}
                </span>
              </li>
            ))}
          </ul>
        </section>
      ) : null}

      {events.length > 0 ? (
        <section aria-labelledby="events" className="sx-section">
          <SectionHeader id="events" kicker="Tournaments and leagues" action={{ href: '/club-calendar', label: 'Club calendar' }} />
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
