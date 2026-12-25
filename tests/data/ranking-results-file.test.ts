/**
 * The 2026 Regional Club Championships of Regions 3 to 10, kept as inputs to a national club rating only
 * (data/field-hockey/ranking-results/, DESIGN §50, DATA-SOURCES §1.16e): every file is the capture list's, validates
 * and holds what USA Field Hockey's pages state; the site reads the folder at build time and never imports it (DESIGN
 * §58).
 */

import { readdirSync, readFileSync } from 'node:fs';
import path from 'node:path';

import { describe, expect, it } from 'vitest';

import { CLUB_EVENT_TM_EDITIONS } from '../../src/domain/club-rating/club-event-editions';
import { JPH_EDITIONS } from '../../src/domain/club-rating/jph-editions';
import { getPastEditions } from '../../src/store/tournaments/past-results';
import { NIF_TM_EDITIONS } from '../../src/domain/club-rating/nif-editions';
import { NITQ_SHEET_SITES, NITQ_TM_EDITIONS } from '../../src/domain/club-rating/nitq-editions';
import { RATED_EVENTS } from '../../src/domain/club-rating/rated-events';
import {
  HISTORY_RATED_EVENTS,
  HISTORY_SHEET_EDITIONS,
  HISTORY_TM_EDITIONS,
} from '../../src/domain/club-rating/history-editions';
import {
  HISTORY_2023_24_JPH_EDITIONS,
  HISTORY_2023_24_RATED_EVENTS,
  HISTORY_2023_24_RCC_EDITIONS,
  HISTORY_2023_24_TM_EDITIONS,
} from '../../src/domain/club-rating/history-2023-24-editions';
import { RANKING_TM_EDITIONS, rccEdition } from '../../src/ingest/tournament-captures/ranking-results-editions';
import { readRankingEditions } from '../../src/store/tournaments/ranking-results';
import { RANKING_RESULTS_DIR } from '../../src/domain/tournaments/past-results-schema';
import { REPO } from '../support/helpers';
import { ALL_ROOTS, SRC_ROOTS } from '../support/import-graph';

const all = readRankingEditions(REPO);
/**
 * The 2026 regional championships; the qualifiers, the National Indoor Festivals, Junior Premier Hockey's leagues and
 * clubs' own tournaments have tests of their own (tests/data/nitq-results-file.test.ts, tests/data/nif-results-file.test.ts,
 * tests/ingest/tournament-captures/jph-results.test.ts, tests/data/club-event-results-file.test.ts), and the 2024-25 events theirs below.
 */
const rcc2026 = new Set(RANKING_TM_EDITIONS.map((c) => c.id));
const editions = all.filter((e) => rcc2026.has(e.id));
const edition = (id: string) => editions.find((e) => e.id === id)!;
const teamName = (id: string, age: string, key: string | undefined) =>
  edition(id)
    .divisions.find((d) => d.name.startsWith(age))!
    .teams.find((t) => t.key === key)?.name;

describe('the files', () => {
  it('are the capture lists’, one per TourneyMachine tournament or league season, each named for its id', () => {
    const files = readdirSync(path.join(REPO, RANKING_RESULTS_DIR))
      .filter((f) => f.endsWith('.json'))
      .map((f) => f.slice(0, -'.json'.length))
      .sort();
    const configs = [...RANKING_TM_EDITIONS, ...HISTORY_2023_24_TM_EDITIONS, ...HISTORY_TM_EDITIONS, ...NITQ_TM_EDITIONS, ...NIF_TM_EDITIONS, ...CLUB_EVENT_TM_EDITIONS];
    const others = [...NITQ_SHEET_SITES, ...HISTORY_SHEET_EDITIONS, ...HISTORY_2023_24_RCC_EDITIONS, ...HISTORY_2023_24_JPH_EDITIONS, ...JPH_EDITIONS];
    expect(files).toEqual([...configs, ...others].map((c) => c.id).sort());
    expect(editions).toHaveLength(21);
    for (const c of configs) expect(all.find((e) => e.id === c.id)!.resultsUrl, c.id).toContain(c.tournamentId);
  });

  it('are national events tied to no club, with no next edition on this site, read after they ended', () => {
    for (const e of editions) {
      expect(e.kind, e.id).toBe('national-event');
      expect(e.region, e.id).toBe('national');
      expect(e.next, e.id).toEqual({ calendarId: null, href: null });
      expect(e.calendarId, e.id).toBeNull();
      expect(e.clubNote, e.id).toBeNull();
      expect(
        e.divisions.every((d) => d.teams.every((t) => t.club === null)),
        e.id,
      ).toBe(true);
      expect(e.capturedOn >= (e.end ?? e.start), e.id).toBe(true);
      expect(
        e.sources.map((s) => new URL(s.url).hostname).filter((host) => /^(www\.)?usafieldhockey\.com$/.test(host)),
        e.id,
      ).toHaveLength(2);
    }
  });

  it('hold every age group of every region once: 27 divisions, 522 games, each with a score', () => {
    const divisions = editions.flatMap((e) => e.divisions.map((d) => `${e.series} ${d.name}`));
    expect(divisions).toHaveLength(27);
    expect(new Set(divisions).size).toBe(27);
    const games = editions.flatMap((e) => e.divisions.flatMap((d) => d.games));
    expect(games).toHaveLength(522);
    expect(games.every((g) => g.score !== null)).toBe(true);
  });

  it('are not the archive’s: no id or series of /club-results, Region 11 included', () => {
    const archive = getPastEditions();
    const ids = new Set(archive.map((e) => e.id));
    const series = new Set(archive.map((e) => e.series));
    for (const e of editions) {
      expect(ids.has(e.id), e.id).toBe(false);
      expect(series.has(e.series), e.series).toBe(false);
    }
  });
});

