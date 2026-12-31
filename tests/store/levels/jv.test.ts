/**
 * JV games: the si.com JV id map, the si.com JV page parser, the MaxPreps-first merge
 * (src/domain/levels/jv-merge.ts), the file's contract (src/domain/levels/level-file-schema.ts) and scripts/refresh/fetch-jv.ts run offline over the PCAL
 * captures in tests/fixtures/jv (README there). The contract and the script are held on a file built from those
 * captures, made once; the script's `main` runs in this process (tests/support/run-main.ts) and one test spawns it.
 *
 * What every sport's committed jv.json must hold, and what its pages add up to, is tests/refresh/'s
 * (live-data.test.ts, jv-hub.test.ts).
 */

import { cpSync, mkdtempSync, readFileSync, writeFileSync } from 'node:fs';
import { tmpdir } from 'node:os';
import path from 'node:path';

import { beforeAll, describe, expect, it, vi } from 'vitest';

import { jvDiffersNote } from '../../../src/site/features/levels/jv';
import { buildTeamJvView } from '../../../src/site/features/levels/jv-view';
import { getJvCorrections, getJvGamesForTeam, getJvMerge, getJvTables } from '../../../src/store/levels/jv';
import { applyJvCorrections } from '../../../src/domain/levels/jv-corrections';
import { JV_FILL_NOTE, isPossibleLevelScore, isTokenScore, mergeJv } from '../../../src/domain/levels/jv-merge';
import { JV_SCHOOL_SITES, mergeJvSchoolSites, schoolSiteResults, type JvSchoolSite } from '../../../src/domain/levels/jv-school-sites';
import { JvFileSchema, countJv, jvContentKey, type JvFile, type JvSbliveRow } from '../../../src/domain/levels/level-file-schema';
import {
  JV_OUTSIDE_TEAMS,
  JV_SBLIVE_PATHS,
  JV_SLUG_BY_SBLIVE_ID,
  jvMaxprepsScheduleUrl,
  jvSblivePageUrl,
  jvSbliveGamesUrl,
  jvSbliveTeamId,
} from '../../../src/domain/levels/jv-teams';
import { combineJvCopies, parseJvTeamGamesPage, type JvSbliveCopy } from '../../../src/ingest/sources/sblive/jv';
import { TEAMS, getTeamBySlug } from '../../../src/catalog/teams/teams';
import type { Game } from '../../../src/model/game';
import { main } from '../../../scripts/refresh/fetch-jv';
import { game } from '../../support/game-builder';
import { REPO, runScript } from '../../support/helpers';
import { runMain } from '../../support/run-main';

const FIXTURES = path.join(REPO, 'tests', 'fixtures', 'jv');
const PCAL = TEAMS.filter((t) => t.league === 'pcal').map((t) => t.slug);

const BUILT_AT = '2026-10-05T19:52:00.000Z';
/** scripts/refresh/fetch-jv.ts over `fixtures` for `leagues`, in this process: its exit code and what it printed. */
const fetchJv = (out: string, fetchedAt: string, opts: { fixtures?: string; leagues?: string } = {}) =>
  runMain(main, ['--fixtures', opts.fixtures ?? FIXTURES, '--leagues', opts.leagues ?? 'pcal', '--out', out, '--fetched-at', fetchedAt]);
const tmpOut = () => path.join(mkdtempSync(path.join(tmpdir(), 'scvalfh-jv-')), 'jv.json');

/** The file the script builds from the PCAL captures at BUILT_AT: what the run printed, the file as written, and parsed. */
let builtRun: Awaited<ReturnType<typeof fetchJv>>;
let builtText: string;
let built: JvFile;

beforeAll(async () => {
  const out = tmpOut();
  builtRun = await fetchJv(out, BUILT_AT);
  expect(builtRun.status, builtRun.output).toBe(0);
  builtText = readFileSync(out, 'utf8');
  built = JvFileSchema.parse(JSON.parse(builtText));
});

/** A fresh copy of that build, for a test to run the script over as its previous file. */
function builtCopy(): string {
  const out = tmpOut();
  writeFileSync(out, builtText);
  return out;
}

/** A JV game as MaxPreps' feed builds one: no table, no postseason, no official stamp. */
function jvGame(spec: Parameters<typeof game>[0]): Game {
  const { official: _official, ...g } = game({ league: false, official: null, ...spec });
  void _official;
  return { ...g, countsFor: null, postseason: null };
}

function row(
  id: string,
  date: string,
  a: [string | null, number],
  b: [string | null, number],
  extra: Partial<JvSbliveRow> = {},
): JvSbliveRow {
  const side = ([slug, score]: [string | null, number], isHome: boolean) => ({
    slug,
    sbliveTeamId: slug ? jvSbliveTeamId(slug) : '999999',
    name: slug ? (getTeamBySlug(slug)?.name ?? slug) : 'Somewhere Else',
    score,
    isHome,
  });
  return {
    sbliveGameId: id,
    dateIso: `${date}T16:00:00.000-07:00`,
    dateKey: date,
    url: `https://www.si.com/high-school/stats/california/field-hockey/games/${id}-x`,
    sides: [side(a, false), side(b, true)],
    pages: [a[0] ?? b[0]!].sort(),
    copiesDisagree: false,
    ...extra,
  };
}

