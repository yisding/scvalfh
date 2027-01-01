/**
 * src/ingest/claims/phantom-pairs.ts: one league game listed as two contests, and which of them is kept; and a pair's two
 * matches at one tournament, which both are.
 */

import { readFileSync, readdirSync } from 'node:fs';
import path from 'node:path';
import { describe, expect, it } from 'vitest';

import { normalizeGames } from '../../../src/ingest/sources/maxpreps/games';
import { applyExclusions, type Exclusions } from '../../../src/ingest/claims/exclusions';
import { EMPTY_LEDGER } from '../../../src/domain/corrections/ledger';
import { ledgerEditor } from '../../../src/ingest/claims/editor';
import { dedupePhantomPairs } from '../../../src/ingest/claims/phantom-pairs';
import { collectMaxprepsClaims, matchMaxpreps } from '../../../src/ingest/claims/sources/maxpreps-claims';
import { ClaimStore } from '../../../src/ingest/claims/store';
import type { FeedRead } from '../../../src/ingest/claims/types';
import { ScheduleResponseSchema, type ScheduleRow } from '../../../src/ingest/sources/maxpreps/payload';
import type { Game } from '../../../src/model/game';
import { corpusDir } from '../../support/helpers';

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

/**
 * The exclusions these tests apply, written out here so that no later ledger entry changes them: one team id that
 * is a school of another state (Del Norte of Crescent City, which MaxPreps files under Del Norte of San Diego), and
 * two rejected rows of the corpus, of which the second is that team's one contest.
 */
const GHOST_TEAM = '8396a0d3-8021-458d-b592-a5cb2c4a366d';
const GHOST_CONTEST = '5b9ff911-a640-4947-b9fd-8a629e775b33';
const REJECTED_CONTEST = '5cf5e3df-6e72-4f44-9b8d-e69da30b85c5';
const CORPUS_EXCLUSIONS: Exclusions = {
  ghostTeamIds: { [GHOST_TEAM]: 'a school of another state under a member school’s name' },
  rejected: { [REJECTED_CONTEST]: 'a scrimmage MaxPreps lists as a game', [GHOST_CONTEST]: 'a duplicate row' },
};

/** A copy of a game with some fields replaced (the copy's provenance is its own object). */
function variant(g: Game, patch: Partial<Game> & { modifiedOn?: string }): Game {
  const { modifiedOn, ...rest } = patch;
  return {
    ...g,
    ...rest,
    provenance: {
      ...g.provenance,
      ...(modifiedOn !== undefined ? { maxprepsModifiedOn: modifiedOn } : {}),
    },
  };
}

