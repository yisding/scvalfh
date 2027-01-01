/**
 * The NITQ season's line on /tournaments (src/site/features/tournaments/index/tournaments-view.ts seasonSummary): how
 * many sites are played and which is next, over built site files and days, for a season one of whose sites never posts
 * its schedule.
 */
import { describe, expect, it } from 'vitest';

import type { FestivalFile } from '../../../../src/domain/tournaments/event-file-schema';
import { NITQ_SEASON } from '../../../../src/domain/tournaments/nitq-season';
import { seasonSummary } from '../../../../src/site/features/tournaments/index/tournaments-view';
import type { NitqSiteData } from '../../../../src/store/tournaments/live-event-files';
import { registryEditions } from '../../../../src/store/tournaments/tournaments';

const EDITION = registryEditions().find((e) => e.kind === 'season')!;
const status = (sites: NitqSiteData[], day: string) => seasonSummary(EDITION, sites, day).status;

/** Every site but the `unposted` one: played once its last day is before `day`, under way from the day after its first. */
function sitesOn(day: string, unposted: string): NitqSiteData[] {
  const games = (site: { startDate: string; endDate: string }) =>
    site.endDate < day ? ['final'] : site.startDate < day ? ['final', 'scheduled'] : ['scheduled'];
  return NITQ_SEASON.sites
    .filter((site) => site.slug !== unposted)
    .map((site) => ({
      site,
      key: `nitq/${site.slug}`,
      file: { tournament: site, games: games(site).map((status) => ({ status })) } as unknown as FestivalFile,
    }));
}

describe('the season’s line with a site whose schedule is never posted', () => {
  it('names the site as next through its first day', () => {
    expect(status(sitesOn('2027-01-02', 'meadowbrook'), '2027-01-02')).toBe(
      '4 of 14 sites played · Next: Meadowbrook, Fitchburg and State College, Jan 2',
    );
  });

  it('names the next weekend’s sites from the day after', () => {
    const next = 'Next: Hampton, Charlotte, Millersville, York and Virginia Beach, Jan 9';
    expect(status(sitesOn('2027-01-03', 'meadowbrook'), '2027-01-03')).toBe(`4 of 14 sites played · ${next}`);
    expect(status(sitesOn('2027-01-05', 'meadowbrook'), '2027-01-05')).toBe(`6 of 14 sites played · ${next}`);
  });

  it('names none after the season’s last day', () => {
    expect(status(sitesOn('2027-01-20', 'york'), '2027-01-20')).toBe('13 of 14 sites played');
    expect(seasonSummary(EDITION, sitesOn('2027-01-20', 'york'), '2027-01-20').phase).toBe('played');
  });

  it('counts a site played once its last day is past, a game of it never scored', () => {
    const sites = sitesOn('2027-01-05', 'meadowbrook');
    const fitchburg = sites.find((s) => s.site.slug === 'fitchburg')!;
    fitchburg.file.games[0]!.status = 'scheduled';
    expect(status(sites, '2027-01-05')).toMatch(/^6 of 14 sites played/);
  });
});
