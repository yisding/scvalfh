/**
 * Junior Premier Hockey's leagues (DESIGN §68.3, DATA-SOURCES §1.16m): AltiusLive's pages read (src/ingest/sources/altius.ts), a
 * season assembled into an edition (src/ingest/tournament-captures/jph-results.ts), the captured files
 * (data/field-hockey/ranking-results/jpil-*.json, jpol-*.json) and what the rating reads of them.
 */

import { describe, expect, it } from 'vitest';

import { JPH_EDITIONS, JPH_RATED_EVENTS, type JphEditionConfig } from '../../../src/domain/club-rating/jph-editions';
import { readRankingEditions } from '../../../src/store/tournaments/ranking-results';
import { PastEditionSchema } from '../../../src/domain/tournaments/past-results-schema';
import { parseAltiusMatches, parseAltiusTeams } from '../../../src/ingest/sources/altius';
import { RATED_EVENTS } from '../../../src/domain/club-rating/rated-events';
import { readRatedGames } from '../../../src/ingest/club-rating/games';
import { makeResolver, readIdentity } from '../../../src/ingest/club-rating/identity';
import { sideOf } from '../../../src/ingest/club-rating/sides';
import { assembleJphEdition, jphStage } from '../../../src/ingest/tournament-captures/jph-results';
import { REPO } from '../../support/helpers';

/** The two pages, cut down to what is read, in AltiusLive's markup. */
const matchRow = (n: number, when: string, teams: string, score: string, status: string, venue = 'Court 1 - Court 1') => `
  <tr>
    <td class="text-center">${n}</td>
    <td><span data-datetimelocal__notimechange="${when}:00" data-timezone="America/New_York">x</span></td>
    <td><a href="https://jph.altiusrt.com/matches/${n}">${teams}</a></td>
    <td style="white-space:nowrap;">${score}</td>
    <td><b>${status}</b></td>
    <td>${venue}</td>
    <td><a>Report</a></td><td></td>
  </tr>`;
const matchesPage = (rows: string) =>
  `<h1 class="page-title">2027 U16 JPIL Elite </h1><table><tr><th>Match #</th><th>Date/Time</th></tr>${rows}</table>`;
const teamsPage = (teams: Array<[string, string, string]>) =>
  `<table><tr><td>Help</td></tr></table><table><tr><th>Team</th><th>Code</th><th>Final Standing</th></tr>${teams
    .map(([name, code, place]) => `<tr><td><a href="/teams/1">${name}</a></td><td>${code}</td><td>${place}</td></tr>`)
    .join('')}</table>`;

const PAGE = matchesPage(
  [
    matchRow(1, '2026-12-19 08:00', 'ALPHA v BR BLU (U16s)', '2 - 10', 'Official'),
    matchRow(2, '2026-12-19 08:50', 'CH v ALPHA (Friendly)', '1 - 1', 'Official', 'Court 1 - Court 2'),
    matchRow(3, '2027-01-09 09:00', 'BR BLU v CH (Pool A)', '5 - 0', 'Official Forfeit'),
    matchRow(4, '2027-01-09 10:00', 'ALPHA v CH (Semi Final 1)', '0 - 0 (3 - 4 SO)', 'Official'),
    matchRow(5, '2027-02-13 10:00', 'Winner 3 v ALPHA (Classification A (9-11th))', '-', 'Upcoming'),
  ].join(''),
);
const TEAMS = teamsPage([
  ['Alpha &amp; Co', 'ALPHA', ''],
  ['Bravo Blue', 'BR BLU', '1'],
  ['Charlie', 'CH', '1'],
]);
const CONFIG: JphEditionConfig = {
  id: 'jpil-2027',
  series: 'jpil',
  name: '2027 Junior Premier Indoor League',
  start: '2026-12-19',
  end: '2027-02-13',
  place: 'Pottstown, Pa.',
  format: 'indoor',
  competitions: [{ id: 251, title: '2027 U16 JPIL Elite', division: 'U-16', age: 'u16' }],
};
const pages = (matches = PAGE, teams = TEAMS) => new Map([[251, { matches: parseAltiusMatches(matches), teams: parseAltiusTeams(teams) }]]);

