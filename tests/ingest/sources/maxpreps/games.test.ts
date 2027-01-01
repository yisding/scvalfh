

import { readFileSync, readdirSync } from 'node:fs';
import path from 'node:path';

import { describe, expect, it } from 'vitest';

import { resolveTeam } from '../../../../src/catalog/teams/resolve-team';
import { sideOutcome } from '../../../../src/domain/games/score';
import { dateKeyOf, normalizeGames, toUtcIso } from '../../../../src/ingest/sources/maxpreps/games';
import { applyDateCorrection, pacificMidnightUtc } from '../../../../src/domain/corrections/date-correction';
import { ScheduleResponseSchema } from '../../../../src/ingest/sources/maxpreps/payload';
import type { ScheduleRow } from '../../../../src/ingest/sources/maxpreps/payload';
import { splitTbaRows } from '../../../../src/ingest/sources/maxpreps/tba-rows';
import { seasonWindowOf } from '../../../../src/domain/snapshot/season-build';
import { getTeamBySlug } from '../../../../src/catalog/teams/teams';
import { allScheduleRows, corpusDir } from '../../../support/helpers';

const rows = allScheduleRows();
const result = normalizeGames(rows, { fetchedAt: '2026-09-29T15:00:00.000Z' });
const { games } = result;
const byId = new Map(games.map((g) => [g.contestId, g]));

describe('normalize: dedupe and drops (DATA-SOURCES §5.1)', () => {
  it('reads all 293 team rows from the 15 captured feeds', () => {
    expect(rows.length).toBe(293);
  });

  it('collapses them to 174 distinct contests before the Deleted filter', () => {
    expect(new Set(rows.map((r) => r.contest.contestId)).size).toBe(174);
  });

  it('drops every contestState === 1 row and keeps the rest', () => {
    const deletedIds = new Set(
      rows.filter((r) => r.calculatedFields.contestState === 1).map((r) => r.contest.contestId),
    );
    expect(deletedIds.size).toBeGreaterThan(0);
    for (const id of deletedIds) expect(byId.has(id)).toBe(false);
    expect(games.length).toBe(174 - deletedIds.size);
    expect(result.stats.dropped.deleted).toBeGreaterThan(0);
  });

  it('never publishes the scrimmage that hides behind a Deleted row', () => {
    // vc.json's 2026-08-25 row is a scrimmage with a real 0-4 score and contestState 1.
    const scrimmage = rows.find(
      (r) => r.calculatedFields.contestState === 1 && r.contest.teams.some((t) => t.score !== null),
    );
    expect(scrimmage).toBeDefined();
    expect(byId.has(scrimmage!.contest.contestId)).toBe(false);
  });

  it('emits one game per contestId', () => {
    expect(new Set(games.map((g) => g.contestId)).size).toBe(games.length);
  });
});

describe('normalize: scores are never invented (DATA-SOURCES §5.1)', () => {
  it('gives every non-final game two null scores', () => {
    for (const g of games) {
      if (g.status === 'final') continue;
      expect(g.home.score, g.contestId).toBeNull();
      expect(g.away.score, g.contestId).toBeNull();
    }
  });

  it('gives every final game two numbers', () => {
    for (const g of games.filter((x) => x.status === 'final')) {
      expect(typeof g.home.score).toBe('number');
      expect(typeof g.away.score).toBe('number');
    }
  });

  it('keeps score-pending games pending rather than 0-0', () => {
    const pending = games.filter((g) => g.status === 'score-pending');
    expect(pending.length).toBe(3);
    for (const g of pending) {
      expect(g.home.score).toBeNull();
      expect(g.away.score).toBeNull();
      expect(g.decider).toBeNull();
    }
  });

  it('keeps a genuine 0-0 final as a real 0-0 tie', () => {
    const draws = games.filter(
      (g) => g.status === 'final' && g.home.score === 0 && g.away.score === 0,
    );
    expect(draws.length).toBe(3);
    for (const g of draws) {
      expect(g.home.result).toBe('T');
      expect(g.away.result).toBe('T');
    }
  });
});

describe('normalize: home/away and site (DATA-SOURCES §5.1)', () => {
  it('maps homeAwayType 0 to home and 1 to away', () => {
    // Leigh @ Los Altos, 2026-08-28: Los Altos is homeAwayType 0 and lost 1-2. Leigh is a registry
    // member now (BVAL Mt. Hamilton), so the side carries its slug — but it is still not a league
    // game: the two schools are in different divisions.
    const g = byId.get('e5110a4c-40e5-4d3d-8c69-409de720f633');
    expect(g).toBeDefined();
    expect(g!.home.slug).toBe('los-altos');
    expect(g!.home.score).toBe(1);
    expect(g!.away.name).toBe('Leigh');
    expect(g!.away.slug).toBe('leigh');
    expect(g!.away.teamId).toBe(getTeamBySlug('leigh')!.id);
    expect(g!.away.score).toBe(2);
    expect(g!.site).toBe('home');
    expect(g!.isLeague).toBe(false);
    expect(g!.leagueDivision).toBeNull();
    expect(g!.contestTypes).toEqual({ home: 1, away: 1 });
  });

  it('marks a 2/2 pair as a neutral site instead of guessing a host', () => {
    const neutral = games.filter((g) => g.site === 'neutral');
    expect(neutral.length).toBeGreaterThan(0);
    for (const g of neutral) expect(g.leagueDivision === null || g.isLeague).toBeTruthy();
  });

  it('agrees with every row of the source on which side was home', () => {
    for (const row of rows) {
      if (row.calculatedFields.contestState === 1) continue;
      const g = byId.get(row.contest.contestId);
      if (!g || g.site === 'neutral') continue;
      const homeRow = row.contest.teams.find((t) => t.homeAwayType === 0)!;
      const expected = resolveTeam(homeRow.teamId)?.name ?? homeRow.name;
      expect(g.home.name).toBe(expected);
    }
  });
});

