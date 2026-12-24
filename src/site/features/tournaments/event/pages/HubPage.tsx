import type { Metadata } from 'next';
import Link from 'next/link';
import { notFound } from 'next/navigation';

import FestivalChrome from '../FestivalChrome';
import FestivalGameList from '../FestivalGameList';
import NitqQualified from '../NitqQualified';
import TeamCard from '../TeamCard';
import { buildFestivalFollowCss } from '../event-follow-css';
import { buildHubView } from '../event-hub-view';
import { DATA_CORRECTIONS_URL, OG_BASE, ROOT_OG_IMAGE } from '../../../../metadata/site';
import ExternalLink from '../../../../ui/ExternalLink';
import TeamTieLinks from '../../archive/TeamTieLinks';
import SectionHeader from '../../../../ui/SectionHeader';
import { plural } from '../../../../../core/words';
import { FESTIVAL_EVENTS, placementNouns } from '../../../../../domain/tournaments/live-events';
import { festivalInfo, festivalTeamSlugs } from '../../../../../store/tournaments/live-event-files';
import { type FestivalKey } from '../../../../../domain/tournaments/event-keys';
import { editionOfFestivalKey } from '../../../../../domain/tournaments/editions';
import { lastArchiveEdition } from '../../../../../store/tournaments/tournaments';
import { HAS_FESTIVAL } from '../../../../../catalog/sports/features';
import { festivalModel } from '../event-model';
import { qualifiedByDivision } from '../qualify-view';

/**
 * Shared by every event (DESIGN §37): app/tournaments/[series]/[edition]/page.tsx renders this for each live-family
 * edition (DESIGN §57); what follows describes the festival's, and Shooting Star's differs only where its data does (no finals,
 * two sites, no California teams) or its rules do (its club packet's tiebreak order and 8-goal difference cap).
 *
 * /tournaments/festival/2026 — "How are our teams doing at the National Hockey Festival?" (DESIGN §35).
 *
 * The 2026 National Hockey Festival (USA Field Hockey; Naples, Fla.; Nov 26–28) from TourneyMachine's feed,
 * committed as data/field-hockey/festival.json and refreshed by .github/workflows/update-data-festival.yml while
 * games are on. Static like every page: a new score is a new deploy.
 *
 * Source order is reading order: where the event stands (from the file's statuses, never the clock); "Your
 * teams", every team's card shipped hidden and shown by the followed-team stylesheet (the hub's own sheet,
 * `cards`), with an empty state for no follows or no JS; the California teams, Northern then Southern; the latest
 * slot with a result and the next slot; the divisions; the clubs; and how the results are made.
 *
 * An NITQ site's hub (/tournaments/nitq-<site>/2027, DESIGN §49.8) is this page for that site's tournament: its tab
 * row starts with "All sites" (the season hub), and "Qualified for the NIT" under the status line is the site's own.
 *
 * Heading outline: h1 → (an NITQ site's: h2 Qualified for the NIT → h3 per division) → h2 Your teams (→ h3 per card) →
 * h2 California teams (→ h3 Northern / Southern California → h4 per team) → h2 Latest results → h2 Up next → h2
 * Divisions → h2 Clubs → h2 About these results. Field hockey's alone: another sport's build renders a 404. Takes the root OG card.
 */
export function hubMetadata(event: FestivalKey): Metadata {
  if (!HAS_FESTIVAL) return { title: 'Page not found' };
  const info = festivalInfo(event);
  const PAGE_TITLE = info.title;
  const view = buildHubView(festivalModel(event));
  const what = view.divisions.some((d) => d.hasBracket) ? `Scores, pool tables and ${placementNouns(info).many}` : 'Scores and pool tables';
  const california = view.california.length > 0 ? 'Follow your teams; California teams first.' : 'Follow your teams.';
  const description = `${what} of the ${view.name}, ${view.place}, ${view.dates}: ${plural(view.teams, 'team')}, ${view.finals} of ${plural(view.games, 'game')} final, from TourneyMachine. ${california} Unofficial.`;
  return {
    title: PAGE_TITLE,
    description,
    alternates: { canonical: info.base },
    openGraph: { ...OG_BASE, ...ROOT_OG_IMAGE, title: PAGE_TITLE, description, url: info.base },
  };
}

