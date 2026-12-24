import Link from 'next/link';

import ExternalLink from '../../../ui/ExternalLink';
import { FESTIVAL_EVENTS } from '../../../../domain/tournaments/live-events';
import type { FestivalKey } from '../../../../domain/tournaments/event-keys';
import type { HubViewModel } from './event-hub-view';
import type { EventModel } from './model/event-model';

/**
 * "About these results" on a live event's page (DESIGN §35.5, §37, §49, §54): where the results come from, and that
 * event's own rules as its organizer states them. One component per event, since each states different facts and links;
 * a fact no source gives (the Winter Escape's points and tiebreak order) is not claimed.
 */
export function AboutResults({ m, event, view, hasFinals }: { m: EventModel; event: FestivalKey; view: HubViewModel; hasFinals: boolean }) {
  const { resultsUrl, infoUrl } = view;
  const { rulesUrl, statedGameMinutes: minutes } = m.event;
  if (event === 'festival') return <FestivalAbout resultsUrl={resultsUrl} infoUrl={infoUrl} minutes={minutes} />;
  if (m.event.id === 'nitq') return <NitqAbout resultsUrl={resultsUrl} infoUrl={infoUrl} rulesUrl={rulesUrl} />;
  if (event === 'winterescape') {
    return <WinterEscapeAbout resultsUrl={resultsUrl} infoUrl={infoUrl} rulesUrl={rulesUrl} venue={view.venue} minutes={minutes} />;
  }
  return <ShootingStarAbout resultsUrl={resultsUrl} infoUrl={infoUrl} rulesUrl={rulesUrl} hasFinals={hasFinals} />;
}

/** The National Hockey Festival's: USA Field Hockey's regulations D.2 and D.4, and its Pool Champion medals. */
function FestivalAbout({ resultsUrl, infoUrl, minutes }: { resultsUrl: string; infoUrl: string; minutes: number | null }) {
  return (
    <>
      <p className="m-0">
        Scores, pool tables and finals come from the event’s results on{' '}
        <ExternalLink href={resultsUrl}>TourneyMachine</ExternalLink>, where USA Field Hockey posts them; the
        event itself is on <ExternalLink href={infoUrl}>USA Field Hockey’s site</ExternalLink>. Times are the
        venue’s, Eastern (ET), with Pacific (PT) beside each time slot. Games last {minutes} minutes.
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
  );
}

/**
 * The National Indoor Tournament Qualifier's "About these results" (DESIGN §49): where the results come from (the
 * tournament's TourneyMachine pages: its JSON feed is closed), what the qualifier is (USA Field Hockey's NITQ page) and
 * USA Field Hockey's indoor regulations as they bear on the pages: game length (E.b), points and the tiebreak order
 * (D.a, D.b), a crossover level at the end (D.b.viii). How a team goes on to the NIT is the "Qualified for the NIT"
 * section's (src/site/features/tournaments/event/qualify-view.ts): 12 per age group per site, as USA Field Hockey's
 * lists show.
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

/**
 * Performance Sport Events' page for the showcase: its divisions, schedule and the list of college coaches attending.
 */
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
