/**
 * TourneyMachine's public results pages for a finished event (src/ingest/sources/tourneymachine/pages.ts) and their assembly
 * into an archived edition (src/ingest/tournament-captures/past-results-tm.ts; DESIGN §44, DATA-SOURCES §1.16c), on the 2026 Sunshine
 * Showcase's tournament page and its U-14 Co-Ed division page as read on 2026-12-13 (tests/fixtures/past-results/,
 * trimmed of scripts, styles, the team picker and the empty game-detail rows; the parse of each is the same as of the
 * page whole).
 */

import { readFileSync } from 'node:fs';
import path from 'node:path';

import { describe, expect, it } from 'vitest';

import { PastEditionSchema } from '../../../src/domain/tournaments/past-results-schema';
import { parseTmDivisionPage, parseTmTournamentPage, tmClock, type TmPageDivision } from '../../../src/ingest/sources/tourneymachine/pages';
import { TM_EDITIONS } from '../../../src/ingest/tournament-captures/past-results-editions';
import {
  assembleTmEdition,
  keptTmDivisions,
  formatFromName,
  parseTmDates,
  pastDivisionSlug,
} from '../../../src/ingest/tournament-captures/past-results-tm';
import { type TmEditionConfig } from '../../../src/domain/club-rating/capture-config';
import { REPO } from '../../support/helpers';

const DIR = path.join(REPO, 'tests', 'fixtures', 'past-results');
const read = (name: string) => readFileSync(path.join(DIR, name), 'utf8');
const U14_COED = 'h202512292009506416e10208228504c';
const tournament = parseTmTournamentPage(read('sunshine-showcase-2026.tournament.html'));
const u14 = parseTmDivisionPage(read(`sunshine-showcase-2026.division-${U14_COED}.html`));

describe('the tournament page', () => {
  it('reads the name, dates, place and every division with its champion', () => {
    expect(tournament.name).toBe('2026 Sunshine Showcase');
    expect(tournament.dates).toBe('Jan 23 - 25, 2026');
    expect(tournament.location).toBe('Orlando, FL');
    expect(tournament.divisions.map((d) => d.name)).toEqual([
      'U-10 Co-Ed',
      'U-14 Co-Ed',
      'U-12 Co-Ed',
      'U-14 Girls 11v11',
      'U-14 Girls 7v7',
      'U-16 Girls',
      'U-19 Girls',
    ]);
    expect(tournament.divisions.find((d) => d.id === U14_COED)?.champion).toBe('u14 AVA Magic');
    expect(tournament.divisions.every((d) => d.champion !== null)).toBe(true);
  });

  it('throws on a page that is not one', () => {
    expect(() => parseTmTournamentPage('<html><body>Object moved</body></html>')).toThrow(/not found/);
  });
});