export function HubPage({ event }: { event: FestivalKey }) {
  if (!HAS_FESTIVAL) notFound();
  const m = festivalModel(event);
  const base = m.base;
  // Last year's edition, through the series (DESIGN §58.4): the festival's 2025, an NITQ site's last qualifier there.
  const lastYear = lastArchiveEdition(editionOfFestivalKey(event));
  const view = buildHubView(m);
  const cardsCss = buildFestivalFollowCss(festivalTeamSlugs(event), { marks: false, cards: true, event: m.event.id, emptyBySlug: m.event.site !== undefined });
  const hasFinals = view.divisions.some((d) => d.hasBracket);
  // An NITQ site's: who has gone on to the NIT from here (DESIGN §49.7), and the season's list (§49.8).
  const qualified = m.event.qualifying ? qualifiedByDivision(m) : [];

  return (
    <div className="pb-section-lg">
      <FestivalChrome
        event={event}
        title={view.name}
        current="overview"
        meta={
          <>
            <span>{view.place}</span>
            <span>{view.dates}</span>
          </>
        }
      />
      <p className="mt-3 mb-0 text-body font-semibold text-ink">{view.status}</p>

      {m.event.qualifying ? (
        <NitqQualified divisions={qualified} listUrl={m.event.qualifying.listUrl} season={`${FESTIVAL_EVENTS.nitq.base}#qualified`} />
      ) : null}

      <section aria-labelledby="your-teams" className="sx-section">
        <style dangerouslySetInnerHTML={{ __html: cardsCss }} />
        <SectionHeader id="your-teams" kicker="Your teams" />
        <p data-fest-empty="" className="sx-empty max-w-prose">
          Tap Follow on any team to keep its games here. Saved in this browser only.
        </p>
        <ul className="m-0 list-none p-0">
          {view.cards.map((card) => (
            <TeamCard key={card.team.id} card={card} hiddenUntilFollowed />
          ))}
        </ul>
      </section>

      {view.california.length > 0 ? (
        <section aria-labelledby="california" className="sx-section">
          <SectionHeader id="california" kicker="California teams" action={{ href: `${base}/clubs`, label: 'All clubs' }} />
          {view.california.map((group) => (
            <div key={group.id} className="mt-4">
              <SectionHeader strip kicker={group.heading} meta={plural(group.clubs.reduce((n, c) => n + c.teams.length, 0), 'team')} />
              {group.clubs.map((club) => (
                <div key={club.slug} className="mt-3">
                  <ul className="sx-linkrow mt-0 text-cell text-ink-2">
                    <li>
                      <Link href={club.href} prefetch={false} className="sx-action">
                        {club.name}
                      </Link>
                    </li>
                    {club.region ? <li className="inline-flex items-center">{club.region}</li> : null}
                    {club.site ? (
                      <li>
                        <Link href={club.site.href} prefetch={false} className="sx-action">
                          {club.site.name} on this site
                        </Link>
                      </li>
                    ) : club.squad ? (
                      <li className="inline-flex items-center">
                        <TeamTieLinks tie={club.squad} className="sx-action" />
                      </li>
                    ) : null}
                  </ul>
                  <ul className="m-0 list-none p-0">
                    {club.teams.map((card) => (
                      <TeamCard key={card.team.id} card={card} as="h4" />
                    ))}
                  </ul>
                </div>
              ))}
            </div>
          ))}
        </section>
      ) : null}

      {view.latest ? (
        <section aria-labelledby="latest" className="sx-section">
          <SectionHeader id="latest" kicker="Latest results" meta={view.latest.heading} />
          <FestivalGameList games={view.latest.rows} />
        </section>
      ) : null}

      {view.next ? (
        <section aria-labelledby="up-next" className="sx-section">
          <SectionHeader id="up-next" kicker="Up next" meta={view.next.heading} action={{ href: `${base}/schedule`, label: 'Full schedule' }} />
          <FestivalGameList games={view.next.rows} />
        </section>
      ) : null}

      <section aria-labelledby="divisions" className="sx-section">
        <SectionHeader id="divisions" kicker="Divisions" meta={plural(view.divisions.length, 'division')} />
        <ul className="m-0 list-none p-0">
          {view.divisions.map((d) => (
            <li key={d.slug} className="flex flex-wrap items-baseline gap-x-3 border-t border-hairline py-2 first:border-t-0">
              <Link href={d.href} prefetch={false} className="sx-action font-semibold">
                {d.short}
              </Link>{' '}
              <span className="text-cell text-ink-2">
                {d.format} · {d.facts}
              </span>{' '}
              {d.hasBracket ? (
                <Link href={`${d.href}#bracket`} prefetch={false} className="sx-action ml-auto">
                  {placementNouns(m.event).title}
                  <span className="sr-only"> &mdash; {d.short}</span>
                </Link>
              ) : (
                <Link href={`${d.href}#pools`} prefetch={false} className="sx-action ml-auto">
                  Pools
                  <span className="sr-only"> &mdash; {d.short}</span>
                </Link>
              )}
            </li>
          ))}
        </ul>
      </section>

      <section aria-labelledby="clubs" className="sx-section">
        <SectionHeader id="clubs" kicker="Clubs" meta={plural(view.clubs.length, 'club')} action={{ href: `${base}/clubs`, label: 'All clubs' }} />
        <ul className="m-0 flex list-none flex-wrap gap-x-5 p-0">
          {view.clubs.map((club) => (
            <li key={club.slug}>
              <Link href={club.href} prefetch={false} className="sx-action">
                {club.name}
              </Link>
              <span className="text-cell text-ink-2"> ({club.teams})</span>
            </li>
          ))}
        </ul>
      </section>

      <section aria-labelledby="about" className="sx-section">
        <SectionHeader id="about" kicker="About these results" />
        <div className="flex max-w-prose flex-col gap-3 text-body text-ink-2">
          {lastYear ? (
            <p className="m-0">
              Last year’s results, every division’s pool tables and scores:{' '}
              <Link href={lastYear.path} prefetch={false}>
                {lastYear.file.name}
              </Link>
              .
            </p>
          ) : null}
          {event === 'festival' ? (
            <>
            <p className="m-0">
              Scores, pool tables and finals come from the event’s results on{' '}
              <ExternalLink href={view.resultsUrl}>TourneyMachine</ExternalLink>, where USA Field Hockey posts them; the
              event itself is on <ExternalLink href={view.infoUrl}>USA Field Hockey’s site</ExternalLink>. Times are the
              venue’s, Eastern (ET), with Pacific (PT) beside each time slot. Games last {m.event.statedGameMinutes} minutes.
            </p>
            <p className="m-0">
              There is no division champion. Pool Champion medals go to each pool’s table winner or, where two pools
              play Saturday’s crossover finals, to the winner of their 1st-place final.
            </p>
            <p>
              Pool tables are in TourneyMachine’s order: 3 points for a win, 1 for a tie, then matches won, goal
              difference and goals for. Teams still level share a rank (“=1”). TourneyMachine does not post shoot-outs,
              so a final decided by one shows “Tied — shoot-out”, with no winner.
            </p>
            <p>
              While games are on, new scores are checked for every 10 minutes. Scores are often entered late, and these
              results are unofficial.
            </p>
            </>
          ) : m.event.id === 'nitq' ? (
            <NitqAbout resultsUrl={view.resultsUrl} infoUrl={view.infoUrl} rulesUrl={m.event.rulesUrl} />
          ) : event === 'winterescape' ? (
            <WinterEscapeAbout resultsUrl={view.resultsUrl} infoUrl={view.infoUrl} rulesUrl={m.event.rulesUrl} venue={view.venue} minutes={m.event.statedGameMinutes} />
          ) : (
            <ShootingStarAbout resultsUrl={view.resultsUrl} infoUrl={view.infoUrl} rulesUrl={m.event.rulesUrl} hasFinals={hasFinals} />
          )}
          <p className="mb-0">
            See a wrong score or a team under the wrong club?{' '}
            <ExternalLink href={DATA_CORRECTIONS_URL}>Report it</ExternalLink>.
          </p>
        </div>
      </section>
    </div>
  );
}

