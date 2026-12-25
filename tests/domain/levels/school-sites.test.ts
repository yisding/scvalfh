/**
 * src/domain/levels/school-sites/: every sport's transcribed JV and freshman results name schools of the build, days of
 * its season and scores its game can end with, and no two pages give one game two scores. What the merge does with a row
 * is tests/store/levels/jv.test.ts's.
 */
import { describe, expect, it, vi } from 'vitest';

import { SPORT_IDS } from '../../../src/catalog/sports/current';
import { isCalendarDate } from '../../../src/core/schema-primitives';

const TEAM_ID = /^[0-9a-f]{8}-[0-9a-f]{4}-[0-9a-f]{4}-[0-9a-f]{4}-[0-9a-f]{12}$/;

describe.each(SPORT_IDS)('the school pages of %s', (sport) => {
  it('name the build’s schools, and score each game once and as the sport is scored', async () => {
    vi.stubEnv('SCVAL_SPORT', sport);
    vi.resetModules();
    try {
      const { FRESHMAN_SCHOOL_SITES, JV_SCHOOL_SITES, schoolSiteResults } = await import('../../../src/domain/levels/jv-school-sites');
      const { getTeamById, getTeamBySlug } = await import('../../../src/catalog/teams/teams');
      const { SPORT } = await import('../../../src/catalog/sports/current');
      for (const sites of [JV_SCHOOL_SITES, FRESHMAN_SCHOOL_SITES]) {
        expect(schoolSiteResults(sites).disagree).toEqual([]);
        for (const site of sites) {
          expect(getTeamBySlug(site.school), site.school).toBeDefined();
          expect(site.url).toMatch(/^https:\/\//);
          expect(isCalendarDate(site.readOn)).toBe(true);
          for (const g of site.games) {
            const what = `${site.school} ${g.dateKey}`;
            expect(isCalendarDate(g.dateKey) && g.dateKey <= site.readOn, what).toBe(true);
            if (g.time !== null) expect(g.time, what).toMatch(/^([01]\d|2[0-3]):[0-5]\d$/);
            if (typeof g.opponent === 'string') expect(getTeamBySlug(g.opponent), what).toBeDefined();
            // A school of the registry is named by its slug.
            else expect(TEAM_ID.test(g.opponent.teamId) && getTeamById(g.opponent.teamId) === undefined, what).toBe(true);
            if (g.score === null) continue;
            expect(g.score.every((n) => Number.isInteger(n) && n >= 0), what).toBe(true);
            if (!SPORT.scoring.allowsTies) expect(g.score[0], what).not.toBe(g.score[1]);
            // A JV match is best of three.
            if (sport === 'volleyball') expect([Math.max(...g.score), Math.min(...g.score) < 2], what).toEqual([2, true]);
          }
        }
      }
    } finally {
      vi.unstubAllEnvs();
      vi.resetModules();
    }
  });
});
