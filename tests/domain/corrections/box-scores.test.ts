/**
 * The box scores entered under the wrong game, kept by hand (src/domain/corrections/box-scores.ts): the shape of every
 * sport's entries, and the volleyball entries' set scores as MaxPreps' own rows had them on 2026-11-14
 * (tests/fixtures/corpus/volleyball-2026-11-14). What an entry does is tests/domain/players/box-score-fixes.test.ts's.
 */
import { readFileSync } from 'node:fs';
import path from 'node:path';

import { afterAll, beforeAll, describe, expect, it, vi } from 'vitest';

import type { SportId } from '../../../src/catalog/sports/current';
import { REPO } from '../../support/helpers';

const SPORTS: SportId[] = ['field-hockey', 'soccer', 'basketball', 'volleyball', 'val-soccer'];
const CONTEST = /^[0-9a-f]{8}(-[0-9a-f]{4}){3}-[0-9a-f]{12}$/;

async function load(sport: SportId) {
  vi.stubEnv('SCVAL_SPORT', sport);
  vi.resetModules();
  return {
    ...(await import('../../../src/domain/corrections/box-scores')),
    ledger: await import('../../../src/domain/corrections/ledger'),
    teams: await import('../../../src/catalog/teams/teams'),
    schema: await import('../../../src/domain/players/player-stats-schema'),
  };
}
type Loaded = Awaited<ReturnType<typeof load>>;

afterAll(() => {
  vi.unstubAllEnvs();
  vi.resetModules();
});

describe.each(SPORTS)('%s: the entries', (sport) => {
  let m: Loaded;
  beforeAll(async () => {
    m = await load(sport);
  }, 120_000);

  it('each name one box score of a team’s, the one it was written for, and what shows it is another game’s', () => {
    const named = m.BOX_SCORE_FIXES.map((f) => `${f.level ?? 'varsity'} ${f.team} ${f.contestId}`);
    expect(new Set(named).size).toBe(named.length);
    for (const f of m.BOX_SCORE_FIXES) {
      const where = `${f.team} ${f.contestId}`;
      expect(m.teams.getTeamBySlug(f.team), where).toBeTruthy();
      expect(f.rowKey, where).toMatch(/^[0-9a-f]{8}$/);
      expect(f.why, `${where}: one sentence without a final period`).toMatch(/^[A-Z].*[^.]$/);
      const others = 'copyOf' in f ? [f.copyOf] : [...f.includes];
      expect(others.length, where).toBeGreaterThan(0);
      for (const id of [f.contestId, ...others]) expect(id, where).toMatch(CONTEST);
      expect(new Set([f.contestId, ...others]).size, where).toBe(others.length + 1);
      const keys: readonly string[] = [...m.schema.FIELD_STAT_KEYS, ...m.schema.GOALIE_STAT_KEYS];
      if ('copyOf' in f) for (const stat of f.stats ?? []) expect(keys, where).toContain(stat);
    }
  });

  it('name no game twice over: a copied box score is never the one another entry takes the game’s stats from', () => {
    const copied = new Set(m.BOX_SCORE_FIXES.flatMap((f) => ('copyOf' in f && !f.stats ? [`${f.team} ${f.contestId}`] : [])));
    for (const f of m.BOX_SCORE_FIXES) {
      for (const id of 'copyOf' in f ? [f.copyOf] : f.includes) expect(copied.has(`${f.team} ${id}`), `${f.team} ${id}`).toBe(false);
    }
  });

  it('give a row the ledger rejects, and whose stats count, a reason, and call no fixture’s contest one', () => {
    for (const [id, why] of Object.entries(m.REJECTED_BUT_PLAYED)) {
      expect(id).toMatch(CONTEST);
      expect(m.ledger.LEDGER.rejected[id], id).toBeTruthy();
      expect(why, id).toMatch(/^[A-Z].*[^.]$/);
      expect(m.ledger.LEDGER_VIEW.byContest.has(id), id).toBe(false);
      expect(id in m.ledger.LEDGER_VIEW.duplicates, id).toBe(false);
    }
  });
});