/**
 * The National Indoor Tournament Qualifier's "About these results" (DESIGN §49): where the results come from (the
 * tournament's TourneyMachine pages: its JSON feed is closed), what the qualifier is (USA Field Hockey's NITQ page) and
 * USA Field Hockey's indoor regulations as they bear on the pages: game length (E.b), points and the tiebreak order
 * (D.a, D.b), a crossover level at the end (D.b.viii). How a team goes on to the NIT is the "Qualified for the NIT"
 * section's (src/site/features/tournaments/event/qualify-view.ts): 12 per age group per site, as USA Field Hockey's lists show.
 */
function NitqAbout({ resultsUrl, infoUrl, rulesUrl }: { resultsUrl: string; infoUrl: string; rulesUrl: string | null }) {
  return (
    <>
      <p className="m-0">
        Scores and pool tables come from the event’s results on <ExternalLink href={resultsUrl}>TourneyMachine</ExternalLink>,
        where USA Field Hockey posts them. This is one of USA Field Hockey’s fourteen regional{' '}
        <ExternalLink href={infoUrl}>National Indoor Tournament Qualifiers</ExternalLink> for U-16 and U-19 girls’
        teams; 12 teams of each age group at each site go to the NIT in February (see “Qualified for the NIT”, and{' '}
        <Link href={FESTIVAL_EVENTS.nitq.base} prefetch={false}>
          every site
        </Link>
        ). Times are Eastern (ET), with Pacific (PT) beside each. Games are two 12.5-minute halves.
      </p>
      <p className="m-0">
        Each division plays pools, then crossovers between paired pools. TourneyMachine does not post shoot-outs, so a
        crossover decided by one shows “Tied — shoot-out”, with no winner.
      </p>
      <p>
        Pool tables are in TourneyMachine’s order. USA Field Hockey’s{' '}
        {rulesUrl ? <ExternalLink href={rulesUrl}>indoor regulations</ExternalLink> : 'indoor regulations'} give 3 points
        for a win and 1 for a tie, then rank by matches won, goal difference and goals for. Teams still level share a
        rank (“=1”).
      </p>
      <p>
        While games are on, new scores are checked for every 10 minutes. A game shows only as to come or final. Scores
        are often entered late, and these results are unofficial.
      </p>
    </>
  );
}

