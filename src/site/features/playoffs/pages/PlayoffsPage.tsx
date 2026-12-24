import type { Metadata } from 'next';

import { getFetchedAt } from '../../../../store/season/snapshot';
import { BUILD_INSTANT } from '../../../layout/build-instant';
import LastUpdated from '../../../layout/LastUpdated';
import PageHeader from '../../../layout/PageHeader';
import { OG_BASE, ROOT_OG_IMAGE } from '../../../metadata/site';
import ScopeBar from '../../../prefs/ScopeBar';
import { leagueChips } from '../../../prefs/league-chips';
import SectionHeader from '../../../ui/SectionHeader';
import CcsBracket from '../CcsBracket';
import CcsLeagueSection from '../CcsLeagueSection';
import KeyDates from '../KeyDates';
import NoPostseasonLeagues from '../NoPostseasonLeagues';
import SectionPlayoffs from '../SectionPlayoffs';
import TournamentLeagueSection from '../TournamentLeagueSection';
import UnbracketedLeagueSection from '../UnbracketedLeagueSection';
import { playoffsPageModel, type PlayoffsPageModel } from '../playoffs-page-view';

/**
 * /playoffs — "Are we in, and who do we play?" (SPEC §6.3, §10.7; DESIGN-socal §2.4): every league's postseason under the
 * league row, whose tabs are anchors to the leagues' sections, one block per region. A section's bracket, once it exists,
 * is the first thing in its region's block; a league's projection is drawn only until the seeding meeting.
 *
 * NorCal (`#norcal`): the CCS bracket, one section per CCS league, the at-large paragraph, the key dates, one section per
 * league tournament (MCAL's), one per unbracketed league (the EAL's), the leagues with no postseason. SoCal (`#socal`): the
 * San Diego Section's playoffs, then the leagues with no postseason. The scope stylesheet hides a region's block whole, so
 * a league is always drawn in its own region's. No SoCal sentence says "at-large", "automatic qualifier" or "seed".
 *
 * There is no merged 1-16 order: no rule ranks a De Anza team against a Mt. Hamilton team, and the CCS committee seeds by
 * criteria this site cannot compute. A build with no CCS block (the VAL) has its leagues' own tournaments and nothing else.
 */

const PAGE_TITLE = 'Playoffs';

export function playoffsMetadata(): Metadata {
  const { description } = playoffsPageModel();
  return {
    title: PAGE_TITLE,
    description,
    alternates: { canonical: '/playoffs' },
    openGraph: { ...OG_BASE, ...ROOT_OG_IMAGE, title: PAGE_TITLE, description, url: '/playoffs' },
  };
}

/** The league row: each tab lands on its league's section; the region switch and the short Updated stamp sit at its end. */
function LeagueRow({ hrefs }: { hrefs: PlayoffsPageModel['hrefs'] }) {
  return (
    <ScopeBar
      league={{ mode: 'anchor', label: 'Leagues', leagues: leagueChips(), hrefs }}
      stamp={<LastUpdated at={getFetchedAt()} now={BUILD_INSTANT} variant="time" />}
    />
  );
}

export function PlayoffsPage() {
  const { hrefs, tournamentLeagues, ccs } = playoffsPageModel();
  if (ccs === null) {
    return (
      <div className="pb-section-lg">
        <PageHeader title={PAGE_TITLE} />
        <LeagueRow hrefs={hrefs} />
        <div id="norcal" data-region-scope="norcal" role="region" aria-label="Northern California">
          {tournamentLeagues.map((league) => (
            <TournamentLeagueSection key={league.id} league={league} />
          ))}
        </div>
      </div>
    );
  }
  const { today, met, keyDates } = ccs;
  return (
    <div className="pb-section-lg">
      <PageHeader title={PAGE_TITLE} />
      <LeagueRow hrefs={hrefs} />

      <div id="norcal" data-region-scope="norcal" role="region" aria-label="Northern California">
        <CcsBracket bracket={ccs.bracket} today={today} />

        {ccs.leagues.map((league) => (
          <CcsLeagueSection key={league.summary.id} league={league} met={met} ladderNote={ccs.ladderNote} />
        ))}

        {ccs.atLarge === null ? null : (
          <section id="at-large" className="sx-section sx-target">
            <SectionHeader kicker="At-large berths" />
            <p className="m-0 max-w-prose text-body text-ink-2">{ccs.atLarge}</p>
          </section>
        )}

        <section id="key-dates" className="sx-section sx-target">
          <span id="dates" className="block" />
          <SectionHeader kicker="Key dates" />
          <KeyDates keyDates={keyDates.ccs} leagueDates={keyDates.leagues} confirmed={keyDates.confirmed} seeded={met} today={today} />
        </section>

        {tournamentLeagues.map((league) => (
          <TournamentLeagueSection key={league.id} league={league} />
        ))}

        {ccs.unbracketed.map((league) => (
          <UnbracketedLeagueSection key={league.summary.id} league={league} />
        ))}

        <NoPostseasonLeagues groups={ccs.noPostseason.norcal} />
      </div>

      <div id="socal" data-region-scope="socal" role="region" aria-label="Southern California">
        {ccs.sanDiego ? <SectionPlayoffs {...ccs.sanDiego} /> : null}
        <NoPostseasonLeagues groups={ccs.noPostseason.socal} />
      </div>
    </div>
  );
}
