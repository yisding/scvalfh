/**
 * The NFHCA Winter Escape Showcase through the HTML pages normalizer and the fetch script (DESIGN §54, DATA-SOURCES
 * §1.16i), on the pages as read on 2026-12-20 (tests/fixtures/winterescape: the tournament page and the four division
 * pages the site shows, as received but for their <script> elements, and TournamentResultsLastUpdated.aspx with
 * them, tests/fixtures/winterescape/README.md). What this event's pages have that the NITQ's did not: showcase
 * divisions that are skipped, an "OPEN Division" with no age, fields named by a letter and a number, pool places
 * printed without the word "Pool", placement games fed by another game's winner or loser, and a game between two
 * stand-in entries ("U10 1st Place*" v "U12 5th Place*") that is no pool game.
 */
import { mkdtempSync, readFileSync, rmSync } from 'node:fs';
import { tmpdir } from 'node:os';
import path from 'node:path';

import { describe, expect, it, vi } from 'vitest';

import { FESTIVAL_EVENTS } from '../../../src/domain/tournaments/live-events';
import { FestivalFileSchema, type FestivalFile } from '../../../src/domain/tournaments/event-file-schema';
import { lastUpdatedUrl } from '../../../src/ingest/sources/tourneymachine';
import { tmDivisionPageUrl, tmTournamentPageUrl } from '../../../src/ingest/sources/tourneymachine-html';
import { normalizeFestivalPages, tmPageField } from '../../../src/ingest/sources/tourneymachine-pages';
import { main } from '../../../scripts/refresh/fetch-festival';
import { REPO } from '../../support/helpers';

const EVENT = FESTIVAL_EVENTS.winterescape;
const DIR = path.join(REPO, 'tests', 'fixtures', 'winterescape');
const U10 = 'h202612141640526636d0406ccac1847';
const U12 = 'h2026121416405266363c9478ce29344';
const U14 = 'h20261214164052664b355c9aea5d641';
const OPEN = 'h20261214174311972668b8d26b70e45';
const read = (name: string) => readFileSync(path.join(DIR, name), 'utf8');
const TOURNAMENT = read('tournament.html');
const DIVISIONS: Record<string, string> = Object.fromEntries([U10, U12, U14, OPEN].map((hex) => [hex, read(`division-${hex}.html`)]));
const VERSION = JSON.parse(read('last-updated.json')) as string;

const options = {
  fetchedAt: '2026-12-20T20:00:00.000Z',
  sourceVersion: VERSION,
  infoUrl: EVENT.infoUrl,
  venue: EVENT.venue!,
  defaultFormat: EVENT.defaultFormat,
  skipDivisions: EVENT.skipDivisions,
  previous: null as FestivalFile | null,
};
const input = (divisionHtml: Record<string, string> = DIVISIONS) => ({ tournamentId: EVENT.tournamentId, tournamentHtml: TOURNAMENT, divisionHtml });
const gameOf = (f: FestivalFile, divisionKey: number, number: string) => f.games.find((g) => g.divisionKey === divisionKey && g.number === number)!;

describe('tmPageField', () => {
  it('reads a numbered field as before, and a lettered one with its letter', () => {
    expect(tmPageField('Legacy Center - Field 1')).toEqual({ id: 'field-1', name: 'Field 1', number: 1 });
    expect(tmPageField('Boombah Sports Complex - A1')).toEqual({ id: 'field-a1', name: 'Field A1', number: 101 });
    expect(tmPageField('Boombah Sports Complex - B5')).toEqual({ id: 'field-b5', name: 'Field B5', number: 205 });
    expect(tmPageField('Boombah Sports Complex - C4')).toEqual({ id: 'field-c4', name: 'Field C4', number: 304 });
  });
});