describe('dedupePhantomPairs (DATA-SOURCES §5.4)', () => {
  const clean = applyExclusions(corpus.games, CORPUS_EXCLUSIONS).games;
  // A Mt. Hamilton league game and a non-league game, both from the corpus.
  const league = clean.find((g) => g.leagueDivision === 'mt-hamilton' && g.status === 'final')!;
  const crossDivision = clean.find(
    (g) => g.home.slug && g.away.slug && g.leagueDivision === null && g.status === 'final',
  )!;
  // Every opponent in the 2026-10-02 corpus that was not one of the 49 is a San Diego school, and all of
  // them are registry teams now (99), so the non-member game is the cross-division one with its away side
  // swapped for a school outside the registry.
  const nonMember =
    clean.find((g) => !g.home.slug || !g.away.slug) ??
    variant(crossDivision, {
      away: { teamId: 'eeeeeeee-0000-4000-8000-00000000000e', slug: null, name: 'Outside School', score: crossDivision.away.score, result: crossDivision.away.result },
      leagueDivision: null,
    });

  it('drops nothing on the 2026-10-02 corpus', () => {
    const res = dedupePhantomPairs(clean);
    expect(res.dropped).toEqual([]);
    expect(res.games).toEqual(clean);
  });

  it('keeps the final over a same-day, same-division phantom and records the phantom', () => {
    const phantom = variant(league, {
      contestId: 'ffffffff-0000-4000-8000-000000000001',
      status: 'scheduled',
      home: { ...league.away, score: null, result: null },
      away: { ...league.home, score: null, result: null },
      decider: null,
    });
    const res = dedupePhantomPairs([phantom, ...clean]);
    expect(res.games).toEqual(clean);
    expect(res.dropped).toEqual([
      {
        contestId: phantom.contestId,
        reason: 'phantom-duplicate',
        note: `MaxPreps lists ${phantom.home.name} and ${phantom.away.name} twice on ${league.dateKey}; kept contest ${league.contestId}.`,
        dateKey: league.dateKey,
        teams: [phantom.home.name, phantom.away.name],
      },
    ]);
  });

  it('prefers score-pending over scheduled, then contestType 0, then the later modifiedOn, then the smaller id', () => {
    const base = variant(league, {
      status: 'scheduled',
      home: { ...league.home, score: null, result: null },
      away: { ...league.away, score: null, result: null },
      contestTypes: { home: 1, away: 1 },
      modifiedOn: '2026-09-01T00:00:00',
    });
    const id = (n: number) => `eeeeeeee-0000-4000-8000-00000000000${n}`;
    const keep = (list: Game[]) => dedupePhantomPairs(list).games.map((g) => g.contestId);

    const pending = variant(base, { contestId: id(2), status: 'score-pending' });
    expect(keep([variant(base, { contestId: id(1) }), pending])).toEqual([id(2)]);

    const typed = variant(base, { contestId: id(4), contestTypes: { home: 0, away: 1 } });
    expect(keep([variant(base, { contestId: id(3) }), typed])).toEqual([id(4)]);

    const newer = variant(base, { contestId: id(6), modifiedOn: '2026-09-02T00:00:00' });
    expect(keep([variant(base, { contestId: id(5) }), newer])).toEqual([id(6)]);

    expect(keep([variant(base, { contestId: id(8) }), variant(base, { contestId: id(7) })])).toEqual([id(7)]);
  });

  it('never touches a non-league double-header or the same pair on another day', () => {
    const twins = [crossDivision, nonMember].map((g, i) =>
      variant(g, { contestId: `dddddddd-0000-4000-8000-00000000000${i}` }),
    );
    const otherDay = variant(league, {
      contestId: 'dddddddd-0000-4000-8000-000000000009',
      dateKey: '2026-12-31',
      dateLocal: '2026-12-31T16:00:00',
    });
    const input = [...clean, ...twins, otherDay];
    const res = dedupePhantomPairs(input);
    expect(res.dropped).toEqual([]);
    expect(res.games).toEqual(input);
  });
});

