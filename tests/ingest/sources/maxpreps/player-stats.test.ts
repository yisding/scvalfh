/**
 * src/ingest/sources/maxpreps/player-stats.ts — the team-season-player-stats rollup, over the 15
 * captures in tests/fixtures/maxpreps/stats-<slug>.json (2026-10-02; SCVAL's teams, the first
 * league captured — the adapter reads every league's teams the same way).
 *
 * The adapter's promises: a team with no stats is null (not an error), a stat the team does not
 * track is null while a tracked 0 stays 0, every row joins to the roster on the career id, and
 * anything it cannot read with certainty throws.
 */

import { readFileSync } from 'node:fs';
import path from 'node:path';

import { describe, expect, it, vi } from 'vitest';

import { RostersSchema } from '../../../../src/domain/players/roster-capture-schema';
import { recaseName } from '../../../../src/domain/names/recase-name';
import { MaxPrepsClient, playerStatsUrl, teamStatsPageUrl } from '../../../../src/ingest/sources/maxpreps/requests';
import { NEXT_DATA_RE } from '../../../../src/ingest/sources/maxpreps/bootstrap';
import {
  fetchPlayerStats,
  parsePlayerStats,
  pendingPlayerStats,
} from '../../../../src/ingest/sources/maxpreps/player-stats';
import type { PlayerStatsPage } from '../../../../src/ingest/sources/maxpreps/player-stats';
import { isSharedFormLine, joinToRoster, type RosterJoinPlayer } from '../../../../src/ingest/sources/maxpreps/player-stats-roster';
import { reconcileTotals } from '../../../../src/ingest/sources/maxpreps/player-stats-records';
import {
  FIELD_STAT_KEYS,
  PlayerStatsFileSchema,
  countPlayerStats,
} from '../../../../src/domain/players/player-stats-schema';
import type { FieldStatKey, GoalieStatKey } from '../../../../src/domain/players/player-stats-schema';
import { SPORT_SEASON_ID } from '../../../../src/catalog/sports/current-season';
import { TEAMS as REGISTRY, teamsInLeague } from '../../../../src/catalog/teams/teams';
import { FIXTURE_DIR } from '../../../support/helpers';

/** The 15 captures are SCVAL's: the first league captured. */
const TEAMS = teamsInLeague('scval');

const raw = (slug: string): unknown =>
  JSON.parse(readFileSync(path.join(FIXTURE_DIR, `stats-${slug}.json`), 'utf8')) as unknown;
/** The rosters as captured with the stats pages (2026-10): frozen, so a later respelling on MaxPreps cannot move a join. */
const CAPTURE = RostersSchema.parse(
  JSON.parse(readFileSync(path.join(FIXTURE_DIR, 'rosters-from-captures.json'), 'utf8')) as unknown,
);
const rosterOf = (slug: string) => CAPTURE.teams.find((t) => t.slug === slug)!;
const parse = (slug: string) =>
  parsePlayerStats(raw(slug), { expectedTeamId: rosterOf(slug).maxprepsTeamId! });

/** A deep copy of a fixture's `data`, for building drift cases. */
function mutable(slug: string) {
  return structuredClone(raw(slug)) as {
    data: {
      teamId: string;
      sportSeasonId: string;
      groups: Array<{
        name: string;
        subgroups: Array<{
          name: string;
          stats: {
            columns: Array<{ name: string; overallValue: string | null }>;
            rows: Array<{ columns: Array<{ value: string | null; href?: string | null }> }>;
          };
        }>;
      }>;
    };
  };
}