describe('normalizeFestivalPages on the Winter Escape pages', () => {
  const file = normalizeFestivalPages(input(), options);

  it('produces a file the schema accepts', () => {
    expect(FestivalFileSchema.safeParse(file).success).toBe(true);
  });

  it('dates the event from the page and places it at the organizer’s venue, on fields A1 to C4', () => {
    expect(file.tournament).toMatchObject({
      name: 'NFHCA Winter Escape 2027',
      startDate: '2027-01-15',
      endDate: '2027-01-17',
      utcOffset: '-05:00',
      venue: { name: 'Boombah Sports Complex', city: 'Sanford', state: 'FL' },
    });
    expect(file.fields.map((f) => f.id)).toEqual([
      'field-a1', 'field-a2', 'field-a3', 'field-a4',
      'field-b1', 'field-b2', 'field-b3', 'field-b4', 'field-b5',
      'field-c1', 'field-c2', 'field-c3', 'field-c4',
    ]);
    expect(new Set(file.fields.map((f) => f.number)).size).toBe(13);
  });

  it('skips the showcase divisions and keeps each division’s place in the page’s list as its key', () => {
    // The page lists GK/Shooter Showcase (1), OPEN (2), READY2PLAY (3), U10 (4), U12 (5), U14 (6) and UCS (7).
    expect(file.divisions.map((d) => [d.key, d.slug, d.short, d.format, d.pools.length])).toEqual([
      [4, 'u10', 'U10', '7v7', 1],
      [5, 'u12', 'U12', '7v7', 2],
      [6, 'u14', 'U14', '7v7', 3],
      [2, 'open', 'Open', '11v11', 12],
    ]);
    expect(file.divisions.at(-1)!.name).toBe('OPEN Division');
    expect(file.divisions.at(-1)!.bracketUrl).toBe(tmDivisionPageUrl(EVENT.tournamentId, OPEN));
    // TourneyMachine letters the Open pools A to M and leaves out I.
    expect(file.divisions.at(-1)!.pools.map((p) => p.name.replace('Pool ', '')).join('')).toBe('ABCDEFGHJKLM');
  });

  it('reads 136 teams and 340 games, none played, each with its own key', () => {
    expect(file.teams.length).toBe(136);
    expect(file.games.length).toBe(340);
    expect(file.games.every((g) => g.status === 'scheduled' && g.score === null)).toBe(true);
    expect(new Set(file.games.map((g) => g.key)).size).toBe(file.games.length);
  });

  it('gives the Open division pool games only: five a team, all inside its pool', () => {
    const open = file.games.filter((g) => g.divisionKey === 2);
    expect(open.length).toBe(265);
    expect(open.every((g) => g.kind === 'pool')).toBe(true);
    const played = new Map<string, number>();
    for (const g of open) for (const s of g.sides) played.set(s.teamId!, (played.get(s.teamId!) ?? 0) + 1);
    expect(played.size).toBe(106);
    expect([...new Set(played.values())]).toEqual([5]);
  });

  it('reads "A 1st Place" as a place of Pool A', () => {
    const b1 = gameOf(file, 5, 'B1');
    expect(b1.key).toBe(51001);
    expect(b1.kind).toBe('placement');
    expect(b1.sides.map((s) => [s.label, s.source])).toEqual([
      ['A 1st Place', { poolId: `${U12}-a`, place: 1 }],
      ['A 4th Place', { poolId: `${U12}-a`, place: 4 }],
    ]);
  });

  it('feeds B21 and B22 from the winners and the losers of B1 and B2, in the drawing’s second column', () => {
    const b21 = gameOf(file, 5, 'B21');
    expect(b21.sides.map((s) => [s.teamId, s.source, s.from])).toEqual([
      [null, null, { game: 'B1', outcome: 'winner' }],
      [null, null, { game: 'B2', outcome: 'winner' }],
    ]);
    expect(gameOf(file, 5, 'B22').sides.map((s) => s.from)).toEqual([
      { game: 'B1', outcome: 'loser' },
      { game: 'B2', outcome: 'loser' },
    ]);
    expect(b21.layout).toEqual({ column: 1, row: 0 });
  });

  it('takes the two stand-in entries out of U10’s pool and teams, and makes their game a placement game', () => {
    const u10 = file.divisions[0];
    expect(u10.pools[0].teamIds.length).toBe(5);
    expect(file.teams.filter((t) => t.divisionKey === 4).length).toBe(5);
    expect(file.teams.some((t) => /Place/.test(t.name))).toBe(false);
    const p11 = gameOf(file, 4, 'P11');
    expect(p11.kind).toBe('placement');
    expect(p11.poolId).toBeNull();
    // "U10 1st Place" in a division of one pool is that pool's 1st; "U12 5th Place" names no pool, so it is words alone.
    expect(p11.sides).toEqual([
      { teamId: null, label: 'U10 1st Place', source: { poolId: `${U10}-a`, place: 1 } },
      { teamId: null, label: 'U12 5th Place', source: null, labelOnly: true },
    ]);
    // Not in TourneyMachine's drawing: the row after its two drawn games, in the first column.
    expect(p11.layout).toEqual({ column: 0, row: 2 });
    expect(file.games.filter((g) => g.divisionKey === 4 && g.kind === 'pool').length).toBe(10);
  });

  it('draws every placement game', () => {
    const placement = file.games.filter((g) => g.kind === 'placement');
    expect(placement.map((g) => `${g.divisionKey}/${g.number}`).sort()).toEqual(
      ['4/B1', '4/B2', '4/P11', '5/B1', '5/B2', '5/B21', '5/B22', '5/B3', '5/B4', '6/B1', '6/B2', '6/B3', '6/B4', '6/B5'].sort(),
    );
    expect(placement.every((g) => g.layout !== null)).toBe(true);
  });
});

