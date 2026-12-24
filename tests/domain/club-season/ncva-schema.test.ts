/**
 * src/domain/club-season/ncva-event-schema.ts, the NCVA event file's contract: each invariant a page relies on, on a file assembled from the
 * trimmed whole read of event 2136 (tests/fixtures/tm2sign/whole-read-2136-2026-12-12T0615Z.json) and then broken
 * one fact at a time. No network.
 */
import { beforeAll, describe, expect, it } from 'vitest';

import { NcvaEventFileSchema, formatNcvaEventFile, isScored, ncvaContentKey, pacificDay, setPointsLegible, type NcvaEventFile } from '../../../src/domain/club-season/ncva-event-schema';
import { loadAssembledFixture } from '../../support/ncva-fixture';

let assembled: NcvaEventFile;
beforeAll(async () => {
  assembled = (await loadAssembledFixture()).file;
});
const base = (): NcvaEventFile => structuredClone(assembled);

/** The messages of a file that should fail. */
function issues(f: NcvaEventFile): string[] {
  const parsed = NcvaEventFileSchema.safeParse(f);
  return parsed.success ? [] : parsed.error.issues.map((i) => i.message);
}

const scored = (f: NcvaEventFile) => f.matches.findIndex((m) => isScored(m) && m.points.length === 2);