/** Performance Sport Events' page for the showcase: its divisions, schedule and the list of college coaches attending. */
const WINTER_ESCAPE_PSE_URL = 'https://performancesportevents.com/tournament/nfhca-winter-escape-showcase-2027/';

/**
 * The NFHCA Winter Escape Showcase's "About these results" (DESIGN §54): where the results come from (the tournament's
 * TourneyMachine pages), who runs it (the NFHCA's page and Performance Sport Events'), and the event as those two
 * pages and the club packet state it: the Open division's years and five games with no pool winners, the 7v7
 * divisions' medals, Saturday's showcase break, the game length. The packet gives no points or tiebreak order, so
 * none is claimed: teams level on points share a rank.
 */
function WinterEscapeAbout({
  resultsUrl,
  infoUrl,
  rulesUrl,
  venue,
  minutes,
}: {
  resultsUrl: string;
  infoUrl: string;
  rulesUrl: string | null;
  venue: string;
  minutes: number | null;
}) {
  const packet = rulesUrl ? <ExternalLink href={rulesUrl}>club packet</ExternalLink> : 'club packet';
  return (
    <>
      <p className="m-0">
        Scores and pool tables come from the event’s results on <ExternalLink href={resultsUrl}>TourneyMachine</ExternalLink>,
        where the tournament posts them. The showcase is the <ExternalLink href={infoUrl}>NFHCA’s</ExternalLink>, run with{' '}
        <ExternalLink href={WINTER_ESCAPE_PSE_URL}>Performance Sport Events</ExternalLink>, whose page lists the college
        coaches attending. Every game is at the {venue}. Times are Eastern (ET), with Pacific (PT) beside each.
        {minutes ? ` Games last ${minutes} minutes.` : ''}
      </p>
      <p className="m-0">
        The Open division is 11v11 for the classes of 2027 to 2030: five games for every team, and no pool winners are
        recognized. U10, U12 and U14 are 7v7: pool games, then placement games by pool place; the {packet} says they
        “will be awarded medals”. Saturday’s 2 to 4 PM break is for the uncommitted, Ready2Play and goalkeeper and
        shooter showcases, which are not listed here.
      </p>
      <p>
        Pool tables are in TourneyMachine’s order. The {packet} gives no points or tiebreak order, so teams level on
        points share a rank (“=1”), and a placement game their place feeds stays open until TourneyMachine names the
        team.
      </p>
      <p>
        While games are on, new scores are checked for every 10 minutes. A game shows only as to come or final. Scores
        are often entered late, and these results are unofficial.
      </p>
    </>
  );
}

