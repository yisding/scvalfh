/**
 * The January 2027 events' pre-event pages (app/winterescape, app/sunshine; DESIGN §38): the registry's facts hold
 * together and are each quoted from a source, each page says first that the schedule is not posted, renders the
 * organizer's facts, and is surfaced where the other events are (More sheet, sitemap, prerender expectations).
 */

import { createElement } from 'react';
import { renderToStaticMarkup } from 'react-dom/server';
import { describe, expect, it } from 'vitest';

import sitemap from '../../app/sitemap';
import WinterEscapePage, { generateMetadata as winterMetadata } from '../../app/winterescape/page';
import SunshinePage, { generateMetadata as sunshineMetadata } from '../../app/sunshine/page';
import { clubsHeading } from '../../components/festival/pages/UpcomingEventPage';
import { MORE_LINKS } from '../../components/layout/BottomTabBar';
import { FESTIVAL_EVENTS } from '../../lib/festival/events';
import { UPCOMING_EVENT_IDS, UPCOMING_EVENTS } from '../../lib/festival/upcoming-events';
import { getClubEvents } from '../../lib/players/club-events';
import { getClub } from '../../lib/players/clubs';
import { FIXED_PAGES } from '../../scripts/lib/prerender-expectations';
import { stripTags } from './html-text';

const winter = renderToStaticMarkup(createElement(WinterEscapePage));
const sunshine = renderToStaticMarkup(createElement(SunshinePage));

/** Quotes are compared with runs of whitespace as one space. */
const squash = (s: string) => s.replace(/\s+/g, ' ');