describe('two matches of one pair at one tournament', () => {
  const template = corpusRows.find((r) => {
    const g = corpus.games.find((x) => x.contestId === r.contest.contestId);
    return g?.leagueDivision === 'mt-hamilton' && g.status === 'final';
  })!;
  const [FIRST, SECOND] = ['cccccccc-0000-4000-8000-000000000001', 'cccccccc-0000-4000-8000-000000000002'];

  /** A tournament row of the template's two schools: its start and the score by period, `[one side's, the other's]`. */
  function row(contestId: string, time: string, periods: [number[], number[]] | null, contestType = 2): ScheduleRow {
    const r = structuredClone(template);
    const at = `${r.contest.date.slice(0, 10)}T${time}:00`;
    r.contest.contestId = contestId;
    r.contest.date = at;
    r.contest.location = 'Fall Classic';
    r.contest.teams = r.contest.teams.map((t, i) => {
      const side: Record<string, unknown> = { ...t, contestId, contestType, homeAwayType: 2, score: i === 0 ? 1 : 2, result: i === 0 ? 'L' : 'W' };
      for (let n = 1; n <= 30; n++) side[`b${n}`] = periods?.[i][n - 1] ?? null;
      return side as typeof t;
    });
    return r;
  }
  const MORNING: [number[], number[]] = [[20, 25, 8], [25, 22, 15]];
  const LATER: [number[], number[]] = [[25, 17, 10], [18, 25, 15]];

  const teamIds = template.contest.teams.map((t) => t.teamId!);
  const feedsRead = (status: FeedRead['status']) => new Map(teamIds.map((teamId, i) => [`feed-${i}`, { teamId, status }]));
  const editor = ledgerEditor(FETCHED_AT, EMPTY_LEDGER).view;
  /** The contests a run publishes from `rows`, those it drops, and the ledger's second rows it keeps. */
  function match(rows: ScheduleRow[], store = ClaimStore.fromFile(null), status: FeedRead['status'] = 'ok', by = editor) {
    const { claims: fresh, periodScores } = collectMaxprepsClaims(rows, FETCHED_AT);
    const m = matchMaxpreps({ store, fresh, periodScores, editor: by, feeds: feedsRead(status), deletedThisRun: new Set(), tbaDropped: [], normDropped: [], lastRun: null });
    return { kept: m.games.map((g) => g.contestId), dropped: m.dropped.map((d) => [d.contestId, d.reason]), lone: m.loneDuplicates };
  }

  it('keeps both, whose final scores are the same, by their starts and set scores', () => {
    expect(match([row(FIRST, '08:00', MORNING), row(SECOND, '14:00', LATER)])).toEqual({ kept: [FIRST, SECOND], dropped: [], lone: [] });
  });

  it.each([
    ['the same set scores', row(SECOND, '14:00', MORNING)],
    ['no set scores on one', row(SECOND, '14:00', null)],
    ['one start', row(SECOND, '08:00', LATER)],
    ['a league row beside the tournament one', row(SECOND, '14:00', LATER, 0)],
  ])('keeps one of two rows with %s', (_what, second) => {
    const { kept, dropped } = match([row(FIRST, '08:00', MORNING), second]);
    expect(kept).toHaveLength(1);
    expect(dropped).toEqual([[kept[0] === FIRST ? SECOND : FIRST, 'phantom-duplicate']]);
  });

  it('still drops a third row that repeats one of the two', () => {
    const THIRD = 'cccccccc-0000-4000-8000-000000000003';
    const { kept, dropped } = match([row(FIRST, '08:00', MORNING), row(SECOND, '14:00', LATER), row(THIRD, '09:00', MORNING)]);
    expect(kept).toHaveLength(2);
    expect(kept).toContain(SECOND);
    expect(dropped).toHaveLength(1);
  });

  it('carries both when neither team’s feed is read', () => {
    const store = ClaimStore.fromFile(null);
    match([row(FIRST, '08:00', MORNING), row(SECOND, '14:00', LATER)], store);
    expect(match([], store, 'failed')).toEqual({ kept: [FIRST, SECOND], dropped: [], lone: [] });
  });

  it('a second row in the ledger is published once MaxPreps lists the kept one no more, and not while it is only unread', () => {
    const [home, away] = corpus.games.filter((g) => g.contestId === template.contest.contestId).flatMap((g) => [g.home.slug!, g.away.slug!]);
    const fixture = { dateKey: template.contest.date.slice(0, 10), home, away, sources: { maxpreps: FIRST, maxprepsDuplicates: { [SECOND]: 'a second row' } } };
    const by = ledgerEditor(FETCHED_AT, { fixtures: [fixture], rejected: {} }).view;
    const [first, second] = [row(FIRST, '08:00', MORNING), row(SECOND, '14:00', LATER)];
    const store = ClaimStore.fromFile(null);
    expect(match([first, second], store, 'ok', by)).toEqual({ kept: [FIRST], dropped: [[SECOND, 'excluded-by-config']], lone: [] });
    expect(match([], store, 'failed', by)).toEqual({ kept: [FIRST], dropped: [], lone: [] });
    expect(match([second], store, 'ok', by)).toEqual({ kept: [SECOND], dropped: [], lone: [SECOND] });
  });

  it('is never the rule’s own guess: with no word on the two, it keeps one', () => {
    const { games } = normalizeGames([row(FIRST, '08:00', MORNING), row(SECOND, '14:00', LATER)], { fetchedAt: FETCHED_AT });
    expect(dedupePhantomPairs(games).games).toHaveLength(1);
    expect(dedupePhantomPairs(games, { playedTwice: () => true }).games).toHaveLength(2);
  });
});