describe('parsePlayerStats over the captures', () => {
  const NONE = ['cupertino', 'los-altos', 'los-gatos', 'lynbrook', 'saratoga'];

  it('reads ten teams and returns null for the five MaxPreps has no stats for', () => {
    for (const team of TEAMS) {
      const page = parse(team.slug);
      if (NONE.includes(team.slug)) expect(page, team.slug).toBeNull();
      else expect(page?.players.length, team.slug).toBeGreaterThan(0);
    }
  });

  it('agrees with the roster pages: the no-stats teams are exactly those with no hasStats athlete', () => {
    for (const team of TEAMS) {
      const html = readFileSync(path.join(FIXTURE_DIR, `roster-${team.slug}.html`), 'utf8');
      const rows = (
        JSON.parse(NEXT_DATA_RE.exec(html)![1]) as { props: { pageProps: { athleteData: unknown[][] } } }
      ).props.pageProps.athleteData;
      // athleteData index 15 is hasStats, 17 isDeleted (src/ingest/sources/maxpreps/roster-columns.ts ROSTER_KEYS).
      const flagged = rows.some((r) => r[15] === true && r[17] !== true);
      expect(parse(team.slug) !== null, team.slug).toBe(flagged);
    }
  });

  it('keeps a stat only where the team tracks it: untracked is null, a tracked 0 is 0', () => {
    for (const team of TEAMS) {
      const page = parse(team.slug);
      if (!page) continue;
      for (const p of page.players) {
        for (const [k, v] of Object.entries(p.field ?? {})) {
          if (!page.tracked.field.includes(k as never)) expect(v, `${team.slug} ${p.shortName} ${k}`).toBeNull();
        }
        for (const [k, v] of Object.entries(p.goalkeeping ?? {})) {
          if (!page.tracked.goalkeeping.includes(k as never)) expect(v, `${team.slug} ${p.shortName} ${k}`).toBeNull();
        }
      }
    }
    // Homestead's coach enters goals but no assists: the column is not tracked, so null, not 0.
    const homestead = parse('homestead')!;
    expect(homestead.tracked.field).not.toContain('assists');
    expect(homestead.players.every((p) => p.field?.assists === null)).toBe(true);
    // Valley Christian tracks goals; a defender with none has a real 0.
    const traas = parse('valley-christian')!.players.find((p) => p.shortName === 'E. Traas')!;
    expect(traas.field).toMatchObject({ goals: 0, assists: 3, points: 3, gamesPlayed: 6 });
  });

  it('merges the overflow subgroup and the goalkeeping table into one line per player', () => {
    const sf = parse('saint-francis')!;
    const keys = sf.players.map((p) => p.careerId);
    expect(new Set(keys).size).toBe(keys.length);
    const goalies = sf.players.filter((p) => p.goalkeeping !== null);
    expect(goalies.map((g) => g.shortName).sort()).toEqual(['N. Kalina', 'N. Lagenfeld']);
    expect(goalies.find((g) => g.shortName === 'N. Kalina')!.goalkeeping!.saves).toBe(9);
  });

  it('warns about nothing but what is known: no unknown column or group, no new warning of any kind', () => {
    // The only warnings the 15 captures raise: a goalie games total with no goalie holding any
    // (reconcileTotals). A new column or group MaxPreps adds, or any other new warning, fails here.
    const KNOWN: Record<string, string[]> = {
      fremont: ['goalkeeping gamesPlayed: team total is 14 but no player has any; not shown rather than as zeros'],
      homestead: ['goalkeeping gamesPlayed: team total is 10 but no player has any; not shown rather than as zeros'],
      presentation: ['goalkeeping gamesPlayed: team total is 3 but no player has any; not shown rather than as zeros'],
    };
    for (const team of TEAMS) {
      const page = parse(team.slug);
      if (!page) continue;
      expect(page.warnings, team.slug).toEqual(KNOWN[team.slug] ?? []);
    }
    expect(Object.keys(KNOWN).every((slug) => TEAMS.some((t) => t.slug === slug))).toBe(true);
  });

  it('would say so if MaxPreps added a column or a group', () => {
    const drift = mutable('palo-alto');
    const sub = drift.data.groups[0].subgroups[0];
    sub.stats.columns.push({ name: 'Interceptions', overallValue: '3' });
    for (const row of sub.stats.rows) row.columns.push({ value: '0' });
    drift.data.groups.push({ name: 'Defense Stats', subgroups: [] });
    const page = parsePlayerStats(drift, { expectedTeamId: rosterOf('palo-alto').maxprepsTeamId! })!;
    expect(page.warnings).toEqual(
      expect.arrayContaining([
        expect.stringMatching(/ignored unknown column Interceptions$/),
        'ignored stats group "Defense Stats"',
      ]),
    );
  });

  it('points are 2 per goal + 1 per assist on every team, so no points warning fires', () => {
    for (const team of TEAMS) {
      const page = parse(team.slug);
      if (!page) continue;
      expect(page.warnings.filter((w) => /points/.test(w)), team.slug).toEqual([]);
      for (const p of page.players) {
        const f = p.field;
        if (f?.points != null && f.goals != null) {
          expect(f.points, `${team.slug} ${p.shortName}`).toBe(2 * f.goals + (f.assists ?? 0));
        }
      }
    }
  });

  it('joins every row to the roster on the career id', () => {
    for (const team of TEAMS) {
      const page = parse(team.slug);
      if (!page) continue;
      const { lines, warnings } = joinToRoster(page, rosterOf(team.slug).players);
      expect(warnings, team.slug).toEqual([]);
      for (const l of lines) {
        expect(l.onRoster, `${team.slug} ${l.shortName}`).toBe(true);
        const last = l.shortName.split(' ').slice(1).join(' ');
        expect(l.fullName, `${team.slug} ${l.shortName}`).toContain(last);
      }
    }
  });
});