describe('what USA Field Hockey states', () => {
  it('every division places at least its top four, and names its NCC qualifiers in its note', () => {
    for (const e of editions) {
      for (const d of e.divisions) {
        const places = d.placements.map((p) => p.place);
        expect(Math.max(...places), `${e.id} ${d.name}`).toBeGreaterThanOrEqual(4);
        expect(d.note, `${e.id} ${d.name}`).toMatch(/qualified for the National Club Championship\./);
      }
    }
  });

  it('leaves a shared first place open, and says why: Region 6 U-19 (a 0–0 final) and Region 8N U-14', () => {
    const open = editions.flatMap((e) => e.divisions.filter((d) => !d.placements.some((p) => p.place === 1)).map((d) => `${e.id} ${d.name}`));
    expect(open).toEqual(['rcc-region-8n-u14-2026 U-14 Girls', 'rcc-region-6-u19-2026 U-19 Girls']);
    const r6 = edition('rcc-region-6-u19-2026').divisions[0];
    expect(r6.placements.map((p) => p.place)).toEqual([3, 4]);
    expect(r6.note).toContain('1. New Heights 1. Jersey Intensity');
    const final = r6.games.find((g) => g.number === 'B11')!;
    expect(final.sides.map((s) => s.label)).toEqual(['New Heights', 'Jersey Intensity']);
    expect(final.score).toEqual([0, 0]);
  });

  it('the champions, in TourneyMachine’s spelling where USA Field Hockey’s differs', () => {
    const champion = (id: string, age: string) =>
      teamName(
        id,
        age,
        edition(id)
          .divisions.find((d) => d.name.startsWith(age))!
          .placements.find((p) => p.place === 1)?.team,
      );
    expect(champion('rcc-region-3-u14-2026', 'U-14')).toBe('NEE');
    expect(champion('rcc-region-5-u19-2026', 'U-19')).toBe('WC Eagles');
    expect(champion('rcc-region-8s-u14-u19-2026', 'U-14')).toBe('Key Biscayne Field Hockey');
    expect(champion('rcc-region-10-2026', 'U-16')).toBe('Windy City');
  });

  it('places are USA Field Hockey’s, not the pool table’s order (Region 10 U-14: Lone Star 4th, Aim 5th)', () => {
    const d = edition('rcc-region-10-2026').divisions.find((x) => x.name === 'U-14 Girls')!;
    const name = (key: string) => d.teams.find((t) => t.key === key)!.name;
    expect(d.pools[0].rows.map((r) => name(r.team))).toEqual(['Texas Pride', 'Gateway', 'Windy City', 'Aim', 'Lone Star']);
    expect(d.placements.map((p) => name(p.team))).toEqual(['Texas Pride', 'Gateway', 'Windy City', 'Lone Star', 'Aim']);
  });
});