describe('normalize: league flag and division (DATA-SOURCES §5.1)', () => {
  it('flags a conference game and names its division', () => {
    // Saint Francis @ Los Altos, 2026-09-16 — contestType 0 on both rows.
    const g = games.find(
      (x) =>
        x.dateKey === '2026-09-16' &&
        [x.home.slug, x.away.slug].includes('los-altos') &&
        [x.home.slug, x.away.slug].includes('saint-francis'),
    );
    expect(g).toBeDefined();
    expect(g!.isLeague).toBe(true);
    expect(g!.leagueDivision).toBe('de-anza');
  });

  it('never sets leagueDivision for a non-member opponent', () => {
    const { contestId } = games.find((g) => g.isLeague && g.leagueDivision !== null)!;
    const against = structuredClone(rows.filter((r) => r.contest.contestId === contestId));
    for (const t of against.flatMap((r) => r.contest.teams)) {
      if (t.homeAwayType === 1) Object.assign(t, { teamId: '11111111-2222-4333-8444-555555555555', name: 'Elsewhere' });
    }
    const [g] = normalizeGames(against, { fetchedAt: '2026-09-29T15:00:00.000Z' }).games;
    expect([g.away.slug, g.isLeague]).toEqual([null, true]);
    expect(g.leagueDivision).toBeNull();
  });

  it('never sets leagueDivision across divisions', () => {
    for (const g of games.filter((x) => x.leagueDivision !== null)) {
      expect(g.home.slug).not.toBeNull();
      expect(g.away.slug).not.toBeNull();
    }
  });

  it('counts the league games MaxPreps flags', () => {
    expect(result.stats.league).toBeGreaterThan(0);
    expect(result.stats.league).toBe(games.filter((g) => g.isLeague).length);
  });
});