describe('AltiusLive’s pages', () => {
  it('give each game its day, codes, words, score, shoot-out and status', () => {
    const { title, games } = parseAltiusMatches(PAGE);
    expect(title).toBe('2027 U16 JPIL Elite');
    expect(games).toHaveLength(5);
    expect(games[0]).toEqual({ number: '1', date: '2026-12-19', time: '08:00', sides: ['ALPHA', 'BR BLU'], detail: 'U16s', score: [2, 10], shootout: null, status: 'official', venue: 'Court 1 - Court 1' });
    expect(games[3]).toMatchObject({ score: [0, 0], shootout: [3, 4] });
    expect(games[4]).toMatchObject({ sides: ['Winner 3', 'ALPHA'], detail: 'Classification A (9-11th)', score: null, status: 'upcoming' });
  });

  it('fail on a game’s or a team’s row with a cell missing, rather than leave it out', () => {
    const short = '<tr><td>6</td><td>x</td><td>ALPHA v CH (U16s)</td><td>1 - 0</td><td>Official</td></tr>';
    expect(() => parseAltiusMatches(matchesPage(matchRow(1, '2026-12-19 08:00', 'ALPHA v CH (U16s)', '2 - 1', 'Official') + short))).toThrow('game 6: 5 cells');
    expect(() => parseAltiusTeams(TEAMS.replace(/<\/table>$/, '<tr><td>Delta</td><td>DE</td></tr></table>'))).toThrow('row not read: Delta | DE');
  });

  it('give each team its name, code and standing, blank before there is one', () => {
    expect(parseAltiusTeams(TEAMS)).toEqual([
      { name: 'Alpha & Co', code: 'ALPHA', standing: null },
      { name: 'Bravo Blue', code: 'BR BLU', standing: 1 },
      { name: 'Charlie', code: 'CH', standing: 1 },
    ]);
  });

  it('fail on a page that is not what is expected', () => {
    expect(() => parseAltiusMatches('<p>Just a moment</p>')).toThrow(/no competition name/);
    expect(() => parseAltiusMatches(matchesPage(''))).toThrow(/no games/);
    expect(() => parseAltiusMatches(matchesPage(matchRow(1, '2026-12-19 08:00', 'A v B (U16s)', '1 - 0', 'Abandoned')))).toThrow(/status not read: Abandoned/);
    expect(() => parseAltiusMatches(matchesPage(matchRow(1, '2026-12-19 08:00', 'A v B (U16s)', '-', 'Official')))).toThrow(/score not read/);
    expect(() => parseAltiusTeams('<table></table>')).toThrow(/no team table/);
  });
});

describe('a season as an edition', () => {
  const edition = assembleJphEdition(CONFIG, pages(), '2026-12-22');
  const [d] = edition.divisions;

  it('validates, its teams named and its games placed by their words', () => {
    expect(() => PastEditionSchema.parse(edition)).not.toThrow();
    expect(d!.teams.map((t) => t.name)).toEqual(['Alpha & Co', 'Bravo Blue', 'Charlie']);
    expect(d!.games.map((g) => [g.stage, g.label, g.pool, g.score, g.winner])).toEqual([
      ['league', null, null, [2, 10], 1],
      ['other', 'Friendly', null, [1, 1], null],
      ['pool', 'Pool A, forfeit', 'Pool A', null, 0],
      ['bracket', 'Semi Final 1', null, [0, 0], 1],
      ['placement', 'Classification A (9-11th)', null, null, null],
    ]);
    expect(d!.games.map((g) => g.field).slice(0, 2)).toEqual(['Court 1', 'Court 1 - Court 2']);
    expect(d!.games[4]!.sides[0]).toEqual({ team: null, label: 'Winner 3', seed: null });
  });

  it('names no champion where a place is shared, and says who shares it', () => {
    expect(d!.placements).toEqual([]);
    expect(d!.note).toBe('Junior Premier Hockey’s final standing shares places: Bravo Blue and Charlie 1st.');
  });

  it('says it is under way until its last day has passed', () => {
    expect(edition.notes[0]).toBe('The season is under way: these are the scores posted by Dec 22, 2026, and its last games are on Feb 13, 2027.');
    expect(assembleJphEdition(CONFIG, pages(), '2027-02-14').notes).toHaveLength(1);
  });

  it('fails on another competition, other dates, a shared code or a played game’s unknown team', () => {
    expect(() => assembleJphEdition({ ...CONFIG, competitions: [{ ...CONFIG.competitions[0]!, title: 'Other' }] }, pages(), '2026-12-22')).toThrow(/not Other/);
    expect(() => assembleJphEdition({ ...CONFIG, end: '2027-02-20' }, pages(), '2026-12-22')).toThrow(/2027-02-13, the config says/);
    expect(() => assembleJphEdition(CONFIG, pages(PAGE, teamsPage([['A', 'CH', ''], ['B', 'CH', '']])), '2026-12-22')).toThrow(/two teams have the code CH/);
    expect(() => assembleJphEdition(CONFIG, pages(PAGE.replace('ALPHA v BR BLU', 'ZULU v BR BLU')), '2026-12-22')).toThrow(/names no team/);
  });

  it('reads the leagues’ words for a game, misspellings included, and refuses others', () => {
    const stage = (s: string) => jphStage(s).stage;
    for (const s of ['U19s', 'U16 ELITE', 'U19 Combo']) expect(stage(s), s).toBe('league');
    for (const s of ['Pool B', 'U14A']) expect(stage(s), s).toBe('pool');
    for (const s of ['Finals', 'U19 Finals', 'Championship', 'Classification 1st/2nd', 'Classification 1/2nd Pool B']) expect(stage(s), s).toBe('final');
    for (const s of ['Semi Finals 2', 'Crossover A', 'Crossovers 1']) expect(stage(s), s).toBe('bracket');
    expect(jphStage('Classfication 3/4th')).toEqual({ stage: 'placement', label: 'Classification 3/4th', pool: null });
    // 2024's words.
    expect(jphStage('9-11th Classification A')).toEqual({ stage: 'placement', label: 'Classification 9-11th A', pool: null });
    expect([stage('Round Robin'), stage('Championships'), stage('Corssover 1')]).toEqual(['league', 'final', 'bracket']);
    expect(() => jphStage('Skills test')).toThrow(/no stage/);
  });
});

