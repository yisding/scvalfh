import type { Metadata } from 'next';
import Link from 'next/link';
import { Fragment } from 'react';

import { SPORT, SPORT_AUDIENCE } from '../../../../catalog/sports/current';
import { LISTS_PLAYERS } from '../../../../catalog/sports/features';
import UpdatedTime from '../../../layout/UpdatedTime';
import PageHeader from '../../../layout/PageHeader';
import { OG_BASE, ROOT_OG_IMAGE, coveredLeagueWords } from '../../../metadata/site';
import ScopeBar from '../../../prefs/ScopeBar';
import { capitalized } from '../../../words/capitalized';
import DivisionTabs from '../../standings/DivisionTabs';
import { buildLeadersView, leaderTabs } from '../leaders-view';
import LeaderSection from '../LeaderSection';

/** The page's title, and its og:title too: og:title never carries the site-name suffix (OG_BASE). */
const PAGE_TITLE = 'Season leaders';

/** What the build's sport ranks, in the description: its school boards, and its player boards where it lists players. */
function boardWords(): { schools: string; players: string } {
  switch (SPORT.stats.model) {
    case 'basketball':
      return {
        schools: 'the schools with the best records, the most points per game, the best average margins and the highest Elo ratings',
        players: 'the players with the most points, rebounds and assists per game, steals, blocks and three-pointers',
      };
    case 'volleyball':
      return {
        schools: 'the schools with the best records, the best average margins and the highest Elo ratings',
        players: 'the players with the most kills, aces, digs and assists per set, kills and solo blocks',
      };
    default:
      return {
        schools: 'the schools with the best records, the most goals per game (raw and Elo-adjusted) and the highest Elo ratings',
        players: 'the players with the most points (raw and Elo-adjusted), goals, assists, saves and clean sheets',
      };
  }
}

export function leadersMetadata(): Metadata {
  const { schools, players } = boardWords();
  const boards = LISTS_PLAYERS ? `${schools}, and ${players}` : schools;
  return {
    title: PAGE_TITLE,
    description: `${capitalized(SPORT_AUDIENCE)} leaders across ${coveredLeagueWords()}, unofficial: ${boards}.`,
    alternates: { canonical: '/leaders' },
    openGraph: { ...OG_BASE, ...ROOT_OG_IMAGE, title: PAGE_TITLE, url: '/leaders' },
  };
}

/**
 * `/leaders` (DESIGN §16, §23, §33) — "Who leads the whole site?": leaderboards across every covered league and the
 * independents, for players (../player-boards.ts) and for schools (../school-boards.ts), in the figures the build's
 * sport counts.
 *
 * One static page, built by ../leaders-view.ts from the two files every other page reads (the sport's player-stats.json
 * and snapshot.json), so a player's line is the one on their team page and a school's record is the one in its
 * standings row. Under the title, one tab row, Teams / Players (anchors; the page's only control). Per region, two
 * sections, `#schools` and then `#players` (SoCal's `#schools-socal`, `#players-socal`, every board id suffixed too, so
 * both regions render on one page without a duplicate id), each carrying `data-region-scope` so the reader's region
 * shows. Each section (../LeaderSection.tsx) is a grid of top-five boards, every board visible at once, each a compact
 * table with all of its columns (a points board's G, A and Pts).
 *
 * Who qualifies for a board, which teams enter no player stats and how the ratings are fitted are on /about; the page
 * links it once, at the end.
 */
export function LeadersPage() {
  const view = buildLeadersView();
  const tabs = leaderTabs(view);

  return (
    // On a phone the tab row sticks under the 48px top bar, so anchors land below both (6rem).
    <div className="pb-section-lg [--sx-sticky-top:6rem] md:[--sx-sticky-top:var(--spacing-topbar-lg)]">
      <PageHeader title="Leaders" />

      {/* The region switch and the short stamp, as on Standings, Teams and Playoffs: every board below
          is one region's. A one-region build draws the stamp alone. */}
      <ScopeBar stamp={<UpdatedTime />} />

      {/* One tab row: the sticky bar on a phone, the static row from 768 (only one is displayed). */}
      <DivisionTabs variant="bar" tabs={tabs} label="Leaders" />
      <DivisionTabs variant="inline" tabs={tabs} label="Leaders" />

      {view.regions.map((region) => (
        <Fragment key={region.region}>
          <LeaderSection
            id={region.schoolsId}
            region={region.region}
            title="Teams"
            label={`Team leaders, ${region.name}`}
            boards={region.schools}
            className="mt-5"
          />
          {LISTS_PLAYERS ? (
            <LeaderSection
              id={region.playersId}
              region={region.region}
              title="Players"
              label={`Player leaders, ${region.name}`}
              boards={region.players}
            />
          ) : null}
        </Fragment>
      ))}

      <ul className="sx-linkrow mt-10">
        <li>
          <Link href="/about#ratings" prefetch={false} className="sx-action">
            How ratings are calculated
          </Link>
        </li>
      </ul>
    </div>
  );
}