describe('the NCVA event file schema', () => {
  it('holds the file assembled from the fixture', () => {
    expect(issues(base())).toEqual([]);
  });

  it('the written layout parses back to the same file, one match a line', () => {
    const f = base();
    const text = formatNcvaEventFile(f);
    expect(NcvaEventFileSchema.parse(JSON.parse(text))).toEqual(f);
    expect(text.split('\n').filter((l) => l.startsWith('    {"courtId"'))).toHaveLength(f.matches.length);
    expect(text).not.toContain('"split":false');
  });

  it('the content key ignores the read\'s time and nothing else', () => {
    const a = base();
    const b = { ...base(), fetchedAt: '2027-01-01T00:00:00Z' };
    expect(ncvaContentKey(a)).toBe(ncvaContentKey(b));
    b.matches[0] = { ...b.matches[0], start: '2026-01-10T17:00:00Z' };
    expect(ncvaContentKey(a)).not.toBe(ncvaContentKey(b));
  });

  it('every match\'s pool, court and seated teams exist', () => {
    let f = base();
    f.matches[0].poolId = 1;
    expect(issues(f)).toContain(`match ${f.matches[0].id}: no pool 1`);
    f = base();
    f.matches[0].courtId = 1;
    expect(issues(f).join()).toContain('no court 1');
    f = base();
    f.matches[0].one.team = 1;
    expect(issues(f).join()).toContain('no team row 1');
  });

  it('the chain above a match exists: a pool\'s group, a group\'s round, a round\'s age group, a court\'s site', () => {
    let f = base();
    f.pools[0].groupId = 1;
    expect(issues(f).join()).toContain('no group 1');
    f = base();
    f.groups[0].roundId = 1;
    expect(issues(f).join()).toContain('no round 1');
    f = base();
    f.rounds[0].ageGroupId = 1;
    expect(issues(f).join()).toContain('no age group 1');
    f = base();
    f.courts[0].siteId = 1;
    expect(issues(f).join()).toContain('no site 1');
  });

  it('ids are unique and every table is in order', () => {
    let f = base();
    f.matches[1].id = f.matches[0].id;
    expect(issues(f).join()).toContain('is listed twice');
    f = base();
    f.matches.reverse();
    expect(issues(f).join()).toContain('out of order');
    f = base();
    f.teams[1].rows.push({ ...f.teams[0].rows[0] });
    expect(issues(f).join()).toContain('is on two teams');
  });

  it('a team by code is its code in lower case; its rows share the code; a team by row has one row and the key\'s slug', () => {
    let f = base();
    const byCode = f.teams.findIndex((t) => !t.byRow);
    f.teams[byCode].slug = `${f.teams[byCode].slug}x`;
    expect(issues(f).join()).toContain('a team by code is');
    f = base();
    const byRow = f.teams.findIndex((t) => t.byRow && t.code === null);
    f.teams[byRow].rows.push({ ...f.teams[byCode].rows[0], id: 999999 });
    expect(issues(f).join()).toContain('a team by row has one row');
    f = base();
    // TuoCo's code is two teams by row: no team by code may hold it too.
    const tuoco = f.teams.find((t) => t.code === 'G14TUCVBNC' && t.byRow)!;
    f.teams[byCode] = { ...f.teams[byCode], code: 'G14TUCVBNC', slug: 'g14tucvbnc' };
    expect(issues(f).join()).toContain('G14TUCVBNC is on a team by code');
    expect(tuoco.slug).toBe('power-league-257024');
  });

  it('sets won agree with the set points, and a winner won more sets', () => {
    let f = base();
    let i = scored(f);
    f.matches[i].one.sets = 1;
    f.matches[i].two.sets = 1;
    expect(issues(f).join()).toContain('the points give');
    f = base();
    i = scored(f);
    f.matches[i].points[0] = [25, 25];
    expect(issues(f).join()).toContain('is level');
    f = base();
    i = scored(f);
    const m = f.matches[i];
    [m.winner, m.loser] = [m.loser, m.winner];
    expect(issues(f).join()).toContain('its winner won');
    f = base();
    i = scored(f);
    f.matches[i].winner = f.matches[i].workTeam;
    expect(issues(f).length).toBeGreaterThan(0);
  });

  it('a result has both seats\' sets won and its points; an unscored match has none', () => {
    const f = base();
    const i = scored(f);
    f.matches[i].points = [];
    expect(issues(f).join()).toContain('sets won without the sets\' points');
    const g = base();
    const u = g.matches.findIndex((m) => !isScored(m));
    expect(u).toBeGreaterThanOrEqual(0);
    g.matches[u].one.sets = 0;
    expect(issues(g).join()).toContain('without both seats\' sets won');
  });

  it('a flag off leaves no result in the file: a round\'s, then the event\'s', () => {
    let f = base();
    const i = scored(f);
    const pool = f.pools.find((p) => p.id === f.matches[i].poolId)!;
    const roundId = f.groups.find((g) => g.id === pool.groupId)!.roundId;
    f.rounds = f.rounds.map((r) => (r.id === roundId ? { ...r, resultsPublic: false } : r));
    expect(issues(f).join()).toContain('a result in a round whose results are not public');
    f = base();
    f.event.resultsPublic = false;
    const all = issues(f);
    expect(all.join()).toContain('a result in a round whose results are not public');
    expect(all.join()).toContain('has a round whose results are not public');
  });

  it('a standing\'s row is of its age group, its rounds of that age group and each group of its round', () => {
    let f = base();
    const other = f.ageGroups.find((a) => a.id !== f.standings[0].ageGroupId)!;
    f.standings[0].ageGroupId = other.id;
    expect(issues(f).join()).toMatch(/is not a team row of age group|out of order/);
    f = base();
    f.standings[0].rounds[0].groupId = f.groups.find((g) => g.roundId !== f.standings[0].rounds[0].roundId)!.id;
    expect(issues(f).join()).toContain(`no group ${f.standings[0].rounds[0].groupId} in round`);
  });

  it('a match is on one of the event\'s days (Pacific)', () => {
    const f = base();
    f.matches[0].start = '2026-01-09T20:00:00Z';
    expect(pacificDay('2026-01-11T07:30:00Z')).toBe('2026-01-10');
    expect(issues(f).join()).toContain('not one of the event\'s days');
  });

  it('`day` is never a key, and a season is two consecutive years', () => {
    const f = base();
    expect(issues({ ...f, key: 'day' }).join()).toContain('reserved');
    expect(issues({ ...f, season: '2025-27' }).join()).toContain('not two consecutive years');
  });

  it('a work team may be of an age group the file does not keep (2136: a 13s team works a 14s match)', () => {
    const f = base();
    const m = f.matches.find((x) => x.id === 908167)!;
    expect(m.workTeam).toBe(249271);
    // The archive keeps the 13s, so 249271 is a team of the file; without its row the file still holds.
    expect(f.teams.some((t) => t.rows.some((r) => r.id === 249271))).toBe(true);
    f.teams = f.teams.filter((t) => !t.rows.some((r) => r.id === 249271));
    expect(issues(f)).toEqual([]);
  });
});

/**
 * One breaking edit per invariant, each on a fresh copy of the assembled file, with the issue it must raise: removing
 * any check from the schema fails its row here.
 */
