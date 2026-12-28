/**
 * The notes under a projection table (src/site/features/playoffs/projection-view.ts) on the ladders only the other
 * sports have: a play-in rung that covers several places (a league tournament) and a division whose champion alone
 * qualifies. The rows are the registry's teams at places the test sets, with the statuses the league's own ladder gives
 * them (src/domain/standings/ladder.ts playoffOutcomes).
 */
import { afterAll, beforeAll, describe, expect, it, vi } from 'vitest';

import type { DivisionId } from '../../../../src/model/ids';
import type { DivisionProjection, ProjectionRow } from '../../../../src/site/features/playoffs/projection-view';

type Sport = 'basketball' | 'soccer' | 'volleyball';

async function loadSport(sport: Sport) {
  vi.stubEnv('SCVAL_SPORT', sport);
  vi.resetModules();
  return {
    view: await import('../../../../src/site/features/playoffs/projection-view'),
    names: await import('../../../../src/catalog/leagues/league-names'),
    ladder: await import('../../../../src/domain/standings/ladder'),
    engine: await import('../../../../src/domain/standings/engine'),
    teams: await import('../../../../src/catalog/teams/teams'),
  };
}

let m: Awaited<ReturnType<typeof loadSport>>;

afterAll(() => {
  vi.unstubAllEnvs();
  vi.resetModules();
});

/** The projection of a table given by the sizes of its level groups, best first; every team after them is alone. */
function project(division: DivisionId, groups: readonly number[]): DivisionProjection {
  const standings = m.engine.computeStandings([]).filter((s) => s.division === division);
  const rows: ProjectionRow[] = [];
  for (let group = 0; rows.length < standings.length; group += 1) {
    const size = groups[group] ?? 1;
    const place = rows.length + 1;
    for (const s of standings.slice(rows.length, rows.length + size)) {
      const statuses = m.ladder.playoffOutcomes(division, place, size);
      rows.push({
        team: m.teams.getTeamById(s.teamId)!,
        standing: { ...s, hasReportedResults: true, computed: { ...s.computed, place } },
        status: statuses[0],
        statuses,
        label: '',
        shared: size > 1,
      });
    }
  }
  return m.view.buildDivisionProjection(division, m.names.divisionLabel(division), rows, m.view.ladderFactsFor(division));
}

describe('a play-in rung that covers several places: a tie inside it changes nobody’s game', () => {
  describe.each([
    ['basketball', 'sccal'],
    ['volleyball', 'sccal'],
    ['volleyball', 'psal-bay'],
    ['volleyball', 'psal-coastal'],
  ] as const)('%s %s', (sport, division) => {
    beforeAll(async () => {
      m = await loadSport(sport);
    });

    it('prints no note when every team has a place of its own', () => {
      expect(project(division, []).notes).toEqual([]);
    });

    it('leaves a tie inside the rung to the tied teams’ own note', () => {
      expect(project(division, division === 'psal-coastal' ? [2] : [1, 1, 2]).notes).toEqual([]);
    });
  });

  it.each([
    ['sccal', [1, 1, 1, 1, 1, 2], 5, 'SCCAL Article XLV §K.2.b settles it by a coin toss or a drawing.'],
    ['psal-coastal', [1, 2], 1, ''],
  ] as const)('says a tie across its last place is not settled (volleyball %s)', async (division, groups, above, unresolved) => {
    m = await loadSport('volleyball');
    const p = project(division, groups);
    const [one, other] = p.rows.slice(above).map((r) => r.team.name);
    expect(p.notes).toHaveLength(1);
    expect(p.notes[0]).toContain(`${one} and ${other} are level across the last place that plays in, so which of them plays in is not settled — ${unresolved}`);
  });
});

describe('a level last automatic place', () => {
  it('names the teams level on it, not teams level above it (soccer Mt. Hamilton: two at 1st, two at 3rd)', async () => {
    m = await loadSport('soccer');
    const p = project('mt-hamilton', [2, 2]);
    const [, , third, alsoThird] = p.rows.map((r) => r.team.name);
    expect(p.autoRows).toHaveLength(4);
    expect(p.notes).toEqual([
      `${third} and ${alsoThird} share the last of the top three places, and Mt. Hamilton has only three automatic berths — ` +
        'BVAL By-Laws §4.1d-h settle it with a playoff game or goal figures, then a coin flip, so this row order is not a ruling.',
    ]);
  });

  // The berth is first place's, not the league's: the SCCAL has a second, which its tournament decides.
  it.each([
    ['soccer', 'ocean', 'PAL Soccer Bylaws §9.1.4-9.1.5 settle it on CCS power points, then a coin flip'],
    ['basketball', 'sccal', 'the SCCAL’s Automatic Qualifiers policy settles it by a coin toss or a drawing'],
  ] as const)('is first place where only the champion qualifies (%s %s)', async (sport, division, unresolved) => {
    m = await loadSport(sport);
    const p = project(division, [2]);
    const [first, alsoFirst] = p.rows.map((r) => r.team.name);
    expect(p.notes).toEqual([
      `${first} and ${alsoFirst} share first place, and only one automatic berth goes with it — ${unresolved}, so this row order is not a ruling.`,
    ]);
  });
});
