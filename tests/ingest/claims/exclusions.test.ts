/**
 * src/ingest/claims/exclusions.ts: the contests left out by name, each with its reason, and the ids no longer needed.
 */

import { readFileSync, readdirSync } from 'node:fs';
import path from 'node:path';
import { describe, expect, it } from 'vitest';

import { NON_VARSITY_OPPONENT_ID } from '../../../src/domain/games/cross-level';
import type { Game } from '../../../src/model/game';
import { normalizeGames } from '../../../src/ingest/sources/maxpreps/games';
import { applyExclusions, type Exclusions } from '../../../src/ingest/claims/exclusions';
import { ScheduleResponseSchema, type ScheduleRow } from '../../../src/ingest/sources/maxpreps/payload';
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

describe('applyExclusions (DATA-SOURCES §5.4)', () => {
  const res = applyExclusions(corpus.games, CORPUS_EXCLUSIONS);

  it('drops a contest with a ghost team as ghost-team, with the config’s note', () => {
    const ghost = res.dropped.find((d) => d.reason === 'ghost-team');
    expect(ghost).toEqual({
      contestId: GHOST_CONTEST,
      reason: 'ghost-team',
      note: CORPUS_EXCLUSIONS.ghostTeamIds[GHOST_TEAM],
      dateKey: '2026-10-16',
      teams: ['Tamalpais', 'Del Norte'],
    });
  });

  it('drops a rejected contest as excluded-by-config, with the ledger’s note', () => {
    expect(res.dropped.filter((d) => d.reason === 'excluded-by-config')).toEqual([
      {
        contestId: REJECTED_CONTEST,
        reason: 'excluded-by-config',
        note: CORPUS_EXCLUSIONS.rejected[REJECTED_CONTEST],
        dateKey: '2026-08-18',
        teams: ['Marin Academy', 'Archie Williams'],
      },
    ]);
  });

  it('records a contest that is both ghost and excluded once, and drops nothing else', () => {
    expect(res.dropped).toHaveLength(2);
    expect(res.games).toHaveLength(corpus.games.length - 2);
    expect(res.games).toEqual(corpus.games.filter((g) => !res.dropped.some((d) => d.contestId === g.contestId)));
    expect(res.unused).toEqual([]);
  });

  it('reports a rejected id that no longer appears, in the list’s order, and leaves the input alone', () => {
    const ex: Exclusions = {
      ghostTeamIds: {},
      rejected: { 'gone-0000': 'a contest MaxPreps deleted', ...CORPUS_EXCLUSIONS.rejected, 'gone-0001': 'another' },
    };
    const before = corpus.games.length;
    const r = applyExclusions(corpus.games, ex);
    expect(r.unused).toEqual(['gone-0000', 'gone-0001']);
    // Without the ghost list, the ghost team's contest is dropped as the rejected row it also is.
    expect(r.dropped.map((d) => [d.contestId, d.reason])).toEqual([
      [REJECTED_CONTEST, 'excluded-by-config'],
      [GHOST_CONTEST, 'excluded-by-config'],
    ]);
    expect(corpus.games.length).toBe(before);
  });

  it('drops a stand-in while MaxPreps names no team for a side, and keeps it as the game once it does', () => {
    const [slot, other] = corpus.games.filter((g) => !(g.contestId in CORPUS_EXCLUSIONS.rejected));
    const ex: Exclusions = { ghostTeamIds: {}, rejected: {}, standIns: { [slot.contestId]: 'a slot MaxPreps has no opponent for' } };
    const unnamed: Game = { ...slot, away: { ...slot.away, teamId: NON_VARSITY_OPPONENT_ID, slug: null, name: 'Non Varsity Opponent' } };
    expect(applyExclusions([unnamed, other], ex)).toMatchObject({
      games: [other],
      dropped: [{ contestId: slot.contestId, reason: 'excluded-by-config', note: 'a slot MaxPreps has no opponent for' }],
      unused: [],
    });
    expect(applyExclusions([slot, other], ex)).toEqual({ games: [slot, other], dropped: [], unused: [slot.contestId], lone: [] });
  });

  it('drops a duplicate row only beside the contest it repeats, listed or carried, and names one left alone', () => {
    const [kept, second] = corpus.games.filter((g) => !(g.contestId in CORPUS_EXCLUSIONS.rejected));
    const ex: Exclusions = { ghostTeamIds: {}, rejected: { [second.contestId]: 'a second row' }, duplicates: { [second.contestId]: kept.contestId } };
    expect(applyExclusions([kept, second], ex)).toMatchObject({ games: [kept], dropped: [{ contestId: second.contestId, note: 'a second row' }], lone: [] });
    expect(applyExclusions([second], ex, [kept.contestId])).toMatchObject({ games: [], lone: [] });
    expect(applyExclusions([second], ex)).toEqual({ games: [second], dropped: [], unused: [], lone: [second.contestId] });
  });
});
