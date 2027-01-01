/**
 * The National Indoor Tournament Qualifiers through the HTML pages normalizer and the season's fetch script (DESIGN
 * §49, §49.8, DATA-SOURCES §1.16d, §1.16j), on Brighton's pages as read on 2026-12-18 (tests/fixtures/nitq: the
 * tournament page and both division pages, as received but for their <script> elements, and
 * TournamentResultsLastUpdated.aspx with them) and USA Field Hockey's qualified-teams page as read on 2026-12-20
 * (tests/fixtures/nitq/README.md): the divisions, pools, fields and crossovers the pages hold, the bracket drawing's
 * boxes, where a filled crossover side's source comes from, how a site's tournament is found in TourneyMachine's
 * search, USA Field Hockey's lists, and `pnpm fetch-nitq` end to end through its fetchImpl seam, written to temporary
 * files.
 */
import { existsSync, mkdtempSync, readFileSync, rmSync, writeFileSync } from 'node:fs';
import { tmpdir } from 'node:os';
import path from 'node:path';

import { describe, expect, it, vi } from 'vitest';

import { FESTIVAL_EVENTS } from '../../../src/domain/tournaments/live-events';
import { FestivalFileSchema, type FestivalFile } from '../../../src/domain/tournaments/event-file-schema';
import { NITQ_SEASON, nitqSite, nitqVenueFromTitle } from '../../../src/domain/tournaments/nitq-season';
import { NitqOfficialFileSchema, NitqSeasonFileSchema } from '../../../src/domain/tournaments/nitq-schema';
import {
  lastUpdatedUrl,
  tmDivisionPageUrl,
  tmTournamentPageUrl,
} from '../../../src/ingest/sources/tourneymachine/requests';
import { parseTmBracketBoxes } from '../../../src/ingest/sources/tourneymachine/pages';
import { normalizeFestivalPages, tmPageDates } from '../../../src/ingest/sources/tourneymachine/pages-event';
import { parseNitQualified } from '../../../src/ingest/sources/usafh-nit-qualified';
import { main as fetchFestival } from '../../../scripts/refresh/fetch-festival';
import { findSiteTournament, main, TM_SEARCH_URL, tournamentsOfNoSite, type TmSearchHit, type Unlisted } from '../../../scripts/refresh/fetch-nitq';
import { REPO } from '../../support/helpers';

/** Brighton, the site the fixtures are. */
const BRIGHTON = nitqSite('brighton')!;
const EVENT = { tournamentId: 'h20261210104552317114ec94fb4a946', infoUrl: NITQ_SEASON.infoUrl, venue: BRIGHTON.venue!, defaultFormat: FESTIVAL_EVENTS.nitq.defaultFormat };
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
  venue: EVENT.venue,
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

describe('a game its scorer noted as settled by a shoot-out or a forfeit', () => {
  /** U16's P21 played 3-0, with `note` typed under it as TourneyMachine prints one. */
  const noted = (note: string) => {
    const [row] = /<tr class='schedule_row[^>]*>\s*<td>\s*P21\s[\s\S]*?<\/tr>/.exec(DIVISIONS[U16])!;
    const played = row.replace(/(_1' class=''>)\s*/, '$13').replace(/(_2' class=''>)\s*/, '$10');
    const under = `<tr><td><div class="tournamentResultsGameNote"><button type="button">&times;</button>${note}</div></td></tr>`;
    const file = normalizeFestivalPages(input({ ...DIVISIONS, [U16]: DIVISIONS[U16].replace(row, played + under) }), options);
    return FestivalFileSchema.parse(file).games.find((g) => g.divisionKey === 1 && g.number === 'P21')!;
  };

  it('keeps the note beside the printed score, and no other', () => {
    expect(noted('Forfeit')).toMatchObject({ status: 'final', score: [3, 0], settledBy: 'forfeit' });
    expect(noted('2-2 Regular Play. Shoot-Out Win')).toMatchObject({ settledBy: 'shoot-out' });
    expect(noted('No. 99 twice')).not.toHaveProperty('settledBy');
  });
});

