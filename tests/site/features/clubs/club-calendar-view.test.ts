/**
 * `src/site/features/club-calendar/calendar-view.ts` and /club-calendar over the committed
 * data/field-hockey/club-events.json (DESIGN §34), plus the links into it from /clubs and the club pages.
 *
 * The page's promises: an event whose next dates are not posted is never given dates; the split
 * between coming up and earlier is the day the list was read, which the page prints; a quote never
 * reaches the page; every event is an anchor a club page can link.
 */

import { createElement } from 'react';
import { renderToStaticMarkup } from 'react-dom/server';
import { describe, expect, it } from 'vitest';

import ClubCalendarPage, { generateMetadata } from '../../../../app/club-calendar/page';
import ClubPage from '../../../../app/clubs/[slug]/page';
import ClubsPage from '../../../../app/clubs/page';
import { buildClubCalendarView, clubEventLines, eventRow } from '../../../../src/site/features/club-calendar/calendar-view';
import { calendarDays, calendarSpan } from '../../../../src/site/words/date-spans';
import { getClubEvents, getClubEventsFile } from '../../../../src/store/clubs/club-events';
import { lastDay } from '../../../../src/domain/clubs/club-events-schema';
import { getClubSlugs } from '../../../../src/store/clubs/clubs';
import { editionOfCalendarId } from '../../../../src/domain/tournaments/editions';
import { builtEditions } from '../../../../src/store/tournaments/tournaments';
import { nationalPageOfSiteClub } from '../../../../src/store/tournaments/national-club-directory';
import { pastEditionForCalendarEvent } from '../../../../src/store/tournaments/past-results';
import { editionHref, nextLink } from '../../../../src/site/features/tournaments/archive/archive-links';
import { archiveEditions } from '../../../../src/store/tournaments/archive';
import { TOURNAMENT_KINDS } from '../../../../src/domain/clubs/club-events-schema';

const file = getClubEventsFile();
const html = renderToStaticMarkup(createElement(ClubCalendarPage));

async function renderClub(slug: string): Promise<string> {
  return renderToStaticMarkup(await ClubPage({ params: Promise.resolve({ slug }) } as never));
}

describe('date words', () => {
  it('writes one day, a span within a month, across months and across years', () => {
    expect(calendarDays('2026-12-05', null)).toBe('Sat Dec 5, 2026');
    expect(calendarDays('2026-12-05', '2026-12-06')).toBe('Sat Dec 5 – Sun Dec 6, 2026');
    expect(calendarDays('2026-12-28', '2027-01-03')).toBe('Mon Dec 28, 2026 – Sun Jan 3, 2027');
    expect(calendarSpan('2026-05-23', '2026-05-25')).toBe('May 23–25, 2026');
    expect(calendarSpan('2026-04-12', '2026-05-10')).toBe('Apr 12 – May 10, 2026');
    expect(calendarSpan('2026-04-12', null)).toBe('Apr 12, 2026');
  });
});

/** The page here with an entry's results once it is over: its archived edition's, or the event's own. */
const resultsPage = (id: string) => {
  const past = pastEditionForCalendarEvent(id);
  const edition = editionOfCalendarId(id);
  return past?.relation === 'this' ? editionHref(past.edition) : edition && edition.state !== 'announced' && builtEditions().includes(edition) ? edition.path : null;
};