describe('the games', () => {
  it('every pool table agrees with its pool games counted by the score: a level game is a tie in the table', () => {
    for (const e of editions) {
      for (const d of e.divisions) {
        for (const row of d.pools.flatMap((p) => p.rows)) {
          const games = d.games.filter((g) => g.stage === 'pool' && g.sides.some((s) => s.team === row.team));
          const mine = (g: (typeof games)[number]) => g.score![g.sides.findIndex((s) => s.team === row.team)];
          const theirs = (g: (typeof games)[number]) => g.score![1 - g.sides.findIndex((s) => s.team === row.team)];
          const at = `${e.id} ${d.name} ${row.team}`;
          expect(games.filter((g) => mine(g) > theirs(g)).length, at).toBe(row.w);
          expect(games.filter((g) => mine(g) < theirs(g)).length, at).toBe(row.l);
          expect(games.filter((g) => mine(g) === theirs(g)).length, at).toBe(row.t);
          expect(
            games.reduce((n, g) => n + mine(g), 0),
            at,
          ).toBe(row.gf);
        }
      }
    }
  });

  it('names a winner of a level game only where its scorer noted a shoot-out: TourneyMachine marks the first side of every one, whoever went on', () => {
    const marked = editions.flatMap((e) =>
      e.divisions.flatMap((d) => d.games.filter((g) => g.score && g.score[0] === g.score[1] && g.winner !== null).map((g) => `${e.id} ${g.number}`)),
    );
    // The championships' notes, each read on its page (§76.1).
    expect(marked.sort()).toEqual(['rcc-region-3-u19-2026 B40', 'rcc-region-6-u19-2026 B3', 'rcc-region-6-u19-2026 B4', 'rcc-region-7-u16-2026 B4']);
  });

  it('holds the shoot-outs and forfeits the scorers of the other TourneyMachine events noted: shoot-outs in knockouts, forfeits with a winner and no score (§76.1)', () => {
    const games = [...all, ...getPastEditions()]
      .filter((e) => /tourneymachine/.test(e.resultsUrl ?? ''))
      .flatMap((e) => e.divisions.flatMap((d) => d.games.map((g) => ({ id: e.id, g }))));
    const shootOuts = games.filter(({ g }) => g.score && g.score[0] === g.score[1] && g.winner !== null);
    const forfeits = games.filter(({ g }) => /forfeit$/i.test(g.label ?? ''));
    const count = (list: typeof games) => Object.fromEntries([...new Set(list.map((x) => x.id))].sort().map((id) => [id, list.filter((x) => x.id === id).length]));
    expect(shootOuts.every(({ g }) => g.stage === 'bracket')).toBe(true);
    expect(count(shootOuts.filter(({ id }) => !rcc2026.has(id)))).toEqual({ 'ncc-2024': 2, 'ncc-2025': 18, 'ncc-2026': 12, 'nitq-ithaca-2024': 3, 'nitq-ithaca-2025': 3, 'nitq-ithaca-2027': 1 });
    expect(count(forfeits)).toEqual({ 'ncc-2025': 2, 'nitq-collegeville-2026': 6, 'nitq-ithaca-2027': 4, 'rcc-region-3-u19-2025': 1 });
    expect(forfeits.every(({ g }) => g.score === null && g.winner !== null)).toBe(true);
  });
});

describe('the capture list', () => {
  it('names an edition for its region and the age groups its tournament held, all three left unsaid', () => {
    const base = {
      tournamentId: 'h1',
      start: '2026-05-01',
      end: '2026-05-02',
      venue: 'V',
      place: 'P',
    };
    const div = (tmName: string) => ({
      tmName,
      schedule: 's',
      results: 'r',
      placements: [],
      qualified: ['A', 'B'],
    });
    expect(
      rccEdition({
        ...base,
        region: '8S',
        divisions: [div('U-14 Girls'), div('U-19 Girls')],
      }),
    ).toMatchObject({
      id: 'rcc-region-8s-u14-u19-2026',
      series: 'rcc-region-8s',
      name: '2026 Regional Club Championship, Region 8S (U-14 and U-19)',
      divisionNotes: {
        'U-14 Girls': 'A and B qualified for the National Club Championship.',
      },
    });
    expect(
      rccEdition({
        ...base,
        region: '9',
        divisions: ['U-14 Girls', 'U-16 Girls', 'U-19 Girls'].map(div),
      }).id,
    ).toBe('rcc-region-9-2026');
    expect(() => rccEdition({ ...base, region: '9', divisions: [div('Open')] })).toThrow(/no age/);
  });
});