describe('a team renamed since the committed file', () => {
  const before = normalizeFestivalPages(input(), options);
  const pages = { ...DIVISIONS, [U16]: DIVISIONS[U16].replaceAll('Pinnacle Indigo', 'Texas Pride Blue') };
  const pinnacle = before.teams.find((t) => t.name === 'Pinnacle Indigo')!;
  const teamIn = (f: FestivalFile, id: string) => f.teams.find((t) => t.id === id)!;

  it('keeps its address under its new name', () => {
    const after = normalizeFestivalPages(input(pages), { ...options, previous: before });
    expect(teamIn(after, pinnacle.id)).toMatchObject({ name: 'Texas Pride Blue', slug: 'u16-pinnacle-indigo' });
  });

  it('keeps it from a new team of the old name', () => {
    const others = { ...before, teams: before.teams.map((t) => (t.id === pinnacle.id ? { ...t, slug: 'u16-fhl-white' } : t)).filter((t) => t.name !== 'FHL White') };
    const after = normalizeFestivalPages(input(), { ...options, previous: others });
    expect(teamIn(after, pinnacle.id).slug).toBe('u16-fhl-white');
    expect(after.teams.find((t) => t.name === 'FHL White')!.slug).toBe('u16-fhl-white-2');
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

describe('nitqVenueFromTitle', () => {
  it('takes the venue from the tournament’s title', () => {
    expect(nitqVenueFromTitle('2026 Ithaca College NITQ')).toBe('Ithaca College');
    expect(nitqVenueFromTitle('2026 Legacy Center Sports Complex NITQ')).toBe('Legacy Center Sports Complex');
    expect(nitqVenueFromTitle('Ithaca College')).toBeNull();
  });
});

const hit = (over: Partial<TmSearchHit> = {}): TmSearchHit => ({
  customer: 'USA Field Hockey',
  title: '2026 Legacy Center Sports Complex NITQ',
  orderByDate: '20261219',
  cityStates: ['Brighton, MI'],
  link: `https://tourneymachine.com/Public/Results/Tournament.aspx?IDTournament=${EVENT.tournamentId}`,
  ...over,
});

describe('findSiteTournament', () => {
  it('finds the site’s tournament: USA Field Hockey’s, on the site’s first day, in its town', () => {
    expect(findSiteTournament(BRIGHTON, [hit({ customer: 'Someone Else' }), hit()])).toEqual({ id: EVENT.tournamentId, title: '2026 Legacy Center Sports Complex NITQ' });
  });

  it('finds Meadowbrook’s in Ellicott City, where its complex is', () => {
    const meadowbrook = { orderByDate: '20270102', cityStates: ['Ellicott City, MD'] };
    expect(findSiteTournament(nitqSite('meadowbrook')!, [hit(meadowbrook)])).toMatchObject({ id: EVENT.tournamentId });
    expect(findSiteTournament(nitqSite('fitchburg')!, [hit(meadowbrook)])).toBeNull();
  });

  it('finds none on another day, in another town, with no link, or when two hits fit', () => {
    expect(findSiteTournament(BRIGHTON, [hit({ orderByDate: '20261220' })])).toBeNull();
    expect(findSiteTournament(BRIGHTON, [hit({ cityStates: ['Ithaca, NY'] })])).toBeNull();
    expect(findSiteTournament(BRIGHTON, [hit({ link: 'https://tourneymachine.com/' })])).toBeNull();
    expect(findSiteTournament(BRIGHTON, [hit(), hit({ link: `${hit().link}x` })])).toBeNull();
  });
});

describe('tournamentsOfNoSite', () => {
  it('lists USA Field Hockey’s that are no site’s: another town or day, or two that could be one site’s', () => {
    const elsewhere = hit({ title: '2026 Novi NITQ', cityStates: ['Novi, MI'], link: 'https://tourneymachine.com/?IDTournament=h2' });
    expect(tournamentsOfNoSite([hit(), hit({ customer: 'Someone Else' }), elsewhere])).toEqual(['2026 Novi NITQ · Novi, MI · 20261219 · https://tourneymachine.com/?IDTournament=h2']);
    expect(tournamentsOfNoSite([hit(), hit({ link: `${hit().link}x` })])).toHaveLength(2);
    expect(tournamentsOfNoSite([])).toEqual([]);
  });
});

describe('parseNitQualified on USA Field Hockey’s page', () => {
  const page = read('usafh-qualified.html');

  it('reads each site’s list under its age group: the heading less its link, the tournament, the names as printed', () => {
    const lists = parseNitQualified(page);
    expect(lists.map((l) => [l.age, l.heading, l.tournamentId, l.teams.length])).toEqual([
      ['U16', 'Ursinus College | December 12', 'h2026120222322767611717e9ef87146', 12],
      ['U19', 'Ursinus College | December 13', 'h2026120222322767611717e9ef87146', 12],
    ]);
    expect(lists[0]!.teams).toContain('Next Level (PA) Maize');
  });

  it('leaves out of a heading what the link says to a screen reader', () => {
    const spoken = page.replaceAll('<strong>Results</strong>', '<strong>Results</strong><span class="sr-only">, opens in a new tab</span>');
    expect(spoken).not.toBe(page);
    expect(parseNitQualified(spoken)).toEqual(parseNitQualified(page));
  });

  it('unescapes each entity once: an escaped entity in a name comes out as written', () => {
    const page = `<h4 id="U_16_Girls_NIT_Qualified_Teams_">U-16</h4><table><thead><tr><th>A &amp; B | December 12</th></tr></thead><tbody><tr><td>Tom&amp;quot;s &amp; Co&#39;</td></tr></tbody></table>`;
    expect(parseNitQualified(page)).toEqual([{ age: 'U16', heading: 'A & B | December 12', tournamentId: null, teams: ['Tom&quot;s & Co’'] }]);
  });

  it('refuses a page with neither heading, or a list with no team', () => {
    expect(() => parseNitQualified('<html></html>')).toThrow(/neither age group/);
    expect(() => parseNitQualified(page.replace(/<tbody\b[\s\S]*?<\/tbody>/, '<tbody></tbody>'))).toThrow(/lists no team/);
  });
});

/** A fetch that serves the fixtures: the search, Brighton's version and pages (whatever the tournament), and USA Field Hockey's page. */
function fixtureFetch(asked: string[], hits: TmSearchHit[] = [hit()], tournament: (url: string) => string = () => TOURNAMENT): typeof fetch {
  return (async (url: unknown) => {
    const u = String(url);
    asked.push(u);
    const json = (body: string) => new Response(body, { status: 200, headers: { 'content-type': 'application/json' } });
    const html = (body: string) => new Response(body, { status: 200, headers: { 'content-type': 'text/html; charset=utf-8' } });
    if (u === TM_SEARCH_URL) return json(JSON.stringify({ result: hits }));
    if (u.includes('LastUpdated')) return json(read('last-updated.json'));
    if (u === NITQ_SEASON.qualifiedUrl) return html(read('usafh-qualified.html'));
    const hex = /IDDivision=([^&]+)/.exec(u)?.[1];
    return html(hex ? DIVISIONS[hex]! : tournament(u));
  }) as typeof fetch;
}

describe('pnpm fetch-nitq', () => {
  async function run(argv: string[], setup?: (dir: string) => void, hits?: TmSearchHit[], tournament?: (url: string) => string) {
    const dir = mkdtempSync(path.join(tmpdir(), 'nitq-fetch-'));
    const out = path.join(dir, 'nitq.json');
    const officialOut = path.join(dir, 'nitq-qualified.json');
    const output = path.join(dir, 'output');
    setup?.(dir);
    vi.stubEnv('GITHUB_OUTPUT', output);
    const asked: string[] = [];
    const log = vi.spyOn(console, 'log').mockImplementation(() => {});
    const error = vi.spyOn(console, 'error').mockImplementation(() => {});
    try {
      const code = await main([...argv, '--out', out, '--official-out', officialOut, '--fetched-at', '2026-12-18T05:00:00Z'], fixtureFetch(asked, hits, tournament));
      const readOut = (p: string) => {
        try {
          return JSON.parse(readFileSync(p, 'utf8')) as unknown;
        } catch {
          return null;
        }
      };
      const unlisted = existsSync(output) ? (JSON.parse(readFileSync(output, 'utf8').replace(/^unlisted=/, '')) as Unlisted) : null;
      const warned = log.mock.calls.map(([line]) => String(line)).filter((line) => line.startsWith('::warning::') && line.includes('not on TourneyMachine'));
      return { code, asked, season: readOut(out), official: readOut(officialOut), dir, unlisted, warned };
    } finally {
      vi.unstubAllEnvs();
      log.mockRestore();
      error.mockRestore();
      rmSync(dir, { recursive: true, force: true });
    }
  }

  it('finds a site new to the file in the search, reads its version and pages, and writes it into the season’s file', async () => {
    const { code, asked, season } = await run(['--site', 'brighton']);
    expect(code).toBe(0);
    expect(asked).toEqual([
      TM_SEARCH_URL,
      lastUpdatedUrl(EVENT.tournamentId),
      tmTournamentPageUrl(EVENT.tournamentId),
      tmDivisionPageUrl(EVENT.tournamentId, U16),
      tmDivisionPageUrl(EVENT.tournamentId, U19),
    ]);
    const written = NitqSeasonFileSchema.parse(season);
    expect(Object.keys(written.sites)).toEqual(['brighton']);
    const brighton = written.sites.brighton!;
    expect(brighton.sourceVersion).toBe(VERSION);
    expect(brighton.tournament.infoUrl).toBe(NITQ_SEASON.infoUrl);
    expect(brighton.tournament.venue).toEqual(BRIGHTON.venue);
    expect(brighton.games.filter((g) => g.kind === 'placement').length).toBe(20);
  });

  it('reads only the sites playing around today, and skips one TourneyMachine does not have yet', async () => {
    // Dec 18: Brighton is within its fortnight; Ithaca (Dec 19-20 too) has no hit in this search.
    const { code, asked, season } = await run(['--today', '2026-12-18']);
    expect(code).toBe(0);
    expect(asked.filter((u) => u === TM_SEARCH_URL)).toHaveLength(1);
    expect(Object.keys(NitqSeasonFileSchema.parse(season).sites)).toEqual(['brighton']);
  });

  it('holds back a site whose days are not the host table’s, writes the others, and exits 1', async () => {
    const ithaca = hit({ cityStates: ['Ithaca, NY'], link: 'https://tourneymachine.com/?IDTournament=hIthaca' });
    const aDayLonger = (url: string) => (url.includes('hIthaca') ? TOURNAMENT.replace('Dec 19 - 20, 2026', 'Dec 19 - 21, 2026') : TOURNAMENT);
    const { code, season } = await run(['--today', '2026-12-18'], undefined, [ithaca, hit()], aDayLonger);
    expect(code).toBe(1);
    expect(Object.keys(NitqSeasonFileSchema.parse(season).sites)).toEqual(['brighton']);
    const both = await run(['--today', '2026-12-18'], undefined, [ithaca, hit()]);
    expect(both.code).toBe(0);
    expect(Object.keys(NitqSeasonFileSchema.parse(both.season).sites)).toEqual(['brighton', 'ithaca']);
  });

  it('warns of a site that is not listed from two days before it plays, and names it to the workflow once it does', async () => {
    // Ithaca plays Dec 19 and 20, and has no hit in this search.
    const early = await run(['--today', '2026-12-16']);
    expect([early.warned, early.unlisted]).toEqual([[], { sites: [], others: [] }]);
    const near = await run(['--today', '2026-12-17']);
    expect([near.warned, near.unlisted?.sites]).toEqual([[expect.stringContaining('ithaca')], []]);
    const playing = await run(['--today', '2026-12-19', '--playing']);
    expect([playing.code, playing.warned, playing.unlisted?.sites]).toEqual([0, [expect.stringContaining('ithaca')], ['ithaca']]);
  });

  it('with --official, also reads USA Field Hockey’s lists into their own file', async () => {
    const { code, official } = await run(['--today', '2026-12-18', '--official']);
    expect(code).toBe(0);
    const lists = NitqOfficialFileSchema.parse(official).lists;
    expect(lists.map((l) => l.age)).toEqual(['U16', 'U19']);
  });

  it('asks nothing of anyone when there is no site to read', async () => {
    for (const argv of [['--today', '2026-11-01', '--official'], ['--today', '2026-12-18', '--playing']]) {
      const { code, asked } = await run(argv);
      expect([code, asked], argv.join(' ')).toEqual([0, []]);
    }
  });

  it('with --playing, reads the sites that play today or played yesterday', async () => {
    // Brighton and Ithaca play Dec 19 and 20; Ithaca has no hit in this search.
    for (const today of ['2026-12-19', '2026-12-21']) expect(Object.keys(NitqSeasonFileSchema.parse((await run(['--today', today, '--playing'])).season).sites), today).toEqual(['brighton']);
  });

  it('keeps the committed entry of a site that cannot be read, and exits 1', async () => {
    const asked: string[] = [];
    const broken = (async (url: unknown) => {
      asked.push(String(url));
      if (String(url) === TM_SEARCH_URL) return new Response(JSON.stringify({ result: [hit()] }), { status: 200 });
      return new Response('nope', { status: 404 });
    }) as typeof fetch;
    const dir = mkdtempSync(path.join(tmpdir(), 'nitq-fetch-'));
    const out = path.join(dir, 'nitq.json');
    const committed = readFileSync(path.join(REPO, 'data', 'field-hockey', 'nitq.json'), 'utf8');
    writeFileSync(out, committed);
    const log = vi.spyOn(console, 'log').mockImplementation(() => {});
    const error = vi.spyOn(console, 'error').mockImplementation(() => {});
    try {
      expect(await main(['--site', 'brighton', '--out', out], broken)).toBe(1);
      expect(readFileSync(out, 'utf8')).toBe(committed);
    } finally {
      log.mockRestore();
      error.mockRestore();
      rmSync(dir, { recursive: true, force: true });
    }
  });

  it('is the only script that reads the NITQ: fetch-festival refuses it', async () => {
    await expect(fetchFestival(['--event', 'nitq'])).rejects.toThrow(/pnpm fetch-nitq/);
  });
});