describe('the si.com JV team map', () => {
  it('has exactly one entry per registry school', () => {
    expect(Object.keys(JV_SBLIVE_PATHS).sort()).toEqual(TEAMS.map((t) => t.slug).sort());
  });

  it('gives each school its own JV id, never a varsity one', () => {
    const ids = TEAMS.map((t) => jvSbliveTeamId(t.slug)).filter((id): id is string => id !== null);
    expect(new Set(ids).size).toBe(ids.length);
    // The NorCal JV ids were read 2026-10-05, the Southern California ones 2026-10-06, and Marin Academy's
    // 2026-11-03 (it had no si.com page before).
    const varsity = new Set(TEAMS.map((t) => t.external.sbliveTeamId));
    for (const id of ids) expect(varsity.has(id)).toBe(false);
    expect(jvSbliveTeamId('marin-academy')).toBe('575146');
    expect(jvSbliveGamesUrl('marin-academy')).toBe(
      'https://www.si.com/high-school/stats/california/field-hockey/teams/575146-marin-academy-wildcats-jv/games',
    );
    for (const [slug, p] of Object.entries(JV_SBLIVE_PATHS)) {
      if (!p) continue;
      expect(p).toMatch(/^\d+-[a-z0-9-]+-jv$/);
      expect(JV_SLUG_BY_SBLIVE_ID.get(jvSbliveTeamId(slug)!)).toBe(slug);
    }
  });

  it('links a team’s games on si.com, or the team’s own page where si.com has no games page for it', async () => {
    const carmel = jvSbliveGamesUrl('carmel');
    expect(jvSblivePageUrl('carmel', carmel)).toBe(carmel);
    expect(jvSblivePageUrl('carmel', null)).toBeNull();
    vi.stubEnv('SCVAL_SPORT', 'basketball');
    vi.resetModules();
    try {
      const teams = await import('../../../src/domain/levels/jv-teams');
      for (const slug of ['kipp-esperanza', 'apostles-lutheran', 'granada-islamic']) {
        const games = teams.jvSbliveGamesUrl(slug);
        expect(games, slug).toMatch(/\/teams\/\d+-[a-z-]+-jv\/games$/);
        expect(`${teams.jvSblivePageUrl(slug, games)}/games`).toBe(games);
        expect(teams.jvSblivePageUrl(slug, null)).toBeNull();
      }
    } finally {
      vi.unstubAllEnvs();
      vi.resetModules();
    }
  });

  it('builds MaxPreps’ JV schedule page under the varsity team URL', () => {
    const carmel = getTeamBySlug('carmel')!;
    expect(jvMaxprepsScheduleUrl(carmel)).toBe(`${carmel.external.maxprepsTeamUrl}jv/schedule/`);
  });
});

