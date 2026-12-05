/**
 * Page-level wiring of the team page (app/teams/[slug]/page.tsx): every registry team of every
 * league renders both a Player stats and a Roster section, once each, in that order, and neither
 * says another league's data is missing because it is "SCVAL only". Every roster section links
 * /clubs (DESIGN §17.4), empty rosters included. tests/ui/roster-view.test.ts and
 * player-stats-view.test.ts hold the view builders; this renders the real route.
 */

import { renderToStaticMarkup } from 'react-dom/server';
import { describe, expect, it } from 'vitest';

import TeamPage from '../../app/teams/[slug]/page';
import { getEnrichedTeamRoster } from '../../lib/players/rosters';
import { getPlayerStats } from '../../lib/players/player-stats';
import { TEAMS } from '../../lib/teams';
import { SCVAL_ONLY_CLAIM } from '../../scripts/copy-rules';

async function render(slug: string): Promise<string> {
  const element = await TeamPage({ params: Promise.resolve({ slug }) } as never);
  return renderToStaticMarkup(element);
}

/** One team per league that has both sections full, and teams with each empty state. */
const SAMPLE = [
  'st-ignatius', // SCVAL
  'leigh', // BVAL
  'stevenson', // PCAL
  'university-sf', // MCAL
];

describe('the team page, every league', () => {
  it('renders Player stats then Roster, once each, for a team of each league', async () => {
    for (const slug of SAMPLE) {
      const html = await render(slug);
      const stats = [...html.matchAll(/<section[^>]*\bid="player-stats"/g)];
      const roster = [...html.matchAll(/<section[^>]*\bid="roster"/g)];
      expect(stats, slug).toHaveLength(1);
      expect(roster, slug).toHaveLength(1);
      expect(stats[0].index!, slug).toBeLessThan(roster[0].index!);
      expect(html, slug).not.toMatch(SCVAL_ONLY_CLAIM);
    }
  });

  it('every one of the 49 teams renders both sections, and the roster links the club pages', async () => {
    for (const team of TEAMS) {
      const html = await render(team.slug);
      expect(html, team.slug).toContain('id="player-stats"');
      expect(html, team.slug).toContain('id="roster"');
      const roster = html.slice(html.search(/<section[^>]*\bid="roster"/));
      expect(roster, team.slug).toMatch(/<a [^>]*href="\/clubs"[^>]*>Club teams/);
    }
  });

  it('shows club lines only where a rostered player has a club, and no footnote about them (it is on /about)', async () => {
    const footnote = 'Club lines link to the club’s page on this site';
    const si = await render('st-ignatius');
    expect(si).toContain('href="/clubs/sf-hawks"');
    expect(si).not.toContain(footnote);
    const vc = await render('valley-christian');
    expect(vc).not.toContain(footnote);
    expect(vc).not.toContain('href="/clubs/');
  });

  it('says honestly what a team without a roster or stats has', async () => {
    // A team MaxPreps lists nobody for: its page says so, whether or not a school's own list stands in for it.
    const noRoster = TEAMS.find((t) => getEnrichedTeamRoster(t.slug)!.status === 'empty');
    if (noRoster) {
      expect(await render(noRoster.slug)).toContain(`MaxPreps lists no players for`);
    }
    const noStats = getPlayerStats().teams.find((t) => t.status === 'none');
    if (noStats) {
      // ONE plain line under the section's heading; the section itself never vanishes.
      const html = await render(noStats.slug);
      const at = html.search(/<section[^>]*\bid="player-stats"/);
      expect(html.slice(at, html.indexOf('</section>', at))).toContain('<p class="sx-empty">No stats reported');
    }
  });
});
