/**
 * The notes under a projection table (src/site/features/playoffs/projection-view.ts) on the ladders only the other
 * sports have: a play-in rung that covers several places (a league tournament).
 * The rows are the registry's teams at places the test sets, with the statuses the league's own ladder gives them
 * (src/domain/standings/ladder.ts playoffOutcomes).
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

describe('a play-in rung that covers several places: every team on it plays, so nothing waits on a tie', () => {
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
});