describe('the 2024-25 events (src/domain/club-rating/history-editions.ts)', () => {
  const history = HISTORY_TM_EDITIONS.map((c) => all.find((e) => e.id === c.id)!);

  it('are each its TourneyMachine tournament, in the 2024-25 season, read after it ended', () => {
    expect(history.every(Boolean)).toBe(true);
    for (const [i, e] of history.entries()) {
      expect(e.resultsUrl, e.id).toContain(HISTORY_TM_EDITIONS[i]!.tournamentId);
      expect(e.start >= '2024-08-01' && (e.end ?? e.start) <= '2025-07-31', e.id).toBe(true);
      expect(e.capturedOn > (e.end ?? e.start), e.id).toBe(true);
      expect(e.divisions.every((d) => d.teams.every((t) => t.club === null))).toBe(true);
    }
  });

  it('Region 5’s U-19 championship, from its PDF sheet: two days, eight clubs, and USA Field Hockey’s final standings', () => {
    const e = all.find((x) => x.id === 'rcc-region-5-u19-2025')!;
    expect(e.resultsUrl).toBe(HISTORY_SHEET_EDITIONS[0]!.sheets[0]!.url);
    const [d] = e.divisions;
    expect(d!.format).toBeNull();
    expect(d!.teams.map((t) => t.name)).toEqual(['CPFH', 'Electric Surge', 'Mayhem', 'PA Revolution', 'PA United', 'PowerHouse', 'WC Eagles', 'X-Calibur']);
    const days = d!.games.map((g) => g.date);
    expect([days.filter((x) => x === '2025-04-26').length, days.filter((x) => x === '2025-04-27').length]).toEqual([8, 12]);
    // Every club plays five games, the last for a place: 1st, 3rd, 5th and 7th, as the page's standings list them.
    for (const t of d!.teams) expect(d!.games.filter((g) => g.sides.some((s) => s.team === t.key)), t.name).toHaveLength(5);
    const placing = d!.games.slice(-4).map((g) => [g.sides[g.winner!].team, g.sides[1 - g.winner!]!.team]);
    expect(placing.flat()).toEqual(['wc-eagles', 'mayhem', 'x-calibur', 'electric-surge', 'powerhouse', 'pa-revolution', 'pa-united', 'cpfh']);
  });

  it('are all rated, every rated division one the file holds', () => {
    for (const r of HISTORY_RATED_EVENTS) {
      expect(RATED_EVENTS).toContainEqual(r);
      const names = all.find((e) => e.id === r.id)!.divisions.map((d) => d.name);
      for (const division of Object.keys(r.divisions)) expect(names, r.id).toContain(division);
    }
    expect(HISTORY_RATED_EVENTS.filter((r) => r.role === 'championship')).toHaveLength(19);
    expect(RATED_EVENTS.find((r) => r.id === 'cal-cup-2025')?.divisions).toEqual({ 'Women’s U19': 'u19' });
  });
});

describe('the 2023-24 season', () => {
  const season = [...HISTORY_2023_24_TM_EDITIONS, ...HISTORY_2023_24_RCC_EDITIONS, ...HISTORY_2023_24_JPH_EDITIONS].map((c) => all.find((e) => e.id === c.id)!);

  it('is 51 events from November 2023 to June 2024, each game on a day of its own event', () => {
    expect(season).toHaveLength(51);
    for (const e of season) {
      expect(e.start >= '2023-11-24' && (e.end ?? e.start) <= '2024-06-30', e.id).toBe(true);
      for (const g of e.divisions.flatMap((d) => d.games)) expect(g.date! >= e.start && g.date! <= (e.end ?? e.start), `${e.id} ${g.number}`).toBe(true);
    }
  });

  it('is rated whole, every rated division one the file holds', () => {
    expect(HISTORY_2023_24_RATED_EVENTS.map((r) => r.id).sort()).toEqual(season.map((e) => e.id).sort());
    for (const r of HISTORY_2023_24_RATED_EVENTS) {
      expect(RATED_EVENTS).toContainEqual(r);
      const names = season.find((e) => e.id === r.id)!.divisions.map((d) => d.name);
      for (const division of Object.keys(r.divisions)) expect(names, r.id).toContain(division);
    }
  });

  it('holds the qualifiers of Charlotte and Downingtown whole, every pool row what its games add up to (§76.10)', () => {
    const held = ['nitq-charlotte-2024', 'nitq-downingtown-2024'].map((id) => season.find((e) => e.id === id)!);
    expect(held.flatMap((e) => e.divisions.map((d) => [e.id, d.name, d.teams.length, d.games.length]))).toEqual([
      ['nitq-charlotte-2024', 'U-16 Girls', 22, 41],
      ['nitq-charlotte-2024', 'U-19 Girls', 22, 41],
      ['nitq-downingtown-2024', 'U-16 Girls', 24, 48],
      ['nitq-downingtown-2024', 'U-19 Girls', 24, 48],
    ]);
    for (const d of held.flatMap((e) => e.divisions)) {
      expect(d.pools).toHaveLength(6);
      expect(d.games.every((g) => g.score !== null)).toBe(true);
      for (const row of d.pools.flatMap((p) => p.rows)) {
        const margins = d.games.filter((g) => g.stage === 'pool' && g.sides.some((s) => s.team === row.team)).map((g) => (g.sides[0].team === row.team ? 1 : -1) * (g.score![0] - g.score![1]));
        expect([margins.filter((m) => m > 0).length, margins.filter((m) => m < 0).length, margins.filter((m) => m === 0).length], row.team).toEqual([row.w, row.l, row.t]);
      }
    }
  });

  it('has the regional championships as USA Field Hockey’s pages print them: 29 divisions of ten regions', () => {
    const regions = HISTORY_2023_24_RCC_EDITIONS.map((c) => season.find((e) => e.id === c.id)!);
    expect(new Set(regions.map((e) => e.series)).size).toBe(10);
    const divisions = regions.flatMap((e) => e.divisions);
    expect(divisions).toHaveLength(29);
    // Every game has its score, and every winner is the side that scored more, or won the shoot-out of a level final.
    for (const g of divisions.flatMap((d) => d.games)) {
      expect(g.score).not.toBeNull();
      if (g.score![0] !== g.score![1]) expect(g.winner).toBe(g.score![0] > g.score![1] ? 0 : 1);
      else if (g.winner !== null) expect(g.stage).toBe('final');
    }
  });
});

