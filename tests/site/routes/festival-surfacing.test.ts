/**
 * How the rest of the site leads to the National Hockey Festival's pages and the other tournaments' (DESIGN §35.8): the
 * home page's notice (src/site/features/home/EventNotice.tsx: a section head with where and when and one link to the
 * festival's pages at /tournaments/festival/2026, shown only while the build instant is within a week before the first
 * day and three days after the last), the More sheet's Tournaments and National clubs rows (DESIGN §57, §74.6), and the
 * row of two tabs that heads a California club's two pages, its players at /clubs and its tournaments at
 * /national-clubs (DESIGN §74.1).
 */
import { createElement } from 'react';
import { renderToStaticMarkup } from 'react-dom/server';
import { describe, expect, it } from 'vitest';

import { dateSpan } from '../../../src/core/dates';
import ClubPage from '../../../app/clubs/[slug]/page';
import NationalClubPage from '../../../app/national-clubs/[club]/page';
import PrivacySection from '../../../src/site/features/about/sections/PrivacySection';
import EventNotice, { eventNoticeMeta, eventNoticeShown } from '../../../src/site/features/home/EventNotice';
import { MORE_LINKS } from '../../../src/site/shell/nav-links';
import { festivalClubs, getFestival } from '../../../src/store/tournaments/live-event-files';
import { hasNationalClubPage } from '../../../src/store/tournaments/national-club-directory';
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
  // A phone has no other row to them: its bar keeps to the season's four tabs (DESIGN §74.6).
  it('lists the tournaments, then the national clubs, once each and before History, as plain sheet rows', () => {
    const rows = MORE_LINKS.map((l) => l.href);
    const at = rows.indexOf('/tournaments');
    expect(rows.slice(at, at + 3)).toEqual(['/tournaments', '/national-clubs', '/history/2025-26']);
    for (const href of ['/tournaments', '/national-clubs']) expect(rows.filter((h) => h === href)).toHaveLength(1);
    expect(MORE_LINKS[at]).toEqual({ href: '/tournaments', label: 'Tournaments' });
    expect(MORE_LINKS[at + 1]).toEqual({ href: '/national-clubs', label: 'National clubs' });
    expect(rows.filter((h) => h.startsWith('/festival') || h.startsWith('/tournaments/'))).toEqual([]);
  });
});

describe('the tabs of a club with a page at /clubs and one at /national-clubs', () => {
  const render = async (page: unknown, params: object) => renderToStaticMarkup(await (page as (p: object) => Promise<React.ReactElement>)({ params: Promise.resolve(params) }));
  const playersPage = (slug: string) => render(ClubPage, { slug });
  const tournamentsPage = (club: string) => render(NationalClubPage, { club });
  /** The row's tabs as [href, label, whether it is this page], or null for a page without the row. */
  const tabs = (html: string) => {
    const nav = html.match(/<nav aria-label="Club"[^>]*>(.*?)<\/nav>/)?.[1];
    return nav === undefined ? null : [...nav.matchAll(/<a ([^>]*)>([^<]*)<\/a>/g)].map((a) => [a[1]!.match(/href="([^"]*)"/)![1]!, a[2]!, a[1]!.includes('aria-current="page"')] as const);
  };
  /** The /clubs clubs with a team at a tournament here: named by an archived team, or by a live event's club. */
  const live = new Set(liveEditions().flatMap((e) => festivalClubs(e.festivalKey)).flatMap((c) => (c.siteClub ? [c.siteClub] : [])));
  const archived = new Set(getPastEditions().flatMap((e) => e.divisions.flatMap((d) => d.teams.flatMap(teamClubSlugs))));
  const played = (slug: string) => live.has(slug) || archived.has(slug);

  it('head the players page of every club with a team at a tournament here, and lead to its tournaments and back', async () => {
    const withRow = getClubSlugs().filter(played);
    expect(withRow).toEqual(expect.arrayContaining(['hayward-hawks', 'htc', 'norcal-impact', 'sf-hawks']));
    for (const slug of withRow) {
      const row = tabs(await playersPage(slug));
      const national = row?.[0]?.[0].replace('/national-clubs/', '') ?? '';
      expect(row, slug).toEqual([
        [`/national-clubs/${national}`, 'Tournaments', false],
        [`/clubs/${slug}`, 'Players', true],
      ]);
      expect(hasNationalClubPage(national), `${slug}: ${national}`).toBe(true);
      expect(tabs(await tournamentsPage(national)), national).toEqual([
        [`/national-clubs/${national}`, 'Tournaments', true],
        [`/clubs/${slug}`, 'Players', false],
      ]);
    }
  });

  it('are on no page of a club with no tournament here, and are every club page’s one way to its results', async () => {
    const without = getClubSlugs().filter((slug) => !played(slug));
    expect(without.length).toBeGreaterThan(0);
    for (const slug of getClubSlugs()) {
      const html = await playersPage(slug);
      if (!played(slug)) expect(tabs(html), slug).toBeNull();
      expect([...html.matchAll(/href="\/national-clubs\//g)], slug).toHaveLength(played(slug) ? 1 : 0);
      // No event has a page of its own for a club (DESIGN §74.1).
      expect(html, slug).not.toMatch(/href="\/tournaments\/[^"/]+\/[^"/]+\/clubs\//);
    }
  });

  it('HTC’s are California’s HTC alone: Connecticut’s HTC has no players page here', async () => {
    expect(tabs(await playersPage('htc'))?.[0]).toEqual(['/national-clubs/htc-ca', 'Tournaments', false]);
    const connecticut = await tournamentsPage('htc-fhc');
    expect(tabs(connecticut)).toBeNull();
    expect(connecticut).not.toContain('href="/clubs/');
  });
});

describe('the privacy copy on /about', () => {
  it('counts the followed festival teams among what the browser stores', () => {
    const text = textOf(renderToStaticMarkup(createElement(PrivacySection))).replace(/\s+/g, ' ');
    expect(text).toContain('This site stores exactly six things, all only in your browser:');
    expect(text).toContain(
      'the region you chose (Northern or Southern California), the National Hockey Festival teams you follow, and the Shooting Star Thanksgiving teams you follow.',
    );
  });
});