describe('the registry', () => {
  it('lists two events with their own bases, none taken by a running event', () => {
    expect(UPCOMING_EVENT_IDS).toEqual(['winterescape', 'sunshine']);
    const bases = UPCOMING_EVENT_IDS.map((id) => UPCOMING_EVENTS[id].base);
    expect(bases).toEqual(['/winterescape', '/sunshine']);
    for (const id of UPCOMING_EVENT_IDS) expect(UPCOMING_EVENTS[id].id).toBe(id);
    const running = Object.values(FESTIVAL_EVENTS).map((e) => e.base);
    for (const b of bases) expect(running).not.toContain(b);
  });

  it.each(UPCOMING_EVENT_IDS)('%s: dates in order, sources quoted, https links', (id) => {
    const e = UPCOMING_EVENTS[id];
    expect(e.startDate).toMatch(/^\d{4}-\d{2}-\d{2}$/);
    expect(e.endDate >= e.startDate).toBe(true);
    expect(e.checkedOn <= e.startDate).toBe(true);
    expect(e.divisions.length).toBeGreaterThan(0);
    expect(e.sources.length).toBeGreaterThan(0);
    for (const s of e.sources) {
      expect(s.url).toMatch(/^https:\/\//);
      expect(s.quote.length).toBeGreaterThan(0);
    }
    expect(e.infoUrl).toMatch(/^https:\/\//);
    // The organizer's page is a source: its dates are quoted from it.
    expect(e.sources.some((s) => s.url === e.infoUrl)).toBe(true);
    if (e.lastEdition) expect(e.lastEdition.url).toMatch(/^https:\/\/tourneymachine\.com\//);
  });

  it('quotes the divisions it prints', () => {
    const quoted = squash(UPCOMING_EVENTS.sunshine.sources.map((s) => s.quote).join(' '));
    for (const d of UPCOMING_EVENTS.sunshine.divisions) expect(quoted).toContain(d);
  });

  it('names a club-calendar entry that exists, on the same dates, with site clubs', () => {
    for (const id of UPCOMING_EVENT_IDS) {
      const e = UPCOMING_EVENTS[id];
      if (e.clubEventId === null) continue;
      const entry = getClubEvents().find((c) => c.id === e.clubEventId);
      expect(entry, e.clubEventId).toBeDefined();
      expect([entry!.start, entry!.end]).toEqual([e.startDate, e.endDate]);
      for (const slug of entry!.clubs) expect(getClub(slug), slug).toBeDefined();
    }
  });

  it('names its own clubs only from the site’s clubs, each with its page among the sources', () => {
    expect(UPCOMING_EVENTS.winterescape.clubs).toEqual(['htc']);
    expect(UPCOMING_EVENTS.sunshine.clubs).toEqual([]);
    for (const id of UPCOMING_EVENT_IDS) {
      const e = UPCOMING_EVENTS[id];
      for (const slug of e.clubs) {
        const club = getClub(slug);
        expect(club, slug).toBeDefined();
        const host = new URL(club!.website!).host;
        expect(e.sources.some((s) => new URL(s.url).host === host), `${slug} has a source on ${host}`).toBe(true);
      }
    }
  });

  it('quotes the hours it prints, and links a coach list that is a source', () => {
    for (const id of UPCOMING_EVENT_IDS) {
      const e = UPCOMING_EVENTS[id];
      expect(e.hours.map((h) => h.day.slice(0, 3))).toEqual(['Fri', 'Sat', 'Sun']);
      expect(e.hoursNotes.length).toBeGreaterThan(0);
      expect(e.coachList!.url).toMatch(/^https:\/\//);
      const page = e.coachList!.url.split('#')[0];
      expect(e.sources.some((s) => s.url === page), page).toBe(true);
    }
    const winterQuotes = squash(UPCOMING_EVENTS.winterescape.sources.map((s) => s.quote).join(' '));
    for (const q of ['10:00 a.m. – 10:00 p.m.', '8am – 2pm', '4pm – 10pm', '8:00 a.m. – 3:00 p.m.']) expect(winterQuotes).toContain(q);
    const sunshineQuotes = squash(UPCOMING_EVENTS.sunshine.sources.map((s) => s.quote).join(' '));
    for (const q of ['U-10 - 12:00 p.m. ET', 'U-16 - 3:00 p.m. ET', 'U-19 - 5:00 p.m. ET']) expect(sunshineQuotes).toContain(q);
  });
});

describe('the pages', () => {
  it('say first that the schedule is not posted, then the organizer’s facts', () => {
    for (const html of [winter, sunshine]) {
      expect(html).toMatch(/<h1[^>]*>/);
      expect(stripTags(html)).toContain('Schedule not posted yet.');
      expect(html.indexOf('data-upcoming-status')).toBeLessThan(html.indexOf('id="divisions"'));
    }
    for (const d of UPCOMING_EVENTS.sunshine.divisions) expect(stripTags(sunshine)).toContain(d);
  });

  it('shows no game, pool or score it does not have', () => {
    for (const html of [winter, sunshine]) {
      expect(html).not.toMatch(/data-fest-card|sx-tabs|Pool [A-Z]\b/);
    }
  });

  it('print the game hours the organizer posts, by day, and what it says about them', () => {
    for (const [html, id] of [[winter, 'winterescape'], [sunshine, 'sunshine']] as const) {
      const e = UPCOMING_EVENTS[id];
      expect(html).toContain('id="hours"');
      const text = stripTags(html);
      for (const h of e.hours) {
        expect(text).toContain(h.day);
        expect(text).toContain(h.hours);
      }
      for (const n of e.hoursNotes) expect(text).toContain(n);
    }
    expect(stripTags(winter)).toContain('8 AM – 2 PM and 4 – 10 PM ET');
    expect(stripTags(sunshine)).toContain('U-10 noon');
  });

  it('link the organizer, the sources and last year’s results', () => {
    expect(winter).toContain(`href="${UPCOMING_EVENTS.winterescape.infoUrl}"`);
    expect(sunshine).toContain(`href="${UPCOMING_EVENTS.sunshine.infoUrl}"`);
    expect(sunshine).toContain(`href="${UPCOMING_EVENTS.sunshine.lastEdition!.url}"`);
    for (const s of UPCOMING_EVENTS.sunshine.sources) expect(sunshine).toContain(`href="${s.url}"`);
    for (const s of UPCOMING_EVENTS.winterescape.sources) expect(winter).toContain(`href="${s.url}"`);
  });

  it('link the organizer’s list of college coaches', () => {
    expect(winter).toContain(`href="${UPCOMING_EVENTS.winterescape.coachList!.url}"`);
    expect(sunshine).toContain(`href="${UPCOMING_EVENTS.sunshine.coachList!.url}"`);
    for (const html of [winter, sunshine]) expect(stripTags(html)).toContain('College coaches signed up to attend:');
  });

  it('list the clubs entered, linked to their pages: the club calendar’s, and the registry’s own', () => {
    // Sunshine: SF Hawks, from the club calendar, under its Northern California heading with the calendar's link.
    expect(sunshine).toContain('id="clubs"');
    expect(sunshine).toContain('href="/clubs/sf-hawks"');
    expect(sunshine).toMatch(/id="clubs"><div><h2[^>]*>Northern California clubs</);
    expect(sunshine).toContain('href="/club-calendar"');
    expect(stripTags(sunshine)).toContain('the clubs are from the club calendar, which cites each club’s page');
    // Winter Escape: HTC, a San Diego club the calendar does not carry, so the heading claims the state only.
    expect(winter).toContain('id="clubs"');
    expect(winter).toContain('href="/clubs/htc"');
    expect(winter).toMatch(/id="clubs"><div><h2[^>]*>California clubs</);
    expect(winter).not.toContain('Northern California clubs');
    expect(winter).not.toContain('href="/club-calendar"');
    expect(stripTags(winter)).toContain('the clubs are from their own pages, listed here too');
  });

  it('head the clubs by where every one of them is, and claim no state for a club based elsewhere', () => {
    expect(clubsHeading(['norcal'])).toBe('Northern California clubs');
    expect(clubsHeading(['norcal', 'norcal'])).toBe('Northern California clubs');
    expect(clubsHeading(['socal'])).toBe('California clubs');
    expect(clubsHeading(['norcal', 'socal'])).toBe('California clubs');
    // A club whose region is `elsewhere` (or one clubs.json does not hold) is in neither half of the state.
    expect(clubsHeading([null])).toBe('Clubs entered');
    expect(clubsHeading(['norcal', null])).toBe('Clubs entered');
    expect(clubsHeading(['socal', null])).toBe('Clubs entered');
  });

  it('have their own canonical URL and an unofficial description', () => {
    const w = winterMetadata();
    const s = sunshineMetadata();
    expect(w.alternates?.canonical).toBe('/winterescape');
    expect(s.alternates?.canonical).toBe('/sunshine');
    expect(w.title).toBe('NFHCA Winter Escape Showcase');
    expect(s.title).toBe('Sunshine Showcase');
    for (const m of [w, s]) {
      expect(m.description).toContain('The schedule is not posted yet');
      expect(m.description).toMatch(/Unofficial\.$/);
    }
  });
});

describe('surfacing', () => {
  it('the More sheet lists both', () => {
    expect(MORE_LINKS.map((l) => l.href)).toEqual(expect.arrayContaining(['/winterescape', '/sunshine']));
  });

  it('the sitemap and the prerender gate expect both pages', () => {
    const urls = sitemap().map((r) => new URL(r.url).pathname);
    expect(urls).toContain('/winterescape');
    expect(urls).toContain('/sunshine');
    expect(FIXED_PAGES).toContain('winterescape');
    expect(FIXED_PAGES).toContain('sunshine');
  });
});