/**
 * Shooting Star Thanksgiving's "About these results" (DESIGN §37): where the results come from, the event's own rules
 * as its club packet states them (FestivalEventInfo.rulesUrl: game length, points, the tiebreak order and its
 * goal-difference cap, pool winners), and what the pages do with them.
 */
function ShootingStarAbout({
  resultsUrl,
  infoUrl,
  rulesUrl,
  hasFinals,
}: {
  resultsUrl: string;
  infoUrl: string;
  rulesUrl: string | null;
  hasFinals: boolean;
}) {
  return (
    <>
      <p className="m-0">
        Scores and pool tables come from the event’s results on <ExternalLink href={resultsUrl}>TourneyMachine</ExternalLink>,
        where the tournament posts them; the event itself is on{' '}
        <ExternalLink href={infoUrl}>Performance Sport Events’ site</ExternalLink>. Games are at Glover Park in Glen
        Allen and River City in Midlothian; each game names its site. Times are Eastern (ET), with Pacific (PT) beside
        each.
      </p>
      <p className="m-0">
        {hasFinals
          ? 'TourneyMachine lists finals for some divisions (each division’s page shows its own); in a division without them, the event recognizes each pool’s winner.'
          : 'There are no finals: TourneyMachine lists only pool-stage games, and the event recognizes each pool’s winner.'}{' '}
        A few divisions also play crossover games between their pools; TourneyMachine counts those in neither pool’s
        table, and so do these pages.
      </p>
      <p>
        Pool tables are in TourneyMachine’s order. The event’s{' '}
        {rulesUrl ? <ExternalLink href={rulesUrl}>club packet</ExternalLink> : 'club packet'} gives 3 points for a win and
        1 for a tie, then ranks by head-to-head, goal difference (at most 8 goals a game) and goals allowed. Teams still
        level share a rank (“=1”).
      </p>
      <p>
        While games are on, new scores are checked for every 10 minutes. Scores are often entered late, and these
        results are unofficial.
      </p>
    </>
  );
}
