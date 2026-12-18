/**
 * The National Indoor Tournament Qualifier through the HTML pages normalizer and the fetch script (DESIGN §49,
 * DATA-SOURCES §1.16d), on the pages as read on 2026-12-18 (tests/fixtures/nitq: the tournament page and both
 * division pages, as received but for their <script> elements, and TournamentResultsLastUpdated.aspx with them,
 * tests/fixtures/nitq/README.md): the divisions, pools, fields and
 * crossovers the pages hold, the bracket drawing's boxes, where a filled crossover side's source comes from, and
 * `pnpm fetch-festival --event nitq` end to end through its fetchImpl seam, written to a temporary file.
 */
import { mkdtempSync, readFileSync, rmSync } from 'node:fs';
import { tmpdir } from 'node:os';
import path from 'node:path';

import { describe, expect, it, vi } from 'vitest';

import { FESTIVAL_EVENTS } from '../lib/festival/events';
import { FestivalFileSchema, type FestivalFile } from '../lib/festival/festival-schema';
import { lastUpdatedUrl } from '../lib/sources/tourneymachine';
import { parseTmBracketBoxes, tmDivisionPageUrl, tmTournamentPageUrl } from '../lib/sources/tourneymachine-html';
import { normalizeFestivalPages, tmPageDates } from '../lib/sources/tourneymachine-pages';
import { main } from '../scripts/fetch-festival';
import { REPO } from './helpers';

const EVENT = FESTIVAL_EVENTS.nitq;
const DIR = path.join(REPO, 'tests', 'fixtures', 'nitq');
const U16 = 'h20261210104552322bd80185d1d3046';
const U19 = 'h202612101045523229c7f5a32d33c4b';
const read = (name: string) => readFileSync(path.join(DIR, name), 'utf8');
const TOURNAMENT = read('tournament.html');
const DIVISIONS: Record<string, string> = { [U16]: read(`division-${U16}.html`), [U19]: read(`division-${U19}.html`) };
const VERSION = JSON.parse(read('last-updated.json')) as string;

const options = {
  fetchedAt: '2026-12-18T05:00:00.000Z',
  sourceVersion: VERSION,
  infoUrl: EVENT.infoUrl,
  venue: EVENT.venue!,
  defaultFormat: EVENT.defaultFormat,
  previous: null as FestivalFile | null,
};
const input = (divisionHtml: Record<string, string> = DIVISIONS) => ({ tournamentId: EVENT.tournamentId, tournamentHtml: TOURNAMENT, divisionHtml });

describe('tmPageDates', () => {
  it('reads the dates as TourneyMachine prints them', () => {
    expect(tmPageDates('Dec 19 - 20, 2026')).toEqual(['2026-12-19', '2026-12-20']);
    expect(tmPageDates('Nov 30 - Dec 1, 2026')).toEqual(['2026-11-30', '2026-12-01']);
    expect(tmPageDates('Dec 31, 2026 - Jan 2, 2027')).toEqual(['2026-12-31', '2027-01-02']);
    expect(tmPageDates('Dec 19, 2026')).toEqual(['2026-12-19', '2026-12-19']);
    expect(() => tmPageDates('next weekend')).toThrow(/tourneymachine pages: dates/);
  });
});

describe('parseTmBracketBoxes', () => {
  it('finds each crossover’s box in the drawing, by its game number', () => {
    const u16 = parseTmBracketBoxes(DIVISIONS[U16]);
    expect(u16.length).toBe(11);
    expect(u16.map((b) => b.number)).toContain('B1');
    expect(u16.every((b) => /^B\d+$/.test(b.number) && Number.isFinite(b.left) && Number.isFinite(b.top))).toBe(true);
    expect(parseTmBracketBoxes(DIVISIONS[U19]).length).toBe(9);
    expect(parseTmBracketBoxes('<html></html>')).toEqual([]);
  });
});

