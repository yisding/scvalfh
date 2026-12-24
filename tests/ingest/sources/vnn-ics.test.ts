/**
 * src/ingest/sources/vnn-ics.ts — the VNN / PlayOn "Mascot Media Bolt" school calendars (SPEC §1.5).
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

import { VNN_SITE_IDS, VNN_SUMMARY_RE, decideVnn, icsInstant, parseVnnIcs, vnnIcsUrl } from '../../../src/ingest/sources/vnn-ics';
import type { Game } from '../../../src/model/game';
import { REPO, game } from '../../support/helpers';
import { applyVnnEvents, carryVnnForward } from '../../support/list-steps';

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

const varsity = events.filter((e) => e.level === 'Varsity');

const base = game({ home: 'santa-clara', away: 'palo-alto', status: 'scheduled', date: '2026-09-29' });
const scenarios: Record<string, Game[]> = {
  'venue and a confirmed time': [{ ...base, dateLocal: '2026-09-29T16:00:00' }],
  'a venue MaxPreps already has': [{ ...base, dateLocal: '2026-09-29T16:00:00', venue: { text: null, name: 'Townsend Field' } }],
  'a time disagreement': [{ ...base, dateLocal: '2026-09-29T15:30:00' }],
  'a TBA time': [{ ...base, dateLocal: '2026-09-29T00:00:00', isTimeTba: true }],
  'no matching event': [game({ home: 'saratoga', away: 'lynbrook', status: 'scheduled', date: '2026-10-02' })],
  'several games, one matched': [
    game({ home: 'saratoga', away: 'lynbrook', status: 'scheduled', date: '2026-10-02' }),
    { ...base, dateLocal: '2026-09-29T16:00:00' },
    game({ home: 'monta-vista', away: 'saratoga', status: 'scheduled', date: '2026-10-05' }),
  ],
  'no games': [],
};

/** What each scenario decides, written out from the fixture: the Santa Clara home game of 2026-09-29 is the one the calendar lists. */
const venue = 'Santa Clara High School';
const expected: Record<string, { decided: Array<[number, { venueName?: string; timeConfirmed?: true }]>; venues: number; times: number; unmatched: number; warnings: RegExp[] }> = {
  'venue and a confirmed time': { decided: [[0, { venueName: venue, timeConfirmed: true }]], venues: 1, times: 1, unmatched: 3, warnings: [] },
  'a venue MaxPreps already has': { decided: [[0, { timeConfirmed: true }]], venues: 0, times: 1, unmatched: 3, warnings: [] },
  'a time disagreement': { decided: [[0, { venueName: venue }]], venues: 1, times: 0, unmatched: 3, warnings: [/MaxPreps 15:30 PT, palo-alto's calendar 16:00 PT$/] },
  'a TBA time': { decided: [[0, { venueName: venue }]], venues: 1, times: 0, unmatched: 3, warnings: [/MaxPreps time is TBA; palo-alto's calendar says 16:00 PT$/] },
  'no matching event': { decided: [], venues: 0, times: 0, unmatched: 4, warnings: [] },
  'several games, one matched': { decided: [[1, { venueName: venue, timeConfirmed: true }]], venues: 1, times: 1, unmatched: 3, warnings: [] },
  'no games': { decided: [], venues: 0, times: 0, unmatched: 4, warnings: [] },
};

describe('decideVnn decides what the calendar fixture says, and applyVnnEvents applies it', () => {
  for (const [name, games] of Object.entries(scenarios)) {
    it(`for ${name}`, () => {
      const want = expected[name];
      const d = decideVnn(games, varsity);
      expect([...d.decisions]).toEqual(want.decided.map(([i, decision]) => [games[i].contestId, decision]));
      expect([d.venuesAdded, d.timesConfirmed, d.unmatched]).toEqual([want.venues, want.times, want.unmatched]);
      expect(d.warnings).toHaveLength(want.warnings.length);
      want.warnings.forEach((re, i) => expect(d.warnings[i]).toMatch(re));

      const whole = applyVnnEvents(games, varsity);
      expect(whole.games).toHaveLength(games.length);
      games.forEach((g, i) => {
        const decided = want.decided.find(([j]) => j === i);
        if (!decided) return expect(whole.games[i]).toBe(g);
        expect(whole.games[i].timeConfirmed === true).toBe(decided[1].timeConfirmed === true);
        expect(whole.games[i].venue.name).toBe(decided[1].venueName ?? g.venue.name);
        // `venue.text` is MaxPreps' NOTE field and is left exactly as it was.
        expect(whole.games[i].venue.text).toBe(g.venue.text);
        // MaxPreps' own time is never rewritten.
        expect(whole.games[i].dateLocal).toBe(g.dateLocal);
      });
      expect([whole.venuesAdded, whole.timesConfirmed, whole.unmatched]).toEqual([want.venues, want.times, want.unmatched]);
      expect(whole.warnings).toEqual(d.warnings);
    });
  }

  it('for JV events, which decide nothing', () => {
    const jv = events.filter((e) => e.level === 'JV');
    const games = [game({ home: 'santa-clara', away: 'palo-alto', status: 'scheduled', date: jv[0].dateKey })];
    expect(decideVnn(games, jv).decisions.size).toBe(0);
    expect(applyVnnEvents(games, jv).games[0]).toBe(games[0]);
  });
});

describe('a game with no decision', () => {
  it('is returned as the same object', () => {
    const games = scenarios['several games, one matched'];
    const out = applyVnnEvents(games, varsity).games;
    expect(out[0]).toBe(games[0]);
    expect(out[2]).toBe(games[2]);
    expect(out[1]).not.toBe(games[1]);
    // A game whose time disagrees and whose venue is set has a warning but no decision.
    const kept = scenarios['a time disagreement'].map((g) => ({ ...g, venue: { text: null, name: 'Field' } }));
    expect(decideVnn(kept, varsity).decisions.size).toBe(0);
    expect(applyVnnEvents(kept, varsity).games[0]).toBe(kept[0]);
  });
});

describe('decideVnn', () => {
  it('does not mutate its input', () => {
    const games = scenarios['several games, one matched'];
    const before = structuredClone({ games, varsity });
    decideVnn(games, varsity);
    expect({ games, varsity }).toEqual(before);
  });
});

describe('vnn-ics: SPEC §5.3 per-site carry-forward', () => {
  /** One Palo Alto game and one Los Gatos game, both already annotated from their own calendars. */
  const previousGames = [
    {
      ...game({ home: 'palo-alto', away: 'saratoga', status: 'scheduled', date: '2026-10-02' }),
      venue: { text: null, name: 'Paly Field' },
      timeConfirmed: true,
    },
    {
      ...game({ home: 'los-gatos', away: 'lynbrook', status: 'scheduled', date: '2026-10-03' }),
      venue: { text: null, name: 'Los Gatos Field' },
      timeConfirmed: true,
    },
  ];
  /** The SAME contests as a run whose calendars added nothing: no venue name, no confirmed time. */
  const freshGames = () =>
    previousGames.map((g) => ({ ...g, venue: { text: null }, timeConfirmed: undefined }));

  it('restores ONLY the school whose feed failed', () => {
    const res = carryVnnForward(['palo-alto'], previousGames, freshGames());
    expect(res.carried).toBe(1);
    const paly = res.games.find((g) => g.home.slug === 'palo-alto');
    const gatos = res.games.find((g) => g.home.slug === 'los-gatos');
    expect(paly?.venue.name).toBe('Paly Field');
    expect(paly?.timeConfirmed).toBe(true);
    // Los Gatos answered this run, so what this run said about it stands.
    expect(gatos?.venue.name).toBeUndefined();
    expect(gatos?.timeConfirmed).toBeUndefined();
  });

  it('restores both when neither calendar answered', () => {
    const res = carryVnnForward(['palo-alto', 'los-gatos'], previousGames, freshGames());
    expect(res.carried).toBe(2);
  });

  it('does nothing when both calendars answered', () => {
    const res = carryVnnForward([], previousGames, freshGames());
    expect(res.carried).toBe(0);
    expect(res.games.every((g) => g.venue.name === undefined)).toBe(true);
  });

  it('never overwrites a venue this run produced', () => {
    const thisRun = freshGames().map((g) =>
      g.home.slug === 'palo-alto' ? { ...g, venue: { text: null, name: 'Gunn Field' } } : g,
    );
    const res = carryVnnForward(['palo-alto'], previousGames, thisRun);
    expect(res.games.find((g) => g.home.slug === 'palo-alto')?.venue.name).toBe('Gunn Field');
    // …and the confirmed start time still comes back, because that hole is still a hole.
    expect(res.carried).toBe(1);
  });
});
