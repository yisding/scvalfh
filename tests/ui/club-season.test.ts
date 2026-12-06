/**
 * The club season in the volleyball build (docs/MULTI-SPORT.md, "Club volleyball on the volleyball build", owner,
 * 2026-12-06; DESIGN §34, §40). /club-calendar is on there since 2026-12-06, from data/volleyball/club-events.json
 * (the NCVA's girls' events, DATA-SOURCES §1.18): it renders, names its own sport and sources, and passes
 * volleyball's copy rule (scripts/copy-rules.ts NO_TIES_SPORT_CLAIMS) in the unit run. Field hockey's page reads as it
 * did: the two sentences whose sport words now come from components/club-calendar/calendar-words.ts are held to their
 * old words here, and tests/ui/club-calendar-view.test.ts holds the rest of it, untouched.
 *
 * The volleyball build is loaded with the home page's switch forced each way (tests/home-build.ts): the calendar does
 * not read it, so it reads the same whichever way the switch stands. Structural only: no event, date or count of the
 * file is pinned here; tests/club-events-file.test.ts holds the file.
 */
import { createElement } from 'react';
import { renderToStaticMarkup } from 'react-dom/server';
import { afterAll, beforeAll, describe, expect, it } from 'vitest';

import ClubCalendarPage, { generateMetadata as fieldHockeyCalendarMetadata } from '../../app/club-calendar/page';
import { restoreBuild, stubBuild } from '../home-build';
import { textOf } from './html-text';

describe.each(['club-season', 'scores'] as const)('/club-calendar in the volleyball build, home forced to %s', (home) => {
  let html: string;
  let meta: ReturnType<typeof import('../../app/club-calendar/page').generateMetadata>;
  let file: ReturnType<typeof import('../../lib/players/club-events').getClubEventsFile>;
  let rules: typeof import('../../scripts/copy-rules');
  let checkedOn: string;

  beforeAll(async () => {
    stubBuild('volleyball', home);
    const page = await import('../../app/club-calendar/page');
    const events = await import('../../lib/players/club-events');
    const view = await import('../../components/club-calendar/calendar-view');
    rules = await import('../../scripts/copy-rules');
    html = renderToStaticMarkup(createElement(page.default));
    meta = page.generateMetadata();
    file = events.getClubEventsFile();
    checkedOn = view.buildClubCalendarView().checkedOn;
  });

  afterAll(restoreBuild);

  it('describes itself as the volleyball club calendar, unofficial and incomplete', () => {
    expect(meta.title).toBe('Club calendar');
    expect(String(meta.description)).toContain('volleyball');
    expect(String(meta.description)).toMatch(/ Unofficial and incomplete\.$/);
    expect(meta.alternates?.canonical).toBe('/club-calendar');
  });

  it('renders every event as an anchor and every resource, and prints the day the list was read', () => {
    expect(file.events.length).toBeGreaterThan(0);
    expect(html).toContain(`As listed ${checkedOn}`);
    for (const e of file.events) expect(html, e.id).toContain(`id="${e.id}"`);
    for (const r of file.resources) expect(html, r.id).toContain(`href="${r.url.replace(/&/g, '&amp;')}"`);
  });

  it('says where its events were read from, and what changes, in its own words', () => {
    const text = textOf(html);
    expect(text).toContain('because dates and sites change.');
    expect(text).toContain('was read from the NCVA’s own pages and its public list of events on TM2Sign, on ');
    expect(text).not.toMatch(/field hockey/i);
  });

  it('passes the volleyball copy rule: no other build’s program, no tied game, no goal words', () => {
    // The rule as the volleyball build reads it (OTHER_PROGRAMS: "boys", not "girls").
    expect(rules.noTiesSportClaims('the boys’ season', [])).toHaveLength(1);
    expect(rules.noTiesSportClaims('the girls’ season', [])).toEqual([]);
    const shown = `${rules.visibleText(html)}\n${rules.attributeText(html)}`;
    expect(rules.noTiesSportClaims(shown, [])).toEqual([]);
    expect(rules.noTiesSportClaims(`${String(meta.title)}\n${String(meta.description)}`, [])).toEqual([]);
  });

  it('shows no maintainer quote', () => {
    for (const e of file.events) {
      for (const s of e.sources) {
        if (s.quote.length >= 40) expect(html, e.id).not.toContain(s.quote.replace(/&/g, '&amp;'));
      }
    }
  });
});

describe('/club-calendar in the field hockey build', () => {
  const text = textOf(renderToStaticMarkup(createElement(ClubCalendarPage)));

  it('reads as it did where its words now come from calendar-words.ts', () => {
    expect(text).toContain('because dates and fields change.');
    expect(text).toContain('was read from its organizer’s own page, or from a club’s or a field hockey association’s page, on ');
    expect(String(fieldHockeyCalendarMetadata().description)).toMatch(/^Northern California club field hockey tournaments, /);
  });
});
