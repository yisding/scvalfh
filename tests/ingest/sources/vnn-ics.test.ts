/**
 * src/ingest/sources/vnn-ics.ts — the VNN / PlayOn "Mascot Media Bolt" school calendars (DATA-SOURCES §1.5).
 *
 * `tests/fixtures/vnn/palo-alto-excerpt.ics` is a trimmed excerpt of the REAL Palo Alto feed
 * (siteId 2635290): four Varsity and two JV field-hockey VEVENTs plus the real VCALENDAR header.
 * The Los Gatos naming variant ("Santa Clara", not "Santa Clara High School") is covered inline.
 *
 * decideVnn's decisions and applyVnnEvents applying them are one table of scenarios over the same excerpt.
 */

import { readFileSync } from 'node:fs';
import path from 'node:path';
import { describe, expect, it } from 'vitest';

import { VNN_SITE_IDS, VNN_SUMMARY_RE, icsInstant, parseVnnIcs, vnnIcsUrl } from '../../../src/ingest/sources/vnn-ics';
import { REPO } from '../../support/helpers';

const paly = readFileSync(path.join(REPO, 'tests', 'fixtures', 'vnn', 'palo-alto-excerpt.ics'), 'utf8');
const events = parseVnnIcs(paly, 'palo-alto');

describe('vnn: constants', () => {
  it('knows only the two verified siteIds and builds the whole-school /0/ path', () => {
    expect(VNN_SITE_IDS.map((s) => [s.slug, s.siteId])).toEqual([
      ['palo-alto', '2635290'],
      ['los-gatos', '2634860'],
    ]);
    expect(vnnIcsUrl('2635290')).toBe(
      'https://mmboltapi.azurewebsites.net/api/v2/events/calendar/2635290/0/calendar.ics',
    );
  });
});

describe('vnn: the corrected SUMMARY regex', () => {
  it('matches JV, which the original "Junior Varsity" regex silently dropped', () => {
    // 🚨 The bug: 8 of Paly's 19 field-hockey events are JV, i.e. 42 % of the data.
    expect(VNN_SUMMARY_RE.test('Girls JV Field Hockey at Santa Clara High School')).toBe(true);
    expect(VNN_SUMMARY_RE.test('Girls Junior Varsity Field Hockey at Santa Clara High School')).toBe(false);
    expect(events.filter((e) => e.level === 'JV')).toHaveLength(2);
    expect(events.filter((e) => e.level === 'Varsity')).toHaveLength(4);
  });

  it('reads vs as home and at as away, relative to the calendar\'s own school', () => {
    const away = events.find((e) => e.opponentSlug === 'santa-clara' && e.level === 'Varsity');
    expect(away?.site).toBe('away');
    expect(away?.venue).toBe('Santa Clara High School');
    const home = events.find((e) => e.opponentSlug === 'monta-vista' && e.level === 'Varsity');
    expect(home?.site).toBe('home');
    expect(home?.venue).toBe('Palo Alto High School');
  });

  it('ignores every non-field-hockey event in a 160-event whole-school feed', () => {
    const mixed = [
      'BEGIN:VCALENDAR',
      'BEGIN:VEVENT',
      'DTSTART:20260929T230000Z',
      'SUMMARY:Girls Varsity Volleyball at Gunn High School',
      'END:VEVENT',
      'BEGIN:VEVENT',
      'DTSTART:20260929T230000Z',
      'SUMMARY:Girls Varsity Field Hockey at Santa Clara High School',
      'END:VEVENT',
      'END:VCALENDAR',
    ].join('\r\n');
    expect(parseVnnIcs(mixed, 'palo-alto')).toHaveLength(1);
  });
});

describe('vnn: Zulu timestamps become Pacific', () => {
  it('converts DTSTART:20260929T230000Z to Sep 29, 4:00 PM PDT', () => {
    expect(icsInstant('20260929T230000Z')).toBe('2026-09-29T23:00:00.000Z');
    const first = events.find((e) => e.startUtc === '2026-09-29T23:00:00.000Z');
    expect(first?.startLocal).toBe('2026-09-29T16:00:00');
    expect(first?.dateKey).toBe('2026-09-29');
  });

  it('returns null for a date-only DTSTART rather than guessing midnight', () => {
    expect(icsInstant('20261107')).toBeNull();
  });
});

describe('vnn: opponent naming differs per school', () => {
  it('resolves both the Paly and the Los Gatos spelling', () => {
    const lg = [
      'BEGIN:VCALENDAR',
      'BEGIN:VEVENT',
      'UID:1@mmboltapi.azurewebsites.net',
      'DTSTART:20261001T230000Z',
      'SUMMARY:Girls Varsity Field Hockey vs Santa Clara',
      'LOCATION:Los Gatos High School',
      'END:VEVENT',
      'BEGIN:VEVENT',
      'UID:2@mmboltapi.azurewebsites.net',
      'DTSTART:20261008T230000Z',
      'SUMMARY:Girls Varsity Field Hockey vs Archbishop Mitty',
      'LOCATION:Los Gatos High School',
      'END:VEVENT',
      'END:VCALENDAR',
    ].join('\r\n');
    const parsed = parseVnnIcs(lg, 'los-gatos');
    expect(parsed.map((e) => e.opponentSlug)).toEqual(['santa-clara', 'mitty']);
    expect(parsed.map((e) => e.site)).toEqual(['home', 'home']);
  });

  // La Jolla was the outsider here until the San Diego Section joined the registry, and Harvard-Westlake
  // until the LA independents did (DESIGN §24.9): both resolve now, and a school outside the
  // registry (Notre Dame Academy, a Los Angeles school si.com lists with no field hockey games) stays a bare name.
  it('resolves a San Diego Section opponent and keeps a non-registry opponent as a name with no slug', () => {
    const ics = (summary: string) =>
      [
        'BEGIN:VCALENDAR',
        'BEGIN:VEVENT',
        'DTSTART:20260827T230000Z',
        `SUMMARY:Girls Varsity Field Hockey vs ${summary}`,
        'LOCATION:Palo Alto High School',
        'END:VEVENT',
        'END:VCALENDAR',
      ].join('\r\n');
    const [laJolla] = parseVnnIcs(ics('La Jolla High School'), 'palo-alto');
    expect(laJolla.opponentName).toBe('La Jolla High School');
    expect(laJolla.opponentSlug).toBe('la-jolla');
    const [harvardWestlake] = parseVnnIcs(ics('Harvard-Westlake School'), 'palo-alto');
    expect(harvardWestlake.opponentSlug).toBe('harvard-westlake');
    const [outsider] = parseVnnIcs(ics('Notre Dame Academy'), 'palo-alto');
    expect(outsider.opponentName).toBe('Notre Dame Academy');
    expect(outsider.opponentSlug).toBeNull();
  });
});