describe('read at build time, never imported (DESIGN §58)', () => {
  // Since DESIGN §58 the site prints these editions (src/store/tournaments/archive.ts): read with node:fs from the project
  // folder during the build's prerender, as data/field-hockey/past-results is, never bundled. What this holds: no
  // module imports a file of the folder, and the site reaches the folder through one reader alone.
  function* sourceFiles(dir: string): Generator<string> {
    for (const e of readdirSync(dir, { withFileTypes: true })) {
      const p = path.join(dir, e.name);
      if (e.isDirectory()) yield* sourceFiles(p);
      else if (/\.(ts|tsx|mts|js|mjs)$/.test(e.name)) yield p;
    }
  }
  /** An import, re-export, import() or require naming a file of the folder, or a glob over data/. */
  const IMPORT = /(?:\bfrom|\bimport|\bimport\s*\(|\brequire\s*\()\s*['"`][^'"`]*ranking-results\/[^'"`]*['"`]|\bimport\.meta\.glob/;
  /** What a page can be built from: all of src/ but the build-only ingest. */
  const site = SRC_ROOTS.flatMap((r) => [...sourceFiles(path.join(REPO, r))]).filter((f) => !f.startsWith(path.join(REPO, 'src/ingest/')));

  it('no module of the site or the scripts imports a file of the folder', () => {
    expect(IMPORT.test("import x from '../../data/field-hockey/ranking-results/ncc-2025.json';")).toBe(true);
    expect(IMPORT.test('const x = await import(`../data/field-hockey/ranking-results/${id}.json`);')).toBe(true);
    expect(IMPORT.test("import { getRankingEditions } from '../past-results/ranking-results';")).toBe(false);
    const files = ALL_ROOTS.flatMap((r) => [...sourceFiles(path.join(REPO, r))]);
    expect(site.length).toBeGreaterThan(300);
    const offenders = files.filter((f) =>
      readFileSync(f, 'utf8')
        .split('\n')
        .some((line) => IMPORT.test(line)),
    );
    expect(offenders).toEqual([]);
  });

  it('the site reads the folder through src/store/tournaments/ranking-results.ts alone, and only the archive module calls it', () => {
    const rel = (f: string) => path.relative(REPO, f);
    const code = (f: string) => readFileSync(f, 'utf8').replace(/\/\*[\s\S]*?\*\/|\/\/.*$/gm, '');
    expect(site.filter((f) => /readdirSync|readFileSync|jsonNamesIn|readBuildJson/.test(code(f)) && /RANKING_RESULTS_DIR|ranking-results/.test(code(f))).map(rel)).toEqual([
      'src/store/tournaments/ranking-results.ts',
    ]);
    expect(site.filter((f) => /\bgetRankingEditions\(/.test(code(f))).map(rel).sort()).toEqual([
      'src/store/tournaments/archive.ts',
      'src/store/tournaments/ranking-results.ts',
    ]);
  });

  it('reads nothing on the Worker or outside a project folder', () => {
    expect(readRankingEditions(path.join(REPO, 'tests'))).toEqual([]);
  });
});