describe('normalizeFestivalPages on the NITQ’s pages', () => {
  const file = normalizeFestivalPages(input(), options);

  it('produces a file the schema accepts', () => {
    expect(FestivalFileSchema.safeParse(file).success).toBe(true);
  });

  it('dates the event from the page and places it at the organizer’s venue, without coordinates', () => {
    expect(file.tournament).toMatchObject({
      name: '2026 Legacy Center Sports Complex NITQ',
      startDate: '2026-12-19',
      endDate: '2026-12-20',
      utcOffset: '-05:00',
      venue: { name: 'Legacy Center', city: 'Brighton', state: 'MI' },
    });
    expect(file.tournament.venue).not.toHaveProperty('lat');
    expect(file.fields.map((f) => f.id)).toEqual(['field-1', 'field-2']);
  });

  it('keys the two divisions in page order, as indoor, with six pools each', () => {
    expect(file.divisions.map((d) => [d.key, d.slug, d.format, d.pools.length])).toEqual([
      [1, 'u16', 'Indoor', 6],
      [2, 'u19', 'Indoor', 6],
    ]);
    expect(file.divisions[0].bracketUrl).toBe(tmDivisionPageUrl(EVENT.tournamentId, U16));
    expect(file.divisions[0].pools[0].id).toBe(`${U16}-a`);
    expect(file.teams.length).toBe(41);
  });

  it('reads every game: pool games between two teams of a pool, crossovers fed from pool places', () => {
    expect(file.games.length).toBe(71);
    const crossovers = file.games.filter((g) => g.kind === 'placement');
    expect(crossovers.length).toBe(20);
    expect(file.games.every((g) => g.status === 'scheduled' && g.score === null)).toBe(true);
    const b1 = crossovers.find((g) => g.divisionKey === 1 && g.number === 'B1')!;
    expect(b1.key).toBe(11001);
    expect(b1.sides.map((s) => [s.label, s.source])).toEqual([
      ['Pool A 1st Place', { poolId: `${U16}-a`, place: 1 }],
      ['Pool F 1st Place', { poolId: `${U16}-f`, place: 1 }],
    ]);
    expect(b1.layout).toEqual({ column: 0, row: 0 });
  });

  it('gives no game two keys and every crossover a layout', () => {
    expect(new Set(file.games.map((g) => g.key)).size).toBe(file.games.length);
    expect(file.games.filter((g) => g.kind === 'placement').every((g) => g.layout !== null)).toBe(true);
  });
});

describe('a crossover side once the staff fill it with a team', () => {
  const plain = normalizeFestivalPages(input(), options);
  const poolA = plain.divisions[0].pools[0];
  const second = plain.teams.find((t) => t.id === poolA.teamIds[1])!;
  // B1's first side as TourneyMachine prints it once filled: the team's id and name, no word of its pool place.
  const filled = DIVISIONS[U16].replace(
    /(data-teamid=)''(\s+data-seuuid=''>\s+)Pool A 1st Place/,
    `$1'${second.id}'$2${second.name}`,
  );
  const sideOf = (f: FestivalFile) => f.games.find((g) => g.divisionKey === 1 && g.number === 'B1')!.sides[0];

  it('keeps the source the committed file gave that game', () => {
    expect(filled).not.toBe(DIVISIONS[U16]);
    const side = sideOf(normalizeFestivalPages(input({ ...DIVISIONS, [U16]: filled }), { ...options, previous: plain }));
    expect(side.teamId).toBe(second.id);
    expect(side.source).toEqual({ poolId: poolA.id, place: 1 });
  });

  it('with no committed file, takes the team’s own pool and its place in TourneyMachine’s table', () => {
    const side = sideOf(normalizeFestivalPages(input({ ...DIVISIONS, [U16]: filled }), options));
    expect(side.source).toEqual({ poolId: poolA.id, place: 2 });
  });
});

describe('normalizeFestivalPages refuses what it cannot read', () => {
  it('a division page it was not given', () => {
    expect(() => normalizeFestivalPages(input({ [U16]: DIVISIONS[U16] }), options)).toThrow(/tourneymachine pages: no page for division/);
  });

  it('a crossover with no box in the drawing', () => {
    const noBoxes = DIVISIONS[U19].replace(/class="game selectable"/g, 'class="game"');
    expect(() => normalizeFestivalPages(input({ ...DIVISIONS, [U19]: noBoxes }), options)).toThrow(/no box in the bracket drawing/);
  });
});

describe('pnpm fetch-festival --event nitq', () => {
  it('reads the version, the tournament page and each division page, and writes the event’s file', async () => {
    const dir = mkdtempSync(path.join(tmpdir(), 'nitq-fetch-'));
    const out = path.join(dir, 'nitq.json');
    const asked: string[] = [];
    const fetchImpl = (async (url: unknown) => {
      const u = String(url);
      asked.push(u);
      if (u.includes('LastUpdated')) return new Response(read('last-updated.json'), { status: 200, headers: { 'content-type': 'application/json' } });
      const hex = /IDDivision=([^&]+)/.exec(u)?.[1];
      return new Response(hex ? DIVISIONS[hex] : TOURNAMENT, { status: 200, headers: { 'content-type': 'text/html; charset=utf-8' } });
    }) as typeof fetch;
    const log = vi.spyOn(console, 'log').mockImplementation(() => {});
    try {
      expect(await main(['--event', 'nitq', '--out', out, '--fetched-at', '2026-12-18T05:00:00Z'], fetchImpl)).toBe(0);
      expect(asked).toEqual([
        lastUpdatedUrl(EVENT.tournamentId),
        tmTournamentPageUrl(EVENT.tournamentId),
        tmDivisionPageUrl(EVENT.tournamentId, U16),
        tmDivisionPageUrl(EVENT.tournamentId, U19),
      ]);
      const written = FestivalFileSchema.parse(JSON.parse(readFileSync(out, 'utf8')));
      expect(written.sourceVersion).toBe(VERSION);
      expect(written.tournament.infoUrl).toBe(EVENT.infoUrl);
      expect(written.games.filter((g) => g.kind === 'placement').length).toBe(20);
    } finally {
      log.mockRestore();
      rmSync(dir, { recursive: true, force: true });
    }
  });
});