describe('a division page', () => {
  it('reads the champion and the pool tables in TourneyMachine’s order', () => {
    expect(u14.champion).toBe('u14 AVA Magic');
    expect(u14.pools.map((p) => [p.name, p.rows.length])).toEqual([
      ['Pool A', 4],
      ['Pool B', 4],
      ['Pool C', 4],
    ]);
    for (const p of u14.pools) {
      for (const r of p.rows) {
        expect(r.gd).toBe(r.gf! - r.ga!);
        expect(r.pts).toBe(3 * r.w + r.t!);
      }
    }
  });

  it('reads every game: number, day, time, field, sides, seeds, scores and the marked winner', () => {
    expect(u14.games).toHaveLength(31);
    expect(u14.games.every((g) => g.score !== null)).toBe(true);
    expect(u14.games.filter((g) => g.number.startsWith('P'))).toHaveLength(18);
    const seeded = u14.games.filter((g) => g.sides.some((s) => s.seed !== null));
    expect(seeded.length).toBeGreaterThan(0);
    for (const g of u14.games) {
      expect(g.date).toMatch(/^2026-01-2[345]$/);
      expect(g.time).toMatch(/^\d{2}:\d{2}$/);
      for (const s of g.sides) expect(s.name).not.toMatch(/^\[/);
      const [a, b] = g.score!;
      if (a !== b) expect(g.sides[a > b ? 0 : 1].winner).toBe(true);
    }
  });

  it('reads from the note under a game a shoot-out or a forfeit, and nothing else that was typed', () => {
    const page = read(`sunshine-showcase-2026.division-${U14_COED}.html`);
    const row = /<tr class='schedule_row date_\d{8}[^']*'\s+data-gameid='([^']+)'[\s\S]*?<\/tr>/.exec(page)!;
    const typed = (note: string) => {
      const under = `<tr class='schedule_row'><td><div class="tournamentResultsGameNote"><div><button type="button">&times;</button>${note}</div></div></td></tr>`;
      const at = row.index + row[0].length;
      return parseTmDivisionPage(page.slice(0, at) + under + page.slice(at)).games;
    };
    expect(u14.games.every((g) => g.settledBy === null)).toBe(true);
    for (const note of ['Shootout', '2-2 Regular Play. Shoot-Out Win', '1-1 Regular Play. Shootout win.']) {
      const games = typed(note);
      expect(games.filter((g) => g.settledBy !== null).map((g) => [g.id, g.settledBy]), note).toEqual([[row[1], 'shoot-out']]);
    }
    expect(typed('Forfeit').find((g) => g.id === row[1])!.settledBy).toBe('forfeit');
    // Some scorers list who scored: read past, and never kept.
    const listed = typed('No. 99 twice');
    expect(listed).toEqual(u14.games);
  });

  it('reads a page with no champion line as no champion', () => {
    const page = read(`sunshine-showcase-2026.division-${U14_COED}.html`).replace(/<div class="row tournamentChampion">/, '<div class="row">');
    expect(parseTmDivisionPage(page).champion).toBeNull();
  });
});

describe('the small readers', () => {
  it('read TourneyMachine’s printed dates in every shape', () => {
    expect(parseTmDates('Jan 23 - 25, 2026')).toEqual({
      start: '2026-01-23',
      end: '2026-01-25',
    });
    expect(parseTmDates('Nov 28 - Dec 1, 2025')).toEqual({
      start: '2025-11-28',
      end: '2025-12-01',
    });
    expect(parseTmDates('Dec 31, 2025 - Jan 2, 2026')).toEqual({
      start: '2025-12-31',
      end: '2026-01-02',
    });
    expect(parseTmDates('Apr 4, 2026')).toEqual({
      start: '2026-04-04',
      end: '2026-04-04',
    });
    expect(() => parseTmDates('sometime')).toThrow();
  });

  it('read a clock, a division slug and a format', () => {
    expect(tmClock('8:00 AM')).toBe('08:00');
    expect(tmClock('12:30 PM')).toBe('12:30');
    expect(tmClock('12:05 AM')).toBe('00:05');
    expect(tmClock('TBD')).toBeNull();
    expect(pastDivisionSlug('U-14 Girls 11v11')).toBe('u14-girls-11v11');
    expect(formatFromName('U-14 Girls 7v7')).toBe('7v7');
    expect(formatFromName('U-16 Girls')).toBeNull();
  });
});

describe('the assembly', () => {
  const config: TmEditionConfig = {
    ...TM_EDITIONS.find((e) => e.id === 'sunshine-showcase-2026')!,
  };
  const oneDivision = {
    ...tournament,
    divisions: tournament.divisions.filter((d) => d.id === U14_COED),
  };
  const pages = new Map<string, TmPageDivision>([[U14_COED, u14]]);
  const clubs = { 'SF Hawks U14 COED': 'sf-hawks' };
  const url = 'https://tourneymachine.com/Public/Results/Tournament.aspx?IDTournament=h20251229200950641bc9c6703bae040';

  it('makes an edition the schema accepts, the champion its 1st place, the club map’s team tied to its club', () => {
    const edition = PastEditionSchema.parse(assembleTmEdition({ ...config, clubs }, oneDivision, pages, '2026-12-13', url));
    const d = edition.divisions[0];
    expect(d.slug).toBe('u14-co-ed');
    expect(d.format).toBe('7v7');
    expect(d.teams).toHaveLength(12);
    expect(d.placements).toEqual([{ place: 1, team: 'u14-ava-magic' }]);
    expect(d.teams.filter((t) => t.club).map((t) => [t.name, t.club])).toEqual([['SF Hawks U14 COED', 'sf-hawks']]);
    expect(d.games.filter((g) => g.stage === 'pool').every((g) => g.pool !== null)).toBe(true);
    expect(d.games.filter((g) => g.stage === 'bracket')).toHaveLength(13);
    expect(edition.sources[0].url).toBe(url);
  });

  it('fails when the printed dates are not the config’s, or the club map names a team the pages do not print', () => {
    expect(() => assembleTmEdition({ ...config, clubs, end: '2026-01-26' }, oneDivision, pages, '2026-12-13', url)).toThrow(/prints Jan 23 - 25/);
    expect(() => assembleTmEdition({ ...config, clubs: { ...clubs, 'Nobody U99': 'sf-hawks' } }, oneDivision, pages, '2026-12-13', url)).toThrow(
      /Nobody U99/,
    );
  });

  it('ties a joint map’s team to its clubs as a joint squad, and refuses a name in both maps or one the pages do not print', () => {
    const joint = { [u14.champion!]: ['rush', 'vcrd'] };
    const d = PastEditionSchema.parse(assembleTmEdition({ ...config, clubs, joint }, oneDivision, pages, '2026-12-13', url)).divisions[0];
    expect(d.teams.filter((t) => t.joint)).toEqual([{ key: 'u14-ava-magic', name: u14.champion, club: null, joint: ['rush', 'vcrd'] }]);
    expect(d.teams.filter((t) => !t.joint).every((t) => !('joint' in t))).toBe(true);
    expect(() => assembleTmEdition({ ...config, clubs, joint: { 'Nobody U99': ['rush', 'vcrd'] } }, oneDivision, pages, '2026-12-13', url)).toThrow(
      /joint map names teams the pages do not print: Nobody U99/,
    );
    expect(() =>
      assembleTmEdition({ ...config, clubs, joint: { 'SF Hawks U14 COED': ['rush', 'vcrd'] } }, oneDivision, pages, '2026-12-13', url),
    ).toThrow(/both name SF Hawks U14 COED/);
  });

  it('carries the Rush Devils joint ties a re-capture writes (DESIGN §51.3)', () => {
    const tied = TM_EDITIONS.flatMap((e) => Object.entries(e.joint ?? {}).map(([name, clubs]) => [e.id, name, clubs]));
    expect(tied).toEqual([
      ['winter-escape-2026', 'RUSH Devils', ['rush', 'vcrd']],
      ['rcc-region-11-2026', 'Rush Devils', ['rush', 'vcrd']],
      ['ncc-2026', 'Rush Devils', ['rush', 'vcrd']],
    ]);
  });

  it('fails when a champion is not one of the division’s teams', () => {
    const wrong = new Map<string, TmPageDivision>([[U14_COED, { ...u14, champion: 'Somebody Else' }]]);
    expect(() => assembleTmEdition({ ...config, clubs }, oneDivision, wrong, '2026-12-13', url)).toThrow(/Somebody Else/);
  });

  it('takes a source’s final places, first matching the champion, and leaves a null place open', () => {
    const second = u14.pools.flatMap((p) => p.rows).find((r) => r.name !== u14.champion)!.name;
    const placements = { 'U-14 Co-Ed': [u14.champion, null, second] };
    const d = assembleTmEdition({ ...config, clubs, placements }, oneDivision, pages, '2026-12-13', url).divisions[0];
    expect(d.placements.map((p) => p.place)).toEqual([1, 3]);
    expect(() => assembleTmEdition({ ...config, clubs, placements: { 'U-14 Co-Ed': [second] } }, oneDivision, pages, '2026-12-13', url)).toThrow(
      /TourneyMachine's champion/,
    );
    expect(() => assembleTmEdition({ ...config, clubs, placements: { 'U-99': ['x'] } }, oneDivision, pages, '2026-12-13', url)).toThrow(/U-99/);
  });

  it('leaves out a game printed 0-0 that was never played, and refuses one with goals, one not printed or a division not kept', () => {
    const level = u14.games.find((g) => g.score !== null && g.score[0] === 0 && g.score[1] === 0) ?? { ...u14.games[0]!, score: [0, 0] as [number, number] };
    const goals = u14.games.find((g) => g.score !== null && g.score[0] !== g.score[1] && g.number !== level.number)!;
    const printed = new Map<string, TmPageDivision>([[U14_COED, { ...u14, games: u14.games.map((g) => (g.number === level.number ? level : g)) }]]);
    const make = (unplayed: Record<string, string[]>) => assembleTmEdition({ ...config, clubs, unplayed }, oneDivision, printed, '2026-12-13', url).divisions[0]!;
    const at = (d: ReturnType<typeof make>, number: string) => d.games.find((g) => g.number === number)!;
    expect(at(make({}), level.number).score).toEqual([0, 0]);
    const without = make({ 'U-14 Co-Ed': [level.number] });
    expect(at(without, level.number)).toBeUndefined();
    expect(without.games).toHaveLength(make({}).games.length - 1);
    expect(() => make({ 'U-14 Co-Ed': [goals.number] })).toThrow(/is not printed 0-0/);
    expect(() => make({ 'U-14 Co-Ed': ['X99'] })).toThrow(/prints no game X99/);
    expect(() => make({ 'U-99': ['X99'] })).toThrow(/U-99/);
  });

  it('makes a game its scorer noted a shoot-out level with a winner, and a forfeit a winner with no score', () => {
    const one = u14.games.find((g) => g.score !== null && Math.abs(g.score[0] - g.score[1]) === 1)!;
    const wide = u14.games.find((g) => g.score !== null && Math.abs(g.score[0] - g.score[1]) > 1)!;
    const level = { ...one, score: [1, 1] as [number, number] };
    const make = (game: typeof one, settledBy: typeof one.settledBy) => {
      const noted = new Map<string, TmPageDivision>([[U14_COED, { ...u14, games: u14.games.map((g) => (g.number === game.number ? { ...game, settledBy } : g)) }]]);
      return assembleTmEdition({ ...config, clubs }, oneDivision, noted, '2026-12-13', url).divisions[0]!.games.find((g) => g.number === game.number)!;
    };
    const winner = one.score![0] > one.score![1] ? 0 : 1;
    const low = Math.min(...one.score!);
    expect(make(one, null)).toMatchObject({ score: one.score, winner });
    expect(make(one, 'shoot-out')).toMatchObject({ score: [low, low], winner });
    expect(make(one, 'forfeit')).toMatchObject({ score: null, winner });
    expect(make(one, 'forfeit').label).toMatch(/forfeit$/i);
    // Printed level, the shoot-out's winner is not known: TourneyMachine marks the first side of every level game.
    expect(make(level, 'shoot-out')).toMatchObject({ score: [1, 1], winner: null });
    expect(() => make(wide, 'shoot-out')).toThrow(/is noted a shoot-out and printed/);
    expect(() => make(level, 'forfeit')).toThrow(/is noted a forfeit and names no winner/);
  });

  it('leaves out the divisions a config skips, and refuses a skip the page does not print', () => {
    const edition = assembleTmEdition({ ...config, clubs: {}, skipDivisions: ['U-14 Co-Ed'] }, oneDivision, pages, '2026-12-13', url);
    expect(edition.divisions).toEqual([]);
    expect(() => keptTmDivisions({ id: 'x', skipDivisions: ['Nope'] }, oneDivision.divisions)).toThrow(/Nope/);
  });

  it('splits a division that holds several age groups by its pools’ names, each team’s games with it', () => {
    const [a, b] = u14.pools;
    const teams = (pool: typeof a) => new Set(pool!.rows.map((r) => r.teamId));
    const own = (pool: typeof a) => u14.games.filter((g) => g.sides.every((s) => s.teamId !== null && teams(pool).has(s.teamId)));
    const page = (games = [...own(a), ...own(b)], names = ['U14 Pool A', 'U12 Pool A'], champion: string | null = null): TmPageDivision => ({
      champion,
      pools: [{ ...a!, name: names[0]! }, { ...b!, name: names[1]! }],
      games,
    });
    const listed = { ...oneDivision, divisions: oneDivision.divisions.map((d) => ({ ...d, champion: null })) };
    const make = (read: TmPageDivision, change: Partial<TmEditionConfig> = {}) =>
      assembleTmEdition({ ...config, clubs: {}, splitByPool: { 'U-14 Co-Ed': ['U14', 'U12'] }, ...change }, listed, new Map([[U14_COED, read]]), '2026-12-13', url);
    const both = PastEditionSchema.parse(make(page())).divisions;
    expect(both.map((d) => [d.slug, d.name, d.pools.map((p) => p.name), d.teams.length, d.games.length])).toEqual([
      ['u12', 'U12', ['U12 Pool A'], b!.rows.length, own(b).length],
      ['u14', 'U14', ['U14 Pool A'], a!.rows.length, own(a).length],
    ]);
    // One of them can be skipped, by the name the split gave it.
    expect(make(page(), { skipDivisions: ['U12'] }).divisions.map((d) => d.name)).toEqual(['U14']);
    expect(keptTmDivisions({ id: 'x', splitByPool: { 'U-14 Co-Ed': ['U14', 'U12'] }, skipDivisions: ['U12'] }, listed.divisions)).toEqual(listed.divisions);
    const crossed = { ...own(a)[0]!, sides: [own(a)[0]!.sides[0], own(b)[0]!.sides[0]] as (typeof u14.games)[number]['sides'] };
    expect(() => make(page([crossed]))).toThrow(/is not between two teams of one of U14, U12/);
    expect(() => make(page(undefined, ['U14 Pool A', 'Pool B']))).toThrow(/pool Pool B begins with none of U14, U12/);
    expect(() => make(page(undefined, ['U14 Pool A', 'U14 Pool B']))).toThrow(/has no pool of U12/);
    expect(() => make(page(undefined, undefined, 'Somebody'))).toThrow(/names one champion, Somebody, and is split by pool/);
    expect(() => make(page(), { splitByPool: { Nope: ['U14'] } })).toThrow(/splitByPool names divisions the page does not print: Nope/);
  });
});
