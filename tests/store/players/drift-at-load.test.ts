/**
 * Roster drift is found while the rosters, the clubs and the commitments load, not when a page asks: loading the three
 * is all scripts/checks/roster-drift.ts does before it prints what they reported, and a refresh turns those lines into
 * its warnings. So a record the roster no longer supports must be in `getRosterDrift()` as soon as its module is
 * loaded, in the order the files load: the overlay's and the pages' with the rosters, then the clubs', then the
 * commitments'. The bad records are planted in a copy of the committed file, which SCVAL_TEAM_ROSTERS names.
 */
import { mkdtempSync, readFileSync, rmSync, writeFileSync } from 'node:fs';
import { tmpdir } from 'node:os';
import path from 'node:path';

import { afterEach, beforeEach, describe, expect, it, vi } from 'vitest';

import { classOf } from '../../../src/domain/players/class-years';
import type { ClubsFile } from '../../../src/domain/clubs/clubs-schema';
import type { PlayerIndexFile } from '../../../src/domain/players/player-index-schema';
import type { TeamRostersFile } from '../../../src/domain/players/team-rosters-schema';
import { REPO } from '../../support/helpers';

const committed = <T>(name: string): T => JSON.parse(readFileSync(path.join(REPO, 'data', 'field-hockey', name), 'utf8')) as T;

let dir: string;
beforeEach(() => {
  dir = mkdtempSync(path.join(tmpdir(), 'scvalfh-drift-'));
  vi.resetModules();
});
afterEach(() => {
  vi.unstubAllEnvs();
  vi.resetModules();
  rmSync(dir, { recursive: true, force: true });
});

/** The drift known once each module has loaded, in turn, with `file` as the build's rosters. */
async function driftAfterEach(file: TeamRostersFile) {
  const at = path.join(dir, 'team-rosters.json');
  writeFileSync(at, JSON.stringify(file));
  vi.stubEnv('SCVAL_TEAM_ROSTERS', at);
  const { getRosterDrift } = await import('../../../src/domain/players/roster-drift');
  await import('../../../src/store/players/rosters');
  const rosters = getRosterDrift().length;
  await import('../../../src/store/clubs/clubs');
  const clubs = getRosterDrift().length;
  await import('../../../src/store/players/commits');
  return { all: getRosterDrift(), rosters, clubs };
}

describe('a record the roster no longer supports', () => {
  it('is reported as the rosters load: what the overlay says of nobody, then a page whose class year is off the grade, then her club tie', async () => {
    const file = committed<TeamRostersFile>('team-rosters.json');
    const accounts = committed<PlayerIndexFile>('player-index.json').accounts;
    const { memberships } = committed<ClubsFile>('clubs.json');
    // A varsity player whose own page and whose club each state the class her grade means.
    const found = file.teams
      .flatMap((t) => t.varsity.players.map((row) => ({ slug: t.slug, row })))
      .find(({ row }) => {
        if (row.playerId === null || row.grade === null || row.conflicts.length > 0) return false;
        const stated = classOf(file.season, row.grade);
        return (
          (accounts[row.playerId] ?? []).some(([platform, , , year]) => platform !== 'maxpreps' && year === stated) &&
          memberships.some((m) => m.playerId === row.playerId && m.sources.some((s) => s.statedClassYear === stated && !s.classYearDiffers && !s.teamBirthYears))
        );
      });
    expect(found, 'a player with a page and a club tie that state her class').toBeDefined();
    const { slug, row } = found!;
    row.grade = row.grade! >= 11 ? row.grade! - 2 : row.grade! + 2;
    file.unplaced.push({ teamSlug: slug, name: 'First Last', key: 'planted-row', what: 'planted: no roster row answers to this record' });

    const { all, rosters, clubs } = await driftAfterEach(file);
    const overlay = all.findIndex((d) => d.file === 'rosters-enrichment' && d.key === 'planted-row');
    const page = all.findIndex((d) => d.file === 'player-accounts' && d.key === row.playerId);
    const tie = all.findIndex((d) => d.file === 'clubs' && d.key === row.playerId);
    expect(all[overlay]).toEqual({
      file: 'rosters-enrichment', teamSlug: slug, who: 'First Last', key: 'planted-row',
      what: 'planted: no roster row answers to this record', leftOut: 'record',
    });
    expect(all[page].what).toMatch(new RegExp(`profile says class of \\d{4}, the roster shows grade ${row.grade}$`));
    expect(all[tie].what).toMatch(new RegExp(`source says class of \\d{4}, the roster shows grade ${row.grade}$`));
    expect([overlay < page, page < rosters, rosters <= tie, tie < clubs]).toEqual([true, true, true, true]);
  });

  it('is not there when nothing is planted', async () => {
    const { all } = await driftAfterEach(committed<TeamRostersFile>('team-rosters.json'));
    expect(all.filter((d) => d.key === 'planted-row')).toEqual([]);
  });
});
