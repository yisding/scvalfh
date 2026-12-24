/**
 * careerOfAnotherSport (src/ingest/player-registry/player-index-build.ts): a MaxPreps career page that is the person's
 * in another sport, and not in this one, is left out of this sport's index, so it is no roster drift on her row here.
 * Gilroy's Hailey Moncada (2026-12-12) is the case: MaxPreps lists her field hockey row under one career and her soccer
 * row under another.
 */
import { describe, expect, it } from 'vitest';

import { careerOfAnotherSport } from '../../../src/ingest/player-registry/player-index-build';
import type { TeamRostersFile } from '../../../src/domain/players/team-rosters-schema';
import type { SportId } from '../../../src/catalog/sports/current';

/** The slice of a team-rosters file careerOfAnotherSport reads: each line's person and MaxPreps careers. */
const rosters = (lines: Array<{ playerId: string | null; careerIds?: string[]; level?: 'varsity' | 'jv' }>): TeamRostersFile =>
  ({
    teams: [
      {
        varsity: { players: lines.filter((l) => (l.level ?? 'varsity') === 'varsity').map((l) => ({ playerId: l.playerId, maxpreps: l.careerIds ? { careerIds: l.careerIds } : null })) },
        jv: { players: lines.filter((l) => l.level === 'jv').map((l) => ({ playerId: l.playerId, maxpreps: l.careerIds ? { careerIds: l.careerIds } : null })) },
      },
    ],
  }) as unknown as TeamRostersFile;

describe('careerOfAnotherSport', () => {
  const all = new Map<SportId, TeamRostersFile>([
    ['field-hockey', rosters([{ playerId: 'p1', careerIds: ['fh-career'] }, { playerId: 'p2', careerIds: ['shared'] }, { playerId: 'p3', careerIds: ['jv-career'], level: 'jv' }])],
    ['soccer', rosters([{ playerId: 'p1', careerIds: ['soccer-career'] }, { playerId: 'p2', careerIds: ['shared'] }, { playerId: 'p3' }])],
  ]);
  const inSoccer = careerOfAnotherSport(all, 'soccer');
  const inFieldHockey = careerOfAnotherSport(all, 'field-hockey');

  it("calls a career on her other sport's row, and on none of hers here, another sport's", () => {
    expect(inSoccer('p1', 'fh-career')).toBe(true);
    expect(inFieldHockey('p1', 'soccer-career')).toBe(true);
    expect(inSoccer('p3', 'jv-career')).toBe(true);
  });

  it("never a career on one of her rows here, even when another sport's row has it too", () => {
    expect(inSoccer('p1', 'soccer-career')).toBe(false);
    expect(inSoccer('p2', 'shared')).toBe(false);
    expect(inFieldHockey('p2', 'shared')).toBe(false);
  });

  it('never a career no row lists (a roster that dropped her, a link that was never hers: drift), nor another person\'s', () => {
    expect(inSoccer('p1', 'gone-career')).toBe(false);
    expect(inSoccer('p4', 'fh-career')).toBe(false);
  });
});
