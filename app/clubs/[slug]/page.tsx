import type { Metadata } from 'next';
import Link from 'next/link';
import { notFound } from 'next/navigation';

import ClubPlayers from '../../../src/site/features/clubs/ClubPlayers';
import ClubPrograms from '../../../src/site/features/clubs/ClubPrograms';
import ClubSources from '../../../src/site/features/clubs/ClubSources';
import ClubTeams from '../../../src/site/features/club-season/ClubTeams';
import { clubLeagueDescription, clubLeagueView, withoutTeamRows } from '../../../src/site/features/club-season/club-league-view';
import { buildClubPageView, rostersWords } from '../../../src/site/features/clubs/club-view';
import { clubEventLines } from '../../../src/site/features/club-calendar/calendar-view';
import PageHeader from '../../../src/site/layout/PageHeader';
import { OG_BASE, ROOT_OG_IMAGE } from '../../../src/site/metadata/site';
import ExternalLink from '../../../src/site/ui/ExternalLink';
import { plural } from '../../../src/core/words';
import { FESTIVAL_EVENTS } from '../../../src/domain/tournaments/live-events';
import RecruitingTabs from '../../../src/site/features/recruiting/RecruitingTabs';
import SectionHeader from '../../../src/site/ui/SectionHeader';
import { festivalClubs, festivalInfo, nitqSites } from '../../../src/store/tournaments/live-event-files';
import {
  getClub,
  getClubAffiliations,
  getClubJvAffiliations,
  getClubSlugs,
} from '../../../src/store/clubs/clubs';
import { clubDisplayName } from '../../../src/domain/clubs/clubs-schema';
import { HAS_CLUB_RESULTS, HAS_FESTIVAL, HAS_NATIONAL_CLUBS } from '../../../src/catalog/sports/features';
import {
  nationalPagesOfSiteClub,
  nationalSquadsOfSiteClub,
  siteClubsOfSquad,
} from '../../../src/store/tournaments/national-club-directory';
import { nationalClubPath } from '../../../src/domain/club-rating/national-club-teams';
import { buildClubResults } from '../../../src/site/features/tournaments/archive/past-results-view';
import TeamTieLinks from '../../../src/site/features/tournaments/archive/TeamTieLinks';
import { pastTeamsForClub } from '../../../src/store/tournaments/past-results';
import { getClubInstagram } from '../../../src/store/links/instagram';
import { instagramUrl } from '../../../src/domain/links/instagram';

/**
 * /clubs/[slug] — "Who here plays for this club, and how do we know?" (DESIGN §17.1, SPEC §1.1j2).
 *
 * One static page per club in data/field-hockey/clubs.json, in src/store/clubs/clubs.ts' display order. A club no tracked
 * player is tied to still gets its page, with an honest empty state (DESIGN §8): what the club is,
 * what it runs and where that was read are true whether or not a public page names a player here.
 *
 * Source order is reading order: identity (the display name as the h1; the full name, the city and
 * the founding year in the one line under it), the recruiting family's tab row with "Clubs" lit
 * (the way back to /clubs: the page is not in the nav), what the club is and its website (and, for a club at the
 * National Hockey Festival, a link to its festival page, DESIGN §35.8, and to its national club pages, §59), then the
 * players from the tracked rosters, then the club's teams and programs, then where all of it comes
 * from.
 *
 * Privacy (DESIGN §17.2). Only players already on the tracked varsity rosters are named, each by
 * the roster's own spelling. A source's verbatim quote, an affiliation's basis and its confidence
 * are never rendered (they are not in the view, src/site/features/clubs/club-view.ts), and the metadata
 * names no player at all: a title or description travels further than the page. The club record
 * itself names no individual.
 *
 * The club's teams in the league (volleyball's build, DESIGN §17.7; docs/MULTI-SPORT.md, "One club page", item
 * 6): after the club's links and before its players, one section per season of the NCVA event files, each team linking
 * its season page with its place, next day of play and its tracked players (src/site/features/club-season/ClubTeams.tsx). When the
 * club's players are grouped by team (src/domain/clubs/club-team-groups.ts), a player whose listing cites a team's league
 * roster is listed under that team, and the players' section keeps the rest under "No team page". In every other build
 * `clubLeagueView` is null and the page is what it was.
 *
 * Heading outline: h1 → (h2 "<season> teams" → h3 per age group, volleyball) → h2 Players (→ an h3 per group, only
 * when there are two; grouped by team: h3 No team page → an h4 per group when there are two) → h2 Teams and
 * programs (when the club lists any) → h2 Recent results (when the archive has a team of the club or of a joint
 * squad of it, DESIGN §44, §51.3, §58; each team links its row on the division page) → h2 Tournaments and leagues (when
 * data/field-hockey/club-events.json has an event the club hosts or whose page says the club enters it; each links /club-calendar#<event>,
 * DESIGN §34) → h2 Where this comes from (→ h3 labels). The page takes the
 * root OG card: there is no per-club card (DESIGN §17.6), so ROOT_OG_IMAGE is safe to spread here.
 */

/** Every club prerendered; anything else is a 404 rather than a runtime render. */
export const dynamicParams = false;

export function generateStaticParams() {
  return getClubSlugs().map((slug) => ({ slug }));
}