describe('parseJvTeamGamesPage', () => {
  const html = readFileSync(path.join(FIXTURES, 'jv-sblive-carmel.html'), 'utf8');
  const url = jvSbliveGamesUrl('carmel')!;

  it('keeps scored finals only, with the page’s school as the first side and opponents by JV id', () => {
    const rows = parseJvTeamGamesPage(html, { url, expectedTeamId: jvSbliveTeamId('carmel')!, page: 'carmel' });
    expect(rows.length).toBeGreaterThan(0);
    for (const r of rows) {
      expect(r.sides[0].slug).toBe('carmel');
      expect(Number.isInteger(r.sides[0].score) && Number.isInteger(r.sides[1].score)).toBe(true);
      expect(r.url).toMatch(/^https:\/\/www\.si\.com\/high-school\/stats\/california\/field-hockey\/games\//);
      if (r.sides[1].slug) expect(JV_SLUG_BY_SBLIVE_ID.get(r.sides[1].sbliveTeamId!)).toBe(r.sides[1].slug);
    }
    // Carmel's JV played Hollister on Sep 3 (si.com has it 1-0).
    expect(rows.some((r) => r.dateKey === '2026-09-03' && r.sides[1].slug === 'hollister')).toBe(true);
  });

  it('refuses a page that is not the JV team asked for', () => {
    expect(() => parseJvTeamGamesPage(html, { url, expectedTeamId: '458529', page: 'carmel' })).toThrow(/expected JV team 458529/);
    expect(() => parseJvTeamGamesPage('<html></html>', { url, expectedTeamId: '458528', page: 'carmel' })).toThrow(/teams\/Games/);
  });
});

describe('combineJvCopies', () => {
  const copy = (page: string, mine: number, theirs: number): JvSbliveCopy => {
    const other = page === 'carmel' ? 'hollister' : 'carmel';
    return {
      sbliveGameId: '123',
      dateIso: '2026-09-03T16:00:00.000-07:00',
      dateKey: '2026-09-03',
      url: null,
      sides: [
        { slug: page, sbliveTeamId: jvSbliveTeamId(page), name: page, score: mine, isHome: true },
        { slug: other, sbliveTeamId: jvSbliveTeamId(other), name: other, score: theirs, isHome: false },
      ],
      page,
    };
  };

  it('merges the two pages’ copies of one game, sides in slug order', () => {
    const [r] = combineJvCopies([copy('hollister', 0, 1), copy('carmel', 1, 0)]);
    expect(r.pages).toEqual(['carmel', 'hollister']);
    expect(r.sides.map((s) => s.slug)).toEqual(['carmel', 'hollister']);
    expect(r.copiesDisagree).toBe(false);
  });

  it('marks a game whose copies disagree', () => {
    const [r] = combineJvCopies([copy('hollister', 0, 1), copy('carmel', 2, 0)]);
    expect(r.copiesDisagree).toBe(true);
  });
});

describe('mergeJv: MaxPreps first, si.com supplements', () => {
  const today = '2026-10-05';
  const fetchedAt = '2026-10-05T19:00:00.000Z';

  it('fills a past MaxPreps game with no score from a si.com final within a day, marked as si.com’s', () => {
    const g = jvGame({ home: 'carmel', away: 'hollister', date: '2026-09-03', status: 'score-pending' });
    const m = mergeJv({ games: [g], sblive: [row('1', '2026-09-04', ['hollister', 0], ['carmel', 1])], today, fetchedAt });
    const out = m.games[0];
    expect(m.filled).toEqual([g.contestId]);
    expect(out).toMatchObject({ status: 'final', decider: 'REG', home: { score: 1, result: 'W' }, away: { score: 0, result: 'L' } });
    expect(out.provenance.scores).toBe('sblive');
    expect(out.provenance.backfill).toMatchObject({ rule: 'score-pending', sbliveGameId: '1', note: JV_FILL_NOTE });
    expect(out.urls.sblive).toContain('/games/1-x');
  });

  it('never fills a game still to come, a postponed one, or from a si.com row two days off', () => {
    const later = jvGame({ home: 'carmel', away: 'hollister', date: '2026-10-08' });
    const postponed = jvGame({ home: 'carmel', away: 'monterey', date: '2026-09-10', status: 'postponed' });
    const off = jvGame({ home: 'carmel', away: 'salinas', date: '2026-09-10', status: 'score-pending' });
    const m = mergeJv({
      games: [later, postponed, off],
      sblive: [
        row('1', '2026-10-08', ['hollister', 0], ['carmel', 1]),
        row('2', '2026-09-10', ['monterey', 0], ['carmel', 1]),
        row('3', '2026-09-12', ['salinas', 0], ['carmel', 1]),
      ],
      today,
      fetchedAt,
    });
    expect(m.filled).toEqual([]);
    expect(m.added).toEqual([]);
    expect(m.games.filter((x) => x.status === 'final')).toEqual([]);
  });

  it('uses no level si.com row in a sport that cannot end level, and every one in a sport that can', () => {
    // Burton at Lowell, JV basketball, Dec 7 2026: MaxPreps' 0-0 final was withheld, and si.com had 0-0 too.
    const pending = jvGame({ home: 'carmel', away: 'hollister', date: '2026-09-03', status: 'score-pending' });
    const final = jvGame({ home: 'homestead', away: 'los-altos', date: '2026-09-14', hs: 3, as: 0 });
    const sblive = [
      row('1', '2026-09-03', ['hollister', 0], ['carmel', 0]),
      row('5', '2026-09-14', ['homestead', 2], ['los-altos', 2]),
      row('7', '2026-09-21', ['stevenson', 0], ['greenfield', 0]),
    ];
    const noTies = mergeJv({ games: [pending, final], sblive, today, fetchedAt, scoring: { allowsTies: false, unit: 'point' } });
    expect(noTies.filled).toEqual([]);
    expect(noTies.differs).toEqual([]);
    expect(noTies.added).toEqual([]);
    expect(noTies.games).toEqual([pending, final]);
    expect(noTies.unused).toEqual(['1', '5', '7'].map((sbliveGameId) => ({ sbliveGameId, reason: 'level-score' })));

    const ties = mergeJv({ games: [pending, final], sblive, today, fetchedAt });
    expect(ties.filled).toEqual([pending.contestId]);
    expect(ties.differs).toEqual([final.contestId]);
    expect(ties.added).toEqual(['sblive:7']);
  });

  it('keeps a 1-1 split in a sport scored in sets, and no other level score there', () => {
    // A volleyball tournament may play two sets with no third (src/catalog/sports/volleyball.ts): a split is a real result.
    const pending = jvGame({ home: 'carmel', away: 'hollister', date: '2026-09-03', status: 'score-pending' });
    const m = mergeJv({
      games: [pending],
      sblive: [
        row('1', '2026-09-03', ['hollister', 1], ['carmel', 1]),
        row('7', '2026-09-21', ['stevenson', 0], ['greenfield', 0]),
      ],
      today,
      fetchedAt,
      scoring: { allowsTies: false, unit: 'set' },
    });
    expect(m.filled).toEqual([pending.contestId]);
    expect(m.games[0]).toMatchObject({ status: 'final', home: { score: 1, result: 'T' }, away: { score: 1, result: 'T' } });
    expect(m.added).toEqual([]);
    expect(m.unused).toEqual([{ sbliveGameId: '7', reason: 'level-score' }]);
    expect(isPossibleLevelScore(1, { allowsTies: false, unit: 'set' })).toBe(true);
    expect(isPossibleLevelScore(2, { allowsTies: false, unit: 'set' })).toBe(false);
    expect(isPossibleLevelScore(1, { allowsTies: false, unit: 'point' })).toBe(false);
    expect(isPossibleLevelScore(0, { allowsTies: true, unit: 'goal' })).toBe(true);
  });

  it('keeps MaxPreps’ final when si.com disagrees, and records si.com’s score beside it', () => {
    const g = jvGame({ home: 'homestead', away: 'los-altos', date: '2026-09-14', hs: 3, as: 0 });
    const m = mergeJv({ games: [g], sblive: [row('5', '2026-09-14', ['homestead', 0], ['los-altos', 3])], today, fetchedAt });
    const out = m.games[0];
    expect(m.differs).toEqual([g.contestId]);
    expect([out.home.score, out.away.score]).toEqual([3, 0]);
    expect(out.provenance.scores).not.toBe('sblive');
    expect(out.provenance.scoreConflict?.sblive).toEqual({ home: 0, away: 3 });
    expect(jvDiffersNote(out)).toBe('si.com has Los Altos 3, Homestead 0; MaxPreps’ score is shown.');
  });

  it('leaves an agreeing final untouched', () => {
    const g = jvGame({ home: 'homestead', away: 'los-altos', date: '2026-09-14', hs: 3, as: 0 });
    const m = mergeJv({ games: [g], sblive: [row('5', '2026-09-14', ['homestead', 3], ['los-altos', 0])], today, fetchedAt });
    expect(m.games[0]).toEqual(g);
    expect(m.unused).toEqual([{ sbliveGameId: '5', reason: 'not-needed' }]);
  });

  it('adds a si.com-only final between two registry schools, hosted as si.com says', () => {
    const m = mergeJv({ games: [], sblive: [row('7', '2026-09-21', ['stevenson', 1], ['greenfield', 0])], today, fetchedAt });
    expect(m.added).toEqual(['sblive:7']);
    const g = m.games[0];
    expect(g).toMatchObject({
      status: 'final',
      site: 'home',
      home: { slug: 'greenfield', score: 0, result: 'L' },
      away: { slug: 'stevenson', score: 1, result: 'W' },
      countsFor: null,
      postseason: null,
      isLeague: false,
    });
    expect(g.provenance).toMatchObject({ scores: 'sblive', schedule: 'sblive', backfill: { rule: 'absent-fixture' } });
  });

  it('adds nothing when MaxPreps has the pair within two weeks, or the row is unusable', () => {
    const g = jvGame({ home: 'carmel', away: 'hollister', date: '2026-09-03', hs: 1, as: 0 });
    const m = mergeJv({
      games: [g],
      sblive: [
        row('8', '2026-09-12', ['hollister', 2], ['carmel', 2]),
        row('9', '2026-09-20', ['monterey', 2], ['carmel', 1], { copiesDisagree: true }),
        row('10', '2026-09-20', [null, 2], ['carmel', 1]),
      ],
      today,
      fetchedAt,
    });
    expect(m.added).toEqual([]);
    expect(m.unused).toEqual([
      { sbliveGameId: '10', reason: 'opponent-not-registry' },
      { sbliveGameId: '8', reason: 'maxpreps-pair-nearby' },
      { sbliveGameId: '9', reason: 'copies-disagree' },
    ]);
  });

  it('matches York, a JV team outside the registry, by its si.com and MaxPreps ids, never by name', () => {
    const YORK_MP = 'e9a91bc8-5999-4321-9e21-d6cdc8aafcb2';
    expect(JV_OUTSIDE_TEAMS['456850']).toMatchObject({ name: 'York', maxprepsTeamId: YORK_MP, jvFor: 'santa-catalina' });
    const york = (score: number, isHome: boolean) => ({ slug: null, sbliveTeamId: '456850', name: 'York', score, isHome });
    const yorkRow = (id: string, date: string, mine: [string, number], theirs: number): JvSbliveRow => ({
      ...row(id, date, mine, [null, theirs]),
      sides: [{ ...row(id, date, mine, [null, 0]).sides[0], isHome: true }, york(theirs, false)],
    });
    const pending: Game = {
      ...jvGame({ home: 'monterey', away: 'carmel', date: '2026-10-26', status: 'score-pending' }),
      away: { teamId: YORK_MP, slug: null, name: 'York', score: null, result: null },
    };
    // Same name, another si.com id: no match.
    const namesake: JvSbliveRow = {
      ...yorkRow('22', '2026-09-30', ['greenfield', 0], 1),
      sides: [{ ...yorkRow('22', '2026-09-30', ['greenfield', 0], 1).sides[0] }, { ...york(1, false), sbliveTeamId: '999999' }],
    };
    const m = mergeJv({
      games: [pending],
      sblive: [yorkRow('20', '2026-10-26', ['monterey', 1], 2), yorkRow('21', '2026-09-04', ['greenfield', 0], 6), namesake],
      today: '2026-11-03',
      fetchedAt,
    });
    expect(m.filled).toEqual([pending.contestId]);
    expect(m.games.find((g) => g.contestId === pending.contestId)).toMatchObject({
      status: 'final',
      home: { slug: 'monterey', score: 1, result: 'L' },
      away: { teamId: YORK_MP, slug: null, name: 'York', score: 2, result: 'W' },
    });
    expect(m.added).toEqual(['sblive:21']);
    expect(m.games.find((g) => g.contestId === 'sblive:21')).toMatchObject({
      site: 'home',
      home: { slug: 'greenfield', score: 0, result: 'L' },
      away: { teamId: YORK_MP, slug: null, name: 'York', score: 6, result: 'W' },
      leagueDivision: null,
    });
    expect(m.unused).toEqual([{ sbliveGameId: '22', reason: 'opponent-not-registry' }]);
  });

  it('uses no si.com row when two are equally near one game', () => {
    const g = jvGame({ home: 'carmel', away: 'hollister', date: '2026-09-03', status: 'score-pending' });
    const m = mergeJv({
      games: [g],
      sblive: [row('1', '2026-09-02', ['hollister', 0], ['carmel', 1]), row('2', '2026-09-04', ['hollister', 3], ['carmel', 1])],
      today,
      fetchedAt,
    });
    expect(m.filled).toEqual([]);
    expect(m.games).toEqual([g]);
    expect(m.unused.map((u) => u.reason)).toEqual(['ambiguous', 'ambiguous']);
  });

  it('neither fills from nor lists a row the corrections name', () => {
    const g = jvGame({ home: 'carmel', away: 'hollister', date: '2026-09-03', status: 'score-pending' });
    const m = mergeJv({
      games: [g],
      sblive: [row('1', '2026-09-03', ['hollister', 0], ['carmel', 1]), row('2', '2026-09-20', ['salinas', 0], ['monterey', 3])],
      today,
      fetchedAt,
      excluded: { '1': 'the freshman game of the day', '2': 'the freshman game of the day' },
    });
    expect([m.filled, m.added, m.differs]).toEqual([[], [], []]);
    expect(m.games).toEqual([g]);
    expect(m.unused).toEqual([{ sbliveGameId: '1', reason: 'excluded' }, { sbliveGameId: '2', reason: 'excluded' }]);
  });

  it('reads a basketball score of two points or fewer as who won, not as a score, and a hockey one as a score', () => {
    const pending = jvGame({ home: 'carmel', away: 'hollister', date: '2026-09-03', status: 'score-pending' });
    const scored = jvGame({ home: 'monterey', away: 'salinas', date: '2026-09-03', hs: 31, as: 25 });
    const input = {
      games: [pending, scored],
      sblive: [row('1', '2026-09-03', ['hollister', 0], ['carmel', 2]), row('2', '2026-09-03', ['salinas', 0], ['monterey', 2])],
      today,
      fetchedAt,
    };
    const points = mergeJv({ ...input, scoring: { allowsTies: false, unit: 'point' } });
    expect(points.games).toEqual(mergeJv({ ...input, sblive: [] }).games);
    expect([points.filled, points.differs]).toEqual([[], []]);
    expect(points.unused.map((u) => u.reason)).toEqual(['token-score', 'token-score']);
    expect(mergeJv(input).filled).toEqual([pending.contestId]);
    expect(isTokenScore([2, 1], { allowsTies: false, unit: 'point' })).toBe(true);
    expect(isTokenScore([3, 0], { allowsTies: false, unit: 'point' })).toBe(false);
    expect(isTokenScore([2, 0], { allowsTies: false, unit: 'set' })).toBe(false);
  });
});

describe('applyJvCorrections: MaxPreps JV rows left out or re-pointed by contest id', () => {
  const twin = jvGame({ home: 'berkeley', away: 'convent-sacred-heart', date: '2026-09-09', hs: 0, as: 3 });
  const stray: Game = {
    ...jvGame({ home: 'berkeley', away: 'convent-sacred-heart', date: '2026-09-09', status: 'score-pending' }),
    contestId: 'stray-1',
    away: { teamId: 'boys-stuart-hall', slug: null, name: 'Stuart Hall', score: null, result: null },
  };
  const wrongTeam: Game = {
    ...jvGame({ home: 'stevenson', away: 'salinas', date: '2026-10-12', status: 'score-pending' }),
    contestId: 'wrong-1',
    home: { teamId: 'another-stevenson', slug: null, name: 'Stevenson', score: null, result: null },
  };
  const config = {
    excludedContestIds: { 'stray-1': 'a second copy of Berkeley v Convent that day', 'gone-1': 'not in the feed' },
    opponentFixes: {
      'wrong-1': { side: 'home' as const, wrongTeamId: 'another-stevenson', slug: 'stevenson', source: 'PCAL’s schedule.' },
    },
  };

  it('drops an excluded row, re-points a wrong side to the registry school, and reports unused entries', () => {
    const r = applyJvCorrections([twin, stray, wrongTeam], config);
    expect(r.games.map((g) => g.contestId)).toEqual([twin.contestId, 'wrong-1']);
    expect(r.excluded).toEqual([{ game: stray, reason: config.excludedContestIds['stray-1'] }]);
    const fixed = r.games[1];
    const stevenson = getTeamBySlug('stevenson')!;
    expect(fixed.home).toMatchObject({ teamId: stevenson.id, slug: 'stevenson', name: stevenson.name, score: null });
    expect(fixed.leagueDivision).toBe('pcal');
    expect(r.fixed.map((f) => f.game.contestId)).toEqual(['wrong-1']);
    expect(r.unused).toEqual(['gone-1']);
  });

  it('gives every row filed under Santa Catalina, which fields no JV team, to York, whose JV slot it is', () => {
    const g = jvGame({ home: 'salinas', away: 'santa-catalina', date: '2026-09-30', status: 'score-pending' });
    const r = applyJvCorrections([g], { excludedContestIds: {}, opponentFixes: {} });
    expect(r.games[0].away).toMatchObject({ teamId: 'e9a91bc8-5999-4321-9e21-d6cdc8aafcb2', slug: null, name: 'York' });
    expect(r.games[0].home.slug).toBe('salinas');
    expect(r.fixed.map((f) => f.game.contestId)).toEqual([g.contestId]);
  });

  it('lists York’s JV games on Santa Catalina’s page, each read from York’s side, and says why', () => {
    const view = buildTeamJvView('santa-catalina')!;
    expect(view.perspective).toEqual({ teamId: 'e9a91bc8-5999-4321-9e21-d6cdc8aafcb2' });
    expect(view.slot?.name).toBe('York');
    expect(view.slot?.note).toMatch(/^PCAL’s schedule pairs Santa Catalina .* These are York’s JV games/);
    // Its pills are York's pages, not Santa Catalina's (which list no JV games).
    expect(view.maxprepsUrl).toBe('https://www.maxpreps.com/ca/monterey/york-falcons/field-hockey/jv/schedule/');
    expect(view.sbliveUrl).toMatch(/\/teams\/456850-york-falcons-jv\/games$/);
    expect(view.rows.length).toBeGreaterThan(0);
    for (const { game } of view.rows) {
      expect([game.home.teamId, game.away.teamId]).toContain('e9a91bc8-5999-4321-9e21-d6cdc8aafcb2');
      expect(game.home.slug === 'santa-catalina' || game.away.slug === 'santa-catalina').toBe(false);
    }
    // Every York game counted in the PCAL JV table is on the list.
    const york = getJvTables('pcal')[0].rows.find((r) => r.jvFor === 'santa-catalina')!;
    expect(view.played).toBeGreaterThanOrEqual(york.record.gp);
    // Every other school's list reads from its own slug.
    expect(buildTeamJvView('stevenson')).toMatchObject({ slot: null, perspective: 'stevenson' });
  });

  it('leaves a row MaxPreps has fixed alone, and reports its entry unused', () => {
    const already: Game = { ...wrongTeam, home: { ...wrongTeam.home, teamId: getTeamBySlug('stevenson')!.id, slug: 'stevenson' } };
    const r = applyJvCorrections([already], { excludedContestIds: {}, opponentFixes: config.opponentFixes });
    expect(r.games).toEqual([already]);
    expect(r.unused).toEqual(['wrong-1']);
  });

  it('is applied before the merge', () => {
    const c = getJvCorrections();
    const merged = new Set(getJvMerge().games.map((g) => g.contestId));
    for (const { game: g } of c.excluded) expect(merged.has(g.contestId)).toBe(false);
    for (const { game: g } of c.fixed) expect(merged.has(g.contestId)).toBe(true);
  });
});

describe('applyJvCorrections: a date move', () => {
  it('moves a row to the date a school’s schedule gives, keeping its time and MaxPreps’ date beside it', () => {
    const g = jvGame({ home: 'los-altos', away: 'st-ignatius', date: '2026-09-09', status: 'score-pending' });
    const move = { fromDateKey: '2026-09-09', dateKey: '2026-10-08', source: 'Rescheduled.' };
    const r = applyJvCorrections([g], { excludedContestIds: {}, opponentFixes: {}, dateMoves: { [g.contestId]: move } });
    const m = r.games[0];
    expect(m.dateKey).toBe('2026-10-08');
    expect(m.dateLocal.slice(0, 10)).toBe('2026-10-08');
    expect(m.dateLocal.slice(10)).toBe(g.dateLocal.slice(10));
    expect(new Date(m.dateUtc).getTime() - new Date(g.dateUtc).getTime()).toBe(29 * 86_400_000);
    expect(m.provenance.dateCorrection).toEqual({ maxprepsDateLocal: g.dateLocal, maxprepsTimeTba: g.isTimeTba, source: 'Rescheduled.' });
    expect(r.moved.map((x) => x.game.contestId)).toEqual([g.contestId]);
    // A row MaxPreps has since moved is left alone.
    const already = { ...g, dateKey: '2026-10-08' };
    expect(applyJvCorrections([already], { excludedContestIds: {}, opponentFixes: {}, dateMoves: { [g.contestId]: move } }).unused).toEqual([
      g.contestId,
    ]);
  });
});

describe('applyJvCorrections: a time fix', () => {
  it('moves the start to the school’s time while MaxPreps has the entry’s, and once MaxPreps has the school’s, keeps it confirmed and counts the entry used', () => {
    const base = jvGame({ home: 'los-altos', away: 'st-ignatius', date: '2027-01-30', status: 'scheduled' });
    const fix = { fromTime: '17:30', time: '17:00', source: 'The school’s schedule: 5pm.' };
    const at = (hhmm: string) => ({ ...base, isTimeTba: false, dateLocal: `2027-01-30T${hhmm}:00` });
    const moved = applyJvCorrections([at('17:30')], { excludedContestIds: {}, opponentFixes: {}, timeFixes: { [base.contestId]: fix } });
    expect(moved.games[0]).toMatchObject({ dateLocal: '2027-01-30T17:00:00', timeConfirmed: true });
    expect(moved.retimed).toHaveLength(1);
    expect(moved.unused).toEqual([]);
    // MaxPreps took the fix (2026-12-01): nothing retimed, still confirmed, and not reported unused.
    const agreed = applyJvCorrections([at('17:00')], { excludedContestIds: {}, opponentFixes: {}, timeFixes: { [base.contestId]: fix } });
    expect(agreed.games[0]).toMatchObject({ dateLocal: '2027-01-30T17:00:00', timeConfirmed: true });
    expect(agreed.retimed).toEqual([]);
    expect(agreed.unused).toEqual([]);
    // Any other time is neither: left alone and reported unused, for a person to look at.
    const other = applyJvCorrections([at('18:00')], { excludedContestIds: {}, opponentFixes: {}, timeFixes: { [base.contestId]: fix } });
    expect(other.games[0].dateLocal).toBe('2027-01-30T18:00:00');
    expect(other.unused).toEqual([base.contestId]);
  });
});

describe('applyJvCorrections: a score fix', () => {
  it('rescores a final from the school’s page only while MaxPreps still has the score the entry names', () => {
    const g = jvGame({ home: 'monta-vista', away: 'santa-clara', date: '2026-09-10', hs: 3, as: 0, status: 'final' });
    const fix = { maxpreps: [3, 0] as const, score: [4, 0] as const, url: 'https://example.org/jv', source: 'The school has 4-0.' };
    const r = applyJvCorrections([g], { excludedContestIds: {}, opponentFixes: {}, scoreFixes: { [g.contestId]: fix } });
    const m = r.games[0];
    expect([m.home.score, m.away.score]).toEqual([4, 0]);
    expect([m.home.result, m.away.result]).toEqual(['W', 'L']);
    expect(m.provenance.scores).toBe('school-site');
    expect(m.urls.school).toBe('https://example.org/jv');
    expect(r.rescored.map((x) => x.game.contestId)).toEqual([g.contestId]);
    expect(r.unused).toEqual([]);
    const already = { ...g, home: { ...g.home, score: 4 } };
    const left = applyJvCorrections([already], { excludedContestIds: {}, opponentFixes: {}, scoreFixes: { [g.contestId]: fix } });
    expect(left.games[0]).toBe(already);
    expect(left.unused).toEqual([g.contestId]);
  });

  it('leaves Santa Clara’s JV games as its own athletics site scores them', () => {
    const site = JV_SCHOOL_SITES.find((s) => s.school === 'santa-clara')!;
    const shown = getJvGamesForTeam('santa-clara');
    for (const row of site.games) {
      const g = shown.find((x) => x.dateKey === row.dateKey && (x.home.slug === row.opponent || x.away.slug === row.opponent));
      expect(g, row.dateKey).toBeDefined();
      const mine = g!.home.slug === 'santa-clara' ? g!.home : g!.away;
      const theirs = g!.home.slug === 'santa-clara' ? g!.away : g!.home;
      expect([mine.score, theirs.score], row.dateKey).toEqual(row.score);
    }
  });
});

describe('mergeJvSchoolSites: a school’s own athletics site, after MaxPreps and si.com', () => {
  const today = '2026-11-03';
  const fetchedAt = '2026-11-03T15:00:00.000Z';
  const site = (school: string, games: JvSchoolSite['games']): JvSchoolSite => ({
    school,
    url: `https://example.org/${school}/jv`,
    readOn: today,
    label: `${getTeamBySlug(school)!.shortName}’s athletics site`,
    games,
  });

  it('fills a past game with no score, marks it, and reads a forfeit', () => {
    const pending = jvGame({ home: 'fremont', away: 'saint-francis', date: '2026-09-09', status: 'score-pending' });
    const forfeit = jvGame({ home: 'los-altos', away: 'st-ignatius', date: '2026-10-08', status: 'score-pending' });
    const m = mergeJvSchoolSites({
      games: [pending, forfeit],
      sites: [
        site('saint-francis', [{ dateKey: '2026-09-09', time: '17:15', opponent: 'fremont', home: false, score: [5, 0] }]),
        site('st-ignatius', [
          { dateKey: '2026-10-08', time: '17:15', opponent: 'los-altos', home: false, score: [1, 0], opponentForfeit: true },
        ]),
      ],
      today,
      fetchedAt,
    });
    expect(m.filled).toEqual([pending.contestId, forfeit.contestId]);
    expect(m.games[0]).toMatchObject({
      status: 'final',
      home: { slug: 'fremont', score: 0, result: 'L' },
      away: { slug: 'saint-francis', score: 5, result: 'W' },
      provenance: { scores: 'school-site' },
      urls: { school: 'https://example.org/saint-francis/jv' },
    });
    expect(m.games[1]).toMatchObject({ isForfeit: true, forfeitBy: 'home', decider: 'FORFEIT', away: { score: 1, result: 'W' } });
  });

  it('keeps a MaxPreps final it disagrees with and notes the school’s score, and adds a game nobody lists', () => {
    const final = jvGame({ home: 'homestead', away: 'st-ignatius', date: '2026-09-21', hs: 0, as: 5 });
    const near = jvGame({ home: 'st-ignatius', away: 'fremont', date: '2026-10-21', hs: 4, as: 0 });
    const m = mergeJvSchoolSites({
      games: [final, near],
      sites: [
        site('st-ignatius', [
          { dateKey: '2026-09-21', time: '17:15', opponent: 'homestead', home: false, score: [6, 0] },
          { dateKey: '2026-09-30', time: '17:15', opponent: 'cupertino', home: true, score: [7, 0] },
          // Fremont within two weeks of Oct 21 already: not added.
          { dateKey: '2026-10-12', time: '17:15', opponent: 'fremont', home: false, score: [2, 0] },
          { dateKey: '2026-12-01', time: '17:15', opponent: 'mitty', home: true, score: [2, 0] },
        ]),
      ],
      today,
      fetchedAt,
    });
    expect(m.differs).toEqual([
      { contestId: final.contestId, note: 'St. Ignatius’s athletics site has St. Ignatius 6, Homestead 0; MaxPreps’ score is shown.' },
    ]);
    expect(m.games.find((g) => g.contestId === final.contestId)).toEqual(final);
    expect(m.added).toEqual(['school:st-ignatius:2026-09-30:cupertino']);
    expect(m.games.find((g) => g.contestId === m.added[0])).toMatchObject({
      dateLocal: '2026-09-30T17:15:00',
      dateUtc: '2026-10-01T00:15:00Z',
      home: { slug: 'st-ignatius', score: 7 },
      away: { slug: 'cupertino', score: 0 },
      leagueDivision: 'de-anza',
      provenance: { scores: 'school-site', schedule: 'school-site' },
    });
    expect(m.unused.map((u) => u.reason).sort()).toEqual(['not-needed', 'pair-nearby']);
  });

  it('adds a game a page lists as played with no score, and never fills or contradicts a score with it', () => {
    const final = jvGame({ home: 'homestead', away: 'cupertino', date: '2026-10-13', hs: 1, as: 0 });
    const m = mergeJvSchoolSites({
      games: [final],
      sites: [
        site('homestead', [
          { dateKey: '2026-10-13', time: '15:30', opponent: 'cupertino', home: true, score: null },
          { dateKey: '2026-09-15', time: '17:00', opponent: 'leigh', home: false, score: null },
        ]),
      ],
      today,
      fetchedAt,
    });
    expect(m.games.find((g) => g.contestId === final.contestId)).toEqual(final);
    expect(m.filled).toEqual([]);
    expect(m.differs).toEqual([]);
    expect(m.added).toEqual(['school:homestead:2026-09-15:leigh']);
    expect(m.games.find((g) => g.contestId === m.added[0])).toMatchObject({
      dateLocal: '2026-09-15T17:00:00',
      status: 'score-pending',
      decider: null,
      home: { slug: 'leigh', score: null, result: null },
      away: { slug: 'homestead', score: null, result: null },
      provenance: { scores: 'school-site', schedule: 'school-site' },
    });
    expect(m.unused).toEqual([{ key: '2026-10-13:cupertino@homestead', reason: 'not-needed' }]);
  });

  it('uses a game two pages list only when they agree', () => {
    const sf = site('saint-francis', [{ dateKey: '2026-09-23', time: '17:15', opponent: 'st-ignatius', home: false, score: [1, 0] }]);
    const si = (mine: number, theirs: number) =>
      site('st-ignatius', [{ dateKey: '2026-09-23', time: '17:15', opponent: 'saint-francis', home: true, score: [mine, theirs] }]);
    const agree = schoolSiteResults([sf, si(0, 1)]);
    expect(agree.results).toHaveLength(1);
    expect(agree.results[0]).toMatchObject({ home: { slug: 'st-ignatius' }, away: { slug: 'saint-francis' }, homeScore: 0, awayScore: 1 });
    expect(agree.results[0].sites).toHaveLength(2);
    expect(schoolSiteResults([sf, si(1, 1)])).toEqual({ results: [], disagree: ['2026-09-23:saint-francis@st-ignatius'] });
  });

  it('scores a game with a school outside the registry by its MaxPreps team id, and never adds one', () => {
    const redwood = { teamId: '12616b84-157c-48d3-b353-434576d9df8d', name: 'Redwood' };
    const listed = jvGame({ home: 'saint-francis', away: 'fremont', date: '2026-09-02', status: 'score-pending' });
    const pending = { ...listed, away: { ...listed.away, slug: null, teamId: redwood.teamId, name: 'Redwood' } };
    const m = mergeJvSchoolSites({
      games: [pending],
      sites: [
        site('saint-francis', [
          { dateKey: '2026-09-02', time: '16:30', opponent: redwood, home: true, score: [2, 0] },
          { dateKey: '2026-10-02', time: '16:30', opponent: redwood, home: false, score: [2, 1] },
        ]),
      ],
      today,
      fetchedAt,
    });
    expect(m.filled).toEqual([pending.contestId]);
    expect(m.games).toHaveLength(1);
    expect(m.games[0]).toMatchObject({ status: 'final', home: { slug: 'saint-francis', score: 2, result: 'W' }, away: { slug: null, score: 0, result: 'L' } });
    expect(m.added).toEqual([]);
    expect(m.unused).toEqual([{ key: `2026-10-02:saint-francis@${redwood.teamId}`, reason: 'outside-opponent' }]);
  });

  it('tells two games of one day apart by their start', () => {
    const at = (time: string) => {
      const g = jvGame({ home: 'homestead', away: 'cupertino', date: '2026-09-21', status: 'score-pending' });
      return { ...g, contestId: `${g.contestId}-${time}`, dateLocal: `2026-09-21T${time}:00` };
    };
    const [early, late] = [at('15:00'), at('16:30')];
    const sites = [site('homestead', [{ dateKey: '2026-09-21', time: '16:30', opponent: 'cupertino', home: true, score: [4, 3] }])];
    expect(mergeJvSchoolSites({ games: [early, late], sites, today, fetchedAt }).filled).toEqual([late.contestId]);
    // Alone on the day, a game takes the score whatever its start.
    expect(mergeJvSchoolSites({ games: [early], sites, today, fetchedAt }).filled).toEqual([early.contestId]);
  });

  it('lists a game whose page gives no start with the time not known', () => {
    const m = mergeJvSchoolSites({
      games: [],
      sites: [site('homestead', [{ dateKey: '2026-09-15', time: null, opponent: 'leigh', home: false, score: [2, 0] }])],
      today,
      fetchedAt,
    });
    expect(m.games).toHaveLength(1);
    expect(m.games[0]).toMatchObject({ dateKey: '2026-09-15', isTimeTba: true, home: { slug: 'leigh', score: 0 }, away: { slug: 'homestead', score: 2 } });
  });

  it('transcribes only registry schools, and the committed pages agree with each other', () => {
    for (const s of JV_SCHOOL_SITES) {
      expect(getTeamBySlug(s.school), s.school).toBeDefined();
      for (const g of s.games) expect(typeof g.opponent === 'string' && getTeamBySlug(g.opponent), JSON.stringify(g)).toBeTruthy();
    }
    expect(schoolSiteResults().disagree).toEqual([]);
  });
});

describe('the JV file’s contract, on the build from the PCAL captures', () => {
  it('refuses a stranger, a missing team, a si.com game and wrong counts', () => {
    expect(built.teams.map((t) => [t.slug, t.teamId])).toEqual(TEAMS.map((t) => [t.slug, t.id]));
    const short = structuredClone(built);
    short.teams.pop();
    short.counts = countJv(short.teams, short.games, short.sblive);
    expect(JvFileSchema.safeParse(short).success).toBe(false);
    const stranger = structuredClone(built);
    stranger.teams[0].slug = 'not-a-school';
    expect(JvFileSchema.safeParse(stranger).success).toBe(false);
    const sb = structuredClone(built);
    sb.games[0].contestId = 'sblive:1';
    expect(JvFileSchema.safeParse(sb).success).toBe(false);
    const counts = structuredClone(built);
    counts.counts.games += 1;
    expect(JvFileSchema.safeParse(counts).success).toBe(false);
  });

  it('ignores fetchedAt and error in its content key', () => {
    const later = structuredClone(built);
    later.fetchedAt = '2099-01-01T00:00:00.000Z';
    expect(jvContentKey(later)).toBe(jvContentKey(built));
  });
});

describe('scripts/refresh/fetch-jv.ts, offline over the PCAL captures', () => {
  it('builds a valid file: PCAL read from both sources, every other league pending', () => {
    for (const t of built.teams) {
      if (PCAL.includes(t.slug)) {
        expect(t.maxpreps.status).toBe('ok');
        expect(t.sblive.status).toBe('ok');
      } else {
        expect(t.maxpreps.status).toBe('pending');
      }
    }
    expect(built.games.length).toBeGreaterThan(0);
    expect(built.sblive.length).toBeGreaterThan(0);
    const merged = mergeJv({ games: built.games, sblive: built.sblive, today: '2026-10-05', fetchedAt: BUILT_AT });
    // PCAL's JV scores are mostly on si.com: it fills and adds games MaxPreps has no score for.
    expect(merged.filled.length + merged.added.length).toBeGreaterThan(0);
    expect(builtRun.stdout).toMatch(/PCAL {3}7 teams · 7 ok/);
  });

  it('leaves an unchanged file as it was, and carries a failed school’s rows forward', async () => {
    const out = builtCopy();
    const again = await fetchJv(out, '2026-10-06T05:00:00.000Z');
    expect(again.status).toBe(0);
    expect(again.stdout).toContain('no change since');
    expect(readFileSync(out, 'utf8')).toBe(builtText);

    // A fixture directory missing Carmel's MaxPreps capture: Carmel's games are carried.
    const partial = mkdtempSync(path.join(tmpdir(), 'scvalfh-jv-fx-'));
    for (const slug of PCAL) {
      for (const name of [`jv-sched-${slug}.json`, `jv-sblive-${slug}.html`]) {
        if (name === 'jv-sched-carmel.json') continue;
        writeFileSync(path.join(partial, name), readFileSync(path.join(FIXTURES, name)));
      }
    }
    const failed = await fetchJv(out, '2026-10-06T05:00:00.000Z', { fixtures: partial });
    expect(failed.status).toBe(1);
    const file = JvFileSchema.parse(JSON.parse(readFileSync(out, 'utf8')));
    const carmel = file.teams.find((t) => t.slug === 'carmel')!;
    expect(carmel.maxpreps.status).toBe('carried-forward');
    expect(carmel.maxpreps.fetchedAt).toBe(BUILT_AT);
    const ids = (f: JvFile) => f.games.filter((g) => g.home.slug === 'carmel' || g.away.slug === 'carmel').map((g) => g.contestId).sort();
    expect(ids(file)).toEqual(ids(built));
  });

  it('reads a team si.com has no page for as one with no games, unless it had some', async () => {
    const pages = mkdtempSync(path.join(tmpdir(), 'scvalfh-jv-fx-'));
    cpSync(FIXTURES, pages, { recursive: true });
    // What si.com sends for such a team: its front page.
    writeFileSync(path.join(pages, 'jv-sblive-carmel.html'), '<link rel="canonical" href="https://www.si.com/high-school/stats/"><div data-react-class="content/Index" data-react-props="{}"></div>');
    const carmel = (out: string) => JvFileSchema.parse(JSON.parse(readFileSync(out, 'utf8'))).teams.find((t) => t.slug === 'carmel')!.sblive;

    const never = tmpOut();
    expect((await fetchJv(never, BUILT_AT, { fixtures: pages })).status).toBe(0);
    expect(carmel(never)).toEqual({ status: 'ok', rowCount: 0, fetchedAt: BUILT_AT, error: null });

    const before = tmpOut();
    writeFileSync(before, builtText);
    expect((await fetchJv(before, '2026-10-06T05:00:00.000Z', { fixtures: pages })).status).toBe(1);
    expect(carmel(before)).toMatchObject({ status: 'carried-forward', fetchedAt: BUILT_AT });
  });

  // The whole-file schema wants one row per registry team, in registry order, so it fails whenever the
  // registry grows. A `--leagues` run must still carry every team outside it from that file, row by
  // row (src/ingest/team-files/team-scope.ts readPreviousFile), as fetch-rosters and fetch-player-stats do; it once
  // dropped every such team to 'pending' with no games.
  it('salvages a previous file that fails the whole-file schema row by row, carrying the teams outside the run', async () => {
    const out = tmpOut();
    const before = built;
    // A file written before Southwest (the last registry team) was in the registry, and with one bad
    // PCAL row (a teamId that is not the registry's): two different reasons it is not whole.
    const older = structuredClone(before);
    older.teams = older.teams.filter((t) => t.slug !== 'southwest');
    older.teams.find((t) => t.slug === 'stevenson')!.teamId = 'not-a-maxpreps-id';
    older.counts = countJv(older.teams, older.games, older.sblive);
    expect(JvFileSchema.safeParse(older).success).toBe(false);
    writeFileSync(out, JSON.stringify(older));

    // A Metro-only run over an empty capture directory: the Metro feeds fail (exit 1 on its own), and
    // PCAL is outside the run.
    const empty = mkdtempSync(path.join(tmpdir(), 'scvalfh-jv-fx-'));
    const r = await fetchJv(out, '2026-10-06T05:00:00.000Z', { fixtures: empty, leagues: 'metro' });
    expect(r.status, r.output).toBe(1);
    expect(r.output).toMatch(/WARN previous .*jv\.json: 1 row\(s\) do not validate/);
    const file = JvFileSchema.parse(JSON.parse(readFileSync(out, 'utf8')));
    const team = (f: JvFile, slug: string) => f.teams.find((t) => t.slug === slug)!;
    const ids = (f: JvFile, slug: string) =>
      f.games.filter((g) => g.home.slug === slug || g.away.slug === slug).map((g) => g.contestId).sort();
    for (const slug of PCAL.filter((p) => p !== 'stevenson')) {
      // Kept exactly as the previous file had it: status, stamp, games and si.com rows.
      expect(team(file, slug), slug).toEqual(team(before, slug));
      expect(ids(file, slug), slug).toEqual(ids(before, slug));
      expect(file.sblive.filter((row) => row.pages.includes(slug))).toEqual(before.sblive.filter((row) => row.pages.includes(slug)));
    }
    expect(ids(file, 'carmel').length).toBeGreaterThan(0);
    // Stevenson's own row was dropped: pending now, and named in the log.
    expect(team(file, 'stevenson').maxpreps.status).toBe('pending');
    expect(r.stdout).toContain('PCAL   7 teams · not in this run · 6 kept as they were · 1 pending, previous row dropped (stevenson)');
  });

  // The one spawned run: the script as the workflow starts it.
  it('fetches and writes nothing out of season unless forced', () => {
    const out = tmpOut();
    const r = runScript('scripts/refresh/fetch-jv.ts', ['--fixtures', FIXTURES, '--leagues', 'pcal', '--out', out, '--fetched-at', '2026-07-01T19:00:00.000Z']);
    expect(r.status).toBe(0);
    expect(r.stdout).toContain('out of season');
    expect(() => readFileSync(out)).toThrow();
  });
});
