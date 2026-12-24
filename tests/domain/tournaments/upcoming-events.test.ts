/**
 * The Sunshine Showcase's pre-event page (/tournaments/sunshine-showcase/2027, app/tournaments; DESIGN §38, §57): the
 * registry's facts hold together and are each quoted from a source, the page says first that the schedule is not
 * posted, renders the organizer's facts, and is surfaced where the other events are (the tournaments index the More
 * sheet's row opens, sitemap, prerender expectations). The NFHCA Winter Escape Showcase
 * had such a page until its schedule was posted; it is an event of src/domain/tournaments/live-events.ts now
 * (DESIGN §54, tests/site/features/tournaments/winterescape-pages.test.ts).
 */

import { createElement } from 'react';
import { renderToStaticMarkup } from 'react-dom/server';
import { describe, expect, it } from 'vitest';

import sitemap from '../../../app/sitemap';
import { clubsHeading } from '../../../src/site/features/tournaments/event/pages/UpcomingEventPage';
import { MORE_LINKS } from '../../../src/site/shell/nav-links';
import { TournamentsIndexPage } from '../../../src/site/features/tournaments/index/TournamentsPages';
import { FESTIVAL_EVENTS } from '../../../src/domain/tournaments/live-events';
import { UPCOMING_EVENT_IDS, UPCOMING_EVENTS } from '../../../src/domain/tournaments/upcoming-events';
import { getClubEvents } from '../../../src/store/clubs/club-events';
import { getClub } from '../../../src/store/clubs/clubs';
import { FIXED_PAGES } from '../../../scripts/checks/lib/prerender/fixed-pages';
import { tournamentFamilies } from '../../../scripts/checks/lib/prerender/expected-families';
import { stripTags } from '../../support/html-text';
import { upcomingRoutes } from '../../support/tournament-routes';

const R = upcomingRoutes('sunshine');
const BASE = R.base;
const sunshine = renderToStaticMarkup(await R.Hub());

/** Quotes are compared with runs of whitespace as one space. */
const squash = (s: string) => s.replace(/\s+/g, ' ');

describe('the registry', () => {
  it('lists one event with its own base, not taken by a running event', () => {
    expect(UPCOMING_EVENT_IDS).toEqual(['sunshine']);
    const bases = UPCOMING_EVENT_IDS.map((id) => UPCOMING_EVENTS[id].base);
    expect(bases).toEqual(['/tournaments/sunshine-showcase/2027']);
    expect(bases).toEqual([BASE]);
    for (const id of UPCOMING_EVENT_IDS) expect(UPCOMING_EVENTS[id].id).toBe(id);
    const running = Object.values(FESTIVAL_EVENTS).map((e) => e.base);
    for (const b of bases) expect(running).not.toContain(b);
    // The Winter Escape Showcase moved to the running events when its schedule was posted (DESIGN §38.3, §54).
    expect(running).toContain('/tournaments/winter-escape/2027');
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
    // The site writes an age as "U14" (DESIGN §74.1), USA Field Hockey as "U-14".
    for (const d of UPCOMING_EVENTS.sunshine.divisions) expect(quoted).toContain(d.replace(/^U(?=\d)/, 'U-'));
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
    const sunshineQuotes = squash(UPCOMING_EVENTS.sunshine.sources.map((s) => s.quote).join(' '));
    for (const q of ['U-10 - 12:00 p.m. ET', 'U-16 - 3:00 p.m. ET', 'U-19 - 5:00 p.m. ET']) expect(sunshineQuotes).toContain(q);
  });
});

describe('the pages', () => {
  it('says first that the schedule is not posted, then the organizer’s facts', () => {
    for (const html of [sunshine]) {
      expect(html).toMatch(/<h1[^>]*>/);
      expect(stripTags(html)).toContain('Schedule not posted yet.');
      expect(html.indexOf('data-upcoming-status')).toBeLessThan(html.indexOf('id="divisions"'));
    }
    for (const d of UPCOMING_EVENTS.sunshine.divisions) expect(stripTags(sunshine)).toContain(d);
  });

  it('shows no game, pool or score it does not have', () => {
    for (const html of [sunshine]) {
      expect(html).not.toMatch(/data-fest-card|sx-tabs|Pool [A-Z]\b/);
    }
  });

  it('prints the game hours the organizer posts, by day, and what it says about them', () => {
    for (const [html, id] of [[sunshine, 'sunshine']] as const) {
      const e = UPCOMING_EVENTS[id];
      expect(html).toContain('id="hours"');
      const text = stripTags(html);
      for (const h of e.hours) {
        expect(text).toContain(h.day);
        expect(text).toContain(h.hours);
      }
      for (const n of e.hoursNotes) expect(text).toContain(n);
    }
    expect(stripTags(sunshine)).toContain('U10 noon');
  });

  it('links the organizer, the sources and last year’s results', () => {
    expect(sunshine).toContain(`href="${UPCOMING_EVENTS.sunshine.infoUrl}"`);
    expect(sunshine).toContain(`href="${UPCOMING_EVENTS.sunshine.lastEdition!.url}"`);
    for (const s of UPCOMING_EVENTS.sunshine.sources) expect(sunshine).toContain(`href="${s.url}"`);
  });

  // DESIGN §74.1 "One naming": the organizer's title of it ("2026 Sunshine Showcase") is its own page's About section's.
  it('names last year’s edition here as its own page does, by its series and year', () => {
    expect(sunshine).toMatch(/href="\/tournaments\/sunshine-showcase\/2026"[^>]*>Sunshine Showcase 2026</);
  });

  it('links the organizer’s list of college coaches', () => {
    expect(sunshine).toContain(`href="${UPCOMING_EVENTS.sunshine.coachList!.url}"`);
    expect(stripTags(sunshine)).toContain('College coaches signed up to attend:');
  });

  it('lists the clubs entered, linked to their pages, from the club calendar', () => {
    // Sunshine: SF Hawks, from the club calendar, under its Northern California heading with the calendar's link.
    expect(sunshine).toContain('id="clubs"');
    expect(sunshine).toContain('href="/national-clubs/sf-hawks">SF Hawks</a>');
    expect(sunshine).toMatch(/id="clubs"><div><h2[^>]*>Northern California clubs</);
    expect(sunshine).toContain('href="/club-calendar"');
    expect(stripTags(sunshine)).toContain('the clubs are from the club calendar, which cites each club’s page');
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

  it('has its own canonical URL and an unofficial description', async () => {
    const s = await R.hubMetadata();
    expect(s.alternates?.canonical).toBe(BASE);
    expect(s.title).toBe('Sunshine Showcase 2027');
    expect(s.description).toContain('The schedule is not posted yet');
    expect(s.description).toMatch(/Unofficial\.$/);
  });
});

describe('surfacing', () => {
  it('the More sheet lists it: its Tournaments row opens the index, which links the page', () => {
    expect(MORE_LINKS.map((l) => l.href)).toContain('/tournaments');
    expect(MORE_LINKS.map((l) => l.href)).not.toContain('/sunshine');
    expect(renderToStaticMarkup(createElement(TournamentsIndexPage))).toContain(`href="${BASE}"`);
  });

  it('the sitemap and the prerender gate expect the page', async () => {
    const urls = (await sitemap()).map((r) => new URL(r.url).pathname);
    expect(urls).toContain(BASE);
    expect(FIXED_PAGES).toContain('tournaments');
    expect(tournamentFamilies().tournamentEditions).toContain(BASE.slice(1));
  });
});
