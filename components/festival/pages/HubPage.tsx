import type { Metadata } from 'next';
import Link from 'next/link';
import { notFound } from 'next/navigation';

import FestivalChrome from '../FestivalChrome';
import FestivalGameList from '../FestivalGameList';
import TeamCard from '../TeamCard';
import { buildFestivalFollowCss } from '../follow-css';
import { buildHubView } from '../hub-view';
import { DATA_CORRECTIONS_URL, OG_BASE, ROOT_OG_IMAGE } from '../../layout/site';
import ExternalLink from '../../ui/ExternalLink';
import SectionHeader from '../../ui/SectionHeader';
import { plural } from '../../words/plural';
import { FESTIVAL_EVENTS, festivalTeamSlugs, placementNouns, type FestivalEventId } from '../../../lib/festival/festival';
import { pastEditionForPage } from '../../../lib/past-results/past-results';
import { HAS_CLUB_RESULTS, HAS_FESTIVAL } from '../../../lib/sports/current';
import { editionHref } from '../../past-results/past-results-view';
import { festivalModel } from '../festival-model';

/**
 * Shared by every event (DESIGN §37): app/festival/page.tsx and its /shootingstar twin render this with their
 * event; what follows describes the festival's, and Shooting Star's differs only where its data does (no finals,
 * two sites, no California teams) or its rules do (its club packet's tiebreak order and 8-goal difference cap).
 *
 * /festival — "How are our teams doing at the National Hockey Festival?" (DESIGN §35).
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
 * Heading outline: h1 → h2 Your teams (→ h3 per card) → h2 California teams (→ h3 Northern / Southern California
 * → h4 per team) → h2 Latest results → h2 Up next → h2 Divisions → h2 Clubs → h2 About these results. Field
 * hockey's alone: another sport's build renders a 404. Takes the root OG card.
 */