describe('the calendar view', () => {
  const view = buildClubCalendarView();

  it('puts every event in exactly one place, but one over with results on this site, which its tournament page has', () => {
    const placed = [...view.underway, ...view.months.flatMap((m) => m.events), ...view.undated, ...view.earlier].map((e) => e.id);
    expect(new Set(placed).size).toBe(placed.length);
    const left = file.events.filter((e) => !placed.includes(e.id));
    expect(left.length).toBeGreaterThan(0);
    for (const e of left) {
      expect(lastDay(e)! < file.capturedAt, e.id).toBe(true);
      expect(resultsPage(e.id), e.id).not.toBeNull();
    }
    // Both kinds of page that hold them: an archived edition, and an event's own.
    expect(left.some((e) => pastEditionForCalendarEvent(e.id)?.relation === 'this')).toBe(true);
    expect(left.map((e) => e.id)).toContain('national-hockey-festival-2026');
  });

  it('splits on the day the list was read, not the build’s clock', () => {
    for (const e of getClubEvents()) {
      const last = lastDay(e);
      const inEarlier = view.earlier.some((r) => r.id === e.id);
      expect(inEarlier, e.id).toBe(last !== null && last < file.capturedAt && resultsPage(e.id) === null);
      const inUnderway = view.underway.some((r) => r.id === e.id);
      expect(inUnderway, e.id).toBe(e.start !== null && e.start < file.capturedAt && last! >= file.capturedAt);
    }
  });

  it('never gives dates to an event whose dates are not posted', () => {
    for (const row of view.undated) {
      expect(row.when).toBe('Dates not announced yet');
      expect(row.dateTime).toBeNull();
    }
  });

  it('orders the months and labels each link by what it is', () => {
    const ids = view.months.map((m) => m.id);
    expect([...ids].sort()).toEqual(ids);
    for (const e of getClubEvents()) {
      const row = eventRow(e);
      expect(row.links[0]).toEqual({ label: 'Event page', href: e.url });
      for (const l of row.links) expect(['Event page', 'Fixtures and results', 'Register']).toContain(l.label);
      expect(new Set([...row.links, ...row.sources].map((l) => l.href)).size).toBe(row.links.length + row.sources.length);
    }
  });

  it('links an entry that is a tournament edition with pages here to its page (DESIGN §57), and no other entry', () => {
    const withPage = getClubEvents().filter((e) => eventRow(e).page !== null);
    for (const e of getClubEvents()) {
      const edition = editionOfCalendarId(e.id);
      const expected = edition && builtEditions().includes(edition) ? { label: 'Tournament page on this site', href: edition.path } : null;
      expect(eventRow(e).page, e.id).toEqual(expected);
    }
    expect(withPage.map((e) => eventRow(e).page!.href)).toEqual(
      expect.arrayContaining(['/tournaments/festival/2026', '/tournaments/nitq/2026-27', '/tournaments/sunshine-showcase/2027']),
    );
    // One over is on its own page alone; one to come is linked from its entry.
    expect(html).not.toContain('href="/tournaments/festival/2026"');
    expect(html).toContain('href="/tournaments/sunshine-showcase/2027"');
  });
});

describe('/club-calendar, rendered', () => {
  it('prints the day the list was read, a heading per month and an anchor per event', () => {
    const view = buildClubCalendarView();
    expect(html).toContain(`As listed ${view.checkedOn}`);
    for (const m of view.months) expect(html).toContain(`id="month-${m.id}"`);
    for (const e of [...view.underway, ...view.months.flatMap((m) => m.events), ...view.undated, ...view.earlier]) expect(html, e.id).toContain(`id="${e.id}"`);
    expect(html).toContain('id="where-posted"');
    for (const r of file.resources) expect(html).toContain(`href="${r.url.replace(/&/g, '&amp;')}"`);
  });

  it('shows no maintainer quote', () => {
    for (const e of file.events) {
      for (const s of e.sources) {
        if (s.quote.length >= 40) expect(html, e.id).not.toContain(s.quote.replace(/&/g, '&amp;'));
      }
    }
  });

  it('describes itself honestly', () => {
    const meta = generateMetadata();
    expect(meta.title).toBe('Club calendar');
    expect(String(meta.description)).toMatch(/ Unofficial and incomplete\.$/);
  });
});

describe('the links in', () => {
  it('a line leads to the event’s entry here, or to its results when it is over and they are on this site', () => {
    const anchors = new Set([...html.matchAll(/ id="([^"]+)"/g)].map((m) => m[1]));
    for (const slug of getClubSlugs()) {
      for (const l of clubEventLines(slug)) {
        if (l.href.startsWith('/club-calendar#')) expect(anchors.has(l.id), l.href).toBe(true);
        else expect(l.href, l.id).toBe(resultsPage(l.id));
      }
    }
  });

  it('an archived edition’s “next one” leads to an entry the calendar still has', () => {
    const anchors = new Set([...html.matchAll(/ id="([^"]+)"/g)].map((m) => m[1]));
    const to = archiveEditions().flatMap(({ file: e }) => (nextLink(e)?.href.startsWith('/club-calendar#') ? [nextLink(e)!.href.split('#')[1]!] : []));
    expect(to.length).toBeGreaterThan(0);
    expect(to.filter((id) => !anchors.has(id))).toEqual([]);
  });

  it('/clubs links the calendar', () => {
    expect(renderToStaticMarkup(createElement(ClubsPage))).toContain('href="/club-calendar"');
  });

  it('a club page lists each event it hosts or enters, linking its anchor; its tournaments are on its tournament page, when it has one', async () => {
    for (const slug of getClubSlugs()) {
      const lines = clubEventLines(slug, nationalPageOfSiteClub(slug) ? (e) => !TOURNAMENT_KINDS.has(e.kind) : undefined);
      const page = await renderClub(slug);
      if (lines.length === 0) {
        expect(page, slug).not.toContain('id="events"');
        continue;
      }
      expect(page, slug).toContain('id="events"');
      for (const l of lines) expect(page, slug).toContain(`href="${l.href}"`);
    }
  });
});
