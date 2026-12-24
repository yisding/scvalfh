/**
 * The results a league published and MaxPreps lacks (scripts/season/lib/prior-season-official.ts): every committed
 * `data/<sport>/official/<league>-results-<season>.json` against the prior-season file it feeds, and the merge on
 * synthetic games.
 */

import { existsSync, readFileSync } from 'node:fs';
import path from 'node:path';

import { describe, expect, it } from 'vitest';

import type { PriorGame, PriorSeason } from '../../src/domain/history/prior-season-schema';
import { sportDataDir } from '../../src/ingest/player-registry/registry-file';
import { SPORT_IDS } from '../../src/catalog/sports/current';
import {
  officialContestId,
  readOfficialPriorResults,
  withOfficialResults,
  type OfficialPriorResults,
} from '../../scripts/season/lib/prior-season-official';
import { REPO } from '../support/helpers';

const committed = SPORT_IDS.flatMap((sport) => {
  const dir = path.join(REPO, sportDataDir(sport));
  if (!existsSync(path.join(dir, 'official'))) return [];
  const prior = JSON.parse(readFileSync(path.join(dir, 'prior-season.json'), 'utf8')) as PriorSeason;
  return readOfficialPriorResults(path.join(dir, 'official'), prior.season).map((file) => ({ sport, file, prior }));
});

describe('the committed results files', () => {
  it('include the AAA girls soccer results of 2025-26', () => {
    expect(committed.map((c) => `${c.sport} ${c.file.league} ${c.file.season}`)).toContain('soccer aaa 2025-26');
  });

  for (const { sport, file, prior } of committed) {
    describe(`${sport}: ${file.league} ${file.season}`, () => {
      const on = (r: { date: string; home: string; away: string }) =>
        prior.games.filter((g) => g.date === r.date && [g.homeSlug, g.awaySlug].sort().join() === [r.home, r.away].sort().join());

      it('has each result in the prior-season file once, and nothing it left out', () => {
        for (const r of file.results) {
          const games = on(r);
          expect(games, `${r.date} ${r.away} at ${r.home}`).toHaveLength(1);
          if (games[0].contestId === officialContestId(file, r.id)) {
            expect(games[0]).toMatchObject({ homeSlug: r.home, awaySlug: r.away, homeScore: r.homeScore, awayScore: r.awayScore });
          }
        }
        for (const r of file.leftOut) expect(on(r), `${r.date} ${r.away} at ${r.home}`).toEqual([]);
      });

      it('has each shootout level in the prior-season file', () => {
        for (const s of file.shootouts) {
          expect(on(s)).toMatchObject([{ contestId: s.contestId, homeScore: s.score, awayScore: s.score }]);
        }
      });
    });
  }
});

describe('withOfficialResults', () => {
  const teams = ['a', 'b', 'c'].map((slug) => ({ id: `id-${slug}`, slug }));
  const game = (contestId: string, date: string, home: string, away: string, homeScore: number, awayScore: number): PriorGame => ({
    contestId, date, homeId: `id-${home}`, homeSlug: home, awayId: `id-${away}`, awaySlug: away, homeScore, awayScore, site: 'home',
  });
  const file = (over: Partial<OfficialPriorResults>): OfficialPriorResults => ({
    season: '2025-26', sport: 'Girls Soccer', league: 'x', publisher: 'pub.org', retrievedOn: '2026-12-24', url: 'https://pub.org/',
    transcription: 't', notes: [], results: [], shootouts: [], leftOut: [], ...over,
  });
  const games = [game('m1', '2026-01-10', 'a', 'b', 5, 3), game('m2', '2026-01-20', 'b', 'c', 1, 0)];

  it('adds a result in date order, under the publisher’s id', () => {
    const r = withOfficialResults(games, file({ results: [{ id: '7', date: '2026-01-15', away: 'c', awayScore: 2, home: 'a', homeScore: 4 }] }), teams);
    expect(r.added).toBe(1);
    expect(r.games.map((g) => g.contestId)).toEqual(['m1', 'pub-7', 'm2']);
    expect(r.games[1]).toEqual(game('pub-7', '2026-01-15', 'a', 'c', 4, 2));
  });

  it('keeps MaxPreps’ row where it has the game by now, whichever side it calls the host', () => {
    const r = withOfficialResults(games, file({ results: [{ id: '7', date: '2026-01-20', away: 'b', awayScore: 9, home: 'c', homeScore: 0 }] }), teams);
    expect(r).toEqual({ games, added: 0, alreadyThere: ['2026-01-20 b at c'] });
  });

  it('levels a shootout, and stops when its contest is not there', () => {
    const shootout = { contestId: 'm1', date: '2026-01-10', home: 'a', away: 'b', score: 0, site: 'neutral' as const };
    const r = withOfficialResults(games, file({ shootouts: [shootout] }), teams);
    expect(r.games).toEqual([{ ...games[0], homeScore: 0, awayScore: 0, site: 'neutral' }, games[1]]);
    expect(() => withOfficialResults(games, file({ shootouts: [{ ...shootout, contestId: 'gone' }] }), teams)).toThrow(/no 2026-01-10 b at a/);
  });

  it('stops at a school that is not a registry team', () => {
    const results = [{ id: '7', date: '2026-01-15', away: 'zz', awayScore: 0, home: 'a', homeScore: 1 }];
    expect(() => withOfficialResults(games, file({ results }), teams)).toThrow(/zz is not a registry team/);
  });
});
