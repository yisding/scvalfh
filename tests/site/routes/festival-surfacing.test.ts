/**
 * How the rest of the site leads to the National Hockey Festival's pages and the other tournaments' (DESIGN §35.8): the
 * home page's notice (src/site/features/home/EventNotice.tsx: a section head with where and when and one link to the
 * festival's pages at /tournaments/festival/2026, shown only while the build instant is within a week before the first
 * day and three days after the last), the More sheet's Tournaments and Clubs rows (DESIGN §57, §75.3), and the page of
 * each of this site's clubs, which has its tournaments and its players (DESIGN §75.1).
 */
import { createElement } from 'react';
import { renderToStaticMarkup } from 'react-dom/server';
import { describe, expect, it } from 'vitest';

import { dateSpan } from '../../../src/core/dates';
import ClubPage from '../../../app/clubs/[slug]/page';
import NationalClubPage from '../../../app/national-clubs/[club]/page';
import PrivacySection from '../../../src/site/features/about/sections/PrivacySection';
import { STORED_THINGS } from '../../../src/site/features/about/stored-things';
import { FOLLOW_CONFIG } from '../../../src/site/features/tournaments/event/event-follow-script';
import EventNotice, { eventNoticeMeta, eventNoticeShown } from '../../../src/site/features/home/EventNotice';
import { MORE_LINKS } from '../../../src/site/shell/nav-links';
import { festivalClubs, getFestival } from '../../../src/store/tournaments/live-event-files';
import { getPastEditions } from '../../../src/store/tournaments/past-results';
import { teamClubSlugs } from '../../../src/domain/tournaments/past-results-schema';
import { liveEditions } from '../../../src/store/tournaments/tournaments';
import { FESTIVAL_EVENTS } from '../../../src/domain/tournaments/live-events';
import { getClubSlugs } from '../../../src/store/clubs/clubs';
import { textOf } from '../../support/html-text';

const { tournament } = getFestival();
const BASE = FESTIVAL_EVENTS.festival.base;

describe('the festival notice on /', () => {
  it('says where and when from the festival file', () => {
    expect(eventNoticeMeta(tournament)).toBe('Naples, Fla. · Nov 26–28');
    expect(dateSpan('2026-11-30', '2026-12-02')).toBe('Nov 30–Dec 2');
    expect(dateSpan('2026-11-26', '2026-11-26')).toBe('Nov 26');
  });

  it('is up from the venue’s midnight a week before the first day to the end of the third day after the last', () => {
    // 2026-11-19T00:00 Eastern is 05:00Z; 2026-12-01 ends at 2026-12-02T05:00Z.
    expect(eventNoticeShown('2026-11-19T04:59:59Z', tournament)).toBe(false);
    expect(eventNoticeShown('2026-11-19T05:00:00Z', tournament)).toBe(true);
    expect(eventNoticeShown('2026-11-26T15:00:00Z', tournament)).toBe(true);
    expect(eventNoticeShown('2026-12-02T04:59:59Z', tournament)).toBe(true);
    expect(eventNoticeShown('2026-12-02T05:00:00Z', tournament)).toBe(false);
  });

  it('renders a section head with one link to the festival’s pages during the event, and nothing outside its window', () => {
    const html = renderToStaticMarkup(createElement(EventNotice, { now: '2026-11-26T15:00:00Z', event: 'festival' }));
    // Field hockey's build: the awards notice (src/site/features/home/AwardsNotice.tsx) is above it and takes
    // data-first.
    expect(html).toMatch(/^<section class="sx-section" data-festival-notice="">/);
    expect(html).toMatch(/<h2[^>]*>National Hockey Festival<\/h2>/);
    expect(BASE).toBe('/tournaments/festival/2026');
    expect(html).toContain(`href="${BASE}"`);
    expect(textOf(html)).toContain('Results and brackets');
    expect(html).not.toMatch(/sx-band|bg-/);
    expect(renderToStaticMarkup(createElement(EventNotice, { now: '2027-01-01T00:00:00Z', event: 'festival' }))).toBe('');
  });
});