describe('a placement side once the staff fill it with a team', () => {
  const plain = normalizeFestivalPages(input(), options);
  const poolA = plain.divisions[1].pools[0];
  const first = plain.teams.find((t) => t.id === poolA.teamIds[0])!;
  const second = plain.teams.find((t) => t.id === poolA.teamIds[1])!;
  /** The U12 page with a game row's side filled as TourneyMachine prints one: the team's id and name, no slot words. */
  const fill = (html: string, slot: string, team: { id: string; name: string }) => {
    const out = html.replace(new RegExp(`(data-teamid=)''(\\s+data-seuuid=''>\\s+)${slot}(?=\\s)`), `$1'${team.id}'$2${team.name}`);
    expect(out, slot).not.toBe(html);
    return out;
  };

  it('keeps the pool place the committed file gave the side', () => {
    const filled = fill(DIVISIONS[U12], 'A 1st Place', second);
    const side = gameOf(normalizeFestivalPages(input({ ...DIVISIONS, [U12]: filled }), { ...options, previous: plain }), 5, 'B1').sides[0];
    expect(side.teamId).toBe(second.id);
    expect(side.source).toEqual({ poolId: poolA.id, place: 1 });
  });

  it('keeps the game that fed the side, from the committed file', () => {
    const filled = fill(DIVISIONS[U12], 'Bracket Winner B1', first);
    const side = gameOf(normalizeFestivalPages(input({ ...DIVISIONS, [U12]: filled }), { ...options, previous: plain }), 5, 'B21').sides[0];
    expect(side.teamId).toBe(first.id);
    expect(side.from).toEqual({ game: 'B1', outcome: 'winner' });
    expect(side.source).toBeNull();
  });

  it('with no committed file, takes a first-column side’s own pool place, and refuses a later column’s side', () => {
    const b1 = fill(DIVISIONS[U12], 'A 1st Place', second);
    expect(gameOf(normalizeFestivalPages(input({ ...DIVISIONS, [U12]: b1 }), options), 5, 'B1').sides[0].source).toEqual({ poolId: poolA.id, place: 2 });
    // B21 is fed by B1's winner: once the page names the team, nothing on it says so, and a pool place would be a guess.
    const b21 = fill(DIVISIONS[U12], 'Bracket Winner B1', first);
    expect(() => normalizeFestivalPages(input({ ...DIVISIONS, [U12]: b21 }), options)).toThrow(
      /U12 B21 names .* in a later column of the bracket drawing, and no committed file says which game fed that side/,
    );
  });

  it('keeps the stand-in game a placement game when its entries are renamed, with the committed sources', () => {
    const u10First = plain.teams.find((t) => t.id === plain.divisions[0].pools[0].teamIds[0])!;
    // TourneyMachine renames the stand-in entry itself (same id, a team's name); the other keeps its words.
    const renamed = DIVISIONS[U10].replaceAll('U10 1st Place*', u10First.name).replaceAll('U10 1st Place', u10First.name);
    const next = normalizeFestivalPages(input({ ...DIVISIONS, [U10]: renamed }), { ...options, previous: plain });
    const p11 = gameOf(next, 4, 'P11');
    expect(p11.kind).toBe('placement');
    expect(p11.sides[0]).toMatchObject({ teamId: u10First.id, source: { poolId: `${U10}-a`, place: 1 } });
    expect(p11.sides[1]).toEqual({ teamId: null, label: 'U12 5th Place', source: null, labelOnly: true });
    expect(next.teams.filter((t) => t.divisionKey === 4).length).toBe(5);
    expect(FestivalFileSchema.safeParse(next).success).toBe(true);
  });
});