describe('normalize: details', () => {
  it('records overtime from overtimePeriodsPlayed', () => {
    const ot = games.filter((g) => g.isOt);
    expect(ot.length).toBe(4);
    for (const g of ot) {
      expect(g.otPeriods).toBeGreaterThan(0);
      expect(g.decider === 'OT' || g.decider === '2OT').toBe(true);
    }
  });

  it('stores both date forms and a matching date key', () => {
    for (const g of games) {
      expect(g.dateKey).toBe(dateKeyOf(g.dateLocal));
      expect(g.dateUtc.endsWith('Z')).toBe(true);
    }
  });

  it('keeps location text as a note, never as a venue name', () => {
    const noted = games.filter((g) => g.venue.text !== null);
    expect(noted.length).toBeGreaterThan(0);
    for (const g of noted) expect(g.venue.name).toBeUndefined();
  });

  it('carries the MaxPreps deep link on every published contest', () => {
    for (const g of games.filter((x) => x.status === 'final')) {
      expect(g.urls.maxpreps).toMatch(/^https:\/\/www\.maxpreps\.com\//);
    }
  });

  it('drops a third-party URL that is not http(s), with a warning', () => {
    // React does not filter a URL scheme, so a hostile `canonicalUrl` upstream would otherwise be
    // emitted verbatim into an `href` on a prerendered page. One bad row is dropped, not fatal.
    const one = rows.find((r) => r.calculatedFields.canonicalUrl)!;
    const poisoned = {
      ...one,
      calculatedFields: { ...one.calculatedFields, canonicalUrl: 'javascript:alert(1)' },
      goFanUrl: 'data:text/html,<script>x()</script>',
    };
    const res = normalizeGames([poisoned], { fetchedAt: '2026-09-29T15:00:00.000Z' });
    expect(res.games).toHaveLength(1);
    expect(res.games[0].urls.maxpreps).toBeNull();
    expect(res.games[0].urls.goFan).toBeNull();
    expect(res.warnings.some((w) => /canonicalUrl is not an http\(s\) URL/.test(w))).toBe(true);
    expect(res.warnings.some((w) => /goFanUrl is not an http\(s\) URL/.test(w))).toBe(true);
  });

  it('computes the season window from the games, not a constant', () => {
    const w = seasonWindowOf(games);
    expect(w.firstGame!.slice(0, 10)).toBe('2026-08-24');
    expect(w.lastGame!.slice(0, 10)).toBe('2026-10-28');
    expect(w.lastLeagueGame!.slice(0, 10)).toBe('2026-10-28');
  });

  it('normalizes an unsuffixed GMT stamp exactly once', () => {
    expect(toUtcIso('2026-09-16T23:00:00')).toBe('2026-09-16T23:00:00Z');
    expect(toUtcIso('2026-09-16T23:00:00Z')).toBe('2026-09-16T23:00:00Z');
  });
});

// ---------------------------------------------------------------- the multi-league corpus

const CORPUS_SCHEDULES = path.join(corpusDir('all-2026-10-02'), 'maxpreps', 'schedule');
const FETCHED_AT = '2026-10-02T15:00:00.000Z';

/** Every row of the 43 all-2026-10-02 schedule feeds, keyed by our slug (the file stem). */
function corpusFeeds(): Map<string, ScheduleRow[]> {
  const feeds = new Map<string, ScheduleRow[]>();
  for (const file of readdirSync(CORPUS_SCHEDULES).filter((f) => f.endsWith('.json')).sort()) {
    const raw = JSON.parse(readFileSync(path.join(CORPUS_SCHEDULES, file), 'utf8')) as unknown;
    feeds.set(file.replace(/\.json$/, ''), ScheduleResponseSchema.parse(raw).data);
  }
  return feeds;
}

const feeds = corpusFeeds();
const corpusRows = [...feeds.values()].flat();
const corpus = normalizeGames(corpusRows, { fetchedAt: FETCHED_AT });
const corpusById = new Map(corpus.games.map((g) => [g.contestId, g]));

const TBA_CONTESTS = [
  '64c8188b-db94-44ff-8477-d60b4e3db218', // Ann Sobrato, 2026-09-12
  '55207683-8dd2-41c6-aa1b-02919d6bb261', // Stevenson, 2026-10-03
  '64e0b2e5-abef-4db0-97e9-54c8c4bb9af0', // University, 2026-10-03
];

/** A row copy whose contest.teams are rebuilt by `edit`. */
function editTeams(
  row: ScheduleRow,
  edit: (t: ScheduleRow['contest']['teams'][number], i: number) => Partial<ScheduleRow['contest']['teams'][number]>,
): ScheduleRow {
  return {
    ...row,
    contest: { ...row.contest, teams: row.contest.teams.map((t, i) => ({ ...t, ...edit(t, i) })) },
  };
}

describe('normalize: the 43-feed corpus (DATA-SOURCES §5.1)', () => {
  it('reads all 43 feeds, including the three that carry a TBA row', () => {
    expect(feeds.size).toBe(43);
    for (const slug of ['sobrato', 'stevenson', 'university-sf']) {
      expect(feeds.get(slug)!.length).toBeGreaterThan(0);
    }
  });

  it('drops exactly the TBA rows, each recorded once as tba-opponent', () => {
    const tbaRows = corpusRows.filter((r) => r.contest.teams.some((t) => t.teamId === null || t.name === null));
    expect(tbaRows.map((r) => r.contest.contestId).sort()).toEqual([...TBA_CONTESTS].sort());
    expect(corpus.dropped.map((d) => d.contestId).sort()).toEqual([...TBA_CONTESTS].sort());
    expect(corpus.stats.dropped.tba).toBe(3);
    for (const d of corpus.dropped) {
      expect(d.reason).toBe('tba-opponent');
      expect(d.teams).toHaveLength(1);
      expect(corpusById.has(d.contestId)).toBe(false);
    }
    expect(corpus.dropped.find((d) => d.contestId === TBA_CONTESTS[0])).toEqual({
      contestId: TBA_CONTESTS[0],
      reason: 'tba-opponent',
      note: 'MaxPreps lists Ann Sobrato against an opponent it has not named yet (TBA).',
      dateKey: '2026-09-12',
      teams: ['Ann Sobrato'],
    });
  });

  it('drops nothing else: every other non-deleted contest becomes one game', () => {
    const live = new Set(
      corpusRows
        .filter((r) => r.calculatedFields.contestState !== 1)
        .map((r) => r.contest.contestId)
        .filter((id) => !TBA_CONTESTS.includes(id)),
    );
    expect(corpus.stats.dropped.malformed).toBe(0);
    expect(new Set(corpus.games.map((g) => g.contestId))).toEqual(live);
  });

  it('records nothing when the caller already split the TBA rows off per feed', () => {
    const perFeed = [...feeds.values()].map((rows) => splitTbaRows(rows));
    expect(perFeed.flatMap((s) => s.dropped)).toHaveLength(3);
    const again = normalizeGames(perFeed.flatMap((s) => s.rows), { fetchedAt: FETCHED_AT });
    expect(again.dropped).toEqual([]);
    expect(again.stats.dropped.tba).toBe(0);
    expect(again.games).toEqual(corpus.games);
  });

  it('does not list a contest as dropped when another feed names both sides', () => {
    const row = corpusRows.find((r) => corpusById.get(r.contest.contestId)?.status === 'final')!;
    const tbaCopy = editTeams(row, (_t, i) => (i === 1 ? { teamId: null, name: null } : {}));
    const res = normalizeGames([tbaCopy, row], { fetchedAt: FETCHED_AT });
    expect(res.games.map((g) => g.contestId)).toEqual([row.contest.contestId]);
    expect(res.dropped).toEqual([]);
    expect(res.warnings.some((w) => w.includes('TBA copy was ignored'))).toBe(true);
  });

  it('gives every game the countsFor and postseason placeholders for src/domain/games/classify.ts', () => {
    for (const g of [...corpus.games, ...games]) {
      expect(g.countsFor, g.contestId).toBeNull();
      expect(g.postseason, g.contestId).toBeNull();
    }
  });

  it('copies contestTypes from the two team rows, in the home/away slots', () => {
    for (const row of corpusRows) {
      const g = corpusById.get(row.contest.contestId);
      if (!g || g.site === 'neutral') continue;
      // By team, since the ledger can name the host of a game whose row has both teams at a neutral site.
      const typeOf = (teamId: string | null) => row.contest.teams.find((t) => t.teamId === teamId)!.contestType;
      expect(g.contestTypes, g.contestId).toEqual({ home: typeOf(g.home.teamId), away: typeOf(g.away.teamId) });
    }
    const kinds = new Set(corpus.games.map((g) => `${g.contestTypes.home},${g.contestTypes.away}`));
    expect(kinds).toEqual(new Set(['0,0', '1,1', '2,2']));
  });

  it('keeps isLeague exactly "contestType 0 on either row"', () => {
    for (const g of corpus.games) {
      expect(g.isLeague).toBe(g.contestTypes.home === 0 || g.contestTypes.away === 0);
    }
  });

  it('sets leagueDivision for same-division registry pairs in every league', () => {
    const divisions = new Set(corpus.games.map((g) => g.leagueDivision).filter((d) => d !== null));
    expect(divisions).toEqual(
      new Set(['de-anza', 'el-camino', 'mt-hamilton', 'santa-teresa', 'pcal', 'marin-county']),
    );
    for (const g of corpus.games) {
      const h = g.home.slug ? getTeamBySlug(g.home.slug) : undefined;
      const a = g.away.slug ? getTeamBySlug(g.away.slug) : undefined;
      expect(g.leagueDivision).toBe(h && a && h.division === a.division ? h.division : null);
    }
  });
});

describe('normalize: provenance.resultConflict (D2 rule 4a evidence)', () => {
  const finalRow = allScheduleRows().find(
    (r) =>
      r.calculatedFields.contestState === 4 &&
      r.contest.teams.every((t) => t.score !== null) &&
      r.contest.teams[0].score !== r.contest.teams[1].score,
  )!;
  const [a, b] = finalRow.contest.teams;
  const winnerIdx = a.score! > b.score! ? 0 : 1;

  it('is absent on every consistent final of the SCVAL captures', () => {
    expect(games.filter((g) => g.provenance.resultConflict)).toEqual([]);
  });

  it('flags the one corpus final whose flags contradict its 0-0 score', () => {
    // University v Gilroy, 9/12 tournament: 0-0 with University marked W and Gilroy L in both feeds.
    const flagged = corpus.games.filter((g) => g.provenance.resultConflict);
    expect(flagged.map((g) => g.contestId)).toEqual(['747082fd-259d-4fb8-8837-ece21a945993']);
    expect(flagged[0].provenance.resultConflict).toMatch(/W and Gilroy L on a 0-0 score/);
    // The score is still published as MaxPreps has it; src/ingest/crosscheck/backfill decides whether si.com overrides.
    expect(flagged[0].status).toBe('final');
    expect([flagged[0].home.score, flagged[0].away.score]).toEqual([0, 0]);
  });

  it('flags a final whose winner is marked L', () => {
    const flipped = editTeams(finalRow, (_t, i) => ({ result: i === winnerIdx ? 'L' : 'W' }));
    const [g] = normalizeGames([flipped], { fetchedAt: FETCHED_AT }).games;
    expect(g.status).toBe('final');
    expect(g.provenance.resultConflict).toMatch(/^MaxPreps marks .+ on a \d+-\d+ score\.$/);
  });

  it('flags two team feeds that disagree on the score', () => {
    const other = editTeams(finalRow, (t, i) => (i === winnerIdx ? { score: t.score! + 3 } : {}));
    const [g] = normalizeGames([finalRow, other], { fetchedAt: FETCHED_AT }).games;
    expect(g.provenance.resultConflict).toMatch(/two team feeds disagree on the score/);
  });

  it('never flags a non-final, a final with no flags, or two agreeing copies', () => {
    const pending = {
      ...editTeams(finalRow, (_t, i) => ({ result: i === winnerIdx ? 'L' : 'W' })),
      calculatedFields: { ...finalRow.calculatedFields, contestState: 5 },
    };
    const unflagged = editTeams(finalRow, () => ({ result: null }));
    for (const rows of [[pending], [unflagged], [finalRow, finalRow]]) {
      const [g] = normalizeGames(rows, { fetchedAt: FETCHED_AT }).games;
      expect(g.provenance.resultConflict).toBeUndefined();
    }
  });
});

describe('normalize: a level final in a 1 v 1 league (EAL)', () => {
  // A home/away final from the captures, re-pointed at two registry teams with a given score,
  // result flags and overtime count. Only the fields normalize reads change.
  const template = allScheduleRows().find(
    (r) =>
      r.calculatedFields.contestState === 4 &&
      r.contest.teams.length === 2 &&
      r.contest.teams.some((t) => t.homeAwayType === 0) &&
      r.contest.teams.some((t) => t.homeAwayType === 1) &&
      r.contest.teams.every((t) => !t.isForfeit),
  )!;
  function pairRow(
    contestId: string,
    home: [slug: string, score: number, result: string | null],
    away: [slug: string, score: number, result: string | null],
    ot = 0,
    contestTypes: { home: number; away: number } = { home: 0, away: 0 },
  ): ScheduleRow {
    const row = editTeams(template, (t) => {
      const [slug, score, result] = t.homeAwayType === 0 ? home : away;
      const team = getTeamBySlug(slug)!;
      return { teamId: team.id, name: team.name, score, result, contestType: t.homeAwayType === 0 ? contestTypes.home : contestTypes.away };
    });
    return {
      ...row,
      contest: { ...row.contest, contestId },
      calculatedFields: { ...row.calculatedFields, overtimePeriodsPlayed: ot },
    };
  }
  const one = (rows: ScheduleRow[]) => normalizeGames(rows, { fetchedAt: FETCHED_AT });

  it('reads Chico 1, Davis 1 flagged W/L as a 1 v 1 win: decider SO, no tally, no conflict', () => {
    // 2026-09-28 Chico 1, Davis Sr. 1 (9afebd05…): MaxPreps marks Chico W and Davis L, 0 overtime periods.
    const id = '9afebd05-777b-4c8a-82d5-c41b556788bb';
    const res = one([pairRow(id, ['chico', 1, 'W'], ['davis', 1, 'L'])]);
    const [g] = res.games;
    expect(g.decider).toBe('SO');
    expect(g.shootout).toBeNull();
    expect([g.home.score, g.away.score]).toEqual([1, 1]);
    expect([g.home.result, g.away.result]).toEqual(['W', 'L']);
    expect(g.provenance.resultConflict).toBeUndefined();
    expect(res.warnings.filter((w) => w.startsWith(`contest ${id}`))).toEqual([]);
    // Either order of the flags.
    const [flipped] = one([pairRow(id, ['chico', 1, 'L'], ['davis', 1, 'W'])]).games;
    expect(flipped.decider).toBe('SO');
    expect(flipped.provenance.resultConflict).toBeUndefined();
  });

  it('still notes two EAL feeds that disagree on the score', () => {
    const id = 'eeeeeeee-0000-4000-8000-000000000001';
    const a = pairRow(id, ['chico', 1, 'W'], ['davis', 1, 'L']);
    const b = pairRow(id, ['chico', 2, 'W'], ['davis', 1, 'L']);
    const [g] = one([a, b]).games;
    expect(g.provenance.resultConflict).toMatch(/two team feeds disagree on the score/);
    expect(g.provenance.resultConflict).not.toMatch(/^MaxPreps marks/);
  });

  it('keeps the same score and flags between two MCAL teams a contradiction, as before', () => {
    const [g] = one([pairRow('eeeeeeee-0000-4000-8000-000000000002', ['redwood', 1, 'W'], ['tamalpais', 1, 'L'])]).games;
    expect(g.decider).toBe('REG');
    expect(g.provenance.resultConflict).toBe('MaxPreps marks Redwood W and Tamalpais L on a 1-1 score.');
  });

  it('does not treat an EAL team against a team of another league as a 1 v 1 win', () => {
    const [g] = one([pairRow('eeeeeeee-0000-4000-8000-000000000003', ['chico', 1, 'W'], ['tamalpais', 1, 'L'])]).games;
    expect(g.decider).toBe('REG');
    expect(g.provenance.resultConflict).toMatch(/^MaxPreps marks Chico W and Tamalpais L on a 1-1 score\.$/);
  });

  // The 'SO' rule is keyed on the SECTION (SectionConfig.shootout), not one shared league (docs/LEAGUE-RULES.md, "How a
  // game's result is read"): the San Diego Section's shootout covers its three conferences, the Southern Section has no
  // rule.
  it('reads a San Diego cross-conference 0-0 flagged W/L as a shootout win (Clairemont–Eastlake, Sep 1)', () => {
    // City Eastern v Metro Mesa: two conferences, one section whose rule ends a level game with a shootout.
    const id = 'eeeeeeee-0000-4000-8000-0000000000a1';
    const res = one([pairRow(id, ['clairemont', 0, 'L'], ['eastlake', 0, 'W'])]);
    const [g] = res.games;
    expect(g.decider).toBe('SO');
    expect(g.shootout).toBeNull();
    expect(g.leagueDivision).toBeNull();
    expect(g.provenance.resultConflict).toBeUndefined();
    expect(res.warnings.filter((w) => w.startsWith(`contest ${id}`))).toEqual([]);
    // Within one conference too (Mt. Carmel–Poway, Sep 11: Avocado v Palomar of North County).
    const [nc] = one([pairRow(id, ['mt-carmel', 0, 'W'], ['poway', 0, 'L'])]).games;
    expect(nc.decider).toBe('SO');
  });

  // A JV game is never a shootout win (NormalizeOptions.level): the San Diego procedure ends a level JV
  // game at the end of regulation ("JV—No overtime"), and §VII.E.4 is a varsity rule.
  it('never reads a level JV final flagged W/L as a shootout win, in either section with a shootout rule', () => {
    const jv = (rows: ScheduleRow[]) => normalizeGames(rows, { fetchedAt: FETCHED_AT, level: 'jv' });
    const id = 'eeeeeeee-0000-4000-8000-0000000000a9';
    const res = jv([pairRow(id, ['clairemont', 0, 'L'], ['eastlake', 0, 'W'])]);
    const [g] = res.games;
    expect(g.decider, 'src/ingest/sources/maxpreps/games.ts level jv').toBe('REG');
    expect(g.provenance.resultConflict).toBe('MaxPreps marks Clairemont L and Eastlake W on a 0-0 score.');
    expect(sideOutcome(g, 'home'), 'a JV tie stands').toBe('T');
    expect(res.warnings.filter((w) => w.startsWith(`contest ${id}`))).toEqual([
      `contest ${id}: MaxPreps marks Clairemont L and Eastlake W on a 0-0 score.`,
      `contest ${id}: a level JV final marked W/L between two San Diego Section teams; the Section's shootout rule is a varsity rule, so the flags are left as a contradiction and the game counts as a tie`,
    ]);
    // The EAL: the same, in the Northern Section's words.
    const ns = jv([pairRow(id, ['chico', 1, 'W'], ['davis', 1, 'L'])]);
    expect(ns.games[0].decider).toBe('REG');
    expect(ns.warnings).toContain(
      `contest ${id}: a level JV final marked W/L between two Northern Section teams; the Section's 1 v 1 rule is a varsity rule, so the flags are left as a contradiction and the game counts as a tie`,
    );
    // A level JV final with no winner flagged is an ordinary JV tie: no warning at all.
    const tie = jv([pairRow(id, ['escondido', 1, 'T'], ['el-capitan', 1, 'T'])]);
    expect(tie.games[0].decider).toBe('REG');
    expect(tie.warnings.filter((w) => w.startsWith(`contest ${id}`))).toEqual([]);
    // The varsity default is unchanged.
    expect(one([pairRow(id, ['clairemont', 0, 'L'], ['eastlake', 0, 'W'])]).games[0].decider).toBe('SO');
  });

  it('logs a level San Diego final with no shootout winner by the section when the sides span two conferences', () => {
    const id = 'eeeeeeee-0000-4000-8000-0000000000a2';
    const res = one([pairRow(id, ['escondido', 1, 'T'], ['el-capitan', 1, 'T'])]);
    expect(res.games[0].decider).toBe('REG');
    expect(res.warnings).toContain(`contest ${id}: a level San Diego Section final with no shootout winner flagged`);
    const same = one([pairRow(id, ['escondido', 1, 'T'], ['vista', 1, 'T'])]);
    expect(same.warnings).toContain(`contest ${id}: a level North final with no shootout winner flagged`);
  });

  // The SDFHOA procedures cover the regular season and the playoffs, not invitational tournaments
  // (SectionConfig.shootout.coversTournaments false): seven SDS-v-SDS tournament games are recorded 0-0, T and T.
  it('reads nothing into a level San Diego tournament final (contestType 2 on either row): no SO, no warning', () => {
    const id = 'eeeeeeee-0000-4000-8000-0000000000b1';
    // Eastlake 0, La Costa Canyon 0, Aug 21 (16947736…): a tie, and no "no shootout winner flagged" line.
    const tie = one([pairRow(id, ['eastlake', 0, 'T'], ['la-costa-canyon', 0, 'T'], 0, { home: 2, away: 2 })]);
    expect(tie.games[0].decider).toBe('REG');
    expect(tie.games[0].provenance.resultConflict).toBeUndefined();
    expect(tie.warnings.filter((w) => w.startsWith(`contest ${id}`))).toEqual([]);
    // Either row's type is enough.
    const half = one([pairRow(id, ['canyon-crest-academy', 0, 'T'], ['san-pasqual', 0, 'T'], 0, { home: 1, away: 2 })]);
    expect(half.warnings.filter((w) => w.startsWith(`contest ${id}`))).toEqual([]);
    // A level tournament final flagged W/L is not read as a shootout win the procedures do not provide for:
    // the flags stay a contradiction and the score's tie stands.
    const flagged = one([pairRow(id, ['mt-carmel', 0, 'W'], ['poway', 0, 'L'], 0, { home: 2, away: 2 })]);
    expect(flagged.games[0].decider).toBe('REG');
    expect(flagged.games[0].provenance.resultConflict).toBe('MaxPreps marks Mt. Carmel W and Poway L on a 0-0 score.');
    expect(sideOutcome(flagged.games[0], 'home')).toBe('T');
    // The same pair outside a tournament is unchanged: SO, and the level warning without a flag.
    expect(one([pairRow(id, ['mt-carmel', 0, 'W'], ['poway', 0, 'L'], 0, { home: 1, away: 1 })]).games[0].decider).toBe('SO');
    expect(one([pairRow(id, ['eastlake', 0, 'T'], ['la-costa-canyon', 0, 'T'], 0, { home: 1, away: 1 })]).warnings).toContain(
      `contest ${id}: a level San Diego Section final with no shootout winner flagged`,
    );
  });

  it('keeps reading an EAL tournament final flagged W/L as a 1 v 1 win (§VII.E.4 makes no tournament exception)', () => {
    const [g] = one([pairRow('eeeeeeee-0000-4000-8000-0000000000b2', ['chico', 1, 'W'], ['davis', 1, 'L'], 0, { home: 2, away: 2 })]).games;
    expect(g.decider).toBe('SO');
    expect(g.provenance.resultConflict).toBeUndefined();
  });

  it('keeps a level Sunset final a tie, and a level Sunset final flagged W/L a contradiction (no Southern Section rule)', () => {
    // Bonita 1-1 Marina, Aug 18: recorded as reported.
    const tie = one([pairRow('eeeeeeee-0000-4000-8000-0000000000a3', ['bonita', 1, 'T'], ['marina', 1, 'T'])]);
    expect(tie.games[0].decider).toBe('REG');
    expect(tie.games[0].provenance.resultConflict).toBeUndefined();
    expect(tie.warnings.filter((w) => w.includes('level'))).toEqual([]);
    const [flagged] = one([pairRow('eeeeeeee-0000-4000-8000-0000000000a4', ['bonita', 1, 'W'], ['marina', 1, 'L'])]).games;
    expect(flagged.decider).toBe('REG');
    expect(flagged.provenance.resultConflict).toBe('MaxPreps marks Bonita W and Marina L on a 1-1 score.');
  });

  it('never reads a Sunset team against a San Diego team, level and flagged W/L, as a shootout win (two sections)', () => {
    const [g] = one([pairRow('eeeeeeee-0000-4000-8000-0000000000a5', ['great-oak', 0, 'W'], ['torrey-pines', 0, 'L'])]).games;
    expect(g.decider).toBe('REG');
    expect(g.provenance.resultConflict).toMatch(/^MaxPreps marks Great Oak W and Torrey Pines L on a 0-0 score\.$/);
  });

  it('keeps MaxPreps’ overtime count on a decided EAL game, never clamped', () => {
    // 2026-09-02 PV @ Chico (8a4d7c70…): 1-0 Pleasant Valley with overtimePeriodsPlayed 3.
    const [g] = one([pairRow('eeeeeeee-0000-4000-8000-000000000004', ['chico', 0, 'L'], ['pleasant-valley', 1, 'W'], 3)]).games;
    expect(g.decider).toBe('2OT');
    expect(g.otPeriods).toBe(3);
    expect(g.isOt).toBe(true);
    expect(g.provenance.resultConflict).toBeUndefined();
  });

  it('keeps a level EAL final without a 1 v 1 winner a tie, and logs it', () => {
    const id = 'eeeeeeee-0000-4000-8000-000000000005';
    const res = one([pairRow(id, ['lassen', 2, 'T'], ['corning', 2, 'T'], 1)]);
    const [g] = res.games;
    expect(g.decider).toBe('OT');
    expect([g.home.result, g.away.result]).toEqual(['T', 'T']);
    expect(g.provenance.resultConflict).toBeUndefined();
    expect(res.warnings).toContain(`contest ${id}: a level EAL final with no 1 v 1 winner flagged`);
    const unflagged = one([pairRow(id, ['lassen', 0, null], ['corning', 0, null])]);
    expect(unflagged.games[0].decider).toBe('REG');
    expect(unflagged.warnings).toContain(`contest ${id}: a level EAL final with no 1 v 1 winner flagged`);
  });

  it('keeps a level EAL forfeit flagged W/L a contradiction, as between two MCAL teams (D7.1: not a 1 v 1 win)', () => {
    const forfeitBy = (row: ScheduleRow, slug: string): ScheduleRow => ({
      ...row,
      contest: {
        ...row.contest,
        teams: row.contest.teams.map((t) => ({ ...t, isForfeit: t.teamId === getTeamBySlug(slug)!.id })),
      },
    });
    const id = 'eeeeeeee-0000-4000-8000-000000000006';
    const res = one([forfeitBy(pairRow(id, ['chico', 0, 'W'], ['davis', 0, 'L']), 'davis')]);
    const [g] = res.games;
    expect(g.decider).toBe('FORFEIT');
    expect(g.provenance.resultConflict).toBe('MaxPreps marks Chico W and Davis L on a 0-0 score.');
    expect(res.warnings).toContain(`contest ${id}: MaxPreps marks Chico W and Davis L on a 0-0 score.`);
    const [mcal] = one([forfeitBy(pairRow(id, ['redwood', 0, 'W'], ['tamalpais', 0, 'L']), 'tamalpais')]).games;
    expect(mcal.provenance.resultConflict).toBe('MaxPreps marks Redwood W and Tamalpais L on a 0-0 score.');
  });

  it('never reads a level EAL forfeit as a 1 v 1 win, nor logs it as a level final without one (D7.1)', () => {
    // D7.1: 'SO' is for "a FINAL that is not a forfeit". The forfeit check comes first, so a level
    // forfeit flagged W/L stays 'FORFEIT' (never "won on 1 v 1s"), with no tally and no 1 v 1 note.
    const withForfeit = (row: ScheduleRow, side: 0 | 1): ScheduleRow => ({
      ...row,
      contest: {
        ...row.contest,
        teams: row.contest.teams.map((t) => ({ ...t, isForfeit: t.homeAwayType === side })),
      },
    });
    const noWinnerNote = (id: string) => `contest ${id}: a level EAL final with no 1 v 1 winner flagged`;
    const id = 'eeeeeeee-0000-4000-8000-000000000007';
    for (const [side, by] of [[1, 'away'], [0, 'home']] as const) {
      const res = one([withForfeit(pairRow(id, ['chico', 1, 'W'], ['davis', 1, 'L']), side)]);
      const [g] = res.games;
      expect(g.decider, `forfeit by ${by}`).toBe('FORFEIT');
      expect(g.forfeitBy).toBe(by);
      expect(g.shootout).toBeNull();
      expect(res.warnings).not.toContain(noWinnerNote(id));
    }
    // A level forfeit flagged T/T or unflagged is no "level EAL final with no 1 v 1 winner" either.
    for (const flag of ['T', null]) {
      const res = one([withForfeit(pairRow(id, ['lassen', 0, flag], ['corning', 0, flag]), 1)]);
      expect(res.games[0].decider, `flag ${flag}`).toBe('FORFEIT');
      expect(res.warnings).not.toContain(noWinnerNote(id));
    }
  });
});

describe('normalize: a fixture of the ledger that cites another day than MaxPreps has', () => {
  // Valley Center 0 @ Fallbrook 11: MaxPreps dates it Sep 25 at 4:00 PM, Fallbrook's slot against Rancho
  // Buena Vista; the Section's power-rankings details for both schools list it on 09/29 with no time.
  const id = 'fc8be1f8-e3e6-48dc-8b7a-eebc0f1f2ce0';
  const dir = path.join(corpusDir('socal-2026-10-06'), 'maxpreps', 'schedule');
  const rowsOf = (slug: string) =>
    ScheduleResponseSchema.parse(JSON.parse(readFileSync(path.join(dir, `${slug}.json`), 'utf8')) as unknown).data;
  const rows = [...rowsOf('fallbrook'), ...rowsOf('valley-center')];
  const at = '2026-10-06T03:19:11.008Z';

  // The ledger's entry, written out: these tests are of the correction, not of the ledger's current rows.
  const dates = { [id]: { dateKey: '2026-09-29', source: 'the Section lists the game on 09/29 with no time' } };

  it('moves the game to Sep 29 with no time, before the sort, and records what MaxPreps had', () => {
    const raw = normalizeGames(rows, { fetchedAt: at, dates: {} }).games.find((g) => g.contestId === id)!;
    expect([raw.dateLocal, raw.dateKey, raw.isTimeTba]).toEqual(['2026-09-25T16:00:00', '2026-09-25', false]);
    const { games } = normalizeGames(rows, { fetchedAt: at, dates });
    const g = games.find((x) => x.contestId === id)!;
    expect(g.dateLocal).toBe('2026-09-29T00:00:00');
    expect(g.dateUtc).toBe('2026-09-29T07:00:00Z');
    expect(g.dateKey).toBe('2026-09-29');
    expect([g.isTimeTba, g.isDateTba]).toEqual([true, false]);
    expect(g.provenance.dateCorrection).toEqual({
      maxprepsDateLocal: '2026-09-25T16:00:00',
      maxprepsTimeTba: false,
      source: dates[id].source,
    });
    // Everything but the date is MaxPreps' as before.
    expect({ ...g, dateLocal: raw.dateLocal, dateUtc: raw.dateUtc, dateKey: raw.dateKey, isTimeTba: raw.isTimeTba, provenance: raw.provenance }).toEqual(raw);
    // Sorted by the corrected date: after every Sep 25-28 game of the two schools, before Sep 30.
    expect(games.map((x) => x.contestId)).toEqual([...games].sort((a, b) => a.dateLocal.localeCompare(b.dateLocal) || a.contestId.localeCompare(b.contestId)).map((x) => x.contestId));
    const i = games.indexOf(g);
    expect(games.slice(0, i).every((x) => x.dateKey <= '2026-09-29')).toBe(true);
    expect(games.slice(i + 1).every((x) => x.dateKey >= '2026-09-29')).toBe(true);
    // Fallbrook no longer hosts two games in the same Sep 25 slot.
    expect(games.filter((x) => x.dateLocal === '2026-09-25T16:00:00' && x.home.name === 'Fallbrook')).toHaveLength(1);
  });

  it('leaves every other contest alone, and applies nothing to a game the ledger cites no day for', () => {
    const plain = normalizeGames(rows, { fetchedAt: at, dates: {} }).games;
    const fixed = normalizeGames(rows, { fetchedAt: at, dates }).games;
    expect(fixed.filter((g) => g.contestId !== id)).toEqual(plain.filter((g) => g.contestId !== id));
    expect(applyDateCorrection(plain[0], undefined)).toBe(plain[0]);
    // A stored game that already has its day keeps it; a day cited anew still records what MaxPreps had.
    const stored = fixed.find((g) => g.contestId === id)!;
    expect(applyDateCorrection(stored, dates[id])).toBe(stored);
    const again = applyDateCorrection(stored, { dateKey: '2026-09-28', source: 'another source' });
    expect(again.dateKey).toBe('2026-09-28');
    expect(again.provenance.dateCorrection).toEqual({ ...stored.provenance.dateCorrection, source: 'another source' });
  });

  it('gives the game the start its fixture cites, on MaxPreps’ day or another, and keeps MaxPreps’ own', () => {
    const plain = normalizeGames(rows, { fetchedAt: at, dates: {} }).games.find((g) => g.contestId === id)!;
    const cited = { dateKey: '2026-09-25', time: '18:15', source: 'the Section has it at 6:15 PM' };
    const g = applyDateCorrection(plain, cited);
    expect(g).toEqual({
      ...plain, dateLocal: '2026-09-25T18:15:00', dateUtc: '2026-09-26T01:15:00Z',
      provenance: { ...plain.provenance, dateCorrection: { maxprepsDateLocal: '2026-09-25T16:00:00', maxprepsTimeTba: false, source: cited.source } },
    });
    expect(applyDateCorrection(g, cited), 'applied once').toBe(g);
    // An edited start reaches a game stored with the earlier one, against what MaxPreps had.
    const edited = applyDateCorrection(g, { ...cited, time: '18:30' });
    expect([edited.dateLocal, edited.provenance.dateCorrection]).toEqual(['2026-09-25T18:30:00', g.provenance.dateCorrection]);
    const moved = applyDateCorrection(plain, { ...cited, dateKey: '2026-11-02' });
    expect([moved.dateLocal, moved.dateUtc, moved.dateKey, moved.isTimeTba]).toEqual(['2026-11-02T18:15:00', '2026-11-03T02:15:00Z', '2026-11-02', false]);
  });

  it('holds a day cited against a start of MaxPreps’ only while MaxPreps still has that start', () => {
    const plain = normalizeGames(rows, { fetchedAt: at, dates: {} }).games.find((g) => g.contestId === id)!;
    const cited = { dateKey: '2026-09-28', time: '18:15', from: '2026-09-25T16:00', source: 'the Section has it on Sep 28' };
    const g = applyDateCorrection(plain, cited);
    expect([g.dateLocal, g.provenance.dateCorrection?.maxprepsDateLocal]).toEqual(['2026-09-28T18:15:00', '2026-09-25T16:00:00']);
    expect(applyDateCorrection(g, cited), 'a stored game keeps it').toBe(g);
    // MaxPreps moves its row again, or takes the correction itself: the row's own start is the game's.
    for (const dateLocal of ['2026-10-02T16:00:00', '2026-09-28T18:15:00']) {
      const since = { ...plain, dateLocal, dateKey: dateLocal.slice(0, 10) };
      expect(applyDateCorrection(since, cited)).toBe(since);
    }
  });

  it('leaves a time a calendar has since given a game whose fixture cites a day and no start', () => {
    const stored = normalizeGames(rows, { fetchedAt: at, dates }).games.find((g) => g.contestId === id)!;
    const timed = { ...stored, dateLocal: '2026-09-29T16:00:00', dateUtc: '2026-09-29T23:00:00Z', isTimeTba: false };
    expect(applyDateCorrection(timed, dates[id])).toBe(timed);
  });

  it('puts a time-TBA date at Pacific midnight, in daylight and in standard time', () => {
    expect(pacificMidnightUtc('2026-09-29')).toBe('2026-09-29T07:00:00Z');
    expect(pacificMidnightUtc('2026-11-02')).toBe('2026-11-02T08:00:00Z');
    expect(pacificMidnightUtc('2026-11-01')).toBe('2026-11-01T07:00:00Z');
  });
});

describe('normalize: MaxPreps’ bracket fields (Game.bracket) on the 2025 postseason fixtures', () => {
  const POSTSEASON_DIR = path.join(import.meta.dirname, '..', '..', '..', 'fixtures', 'maxpreps', 'postseason-2025');
  const feed = (file: string): ScheduleRow[] =>
    ScheduleResponseSchema.parse(JSON.parse(readFileSync(path.join(POSTSEASON_DIR, file), 'utf8')) as unknown).data;
  // Los Gatos's three 2025 CCS rows, transcribed (the fixture's _note says which fields, from where).
  const losGatos = normalizeGames(feed('sched-los-gatos-2025-ccs.json'), { fetchedAt: '2026-10-29T21:00:00.000Z' });
  // Davis's two 2025 EAL Super Regional rows, a real capture.
  const davis = normalizeGames(feed('sched-davis-2025-super-regional.json'), { fetchedAt: '2026-10-29T21:00:00.000Z' });

  it('copies the CCS quarterfinal’s tournament, bracket and matchup ids, name, published flag and page URL', () => {
    const qf = losGatos.games.find((g) => g.contestId === '0de6848f-9bef-409c-ab2e-681d0bea9e32')!;
    expect(qf.home.name).toBe('Los Gatos');
    expect(qf.away.name).toBe('Christopher');
    expect([qf.home.score, qf.away.score, qf.site]).toEqual([2, 0, 'home']);
    expect(qf.bracket).toEqual({
      tournamentId: '864e7271-f44e-4a88-acdb-11af2b2f0a37',
      bracketId: 'ba9db9fb-2047-42c2-af2d-373b1b738900',
      tournament: '2025 Central Coast Section Field Hockey Championship',
      name: 'Division 1',
      published: true,
      matchupId: 'a00fc167-80a7-41ee-8c8f-1f3499deceb8',
      url: 'https://www.maxpreps.com/tournament/cXJOhk70iEqs2xGvKy8KNw/field-hockey-25/2025-central-coast-section-field-hockey-championship.htm',
    });
    expect(qf.contestTypes).toEqual({ home: 4, away: 4 });
    expect(qf.urls.goFan).toMatch(/^https:\/\/gofan\.co\//);
  });

  it('reads every round of the Los Gatos run as the same bracket; the final is neutral with the NFHS stream', () => {
    expect(losGatos.games).toHaveLength(3);
    for (const g of losGatos.games) {
      expect(g.bracket?.tournamentId, g.contestId).toBe('864e7271-f44e-4a88-acdb-11af2b2f0a37');
      expect(g.bracket?.name, g.contestId).toBe('Division 1');
      expect(g.bracket?.published, g.contestId).toBe(true);
    }
    const final = losGatos.games.find((g) => g.contestId === 'e6091e07-0e91-4940-b3e0-5bb538c784bf')!;
    expect(final.site).toBe('neutral');
    expect(final.bracket?.matchupId).toBeNull();
    expect(final.urls.nfhsStream).toBe('https://www.nfhsnetwork.com/events/cifccs/gamd457a295b4');
    expect(losGatos.warnings.filter((w) => /bracket/.test(w))).toEqual([]);
  });

  it('sets no bracket on a regular-season row, nor on the all-zero tournamentId every ordinary row carries', () => {
    const regular = games.find((g) => g.status === 'final')!;
    expect(regular.bracket).toBeUndefined();
    // The 2026-09-29 corpus: not one row names a tournament.
    expect(games.every((g) => g.bracket === undefined)).toBe(true);
  });

  it('reads the 2025 EAL Super Regional rows as two neutral games with the round in the note and no bracket', () => {
    expect(davis.games).toHaveLength(2);
    const semi = davis.games.find((g) => g.contestId === '5064685d-2b27-4d59-8029-e0b5fb3db1c7')!;
    const final = davis.games.find((g) => g.contestId === '6d66e88f-608b-4648-afe4-2258c0837f17')!;
    for (const g of [semi, final]) {
      expect(g.bracket, g.contestId).toBeUndefined();
      expect(g.site, g.contestId).toBe('neutral');
      expect(g.contestTypes, g.contestId).toEqual({ home: 5, away: 5 });
    }
    expect(semi.venue.text).toBe('Semi Final');
    expect(final.venue.text).toBe('Championship Final');
    expect([semi.home.score, semi.away.score, semi.decider]).toEqual([6, 0, 'REG']);
    expect([final.home.score, final.away.score, final.decider]).toEqual([2, 1, 'OT']);
  });

  it('prefers the feed copy that says the bracket is published, and logs two copies that name different brackets', () => {
    const [row] = feed('sched-los-gatos-2025-ccs.json');
    const other: ScheduleRow = {
      ...row,
      calculatedFields: { ...row.calculatedFields, bracketName: 'Division 2', bracketIsPublished: false },
    };
    const res = normalizeGames([other, row], { fetchedAt: '2026-10-29T21:00:00.000Z' });
    expect(res.games).toHaveLength(1);
    expect(res.games[0].bracket?.name).toBe('Division 1');
    expect(res.games[0].bracket?.published).toBe(true);
    expect(res.warnings).toContain(`contest ${row.contest.contestId}: feeds disagree on bracketName (Division 2 vs Division 1)`);
  });
});