describe('the captured seasons', () => {
  const files = JPH_EDITIONS.map((c) => readRankingEditions(REPO).find((e) => e.id === c.id)!);

  it('are the list’s, one division per competition, each competition quoted', () => {
    for (const [i, e] of files.entries()) {
      const c = JPH_EDITIONS[i]!;
      expect(e.divisions.map((d) => d.name)).toEqual(c.competitions.map((x) => x.division));
      expect(e.sources.map((s) => s.quote)).toEqual(c.competitions.map((x) => x.title));
      expect(e.divisions.every((d) => d.teams.every((t) => t.club === null))).toBe(true);
    }
  });

  it('hold every game of a finished season with a score or, for a forfeit, a winner', () => {
    const counts = Object.fromEntries(files.map((e) => [e.id, e.divisions.reduce((n, d) => n + d.games.length, 0)]));
    expect(counts).toEqual({ 'jpil-2025': 156, 'jpol-2025': 442, 'jpil-2026': 136, 'jpol-2026': 303, 'jpil-2027': 101 });
    for (const e of files.filter((f) => f.capturedOn > f.end!)) {
      const open = e.divisions.flatMap((d) => d.games).filter((g) => g.score === null && !/forfeit$/i.test(g.label ?? ''));
      expect(open, e.id).toEqual([]);
    }
  });

  it('name the champions Junior Premier Hockey announced for 2026', () => {
    const e = files.find((f) => f.id === 'jpol-2026')!;
    const champion = (division: string) => {
      const d = e.divisions.find((x) => x.name === division)!;
      return d.teams.find((t) => t.key === d.placements.find((p) => p.place === 1)?.team)?.name;
    };
    expect(champion('U-16 Elite')).toBe('Next Level (PA) Maize');
    expect(champion('U-16 Combined')).toBe('Main Line (Mayhem) FHC');
    expect(champion('U-16 Region 8, South')).toBe('Relentless FHC');
    // One champion per pool, so the division names none.
    expect(champion('U-14 Combined')).toBeUndefined();
    expect(e.divisions[0]!.note).toContain('Next Level (PA) and Uprise FHC 1st');
  });

  it('are rated, the indoor league as indoor and the outdoor one as a showcase, without friendlies or forfeits', () => {
    for (const r of JPH_RATED_EVENTS) {
      expect(RATED_EVENTS).toContainEqual(r);
      expect(r.role).toBe(r.id.startsWith('jpil-') ? 'indoor' : 'showcase');
    }
    const rated = readRatedGames(REPO, JPH_RATED_EVENTS);
    for (const e of files) {
      const games = e.divisions.flatMap((d) => d.games).filter((g) => g.score !== null && g.label !== 'Friendly');
      expect(rated.filter((g) => g.event === e.id), e.id).toHaveLength(games.length);
    }
  });

  it('read a club’s two squads of one name, in Elite and its region’s league, as two sides', () => {
    const rated = readRatedGames(REPO, JPH_RATED_EVENTS).filter((g) => g.event === 'jpol-2025');
    const resolver = makeResolver(readIdentity());
    const sidesOf = (club: string, age: string) =>
      new Set(rated.filter((g) => g.age === age).flatMap((g) => g.teams.filter((t) => resolver.resolve(t).club === club).map((t) => sideOf(g, t, resolver).side)));
    const shared = [...new Set(rated.flatMap((g) => g.teams).filter((t) => / \(U-/.test(t)))].sort();
    expect(shared).toEqual([
      'Alley Cats (U-19 Elite)',
      'Alley Cats (U-19 Region 5, Pennsylvania)',
      'South Jersey Edge (U-16 Elite)',
      'South Jersey Edge (U-16 Region 6, New Jersey)',
      'Warhawks FH (U-16 Elite)',
      'Warhawks FH (U-16 Region 7, Chesapeake)',
    ]);
    expect(sidesOf('alley-cats', 'u19').size).toBe(2);
    expect(sidesOf('south-jersey-edge', 'u16').size).toBe(2);
    expect(sidesOf('warhawks', 'u16').size).toBe(2);
  });

  it('leave a team at the National Indoor Tournament one side in its pools and its tiers', () => {
    const nit = RATED_EVENTS.filter((e) => e.id === 'nit-u16-2026');
    expect(nit[0]!.separateDivisions).toBeUndefined();
    // Its divisions are "U-16 Girls" (the pools) and "U-16 Girls Tiers"; some teams have brackets of their own in their names.
    const teams = readRatedGames(REPO, nit).flatMap((g) => g.teams);
    expect(teams.length).toBeGreaterThan(0);
    expect(teams.filter((t) => /\(U-16 Girls( Tiers)?\)$/.test(t))).toEqual([]);
  });
});