export function hubMetadata(event: FestivalEventId): Metadata {
  if (!HAS_FESTIVAL) return { title: 'Page not found' };
  const info = FESTIVAL_EVENTS[event];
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

export function HubPage({ event }: { event: FestivalEventId }) {
  if (!HAS_FESTIVAL) notFound();
  const m = festivalModel(event);
  const base = m.base;
  const lastYear = HAS_CLUB_RESULTS ? pastEditionForPage(base) : null;
  const view = buildHubView(m);
  const cardsCss = buildFestivalFollowCss(festivalTeamSlugs(event), { marks: false, cards: true, event });
  const hasFinals = view.divisions.some((d) => d.hasBracket);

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
              <Link href={editionHref(lastYear)} prefetch={false}>
                {lastYear.name}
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
              The festival crowns no division champion. USA Field Hockey awards Pool Champion medals: to each pool’s
              table winner, or, where two pools are paired for Saturday’s crossover finals (1st v 1st, 2nd v 2nd and so
              on), to the winner of their 1st-place final. Six-team pools play only pool games, which give every team the
              five games the festival guarantees.
            </p>
            <p>
              Pool tables are in TourneyMachine’s order. USA Field Hockey’s regulations give 3 points for a win, 1 for a
              tie and 0 for a loss, and break a tie on points by matches won, then goal difference, then goals for, then
              the head-to-head result, then a shoot-out (D.2); three or more teams level are ranked on the games among
              them only (D.3). A final level at the end goes straight to a shoot-out (D.4); TourneyMachine does
              not post shoot-outs, so such a game shows “Tied — shoot-out” here, with no winner. TourneyMachine lists teams
              level on points, wins, goal difference and goals for alphabetically, and posts no head-to-head result or
              shoot-out to separate them, so here they share a rank (“=1”), and the final their place feeds is
              not settled until the event staff fill it in.
            </p>
            <p>
              While games are on, this page is checked for new scores six times an hour (every 10 minutes from about 10
              minutes after each hour’s games end), and a new result appears here a few minutes after the check that
              finds it.
              Scores at the fields are often entered late. These results are unofficial: TourneyMachine and the event
              staff are the ones to trust.
            </p>
            </>
          ) : event === 'nitq' ? (
            <NitqAbout resultsUrl={view.resultsUrl} infoUrl={view.infoUrl} rulesUrl={m.event.rulesUrl} />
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
 * (D.a, D.b), a crossover level at the end (D.b.viii). Nothing on how a team goes on to the NIT beyond the page's "Only
 * the top 12 teams advance": no source says how the sites' results are compared.
 */
function NitqAbout({ resultsUrl, infoUrl, rulesUrl }: { resultsUrl: string; infoUrl: string; rulesUrl: string | null }) {
  return (
    <>
      <p className="m-0">
        Scores and pool tables come from the event’s results on <ExternalLink href={resultsUrl}>TourneyMachine</ExternalLink>,
        where USA Field Hockey posts them. This is one of USA Field Hockey’s regional{' '}
        <ExternalLink href={infoUrl}>National Indoor Tournament Qualifiers</ExternalLink>, for U-16 and U-19 girls’
        teams to qualify for the National Indoor Tournament in February (“Only the top 12 teams advance to the NIT”,
        across all the qualifiers). U-16 plays on Saturday and U-19 on Sunday. Times are the venue’s, Eastern (ET), with
        Pacific (PT) beside each time slot. Indoor games are two 12.5-minute halves.
      </p>
      <p className="m-0">
        Each division plays pools, then crossovers: paired pools meet by place as TourneyMachine draws them (1st v 1st,
        2nd v 3rd, 3rd v 2nd, 4th v 4th). A crossover level at the end goes straight to a shoot-out; TourneyMachine
        does not post shoot-outs, so such a game shows “Tied — shoot-out” here, with no winner.
      </p>
      <p>
        Pool tables are in TourneyMachine’s order. USA Field Hockey’s{' '}
        {rulesUrl ? <ExternalLink href={rulesUrl}>indoor regulations</ExternalLink> : 'indoor regulations'} give 3 points
        for a win, 1 for a tie and 0 for a loss, and break a tie on points by matches won, then goal difference, then
        goals for, then the head-to-head result, then a shoot-out (D.b). TourneyMachine posts no head-to-head result or
        shoot-out to separate teams level on the first four, so here they share a rank (“=1”), and the crossover their
        place feeds is not settled until the event staff fill it in.
      </p>
      <p>
        While games are on, this page is checked for new scores every 10 minutes, and a new result appears here a few
        minutes after the check that finds it. TourneyMachine’s pages do not say when a game is under way, so a game
        shows here only as to come or final. Scores at the courts are often entered late. These results are unofficial:
        TourneyMachine and the event staff are the ones to trust.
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
        <ExternalLink href={infoUrl}>Performance Sport Events’ site</ExternalLink>. Games are played at two sites, Glover
        Park in Glen Allen and River City in Midlothian, so every game names its site: on the line under it in a schedule, beside the field elsewhere. Times are the
        venue’s, Eastern (ET), with Pacific (PT) beside each time slot. Games last 55 minutes: two 25-minute halves
        at 11v11, four 12-minute quarters at 7v7.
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
        {rulesUrl ? <ExternalLink href={rulesUrl}>club packet</ExternalLink> : 'club packet'} gives 3 points for a win, 1
        for a tie and 0 for a loss (a forfeit is a 0–3 loss), and breaks a tie on points by the head-to-head result,
        then goal difference, in which a game counts for at most 8 goals, then goals allowed, then goal difference
        against the next-ranked team, repeated team by team down the pool; teams still level are co-champions. TourneyMachine’s goal difference already has the
        8-goal cap, so it can differ from goals for less goals against. Teams level on points, head-to-head, goal
        difference and goals allowed share a rank here (“=1”).
      </p>
      <p>
        While games are on, this page is checked for new scores six times an hour (every 10 minutes from about 10
        minutes after each hour’s games end), and a new result appears here a few minutes after the check that finds
        it. Scores at the fields are often entered late. These results are unofficial: TourneyMachine and the event
        staff are the ones to trust.
      </p>
    </>
  );
}
