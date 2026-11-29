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

  it('quotes the dates and the divisions it prints', () => {
    const quoted = (id: (typeof UPCOMING_EVENT_IDS)[number]) => squash(UPCOMING_EVENTS[id].sources.map((s) => s.quote).join(' '));
    expect(quoted('winterescape')).toContain('JANUARY 15 – 17, 2027');
    expect(quoted('winterescape')).toContain('11v11 games for 2027-2030 grads');
    expect(quoted('winterescape')).toContain('7v7 games for U10-U14 division');
    expect(quoted('sunshine')).toContain('Friday, January 22 through Sunday, January 24, 2027');
    for (const d of UPCOMING_EVENTS.sunshine.divisions) expect(quoted('sunshine')).toContain(d);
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
});

describe('the pages', () => {
  it('say first that the schedule is not posted, then the organizer’s facts', () => {
    for (const html of [winter, sunshine]) {
      expect(html).toMatch(/<h1[^>]*>/);
      expect(stripTags(html)).toContain('Schedule not posted yet.');
      expect(html.indexOf('data-upcoming-status')).toBeLessThan(html.indexOf('id="divisions"'));
    }
    expect(stripTags(winter)).toContain('NFHCA Winter Escape Showcase');
    expect(stripTags(winter)).toContain('Sanford, Fla.');
    expect(stripTags(winter)).toContain('Jan 15–17, 2027');
    expect(stripTags(winter)).toContain('Boombah Sports Complex');
    expect(stripTags(sunshine)).toContain('Kissimmee, Fla.');
    expect(stripTags(sunshine)).toContain('Jan 22–24, 2027');
    for (const d of UPCOMING_EVENTS.sunshine.divisions) expect(stripTags(sunshine)).toContain(d);
    expect(stripTags(sunshine)).toContain('8 AM – 7 PM ET');
  });

  it('shows no game, pool or score it does not have, and no game hours the organizer has not posted', () => {
    for (const html of [winter, sunshine]) {
      expect(html).not.toMatch(/data-fest-card|sx-tabs|Pool [A-Z]\b/);
    }
    expect(winter).not.toContain('id="hours"');
  });

  it('never prints a doubled period after a state abbreviation', () => {
    for (const html of [winter, sunshine]) expect(stripTags(html)).not.toContain('..');
  });

  it('link the organizer, the sources and last year’s results', () => {
    expect(winter).toContain(`href="${UPCOMING_EVENTS.winterescape.infoUrl}"`);
    expect(sunshine).toContain(`href="${UPCOMING_EVENTS.sunshine.infoUrl}"`);
    expect(sunshine).toContain(`href="${UPCOMING_EVENTS.sunshine.lastEdition!.url}"`);
    for (const s of UPCOMING_EVENTS.sunshine.sources) expect(sunshine).toContain(`href="${s.url}"`);
  });

  it('list the Northern California clubs the club calendar enters, linked to their pages', () => {
    expect(sunshine).toContain('id="norcal"');
    expect(sunshine).toContain('href="/clubs/sf-hawks"');
    expect(winter).not.toContain('id="norcal"');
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
  it('the More sheet lists both after Shooting Star', () => {
    const rows = MORE_LINKS.map((l) => l.href);
    const star = rows.indexOf('/shootingstar');
    expect(rows.slice(star + 1, star + 3)).toEqual(['/winterescape', '/sunshine']);
    expect(MORE_LINKS.find((l) => l.href === '/winterescape')?.label).toBe('Winter Escape');
    expect(MORE_LINKS.find((l) => l.href === '/sunshine')?.label).toBe('Sunshine Showcase');
  });

  it('the sitemap and the prerender gate expect both pages', () => {
    const urls = sitemap().map((r) => new URL(r.url).pathname);
    expect(urls).toContain('/winterescape');
    expect(urls).toContain('/sunshine');
    expect(FIXED_PAGES).toContain('winterescape');
    expect(FIXED_PAGES).toContain('sunshine');
  });
});