describe('each invariant, broken alone', () => {
  const team = (f: NcvaEventFile, pred: (t: NcvaEventFile['teams'][number]) => boolean) => f.teams.find(pred)!;
  const scoredMatch = (f: NcvaEventFile) => f.matches[scored(f)];
  const cases: Array<[string, (f: NcvaEventFile) => string]> = [
    ['a former slug that is a team\'s slug', (f) => {
      const [a, b] = f.teams;
      a.formerSlugs = [b.slug];
      return `${a.slug}: former slug ${b.slug} is a team's slug`;
    }],
    ['a former slug on two teams', (f) => {
      f.teams[0].formerSlugs = ['power-league-1'];
      f.teams[1].formerSlugs = ['power-league-1'];
      return 'a former slug is on two teams';
    }],
    ['a former slug twice on one team', (f) => {
      f.teams[0].formerSlugs = ['power-league-1', 'power-league-1'];
      return `${f.teams[0].slug}: former slug power-league-1 twice`;
    }],
    ['a team with no code that is not a team by row', (f) => {
      const t = team(f, (x) => x.code === null);
      t.byRow = false;
      return `${t.slug}: a team with no code is a team by row`;
    }],
    ['a code on two teams by code', (f) => {
      const [a, b] = f.teams.filter((x) => !x.byRow);
      b.code = a.code;
      return `${a.code} is on two teams by code`;
    }],
    ['a code on one team by row alone', (f) => {
      team(f, (x) => x.slug === 'power-league-257026').code = 'G14TUCVZNC';
      return 'G14TUCVBNC is on one team by row alone: a code on one team is a team by code';
    }],
    ['a team by row whose slug is not <key>-<row id>', (f) => {
      team(f, (x) => x.slug === 'power-league-257024').slug = 'power-league-257025';
      return 'power-league-257025: a team by row is power-league-257024';
    }],
    ['a site with no court', (f) => {
      f.sites.push({ id: 999999999, name: 'Nowhere' });
      return 'site 999999999 has no court';
    }],
    ['a court with no match', (f) => {
      f.courts.push({ id: 999999999, siteId: f.sites[0].id, name: 'Nowhere 1', abbreviation: 'CT 1' });
      return 'court 999999999 has no match';
    }],
    ['one team in both seats', (f) => {
      const m = scoredMatch(f);
      m.two.team = m.one.team;
      return `match ${m.id}: one team in both seats`;
    }],
    ['a winner without a loser', (f) => {
      const m = scoredMatch(f);
      m.loser = null;
      return `match ${m.id}: a winner without a loser, or the other way`;
    }],
    ['a split match with a winner', (f) => {
      const m = scoredMatch(f);
      m.split = true;
      return `match ${m.id}: a split match has no winner and level sets won`;
    }],
    ['a result with no winner, not split', (f) => {
      const m = scoredMatch(f);
      m.winner = null;
      m.loser = null;
      return `match ${m.id}: a result with no winner, and not split`;
    }],
    ['a team\'s name not its first row\'s', (f) => {
      const t = team(f, (x) => x.rows.length > 1);
      t.name = `${t.name} (renamed)`;
      return `${t.slug}: its name and club are not its first row's`;
    }],
    ['a team\'s club not its first row\'s', (f) => {
      const t = team(f, (x) => x.club !== null);
      t.club = `${t.club} Juniors`;
      return `${t.slug}: its name and club are not its first row's`;
    }],
    ['a standing listed twice', (f) => {
      f.standings.splice(1, 0, structuredClone(f.standings[0]));
      return `standing: row ${f.standings[0].team} twice`;
    }],
    ['a team\'s rows out of id order', (f) => {
      const t = team(f, (x) => x.code === 'G18MANGO1NC');
      t.rows.reverse();
      t.name = t.rows[0].name;
      return 'g18mango1nc: its rows are not in id order';
    }],
  ];

  it.each(cases)('%s', (_, breakIt) => {
    const f = base();
    const message = breakIt(f);
    expect(issues(f)).toContain(message);
  });
});

describe('input the field checks reject never throws in the file checks', () => {
  /** safeParse of a file that should fail: issues, never an exception. */
  const fails = (f: unknown) => {
    const parsed = NcvaEventFileSchema.safeParse(f);
    expect(parsed.success).toBe(false);
    return parsed.success ? [] : parsed.error.issues;
  };

  it('a team with no rows fails with its min-length issue', () => {
    for (const byRow of [false, true]) {
      const f = base();
      const i = f.teams.findIndex((t) => t.byRow === byRow);
      f.teams[i].rows = [];
      expect(fails(f).some((x) => x.path.join('.') === `teams.${i}.rows`)).toBe(true);
    }
  });

  it('a match whose start is not a real UTC time fails with its issue', () => {
    for (const start of ['2026-99-99T16:00:00Z', '2026-02-30T16:00:00Z', 'not a time']) {
      const f = base();
      f.matches[0].start = start;
      expect(fails(f).some((x) => x.path.join('.') === 'matches.0.start')).toBe(true);
    }
  });
});

describe('setPointsLegible', () => {
  it('is true unless a side is over 99 (a typing error at the source; the file keeps it)', () => {
    expect([[25, 22], [37, 35], [25, 0], [99, 97], [0, 0]].every((p) => setPointsLegible(p as [number, number]))).toBe(true);
    expect([[23, 252], [100, 98], [262, 24], [151, 13]].some((p) => setPointsLegible(p as [number, number]))).toBe(false);
  });
});