describe('the volleyball entries', () => {
  let m: Loaded;
  beforeAll(async () => {
    m = await load('volleyball');
  }, 120_000);

  /** One side of a MaxPreps schedule row: the sets it won, and its points in each. */
  type Side = { teamId: string; contestId: string } & Record<'b1' | 'b2' | 'b3' | 'b4' | 'b5', number | null>;
  type Contest = { date: string; teams: Side[] };
  const rows = (school: string): Contest[] =>
    (JSON.parse(readFileSync(path.join(REPO, `tests/fixtures/corpus/volleyball-2026-11-14/maxpreps/schedule/${school}.json`), 'utf8')) as { data: Array<{ contest: Contest }> }).data.map((r) => r.contest);

  // A match's day, sets, and points won and lost, of the match whose box score is wrong and of the one whose box score it
  // is. MaxPreps holds no set scores for Menlo's match of Oct 3, which its 0-2 result makes two sets.
  it.each([
    { team: 'saratoga', wrong: ['c1228508', '2026-10-08', 3, 79, 54], right: ['f9b84b07', '2026-09-16', 3, 75, 38] },
    { team: 'menlo', wrong: ['cdc2a504', '2026-10-03', 0, 0, 0], right: ['3c8227bf', '2026-09-15', 4, 83, 100] },
    { team: 'priory', wrong: ['bbca6e65', '2026-09-16', 4, 77, 91], right: ['9273dcbe', '2026-09-16', 3, 75, 51] },
    { team: 'priory', wrong: ['771ba181', '2026-09-22', 3, 75, 39], right: ['7b0815c4', '2026-10-13', 3, 75, 60] },
    { team: 'pioneer', wrong: ['a612b9dd', '2026-10-10', 3, 59, 53], right: ['4162f854', '2026-10-08', 3, 75, 54] },
    { team: 'mountain-view', wrong: ['5f99af2b', '2026-10-22', 3, 56, 75], right: ['6d6ea30b', '2026-10-15', 3, 75, 57] },
    { team: 'notre-dame-san-jose', wrong: ['635ac3e2', '2026-09-12', 2, 50, 26], right: ['8f31b8a7', '2026-09-12', 3, 60, 57] },
    { team: 'sacred-heart-prep', wrong: ['950d2f10', '2026-10-03', 2, 37, 50], right: ['464e0f9a', '2026-10-03', 2, 50, 32] },
    { team: 'saratoga', wrong: ['5a5d1060', '2026-08-27', 5, 102, 106], right: ['e2086e14', '2026-09-08', 5, 95, 100] },
  ] as const)('$team $wrong.1: the set scores of the two matches are those the entry cites', ({ team, wrong, right }) => {
    const fix = m.BOX_SCORE_FIXES.find((f) => f.team === team && f.contestId.startsWith(wrong[0]))!;
    expect('copyOf' in fix ? [fix.copyOf] : fix.includes).toEqual([expect.stringMatching(new RegExp(`^${right[0]}-`))]);
    const own = m.teams.getTeamBySlug(team)!.id;
    for (const [id, day, sets, points, allowed] of [wrong, right]) {
      const contest = rows(team).find((c) => c.teams.some((t) => t.contestId.startsWith(id)))!;
      expect(contest.date.slice(0, 10), id).toBe(day);
      const inSets = (side: Side) => [side.b1, side.b2, side.b3, side.b4, side.b5].map((n) => n ?? 0);
      const us = inSets(contest.teams.find((t) => t.teamId === own)!);
      const them = inSets(contest.teams.find((t) => t.teamId !== own)!);
      const sum = (ns: number[]) => ns.reduce((a, b) => a + b, 0);
      expect([us.filter((n, i) => n + them[i] > 0).length, sum(us), sum(them)], id).toEqual([sets, points, allowed]);
    }
  });

  it('take a match MaxPreps files under the wrong opponent for a match played', () => {
    expect(Object.keys(m.REJECTED_BUT_PLAYED)).toEqual(['c6bdaaa6-6275-4cb5-a9eb-6cbfb5984484']);
  });
});