describe("joinToRoster: MaxPreps' \"Player #N\" stand-in", () => {
  it('keeps the line under the sheet\'s own name, off the roster, and says it names nobody', () => {
    const line = (careerId: string, shortName: string, jersey: string) =>
      ({ careerId, careerUrl: null, shortName, jersey, field: null, goalkeeping: null }) as unknown as PlayerStatsPage['players'][number];
    const page = { players: [line('c1', 'A. Lee', '3'), line('c4', 'Player #4', '4')] } as unknown as PlayerStatsPage;
    const { lines, warnings } = joinToRoster(page, [{ careerId: 'c1', athleteId: 'a1', fullName: 'Ava Lee', jersey: '3' }]);
    expect(lines.map((l) => [l.fullName, l.onRoster, l.athleteId])).toEqual([
      ['Ava Lee', true, 'a1'],
      ['Player #4', false, null],
    ]);
    expect(warnings).toEqual(["Player #4 has stats but names nobody (MaxPreps' placeholder for a number not on the roster)"]);
  });
});

describe('joinToRoster: a career id MaxPreps gives several of the team’s rows', () => {
  const row = (fullName: string, jersey: string | null, careerId = 'c1'): RosterJoinPlayer => ({ careerId, athleteId: `a-${fullName}-${jersey}`, fullName, jersey });
  const sheet = (shortName: string, jersey: string | null, careerUrl: string | null = null) =>
    ({ careerId: 'c1', careerUrl, shortName, jersey, field: null, goalkeeping: null }) as unknown as PlayerStatsPage['players'][number];
  const joined = (line: ReturnType<typeof sheet>, roster: RosterJoinPlayer[]) => {
    const { lines, warnings } = joinToRoster({ players: [line] } as unknown as PlayerStatsPage, roster);
    return [lines[0].fullName, lines[0].athleteId, warnings.length];
  };
  const [lee, ortiz] = [row('Ava Lee', '3'), row('Bea Ortiz', '9')];

  it('is the row whose name the sheet shortens or links, whatever the order of the roster', () => {
    for (const roster of [[lee, ortiz], [ortiz, lee]]) {
      expect(joined(sheet('A. Lee', '3'), roster)).toEqual(['Ava Lee', lee.athleteId, 0]);
      expect(joined(sheet('B. Ortiz', '3'), roster)).toEqual(['Bea Ortiz', ortiz.athleteId, 0]);
      expect(joined(sheet('Ortiz', null, 'https://example.org/athletes/bea-ortiz/?careerid=c1'), roster)).toEqual(['Bea Ortiz', ortiz.athleteId, 0]);
    }
  });

  it('else the row on the sheet’s number, else none', () => {
    expect(joined(sheet('C. Park', '9'), [lee, ortiz])).toEqual(['Bea Ortiz', ortiz.athleteId, 0]);
    expect(joined(sheet('C. Park', '4'), [lee, ortiz])).toEqual(['C. Park', null, 1]);
    expect(joined(sheet('C. Park', null), [row('Ava Lee', null), row('Bea Ortiz', null)])).toEqual(['C. Park', null, 1]);
  });

  it('the last of the rows that fit, and of rows that all spell one name', () => {
    expect(joined(sheet('A. Lee', '3'), [lee, ortiz, row('Ava Lee', '30')])).toEqual(['Ava Lee', 'a-Ava Lee-30', 0]);
    expect(joined(sheet('Whoever', '8'), [lee, row('Ava Lee', '30')])).toEqual(['Ava Lee', 'a-Ava Lee-30', 0]);
  });

  it('is nobody under MaxPreps’ form text, the number of one of the players notwithstanding', () => {
    for (const form of ['P. Name', "P. Name B's", 'Player Name']) {
      expect(joined(sheet(form, '9'), [lee, ortiz])).toEqual([form, null, 1]);
      expect(isSharedFormLine(sheet(form, '9'), [lee, ortiz])).toBe(true);
    }
    // A career id of one player is that player's, whatever the sheet writes.
    expect(joined(sheet('P. Name', '9'), [lee, row('Bea Ortiz', '9', 'c2')])).toEqual(['Ava Lee', lee.athleteId, 0]);
    expect(isSharedFormLine(sheet('P. Name', '9'), [lee, row('Bea Ortiz', '9', 'c2')])).toBe(false);
    expect(isSharedFormLine(sheet('A. Lee', '3'), [lee, ortiz])).toBe(false);
  });
});