describe('the More sheet', () => {
  // A phone has no other row to them: its bar keeps to the season's four tabs (DESIGN §75.3).
  it('lists the tournaments, the clubs and the two rankings, once each and before History, as plain sheet rows', () => {
    const rows = MORE_LINKS.map((l) => l.href);
    const at = rows.indexOf('/tournaments');
    expect(rows.slice(at, at + 5)).toEqual(['/tournaments', '/clubs', '/rankings', '/college-rankings', '/history/2025-26']);
    for (const href of ['/tournaments', '/clubs', '/rankings', '/college-rankings']) expect(rows.filter((h) => h === href)).toHaveLength(1);
    expect(MORE_LINKS[at]).toEqual({ href: '/tournaments', label: 'Tournaments' });
    expect(MORE_LINKS[at + 1]).toEqual({ href: '/clubs', label: 'Clubs' });
    // DESIGN §78.
    expect(MORE_LINKS[at + 2]).toEqual({ href: '/rankings', label: 'Club rankings' });
    expect(MORE_LINKS[at + 3]).toEqual({ href: '/college-rankings', label: 'College rankings' });
    // The other states' clubs are one switch away on that page, not a row of their own.
    expect(rows).not.toContain('/national-clubs');
    expect(rows.filter((h) => h.startsWith('/festival') || h.startsWith('/tournaments/'))).toEqual([]);
  });
});

describe('the one page of a club of this site (DESIGN §75.1)', () => {
  const render = async (page: unknown, params: object) => renderToStaticMarkup(await (page as (p: object) => Promise<React.ReactElement>)({ params: Promise.resolve(params) }));
  const clubPage = (slug: string) => render(ClubPage, { slug });
  /** The /clubs clubs with a team at a tournament here: named by an archived team, or by a live event's club. */
  const live = new Set(liveEditions().flatMap((e) => festivalClubs(e.festivalKey)).flatMap((c) => (c.siteClub ? [c.siteClub] : [])));
  const archived = new Set(getPastEditions().flatMap((e) => e.divisions.flatMap((d) => d.teams.flatMap(teamClubSlugs))));
  const played = (slug: string) => live.has(slug) || archived.has(slug);
  const sections = (html: string) => [...html.matchAll(/<section aria-labelledby="([^"]+)"/g)].map((m) => m[1]!);

  it('has what its teams play and won, and then its players, for every club with a team at a tournament here', async () => {
    const own = getClubSlugs().filter(played);
    expect(own).toEqual(expect.arrayContaining(['hayward-hawks', 'htc', 'norcal-impact', 'sf-hawks']));
    for (const slug of own) {
      const parts = sections(await clubPage(slug));
      expect(parts[0], slug).toBe('next');
      expect(parts.some((id) => id.startsWith('season-')), slug).toBe(true);
      expect(parts.indexOf('players'), slug).toBeGreaterThan(parts.findLastIndex((id) => id.startsWith('season-')));
    }
  });

  it('has none of it for a club with no tournament here, and leads no club to an event’s page for it', async () => {
    const without = getClubSlugs().filter((slug) => !played(slug));
    expect(without.length).toBeGreaterThan(0);
    for (const slug of without) expect(sections(await clubPage(slug)).filter((id) => id === 'next' || id.startsWith('season-')), slug).toEqual([]);
    // No event has a page of its own for a club (DESIGN §74.1).
    for (const slug of getClubSlugs()) expect(await clubPage(slug), slug).not.toMatch(/href="\/tournaments\/[^"/]+\/[^"/]+\/clubs\//);
  });

  it('HTC’s is California’s HTC alone: Connecticut’s HTC has its page with the other states’ clubs', async () => {
    expect(await clubPage('htc')).toMatch(/<h1[^>]*>HTC CA<\/h1>/);
    const connecticut = await render(NationalClubPage, { club: 'htc-fhc' });
    expect(connecticut).toMatch(/<h1[^>]*>HTC Field Hockey<\/h1>/);
    expect(connecticut).not.toContain('href="/clubs/');
  });
});

describe('the privacy copy on /about', () => {
  it('counts the followed teams of each live event among what the browser stores', () => {
    const text = textOf(renderToStaticMarkup(createElement(PrivacySection))).replace(/\s+/g, ' ');
    expect(text).toContain('This site stores exactly eight things, all only in your browser: a theme choice, a pinned team,');
    expect(text).toContain(
      'the region you chose (Northern or Southern California), the National Hockey Festival teams you follow, the Shooting Star Thanksgiving teams you follow, the National Indoor Tournament Qualifiers teams you follow and the NFHCA Winter Escape Showcase teams you follow.',
    );
    // The theme, the pinned team, the league and the region, then a list for each event.
    expect(STORED_THINGS).toHaveLength(4 + Object.keys(FOLLOW_CONFIG).length);
  });
});
