/**
 * src/ingest/claims/phantom-pairs.ts: one league game listed as two contests, and which of them is kept.
 */

import { readFileSync, readdirSync } from 'node:fs';
import path from 'node:path';
import { describe, expect, it } from 'vitest';

import { normalizeGames } from '../../../src/ingest/sources/maxpreps/games';
import { applyExclusions, type Exclusions } from '../../../src/ingest/claims/exclusions';
import { dedupePhantomPairs } from '../../../src/ingest/claims/phantom-pairs';
import { ScheduleResponseSchema, type ScheduleRow } from '../../../src/ingest/sources/maxpreps/payload';
import type { Game } from '../../../src/model/game';
import { corpusDir } from '../../support/helpers';

// ---------------------------------------------------------------- DATA-SOURCES §5.1 (multi-league corpus)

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

describe('dedupePhantomPairs (DATA-SOURCES §5.1 step 4)', () => {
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
