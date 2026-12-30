/**
 * What the Winter Escape's pages say of the event, held to its data: a pairing redrawn or a sixth game added must not stop
 * the scores, so the refresh only warns of a failure here, and ci fails on it.
 */
import { renderToStaticMarkup } from 'react-dom/server';
import { describe, expect, it } from 'vitest';

import { FESTIVAL_EVENTS } from '../../../../src/domain/tournaments/live-events';
import { festivalClubs, getFestival } from '../../../../src/store/tournaments/live-event-files';
import { stripTags } from '../../../support/html-text';
import { festivalRoutes } from '../../../support/tournament-routes';

const FILE = getFestival('winterescape');
const EVENT = FESTIVAL_EVENTS.winterescape;
const R = festivalRoutes('winterescape');
const words = (html: string) => stripTags(html).replace(/\s+/g, ' ');

const hub = renderToStaticMarkup(await R.Hub());
const clubs = renderToStaticMarkup(await R.Clubs());

describe('the event as the copy describes it', () => {
  const open = FILE.divisions.find((d) => d.slug === 'open')!;

  it('gives every Open team five games, all pool games inside its own pool', () => {
    const games = FILE.games.filter((g) => g.divisionKey === open.key);
    expect(games.every((g) => g.kind === 'pool')).toBe(true);
    const count = new Map<string, number>();
    for (const g of games) for (const s of g.sides) count.set(s.teamId!, (count.get(s.teamId!) ?? 0) + 1);
    expect(count.size).toBe(FILE.teams.filter((t) => t.divisionKey === open.key).length);
    expect([...new Set(count.values())]).toEqual([5]);
  });

  it('plays every game at one venue, on fields A1 to C4, in hourly slots of 55 minutes', () => {
    expect(FILE.tournament.venues).toBeUndefined();
    expect(FILE.fields.map((f) => f.name).join(' ')).toMatch(/^Field A1 .* Field C4$/);
    for (const g of FILE.games) expect(g.start.slice(14), g.number).toBe('00:00');
    expect(EVENT.statedGameMinutes).toBe(55);
  });

  it('has placement games in the 7v7 divisions alone, none between named teams of two pools', () => {
    expect(new Set(FILE.games.filter((g) => g.kind === 'placement').map((g) => g.divisionKey))).toEqual(
      new Set(FILE.divisions.filter((d) => d.format === '7v7').map((d) => d.key)),
    );
    expect(FILE.games.every((g) => g.kind !== 'crossover')).toBe(true);
  });

  it('lists no Open game in Saturday’s 2 to 4 PM showcase break', () => {
    const inBreak = FILE.games.filter((g) => /^2027-01-16T1[45]:/.test(g.start));
    expect(inBreak.every((g) => g.divisionKey !== open.key)).toBe(true);
  });
});

describe('the event’s names as published on 2026-12-20', () => {
  it('is NFHCA Winter Escape 2027, Jan 15–17, at the Boombah Sports Complex in Sanford, Fla.', () => {
    const t = FILE.tournament;
    expect([t.id, t.name, t.startDate, t.endDate, t.timeZone, t.utcOffset]).toEqual([
      EVENT.tournamentId,
      'NFHCA Winter Escape 2027',
      '2027-01-15',
      '2027-01-17',
      'America/New_York',
      '-05:00',
    ]);
    expect([t.venue.name, t.venue.city, t.venue.state]).toEqual(['Boombah Sports Complex', 'Sanford', 'FL']);
    expect(words(hub)).toContain('Sanford, Fla.');
  });

  it('has the U10, U12 and U14 7v7 divisions, then the Open division', () => {
    expect(FILE.divisions.map((d) => [d.slug, d.name, d.short, d.format])).toEqual([
      ['u10', 'U10 7v7 Division', 'U10', '7v7'],
      ['u12', 'U12 7v7 Division', 'U12', '7v7'],
      ['u14', 'U14 7v7 Division', 'U14', '7v7'],
      ['open', 'OPEN Division', 'Open', '11v11'],
    ]);
  });

  it('lists the five California teams in the Open division, under four California clubs', () => {
    for (const slug of ['open-htc-ca', 'open-htc-ca-2', 'open-myto', 'open-norcal-wolves', 'open-rush-devils'])
      expect(
        FILE.teams.some((t) => t.slug === slug),
        slug,
      ).toBe(true);
    expect(
      festivalClubs('winterescape')
        .filter((c) => c.california)
        .map((c) => c.slug),
    ).toEqual(['htc-ca', 'myto', 'norcal-wolves', 'rush-devils']);
    const row = clubs.split('data-fest-club="').find((r) => r.startsWith('htc-ca"'))!;
    expect(words(row)).toContain('HTC CA 2');
  });

  it('has no stand-in entry among its teams', () => {
    for (const t of FILE.teams) expect(t.name).not.toMatch(/\bPlace\*?$/);
  });
});