describe('the stand-in game when TourneyMachine puts a team in an entry’s place', () => {
  const plain = normalizeFestivalPages(input(), options);
  const u10First = plain.teams.find((t) => t.id === plain.divisions[0].pools[0].teamIds[0])!;
  const ENTRY = 'h2026121617490843445600c316e7847';

  it('keeps P11 a placement game with the committed sources, the team in its pool, and no entry among the teams', () => {
    // The game row's side takes the pool team's id and name; the entry stays in the pool table, with no game left.
    const swapped = DIVISIONS[U10].replace(
      new RegExp(`(data-teamid=)'${ENTRY}'(\\s+data-seuuid=''>\\s+)U10 1st Place\\*`),
      `$1'${u10First.id}'$2${u10First.name}`,
    );
    expect(swapped).not.toBe(DIVISIONS[U10]);
    const next = normalizeFestivalPages(input({ ...DIVISIONS, [U10]: swapped }), { ...options, previous: plain });
    const p11 = gameOf(next, 4, 'P11');
    expect(p11.kind).toBe('placement');
    expect(p11.sides[0]).toMatchObject({ teamId: u10First.id, source: { poolId: `${U10}-a`, place: 1 } });
    expect(p11.sides[1]).toEqual({ teamId: null, label: 'U12 5th Place', source: null, labelOnly: true });
    expect(next.divisions[0].pools[0].teamIds).toEqual(plain.divisions[0].pools[0].teamIds);
    expect(next.teams.filter((t) => t.divisionKey === 4).map((t) => t.id)).toEqual(plain.teams.filter((t) => t.divisionKey === 4).map((t) => t.id));
    expect(next.games.filter((g) => g.divisionKey === 4 && g.kind === 'pool').length).toBe(10);
    expect(FestivalFileSchema.safeParse(next).success).toBe(true);
  });
});

describe('normalizeFestivalPages refuses what it cannot read', () => {
  it('a division page it was not given', () => {
    const rest = Object.fromEntries(Object.entries(DIVISIONS).filter(([hex]) => hex !== OPEN));
    expect(() => normalizeFestivalPages(input(rest), options)).toThrow(/tourneymachine pages: no page for division/);
  });

  it('a division with no age and no "open" in its name, when it is not skipped', () => {
    expect(() => normalizeFestivalPages(input(), { ...options, skipDivisions: [] })).toThrow();
  });
});

describe('pnpm fetch-festival --event winterescape', () => {
  it('reads the version, the tournament page and the four divisions shown, never a showcase division', async () => {
    const dir = mkdtempSync(path.join(tmpdir(), 'winterescape-fetch-'));
    const out = path.join(dir, 'winterescape.json');
    const asked: string[] = [];
    const fetchImpl = (async (url: unknown) => {
      const u = String(url);
      asked.push(u);
      if (u.includes('LastUpdated')) return new Response(read('last-updated.json'), { status: 200, headers: { 'content-type': 'application/json' } });
      const hex = /IDDivision=([^&]+)/.exec(u)?.[1];
      if (hex && !DIVISIONS[hex]) return new Response('not a fixture', { status: 404 });
      return new Response(hex ? DIVISIONS[hex] : TOURNAMENT, { status: 200, headers: { 'content-type': 'text/html; charset=utf-8' } });
    }) as typeof fetch;
    const log = vi.spyOn(console, 'log').mockImplementation(() => {});
    try {
      expect(await main(['--event', 'winterescape', '--out', out, '--fetched-at', '2026-12-20T20:00:00Z'], fetchImpl)).toBe(0);
      expect(asked).toEqual([
        lastUpdatedUrl(EVENT.tournamentId),
        tmTournamentPageUrl(EVENT.tournamentId),
        tmDivisionPageUrl(EVENT.tournamentId, OPEN),
        tmDivisionPageUrl(EVENT.tournamentId, U10),
        tmDivisionPageUrl(EVENT.tournamentId, U12),
        tmDivisionPageUrl(EVENT.tournamentId, U14),
      ]);
      const written = FestivalFileSchema.parse(JSON.parse(readFileSync(out, 'utf8')));
      expect(written.sourceVersion).toBe(VERSION);
      expect(written.tournament.infoUrl).toBe(EVENT.infoUrl);
      expect(written.divisions.map((d) => d.slug)).toEqual(['u10', 'u12', 'u14', 'open']);
      expect(written.games.filter((g) => g.kind === 'placement').length).toBe(14);
    } finally {
      log.mockRestore();
      rmSync(dir, { recursive: true, force: true });
    }
  });
});