describe('reconcileTotals: the tracked stats hold up against the rows', () => {
  const zeros = (keys: string[]) => Object.fromEntries(keys.map((k) => [k, 0]));
  const page = (rows: Array<Record<string, number>>, total: Record<string, number>) => ({
    tracked: { field: Object.keys(total) as FieldStatKey[], goalkeeping: [] as GoalieStatKey[] },
    totals: { field: total as Partial<Record<FieldStatKey, number>>, goalkeeping: {} },
    players: rows.map((r) => ({ field: { ...zeros([...FIELD_STAT_KEYS]), ...r } as Record<string, number | null>, goalkeeping: null })),
    warnings: [] as string[],
  });

  it('drops a stat whose team total no player holds (Hollister minutes), with a warning', () => {
    const r = reconcileTotals(page([{ goals: 2, minutes: 0 }, { goals: 1, minutes: 0 }], { goals: 3, minutes: 60 }));
    expect(r.tracked.field).toEqual(['goals']);
    expect(r.totals.field).toEqual({ goals: 3 });
    expect(r.players.map((p) => p.field!.minutes)).toEqual([null, null]);
    expect(r.players.map((p) => p.field!.goals)).toEqual([2, 1]);
    expect(r.warnings).toEqual([expect.stringMatching(/minutes: team total is 60 but no player has any/)]);
  });

  it('keeps a stat any one player holds, and a real 0 beside it', () => {
    const r = reconcileTotals(page([{ goals: 2 }, { goals: 0 }], { goals: 2 }));
    expect(r.tracked.field).toEqual(['goals']);
    expect(r.players.map((p) => p.field!.goals)).toEqual([2, 0]);
    expect(r.warnings).toEqual([]);
  });

  it('flags rows that add up to more than the team total, and keeps both as published', () => {
    const r = reconcileTotals(page([{ goals: 6 }, { goals: 4 }], { goals: 7 }));
    expect(r.players.map((p) => p.field!.goals)).toEqual([6, 4]);
    expect(r.totals.field.goals).toBe(7);
    expect(r.warnings).toEqual([expect.stringMatching(/goals: players add up to 10, above MaxPreps' team total of 7/)]);
  });

  it('does not compare games or minutes, which do not add across players, and flags nothing for fewer', () => {
    const r = reconcileTotals(page([{ gamesPlayed: 9, minutes: 40, goals: 1 }, { gamesPlayed: 8, minutes: 50, goals: 1 }], { gamesPlayed: 10, minutes: 60, goals: 5 }));
    expect(r.warnings).toEqual([]);
    expect(r.tracked.field).toEqual(['gamesPlayed', 'minutes', 'goals']);
  });

  it('leaves the input untouched', () => {
    const input = page([{ minutes: 0 }], { minutes: 60 });
    const before = structuredClone(input);
    reconcileTotals(input);
    expect(input).toEqual(before);
  });

  it('is what the parser applies: Fremont\'s goalie games total has no player behind it', () => {
    const fremont = parse('fremont')!;
    expect(fremont.tracked.goalkeeping).not.toContain('gamesPlayed');
    expect(fremont.players.every((p) => p.goalkeeping === null || p.goalkeeping.gamesPlayed === null)).toBe(true);
  });
});

describe('a column MaxPreps gives no total for', () => {
  const teamId = rosterOf('palo-alto').maxprepsTeamId!;
  /** Palo Alto's sheet with `total` above the named columns, in every table that has them. */
  const withTotal = (total: string | null, names: readonly string[]) => {
    const body = mutable('palo-alto');
    for (const sub of body.data.groups.flatMap((g) => g.subgroups)) for (const c of sub.stats.columns) if (names.includes(c.name)) c.overallValue = total;
    return body;
  };
  const read = (body: unknown) => parsePlayerStats(body, { expectedTeamId: teamId })!;
  const stated = parse('palo-alto')!;
  const all = [...new Set(mutable('palo-alto').data.groups.flatMap((g) => g.subgroups.flatMap((s) => s.stats.columns.map((c) => c.name))))];

  it.each([null, '', '0'])('reads the same lines and the same tracked stats with every total %j', (total) => {
    const page = read(withTotal(total, all));
    expect(page.players).toEqual(stated.players);
    expect(page.tracked).toEqual(stated.tracked);
  });

  it('takes the players’ sum for the total, and for games played the most any one has', () => {
    const page = read(withTotal(null, ['Goals', 'GamesPlayed']));
    expect(page.totals.field.goals).toBe(stated.players.reduce((n, p) => n + (p.field?.goals ?? 0), 0));
    expect(page.totals.field.gamesPlayed).toBe(Math.max(...stated.players.map((p) => p.field?.gamesPlayed ?? 0)));
  });

  it('keeps the total one table states where another leaves it blank', () => {
    const body = mutable('palo-alto');
    const [first, second] = body.data.groups[0].subgroups;
    for (const [sub, total] of [[first, null], [second, '99']] as const) sub.stats.columns.find((c) => c.name === 'Goals')!.overallValue = total;
    expect(read(body).totals.field.goals).toBe(99);
  });

  it('leaves a column of zeros untracked', () => {
    const body = withTotal(null, ['Goals', 'Points', 'Assists']);
    for (const sub of body.data.groups[0].subgroups) {
      const at = sub.stats.columns.findIndex((c) => c.name === 'Assists');
      if (at >= 0) for (const row of sub.stats.rows) row.columns[at].value = '0';
    }
    const page = read(body);
    expect(page.tracked.field).not.toContain('assists');
    expect(page.totals.field).not.toHaveProperty('assists');
    expect(page.players.every((p) => p.field === null || p.field.assists === null)).toBe(true);
  });
});

describe('joinToRoster', () => {
  it('publishes a player the roster lacks under the stats sheet name, with a warning', () => {
    const page = parse('fremont')!;
    const roster = rosterOf('fremont').players.slice(1);
    const { lines, warnings } = joinToRoster(page, roster);
    const missing = lines.filter((l) => !l.onRoster);
    expect(missing.length).toBe(warnings.length);
    for (const l of missing) {
      expect(l.fullName).toBe(l.shortName);
      expect(l.athleteId).toBeNull();
    }
  });
});

describe('parsePlayerStats: loud on drift', () => {
  const teamId = rosterOf('palo-alto').maxprepsTeamId!;
  const run = (body: unknown) => () => parsePlayerStats(body, { expectedTeamId: teamId });

  it('throws on a different season or team', () => {
    const season = mutable('palo-alto');
    season.data.sportSeasonId = 'another-season';
    expect(run(season)).toThrow(/sportSeasonId/);
    expect(() => parsePlayerStats(raw('palo-alto'), { expectedTeamId: 'someone-else' })).toThrow(/teamId/);
  });

  it('throws when the Name column is gone or a row is the wrong width', () => {
    const noName = mutable('palo-alto');
    noName.data.groups[0].subgroups[0].stats.columns[1].name = 'Player';
    expect(run(noName)).toThrow(/no Name column/);
    const short = mutable('palo-alto');
    short.data.groups[0].subgroups[0].stats.rows[0].columns.pop();
    expect(run(short)).toThrow(/cells for/);
  });

  it('throws on a count that is not a whole number, and on two tables disagreeing', () => {
    const cols = mutable('palo-alto').data.groups[0].subgroups[0].stats.columns.map((c) => c.name);
    const goalsAt = cols.indexOf('Goals');
    const bad = mutable('palo-alto');
    bad.data.groups[0].subgroups[0].stats.rows[0].columns[goalsAt].value = 'n/a';
    expect(run(bad)).toThrow(/not a count/);
    const half = mutable('palo-alto');
    half.data.groups[0].subgroups[0].stats.rows[0].columns[goalsAt].value = '1.5';
    expect(run(half)).toThrow(/whole count/);
    // Goals also appears in the overflow subgroup: change it there only.
    const split = mutable('palo-alto');
    const sub2 = split.data.groups[0].subgroups[1];
    const g2 = sub2.stats.columns.findIndex((c) => c.name === 'Goals');
    const row = sub2.stats.rows.find((r) => Number(r.columns[g2].value) > 0)!;
    row.columns[g2].value = String(Number(row.columns[g2].value) + 1);
    expect(run(split)).toThrow(/in another table/);
  });

  it("leaves out a player's line that holds a negative count, whole, and still publishes the team", () => {
    // Saratoga, 2026-11-13: a field player's goaltending line read -2 saves. The line goes, with a warning,
    // from every table of its kind; the player's other line and every other player stay.
    const cols = mutable('palo-alto').data.groups[0].subgroups[0].stats.columns.map((c) => c.name);
    const goalsAt = cols.indexOf('Goals');
    const neg = mutable('palo-alto');
    const row = neg.data.groups[0].subgroups[0].stats.rows[0];
    const name = row.columns[cols.indexOf('Name')].value!;
    row.columns[goalsAt].value = '-2';
    const page = parsePlayerStats(neg, { expectedTeamId: teamId })!;
    const clean = parse('palo-alto')!;
    expect(page.warnings.some((w) => w.includes(`goals is "-2", not a count; this player's field line is left out`))).toBe(true);
    // The overflow table's row for the same player is dropped too: no partial field line survives.
    const who = clean.players.find((p) => p.shortName === recaseName(name) && p.field !== null)!;
    const after = page.players.find((p) => p.careerId === who.careerId);
    expect(after?.field ?? null).toBeNull();
    expect(page.players.filter((p) => p.field !== null)).toHaveLength(clean.players.filter((p) => p.field !== null).length - 1);
  });

  it("reads a jersey cell with no letter or digit as no number, as the roster parser does (Mills JV basketball: \"-!\", \".\", \"#\")", () => {
    const body = mutable('palo-alto');
    const first = body.data.groups[0].subgroups[0];
    const cols = first.stats.columns.map((c) => c.name);
    const href = first.stats.rows[0].columns[cols.indexOf('Name')].href;
    const set = (value: string) => {
      for (const g of body.data.groups) {
        for (const sub of g.subgroups) {
          const names = sub.stats.columns.map((c) => c.name);
          const at = names.indexOf('Jersey');
          for (const row of sub.stats.rows) if (at >= 0 && row.columns[names.indexOf('Name')].href === href) row.columns[at].value = value;
        }
      }
    };
    const who = () => parsePlayerStats(body, { expectedTeamId: teamId })!.players.find((p) => p.careerUrl === href)!;
    for (const junk of ['-!', '.', '-', '#', 'N/A']) {
      set(junk);
      expect(who().jersey, junk).toBeNull();
    }
    for (const real of ['0', '01']) {
      set(real);
      expect(who().jersey).toBe(real);
    }
  });

  it('keeps two career-less players of one short name apart when their placeholder jerseys differ', () => {
    // The key of a row with no career link is the name and the jersey cell as printed: "-" and "." are two players,
    // though both read as no number.
    const body = mutable('palo-alto');
    const sub = body.data.groups[0].subgroups[0];
    const cols = sub.stats.columns.map((c) => c.name);
    const [nameAt, jerseyAt] = [cols.indexOf('Name'), cols.indexOf('Jersey')];
    const [a, b] = sub.stats.rows;
    for (const [row, jersey] of [[a, '-'], [b, '.']] as const) {
      row.columns[nameAt] = { value: 'Twin Player', href: null };
      row.columns[jerseyAt].value = jersey;
    }
    const twins = parsePlayerStats(body, { expectedTeamId: teamId })!.players.filter((p) => p.careerId === null && p.shortName === 'Twin Player');
    expect(twins).toHaveLength(2);
    expect(twins.map((p) => p.jersey)).toEqual([null, null]);
  });

  it('still throws on a negative team total: that is drift, not one entry', () => {
    const cols = mutable('palo-alto').data.groups[0].subgroups[0].stats.columns;
    const neg = mutable('palo-alto');
    neg.data.groups[0].subgroups[0].stats.columns[cols.findIndex((c) => c.name === 'Goals')].overallValue = '-1';
    expect(run(neg)).toThrow(/not a count/);
  });

  it('still throws when a row with no career link disagrees with a row of the same name and jersey', () => {
    // Without a career id the name and jersey could be two players, so their rows are never merged.
    const twin = mutable('palo-alto');
    const sub = twin.data.groups[0].subgroups[0];
    const gpAt = sub.stats.columns.findIndex((c) => c.name === 'GamesPlayed');
    const nameAt = sub.stats.columns.findIndex((c) => c.name === 'Name');
    sub.stats.rows[0].columns[nameAt].href = null;
    const copy = structuredClone(sub.stats.rows[0]);
    copy.columns[gpAt].value = String(Number(copy.columns[gpAt].value) + 3);
    sub.stats.rows.push(copy);
    expect(run(twin)).toThrow(/in another table/);
  });

  it('treats only the 400 "no data" envelope as no stats', () => {
    expect(parsePlayerStats(raw('cupertino'))).toBeNull();
    expect(() => parsePlayerStats({ status: 500, data: null })).toThrow(/no data and status 500/);
    expect(() => parsePlayerStats({ status: 200, data: { teamId: 1 } })).toThrow(/schema drift/);
    // A 400 for any other reason (a stale season id, a bad team id) is a failure, not "no stats".
    expect(() =>
      parsePlayerStats({ status: 400, message: 'Invalid sportSeasonId.', data: null, errors: ['Invalid sportSeasonId.'] }),
    ).toThrow(/no data and status 400: Invalid sportSeasonId/);
    expect(() => parsePlayerStats({ status: 400, data: null })).toThrow(/no data and status 400/);
    // The message may come only in errors[].
    expect(parsePlayerStats({ status: 400, data: null, errors: ['No data was found for this request.'] })).toBeNull();
  });
});

describe('fetchPlayerStats', () => {
  const noSleep = async () => {};
  const teamId = rosterOf('saint-francis').maxprepsTeamId!;

  it('hits the rollup URL and parses it', async () => {
    const fetchImpl = vi.fn(async () => new Response(JSON.stringify(raw('saint-francis')), { status: 200 }));
    const client = new MaxPrepsClient({ fetchImpl: fetchImpl as unknown as typeof fetch, sleep: noSleep, spacingMs: 0 });
    const page = await fetchPlayerStats(client, teamId);
    expect(fetchImpl).toHaveBeenCalledWith(playerStatsUrl(teamId), expect.anything());
    expect(playerStatsUrl(teamId)).toBe(
      `https://production.api.maxpreps.com/gatewayweb/react/team-season-player-stats/rollup/v1?teamId=${teamId}&sportSeasonId=${SPORT_SEASON_ID}`,
    );
    expect(page?.players.length).toBeGreaterThan(0);
  });

  it('returns null on the 400 MaxPreps sends for a team with no stats, without retrying', async () => {
    const fetchImpl = vi.fn(async () => new Response(JSON.stringify(raw('cupertino')), { status: 400 }));
    const client = new MaxPrepsClient({ fetchImpl: fetchImpl as unknown as typeof fetch, sleep: noSleep, spacingMs: 0 });
    expect(await fetchPlayerStats(client, teamId)).toBeNull();
    expect(fetchImpl).toHaveBeenCalledTimes(1);
  });

  it('hands the raw body to onRaw (what --capture saves), 400 envelope included', async () => {
    for (const [slug, status] of [['saint-francis', 200], ['cupertino', 400]] as const) {
      const body = JSON.stringify(raw(slug));
      const fetchImpl = vi.fn(async () => new Response(body, { status }));
      const client = new MaxPrepsClient({ fetchImpl: fetchImpl as unknown as typeof fetch, sleep: noSleep, spacingMs: 0 });
      const seen: string[] = [];
      await fetchPlayerStats(client, teamId, (r) => seen.push(r));
      // The saved capture is the body as received, so it parses exactly as the response did.
      expect(seen, slug).toEqual([body]);
    }
  });

  it('hands over a drifted or non-JSON body BEFORE validating it, so --capture saves what failed', async () => {
    const drifted = JSON.stringify({ status: 200, data: { teamId: 1 } });
    for (const [body, error] of [[drifted, /schema drift/], ['<html>maintenance</html>', /invalid JSON/]] as const) {
      const fetchImpl = vi.fn(async () => new Response(body, { status: 200 }));
      const client = new MaxPrepsClient({ fetchImpl: fetchImpl as unknown as typeof fetch, sleep: noSleep, spacingMs: 0 });
      const seen: string[] = [];
      await expect(fetchPlayerStats(client, teamId, (r) => seen.push(r)), body).rejects.toThrow(error);
      expect(seen, body).toEqual([body]);
    }
    // ...and a 400 that is not the "no data" envelope, before it fails.
    const other = JSON.stringify({ status: 400, message: 'Invalid teamId.', data: null });
    const fetchImpl = vi.fn(async () => new Response(other, { status: 400 }));
    const client = new MaxPrepsClient({ fetchImpl: fetchImpl as unknown as typeof fetch, sleep: noSleep, spacingMs: 0 });
    const seen: string[] = [];
    await expect(fetchPlayerStats(client, teamId, (r) => seen.push(r))).rejects.toThrow(/Invalid teamId/);
    expect(seen).toEqual([other]);
  });

  it('fails on any other 400, so the fetch script carries the previous rows forward', async () => {
    const other = JSON.stringify({ status: 400, message: 'Invalid teamId.', data: null, errors: ['Invalid teamId.'] });
    for (const body of [other, '', '<html>Bad Request</html>']) {
      const fetchImpl = vi.fn(async () => new Response(body, { status: 400 }));
      const client = new MaxPrepsClient({ fetchImpl: fetchImpl as unknown as typeof fetch, sleep: noSleep, spacingMs: 0 });
      await expect(fetchPlayerStats(client, teamId), JSON.stringify(body)).rejects.toThrow(/400/);
      expect(fetchImpl).toHaveBeenCalledTimes(1);
    }
  });

  it('still fails on a server error', async () => {
    const fetchImpl = vi.fn(async () => new Response('oops', { status: 503 }));
    const client = new MaxPrepsClient({ fetchImpl: fetchImpl as unknown as typeof fetch, sleep: noSleep, spacingMs: 0 });
    await expect(fetchPlayerStats(client, teamId)).rejects.toThrow(/HTTP 503/);
  });
});

describe('teamStatsPageUrl', () => {
  it('appends stats/ to the team URL', () => {
    expect(teamStatsPageUrl('https://www.maxpreps.com/ca/x/y/field-hockey/')).toBe(
      'https://www.maxpreps.com/ca/x/y/field-hockey/stats/',
    );
    expect(teamStatsPageUrl(null)).toBeNull();
  });
});

describe('pendingPlayerStats', () => {
  it('is a valid, claim-free entry for every registry team of every league', () => {
    const teams = REGISTRY.map((t) => pendingPlayerStats(t));
    for (const t of teams) {
      expect(t.status).toBe('pending');
      expect(t.players).toEqual([]);
      expect(t.fetchedAt).toBeNull();
      expect(t.statsUrl).toBe(teamStatsPageUrl(REGISTRY.find((x) => x.slug === t.slug)!.external.maxprepsTeamUrl));
    }
    const file = {
      season: '26-27',
      fetchedAt: '2026-10-02T00:00:00.000Z',
      source: { id: 'maxpreps-api' as const, builtBy: 'test', notes: [] },
      teams,
      counts: countPlayerStats(teams),
    };
    expect(PlayerStatsFileSchema.safeParse(file).success).toBe(true);
  });
});

// ---------------------------------------------------------------- two records under one career

/**
 * MaxPreps can keep two athlete records under one career id (Huntington Beach's Valentina D'Angelo,
 * a second record created 2026-10-01: games played 24 on one, 2 on the other). Every refresh from
 * then on threw "gamesPlayed is 24 here, 2 in another table" and carried the team's three-week-old
 * rows forward. Here L. Davis of Palo Alto gets a second record (2 games, 1 goal, 1 assist) in both
 * Field Stats subgroups, with the team totals raised to count it as MaxPreps' do.
 */
describe('parsePlayerStats: two records under one career id', () => {
  const teamId = rosterOf('palo-alto').maxprepsTeamId!;
  const DAVIS = 'qc33mqjhjj0n7';
  type Body = ReturnType<typeof mutable>;
  type Sub = Body['data']['groups'][number]['subgroups'][number];

  /**
   * Palo Alto with a second L. Davis record whose cells are `values` (by column name) in each Field
   * Stats subgroup, listed after the first record, or before it in the subgroups `firstIn` names.
   */
  function withSecondRecord(values: Array<Record<string, string>>, firstIn: number[] = []): Body {
    const body = mutable('palo-alto');
    body.data.groups[0].subgroups.forEach((sub: Sub, i) => {
      const at = (name: string) => sub.stats.columns.findIndex((c) => c.name === name);
      const davis = sub.stats.rows.find((r) => r.columns[at('Name')].href?.includes(DAVIS))!;
      const copy = structuredClone(davis);
      for (const c of copy.columns) if (c.value !== null && /^[0-9.]+$/.test(c.value)) c.value = '0';
      copy.columns[at('Jersey')].value = davis.columns[at('Jersey')].value;
      for (const [name, value] of Object.entries(values[i]!)) {
        copy.columns[at(name)].value = value;
        const col = sub.stats.columns[at(name)];
        // Totals from the main subgroup's values, so both subgroups agree on the team's totals.
        if (name !== 'GamesPlayed') col.overallValue = String(Number(col.overallValue) + Number(values[0]![name] ?? value));
      }
      if (firstIn.includes(i)) sub.stats.rows.splice(sub.stats.rows.indexOf(davis), 0, copy);
      else sub.stats.rows.push(copy);
    });
    return body;
  }
  const davisOf = (page: ReturnType<typeof parsePlayerStats>) => page!.players.find((p) => p.careerId === DAVIS)!;

  // Huntington Beach's overflow subgroup lists the two records in the other order (2026-11-03:
  // "Field Stats / Field Stats (2) / V. D'Angelo: gamesPlayed is 24 here, 2 in another table" once
  // records were told apart by occurrence), so both orders are read.
  it.each([
    ['in the same order in both subgroups', []],
    ['in the other order in the overflow subgroup', [1]],
  ])('merges them into one line, %s: the counts added, games played the larger, and says so once', (_, firstIn) => {
    const before = parsePlayerStats(raw('palo-alto'), { expectedTeamId: teamId })!;
    const body = withSecondRecord([
      { GamesPlayed: '2', Goals: '1', Assists: '1', Points: '3' },
      { GamesPlayed: '2', Goals: '1' },
    ], firstIn);
    const after = parsePlayerStats(body, { expectedTeamId: teamId })!;
    const was = davisOf(before).field!;
    const now = davisOf(after).field!;
    expect(now.goals).toBe(was.goals! + 1);
    expect(now.assists).toBe(was.assists! + 1);
    expect(now.points).toBe(was.points! + 3);
    expect(now.gamesPlayed).toBe(Math.max(was.gamesPlayed!, 2));
    expect(after.players).toHaveLength(before.players.length);
    expect(after.players.filter((p) => p.careerId === DAVIS)).toHaveLength(1);
    // The totals hold: the only new warning is the merge itself.
    expect(after.warnings.filter((w) => !before.warnings.includes(w))).toEqual([
      'L. Davis: MaxPreps lists 2 records for one player; their counts are added, games played is the larger',
    ]);
  });

  it('still compares each record across the subgroups, so a disagreement within one record throws', () => {
    const body = withSecondRecord([
      { GamesPlayed: '2', Goals: '1', Points: '2' },
      { GamesPlayed: '2', Goals: '2' },
    ]);
    expect(() => parsePlayerStats(body, { expectedTeamId: teamId })).toThrow(/L\. Davis: goals is 2 here, 1 in another table/);
  });
});