export async function generateMetadata({ params }: PageProps<'/clubs/[slug]'>): Promise<Metadata> {
  const { slug } = await params;
  const club = getClub(slug);
  // No notFound() here: the page itself 404s, and a metadata pass must not cost an unknown slug
  // anything (the team page's pattern).
  if (!club) return { title: 'Club not found' };
  const n = getClubAffiliations(slug).length + getClubJvAffiliations(slug).length;
  const rosters = rostersWords();
  const tied = n
    ? `${plural(n, 'player')} on this site’s ${rosters} ${n === 1 ? 'is tied to it, with a source' : 'are tied to it, each with a source'}.`
    : `No player on this site’s ${rosters} is tied to it by a public page we found.`;
  // In a build that shows the club's league teams (volleyball's), one sentence counts them; null in every other build.
  const teams = clubLeagueDescription(slug);
  const description = `${club.name}${club.city ? `, ${club.city}` : ''}. ${club.description} ${tied}${teams ? ` ${teams}` : ''} Unofficial and incomplete.`;
  return {
    // The full name, never "<short name> club field hockey": "Lions club field hockey" reads as the
    // service club, and "Performance Field Hockey field hockey" repeats itself.
    title: club.name,
    description,
    alternates: { canonical: `/clubs/${club.slug}` },
    openGraph: {
      ...OG_BASE,
      ...ROOT_OG_IMAGE,
      title: clubDisplayName(club),
      description,
      url: `/clubs/${club.slug}`,
    },
  };
}

export default async function ClubPage({ params }: PageProps<'/clubs/[slug]'>) {
  const { slug } = await params;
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
  // The festival clubs this club is (data/field-hockey/national-clubs.json `siteClub`, field hockey only): one, or
  // two for HTC, whose East Coast team and California team are listed as separate clubs there. Each names itself
  // when there are two, so the links say which is which, and the California one comes first (spec §3 (b), as the
  // festival club pages order their siblings): a San Diego parent's first tap is HTC CA, not the East Coast U16 team.
  // The sort is stable, so the A–Z order holds within each group.
  const festival = HAS_FESTIVAL
    ? festivalClubs()
        .filter((c) => c.siteClub === slug)
        .sort((a, b) => Number(b.california) - Number(a.california))
    : [];
  // The same for Shooting Star Thanksgiving (DESIGN §37), after them.
  const shootingStar = HAS_FESTIVAL ? festivalClubs('shootingstar').filter((c) => c.siteClub === slug) : [];
  // And every National Indoor Tournament Qualifier site it played (DESIGN §49.8).
  const nitq = HAS_FESTIVAL
    ? nitqSites().flatMap((s) => festivalClubs(s.key).filter((c) => c.siteClub === slug).map((club) => ({ club, site: s.site, base: festivalInfo(s.key).base })))
    : [];
  // And the NFHCA Winter Escape Showcase (DESIGN §54), California first as
  // the festival's are: HTC enters West Coast and East Coast teams.
  const winterEscape = HAS_FESTIVAL
    ? festivalClubs('winterescape')
        .filter((c) => c.siteClub === slug)
        .sort((a, b) => Number(b.california) - Number(a.california))
    : [];
  const eventLinks = [
    ...festival.map((club) => ({
      key: `festival-${club.slug}`,
      href: `${FESTIVAL_EVENTS.festival.base}/clubs/${club.slug}`,
      label: festival.length > 1 ? `${club.name} at the National Hockey Festival` : 'At the National Hockey Festival',
    })),
    ...shootingStar.map((club) => ({
      key: `shootingstar-${club.slug}`,
      href: `${FESTIVAL_EVENTS.shootingstar.base}/clubs/${club.slug}`,
      label: shootingStar.length > 1 ? `${club.name} at Shooting Star Thanksgiving` : 'At Shooting Star Thanksgiving',
    })),
    ...nitq.map(({ club, site, base }) => ({
      key: `nitq-${site.slug}-${club.slug}`,
      href: `${base}/clubs/${club.slug}`,
      label: `At the Indoor Tournament Qualifier in ${site.city}`,
    })),
    ...winterEscape.map((club) => ({
      key: `winterescape-${club.slug}`,
      href: `${FESTIVAL_EVENTS.winterescape.base}/clubs/${club.slug}`,
      label: winterEscape.length > 1 ? `${club.name} at the NFHCA Winter Escape Showcase` : 'At the NFHCA Winter Escape Showcase',
    })),
  ];

  // The club's national pages (DESIGN §59): each registry club that is this club (`siteClub`; HTC is two, California
  // first), then each joint squad it is in, named with its other clubs ("RUSH Devils, joint squad with VCRD").
  const nationalLinks = HAS_NATIONAL_CLUBS
    ? [
        ...nationalPagesOfSiteClub(slug).map((c, _i, all) => ({
          key: `national-${c.slug}`,
          href: nationalClubPath(c.slug),
          label: `Every tournament for ${all.length > 1 ? c.name : view.name}`,
        })),
        ...nationalSquadsOfSiteClub(slug).map((c) => {
          const others = siteClubsOfSquad(c.slug)
            .filter((s) => s !== slug)
            .map((s) => {
              const club = getClub(s);
              return club ? clubDisplayName(club) : s;
            });
          return { key: `national-${c.slug}`, href: nationalClubPath(c.slug), label: `${c.name}, joint squad with ${others.join(' and ')}` };
        }),
      ]
    : [];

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
      {view.website || instagram || eventLinks.length > 0 || nationalLinks.length > 0 ? (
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
          {[...eventLinks, ...nationalLinks].map((link) => (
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
