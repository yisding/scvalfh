/**
 * src/domain/players/row-profiles.ts pagesForRow: which of a person's recruiting pages her row shows, and what it
 * reports of the ones it leaves out. A page the roster no longer supports is roster drift
 * (src/domain/players/roster-drift.ts): the row loses that link and the build goes on, so one player leaving a MaxPreps
 * roster never holds back a refresh.
 */
import { describe, expect, it } from 'vitest';

import { classOf } from '../../../src/domain/players/class-years';
import { pagesForRow } from '../../../src/domain/players/row-profiles';
import type { PlayerProfile } from '../../../src/domain/players/player-profile';

const SEASON = '26-27';
const career = (id: string): PlayerProfile => ({ platform: 'maxpreps', url: `https://www.maxpreps.com/ca/town/school/athletes/ann-lee/?careerid=${id}`, classOf: null, note: null });
const hudl = (stated: number | null): PlayerProfile => ({ platform: 'hudl', url: 'https://www.hudl.com/profile/1', classOf: stated, note: null });

function pages(over: Partial<Parameters<typeof pagesForRow>[0]> = {}) {
  return pagesForRow({
    season: SEASON,
    teamSlug: 'alpha',
    level: 'varsity',
    row: { fullName: 'Ann Lee', grade: 11, conflicts: [] },
    playerId: 'p1',
    careers: ['c1'],
    accounts: [],
    ...over,
  });
}

describe('the recruiting pages a roster row shows', () => {
  it('shows a MaxPreps career page of a career MaxPreps lists on the row, and reports nothing', () => {
    const out = pages({ accounts: [career('c1'), hudl(classOf(SEASON, 11))] });
    expect(out.profiles.map((p) => p.platform)).toEqual(['maxpreps', 'hudl']);
    expect(out.drift).toEqual([]);
  });

  it('leaves out a career page MaxPreps no longer lists on the row and reports it as drift, keeping the other pages', () => {
    for (const careers of [['c2'], []]) {
      const out = pages({ careers, accounts: [career('c1'), hudl(null)] });
      expect(out.profiles.map((p) => p.platform)).toEqual(['hudl']);
      expect(out.drift).toEqual([
        { file: 'player-accounts', teamSlug: 'alpha', who: 'Ann Lee', key: 'p1', what: expect.stringContaining('c1') as string, leftOut: 'field' },
      ]);
    }
  });

  it('shows of a person\'s several career pages the one of the row\'s own career, the others her other careers\' and no drift', () => {
    const out = pages({ careers: ['c2'], accounts: [career('c1'), career('c2'), hudl(null)] });
    expect(out.profiles.map((p) => p.url)).toEqual([career('c2').url, hudl(null).url]);
    expect(out.drift).toEqual([]);
    // None of them the row's: each is drift, as a single page is.
    expect(pages({ careers: ['c3'], accounts: [career('c1'), career('c2')] }).drift).toHaveLength(2);
  });

  it('never shows a career page on a JV row, which is the rule and no drift', () => {
    const out = pages({ level: 'jv', accounts: [career('c1')] });
    expect(out.profiles).toEqual([]);
    expect(out.drift).toEqual([]);
  });

  it('leaves out a page stating a class year the row does not agree with, as drift', () => {
    const out = pages({ accounts: [hudl(classOf(SEASON, 9))] });
    expect(out.profiles).toEqual([]);
    expect(out.drift).toHaveLength(1);
    expect(out.drift[0].what).toMatch(/class of/);
  });

  it('takes any class year for a row without a grade', () => {
    const out = pages({ row: { fullName: 'Ann Lee', grade: null, conflicts: [] }, accounts: [hudl(2031)] });
    expect(out.profiles).toHaveLength(1);
    expect(out.drift).toEqual([]);
  });
});
