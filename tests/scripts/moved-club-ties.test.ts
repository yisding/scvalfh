/**
 * The weekly roster check's rule for whether the kept copy backs a tie (src/ingest/club-rosters/moved-ties.ts `checkCitations`) and
 * its reports, on made-up rosters and ties: a player who moved to another team of her club, a roster that lists nobody
 * she is, a roster the copy no longer has, a form of her name the roster now uses (`name-differs`, never taken for her), a
 * citation with two problems, a past tie (checked and stored, printed apart), a season the copy does not keep, and the
 * report a person reads. Then copies built the way the weekly run builds them (the real carry rule, the fetch's club map
 * rule, the real `--write`) from a small frozen base (the fetch's fixture copy plus made-up teams and ties, never the live
 * copy or clubs.json), each held to every expectation the suite has of the live copy (tests/support/club-rosters-expectations.ts):
 * a commit the run makes cannot turn the suite red, and a wrong tie added by hand still does. Last, the pull-request
 * check that stops `--write` excusing a tie the same change wrote.
 */

import { spawnSync } from 'node:child_process';
import { existsSync, mkdirSync, mkdtempSync, readFileSync, rmSync, writeFileSync } from 'node:fs';
import { tmpdir } from 'node:os';
import path from 'node:path';

import { describe, expect, it } from 'vitest';

import { ClubRostersFileSchema, rosterName, type ClubRostersFile } from '../../src/ingest/club-rosters/club-rosters';
import { clubRostersContentKey, describeChange } from '../../src/ingest/club-rosters/club-rosters-change';
import type { ClubAffiliation } from '../../src/domain/clubs/clubs-schema';
import {
  checkCitations,
  findCarriedTies,
  findMovedTies,
  formatCarriedTies,
  formatMovedTies,
  formatNewlyStored,
  formatPastFindings,
  staleCitationsOf,
  staleEntriesForEditedTies,
  writeStaleCitations,
  type MembershipForCheck,
  type StaleCitation,
  type TieToCheck,
} from '../../src/ingest/club-rosters/moved-ties';
import { rosterUrl } from '../../src/ingest/sources/tm2sign/requests';
import { rosterTeamId } from '../../src/domain/clubs/tm2-roster-address';
import { keptClubSlugs } from '../../scripts/refresh/fetch-club-rosters-ncva.mjs';
import { parseArgs } from '../../scripts/refresh/moved-club-ties';
import { carryForward, withCarryNote } from '../../scripts/lib/club-rosters-carry.mjs';
import { copyFailures, type ClubsForCopy } from '../support/club-rosters-expectations';
import { REPO, runScript } from '../support/helpers';
import { repoPath, resolveFile, runtimeImports, SITE_ROOTS, modulesUnder, mustExist, specifierBase, stripComments } from '../support/import-graph';

type Team = ClubRostersFile['teams'][number];

const team = (id: number, o: { league?: string; club?: string; name?: string; players: Array<[string, string]> }): Team => ({
  league: o.league ?? 'ncva-power-2027',
  division: '16s',
  teamId: id,
  teamName: o.name ?? `Team ${id}`,
  clubId: o.club ?? 'Rock VBC',
  clubName: o.club ?? 'Rock VBC',
  url: rosterUrl(id),
  classYears: [2028, 2029],
  hidden: 0,
  tooYoung: 0,
  players: o.players.map(([firstName, lastName]) => ({ firstName, lastName, gradYear: null, position: null, playerType: null })),
});

const copy = (teams: Team[]): ClubRostersFile => ({
  builtBy: 'test',
  fetchedAt: '2026-12-15T10:00:00.000Z',
  season: '26-27',
  notes: [],
  leagues: [
    { id: 'ncva-power-2026', name: '2026', eventId: 2136, url: 'https://tm2sign.com/api/public/events/2136', clubSeason: '2025-26' },
    { id: 'ncva-power-2027', name: '2027', eventId: 2585, url: 'https://tm2sign.com/api/public/events/2585', clubSeason: '2026-27' },
  ],
  clubSlugs: { 'tm2-Rock VBC': 'rock', 'tm2-Other VBC': 'other' },
  counts: { teams: teams.length, players: teams.reduce((n, t) => n + t.players.length, 0), hidden: 0, tooYoung: 0, emptyTeams: teams.filter((t) => t.players.length === 0).length },
  teams,
});

const tie = (fullName: string, cites: number, o: Partial<TieToCheck> & { season?: string | null; rosterName?: string } = {}): TieToCheck => ({
  playerId: `p-${fullName}`,
  fullName,
  teamSlug: 'gunn',
  club: 'rock',
  clubTeam: 'Rock 16 Red',
  status: 'current',
  sources: [{ url: rosterUrl(cites), kind: 'league-roster', sourceDate: o.season === undefined ? '2026-27' : o.season, ...(o.rosterName ? { rosterName: o.rosterName } : {}) }],
  ...o,
});

const kinds = (ties: TieToCheck[], teams: Team[]) => findMovedTies(ties, copy(teams)).map((f) => `${f.fullName}: ${f.kinds.join('+')}`);

describe('findMovedTies', () => {
  const home = team(100, { name: 'Rock 16 Red', players: [['Ann', 'Lee'], ['Bea', 'Cruz']] });

  it('finds nothing where every cited roster still lists its player', () => {
    expect(kinds([tie('Ann Lee', 100), tie('Bea Cruz', 100)], [home])).toEqual([]);
  });

  it('names a player whose cited roster lists others, with the team of her club that lists her now', () => {
    const other = team(101, { name: 'Rock 16 Blue', players: [['Cy', 'Day'], ['Dee', 'Fox']] });
    const moved = findMovedTies([tie('Dee Fox', 100)], copy([home, other]));
    expect(moved).toHaveLength(1);
    expect(moved[0]).toMatchObject({ kinds: ['not-listed'], status: 'current', fullName: 'Dee Fox', teamSlug: 'gunn', club: 'rock', clubTeam: 'Rock 16 Red', url: rosterUrl(100), citedTeam: 'Rock 16 Red', rosterPlayers: 2 });
    expect(moved[0].nowOn).toEqual([{ scope: 'club', league: 'ncva-power-2027', teamName: 'Rock 16 Blue', clubName: 'Rock VBC', division: '16s', url: rosterUrl(101) }]);
  });

  it('says where she is when she is on a team of another club of the league, by her exact name only', () => {
    const away = team(102, { club: 'Other VBC', name: 'Other 16', players: [['Dee', 'Fox']] });
    const near = team(103, { club: 'Other VBC', name: 'Other 17', players: [['Dee', 'Foxx']] });
    const [m] = findMovedTies([tie('Dee Fox', 100)], copy([home, away, near]));
    expect(m.nowOn.map((n) => [n.scope, n.teamName])).toEqual([['league', 'Other 16']]);
  });

  it('says so when the copy lists her nowhere else', () => {
    const [m] = findMovedTies([tie('Dee Fox', 100)], copy([home]));
    expect(m.nowOn).toEqual([]);
    expect(formatMovedTies([m], copy([home]))).toContain('now listed: on no other team of the club or the league in the copy');
  });

  it('names a player on a roster that lists nobody and is not carried (not listed, 0 players), apart from one whose roster is gone', () => {
    const emptied = team(104, { name: 'Rock 17', players: [] });
    const found = findMovedTies([tie('Ann Lee', 104), tie('Bea Cruz', 999)], copy([emptied]));
    expect(found.map((f) => `${f.fullName}: ${f.kinds.join('+')} ${f.rosterPlayers} ${f.citedTeam}`)).toEqual(['Ann Lee: not-listed 0 Rock 17', 'Bea Cruz: roster-gone null null']);
  });

  it('finds a roster by the team’s row id in the address, whatever the team is now called', () => {
    const renamed = team(100, { name: 'Rock 16 Gold', players: [['Ann', 'Lee']] });
    expect(kinds([tie('Ann Lee', 100)], [renamed])).toEqual([]);
    // The address the tie gives is not the team's own spelling of it ("0100"): found by the row id, never "roster gone".
    const padded = rosterUrl(100).replace('/100/', '/0100/');
    const spelled = (fullName: string) => tie(fullName, 100, { sources: [{ url: padded, kind: 'league-roster', sourceDate: '2026-27' }] });
    expect(kinds([spelled('Ann Lee')], [renamed])).toEqual([]);
    expect(findMovedTies([spelled('Dee Fox')], copy([renamed])).map((f) => [f.kinds, f.citedTeam, f.url])).toEqual([[['not-listed'], 'Rock 16 Gold', padded]]);
  });

  it('names a team renamed or moved to another age group, against the tie’s quote, and a team that is another club’s now', () => {
    const quoted = (name: string, division: string) => tie('Ann Lee', 100, { sources: [{ url: rosterUrl(100), kind: 'league-roster', sourceDate: '2026-27', quote: `${name} (${division}) | Lee, Ann` }] });
    expect(kinds([quoted('Rock 16 Red', '16s')], [home])).toEqual([]);
    expect(kinds([quoted('Rock 16 Old Name', '16s')], [home])).toEqual(['Ann Lee: team-differs']);
    expect(kinds([quoted('Rock 16 Red', '17s')], [home])).toEqual(['Ann Lee: team-differs']);
    // Her club's name changed in the league, or the team is another club's: the copy maps the new name to no club of hers.
    const elsewhere = team(100, { club: 'Other VBC', name: 'Rock 16 Red', players: [['Ann', 'Lee']] });
    expect(kinds([tie('Ann Lee', 100)], [elsewhere])).toEqual(['Ann Lee: club-differs']);
    const unmapped = team(100, { club: 'New Name VBC', name: 'Rock 16 Red', players: [['Ann', 'Lee']] });
    expect(kinds([tie('Ann Lee', 100)], [unmapped])).toEqual(['Ann Lee: club-differs']);
    // The report names the team's club now, and tells a name mapped to no record (perhaps her club renamed: the remedy is
    // the club map) from one mapped to another record.
    const report = (t: Team) => formatMovedTies(findMovedTies([tie('Ann Lee', 100)], copy([t])), copy([t]));
    expect(report(unmapped)).toContain('problem: the source now calls the team\'s club "New Name VBC", which no record is mapped to: if it is rock renamed, add it to clubSlugs in the copy; otherwise the team is another club\'s now');
    expect(report(elsewhere)).toContain('problem: the team is "Other VBC"\'s now, which the copy maps to other, not rock');
  });

  it('gives a citation with two problems both, and the copy stores both: a stored not-listed never excuses a wrong club', () => {
    const elsewhere = team(100, { club: 'Other VBC', name: 'Rock 16 Red', players: [['Cy', 'Day']] });
    const found = findMovedTies([tie('Ann Lee', 100)], copy([elsewhere]));
    expect(found.map((f) => f.kinds)).toEqual([['not-listed', 'club-differs']]);
    expect(staleCitationsOf(found).map((c) => c.kind)).toEqual(['club-differs', 'not-listed']);
    expect(formatMovedTies(found, copy([elsewhere])).match(/ {2}problem: /g)).toHaveLength(2);
  });

  it('checks a past tie too, and stores its finding, but prints it apart: it is no row a person acts on', () => {
    const found = findMovedTies([tie('Dee Fox', 100, { status: 'past' }), tie('Eve Fox', 100)], copy([home]));
    expect(found.map((f) => `${f.fullName} ${f.status} ${f.kinds.join('+')}`)).toEqual(['Dee Fox past not-listed', 'Eve Fox current not-listed']);
    expect(staleCitationsOf(found).map((c) => c.playerId)).toEqual(['p-Dee Fox', 'p-Eve Fox']);
    const report = formatMovedTies(found, copy([home]));
    expect(report).toContain('Eve Fox');
    expect(report).not.toContain('Dee Fox');
    expect(report.split('\n')[0]).toMatch(/: 1 \(1 not listed, /);
    const past = formatPastFindings(found);
    expect(past.split('\n')[0]).toBe('Past ties whose roster no longer backs them (1; stored in the copy; nothing to do: a past tie is a fact about an earlier season)');
    expect(past).toContain('Dee Fox (p-Dee Fox), gunn [gunn]: tied to rock, Rock 16 Red (past)');
    expect(past).not.toContain('Eve Fox');
  });

  it('leaves out a citation of a club season the copy does not keep, and checks one dated in any other form', () => {
    expect(kinds([tie('Eve Fox', 191405, { season: '2023-24', status: 'past' })], [home])).toEqual([]);
    // The same address with a kept season is the finding; a source that gives no season, or a date of another form, is checked too.
    expect(kinds([tie('Eve Fox', 191405, { season: '2025-26' }), tie('Fay Fox', 191406, { season: null }), tie('Gia Fox', 191407, { season: 'Fall 2025' })], [home])).toEqual([
      'Eve Fox: roster-gone',
      'Fay Fox: roster-gone',
      'Gia Fox: roster-gone',
    ]);
  });

  it('ignores a source that is not a TM2Sign roster address, and checks one that is whatever its kind', () => {
    const t = tie('Dee Fox', 100);
    t.sources = [
      { url: 'https://example.com/team', kind: 'league-roster', sourceDate: '2026-27' },
      { url: 'https://rockvbc.example/teams/16-red', kind: 'club-site', sourceDate: '2026-27' },
    ];
    expect(findMovedTies([t], copy([home]))).toEqual([]);
    // A TM2Sign roster address the copy does not hold, cited as a club site or "other": the roster is gone, as for a league roster.
    for (const kind of ['club-site', 'other']) {
      const cited = tie('Dee Fox', 100, { sources: [{ url: rosterUrl(105), kind, sourceDate: '2026-27' }] });
      expect(kinds([cited], [home]), kind).toEqual(['Dee Fox: roster-gone']);
    }
  });

  it('checks the club of a citation of any kind whose address is a roster of the copy', () => {
    const t = tie('Ann Lee', 100, { club: 'other' });
    t.sources = [{ url: rosterUrl(100), kind: 'club-site', sourceDate: null }];
    expect(findMovedTies([t], copy([home])).map((f) => f.kinds)).toEqual([['club-differs']]);
  });

  describe('her name: exactly as the tie gives it, else a finding', () => {
    it('the same name once folded (accents, case, hyphens) is her', () => {
      expect(kinds([tie('Zoe O’Brien-Smith', 100)], [team(100, { players: [['ZOË', 'OBrien Smith']] })])).toEqual([]);
    });
    it('the spelling the tie says the roster uses (rosterName) is her', () => {
      expect(kinds([tie('Elle Martin', 100, { rosterName: 'Elle Maslin' })], [team(100, { players: [['Elle', 'Maslin']] })])).toEqual([]);
    });
    it('another form of her name (a nickname, a shorter form, a middle name) is name-differs, with the roster’s spelling: set rosterName, or she is another player', () => {
      const roster = team(100, { players: [['Gigi', 'Rossi'], ['Ranvijay', 'Sinha'], ['Lil', 'Whelan']] });
      const found = findMovedTies([tie('Giuliana Rossi', 100), tie('Ranvijay Abhimanyu Sinha', 100), tie('Lily Whelan', 100)], copy([roster]));
      expect(found.map((f) => `${f.fullName}: ${f.kinds.join('+')} ${f.spelledAs.join('|')}`)).toEqual(['Giuliana Rossi: name-differs Gigi Rossi', 'Lily Whelan: name-differs Lil Whelan', 'Ranvijay Abhimanyu Sinha: name-differs Ranvijay Sinha']);
      // Never taken for her: the report leads with the caution.
      expect(formatMovedTies(found, copy([roster]))).toContain('problem: this may be another player: check the school roster before setting the tie\'s rosterName to "Lil Whelan"');
      // Set as the report says, the tie is backed.
      expect(kinds([tie('Lily Whelan', 100, { rosterName: 'Lil Whelan' })], [roster])).toEqual([]);
    });
    it('the roster back to her own name, where the tie gives a rosterName, is name-differs: remove the rosterName', () => {
      const roster = team(100, { players: [['Lily', 'Whelan']] });
      const found = findMovedTies([tie('Lily Whelan', 100, { rosterName: 'Lil Whelan' })], copy([roster]));
      expect(found.map((f) => [f.kinds, f.spelledAs, f.reverted])).toEqual([[['name-differs'], ['Lily Whelan'], true]]);
      const text = formatMovedTies(found, copy([roster]));
      expect(text).toContain('problem: the roster lists her under her own name again, "Lily Whelan": remove the tie\'s rosterName');
      expect(text).not.toContain('may be another player');
      expect(kinds([tie('Lily Whelan', 100)], [roster])).toEqual([]);
    });
    it('a third spelling, where the tie gives a rosterName, is name-differs with the caution, not a revert', () => {
      const roster = team(100, { players: [['Lilly', 'Whelan']] });
      const found = findMovedTies([tie('Lily Whelan', 100, { rosterName: 'Lil Whelan' })], copy([roster]));
      expect(found.map((f) => [f.kinds, f.spelledAs, f.reverted])).toEqual([[['name-differs'], ['Lilly Whelan'], false]]);
      expect(formatMovedTies(found, copy([roster]))).toContain('problem: this may be another player: check the school roster before setting the tie\'s rosterName to "Lilly Whelan"');
    });
    it('a teammate with her surname and a nickname-form first name, left behind when she moved, is not her', () => {
      expect(kinds([tie('Elizabeth Fox', 100)], [team(100, { players: [['Liz', 'Fox'], ['Cy', 'Day']] })])).toEqual(['Elizabeth Fox: name-differs']);
    });
    it('a different first name on the same surname is not listed', () => {
      expect(kinds([tie('Dee Fox', 100)], [team(100, { players: [['Kay', 'Fox']] })])).toEqual(['Dee Fox: not-listed']);
    });
  });

  it('reports a tie once for each roster it cites, and once for a roster cited twice', () => {
    const t = tie('Dee Fox', 100);
    t.sources = [...t.sources, ...t.sources, { url: rosterUrl(105), kind: 'league-roster', sourceDate: '2026-27' }];
    expect(findMovedTies([t], copy([home])).map((f) => f.url)).toEqual([rosterUrl(100), rosterUrl(105)]);
  });

  it('checks every source of one address, and gives the address one row with the kinds of all of them', () => {
    const quoted = (quote: string) => ({ url: rosterUrl(100), kind: 'league-roster', sourceDate: '2026-27', quote });
    const t = tie('Dee Fox', 100, { sources: [quoted('Rock 16 Red (16s) | Fox, Dee'), quoted('Rock 16 Old (16s) | Fox, Dee')] });
    expect(checkCitations([t], copy([home])).map((c) => c.problems)).toEqual([['not-listed'], ['not-listed', 'team-differs']]);
    const found = findMovedTies([t], copy([home]));
    expect(found.map((f) => [f.url, f.kinds])).toEqual([[rosterUrl(100), ['not-listed', 'team-differs']]]);
    expect(staleCitationsOf(found).map((c) => c.kind)).toEqual(['not-listed', 'team-differs']);
  });

  it('orders the findings by school, then player', () => {
    const a = tie('Zed Fox', 100);
    const b = tie('Amy Fox', 100, { teamSlug: 'homestead' });
    const c = tie('Bo Fox', 100);
    expect(findMovedTies([a, b, c], copy([home])).map((f) => `${f.teamSlug}/${f.fullName}`)).toEqual(['gunn/Bo Fox', 'gunn/Zed Fox', 'homestead/Amy Fox']);
  });

  it('checkCitations is the rule the findings are made of: a citation with no problem is backed, and the findings are exactly the others', () => {
    const ties = [tie('Ann Lee', 100), tie('Dee Fox', 100), tie('Gus Fox', 999)];
    const checked = checkCitations(ties, copy([home]));
    expect(checked.map((c) => `${c.tie.fullName}: ${c.problems.join('+') || 'backed'}`)).toEqual(['Ann Lee: backed', 'Dee Fox: not-listed', 'Gus Fox: roster-gone']);
    expect(findMovedTies(ties, copy([home])).map((f) => f.fullName)).toEqual(checked.filter((c) => c.problems.length > 0).map((c) => c.tie.fullName));
  });
});

describe('findCarriedTies (a roster the fetch carried forward, owner decision 2026-12-12)', () => {
  const carriedTeam = (id: number, players: Array<[string, string]>): Team => ({ ...team(id, { name: 'Rock 16 Red', players }), carriedForward: { reason: 'emptied', lastListed: '2026-11-27', since: '2026-12-12' } });

  it('names a tie resting on a carried roster that still lists her, and does not call it a finding', () => {
    const file = copy([carriedTeam(100, [['Ann', 'Lee']])]);
    expect(findMovedTies([tie('Ann Lee', 100)], file)).toEqual([]);
    const [c] = findCarriedTies([tie('Ann Lee', 100), tie('Bea Cruz', 999)], file);
    expect(c).toMatchObject({ fullName: 'Ann Lee', citedTeam: 'Rock 16 Red', reason: 'emptied', lastListed: '2026-11-27', since: '2026-12-12', url: rosterUrl(100) });
    expect(formatCarriedTies([c], (s) => `School of ${s}`)).toBe(
      [
        'Ties resting on a carried-forward roster (1; owner decision, 2026-12-12: kept while the source does not list the team; not findings)',
        '',
        'Ann Lee (p-Ann Lee), School of gunn [gunn]: tied to rock, Rock 16 Red',
        `  carried roster: Rock 16 Red ${rosterUrl(100)}`,
        '  the source lists nobody on it since 2026-12-12; the players are those of the read of 2026-11-27',
        '',
      ].join('\n'),
    );
  });

  it('is empty for a roster that is not carried, and a carried roster that does not list her is a finding, not this', () => {
    expect(findCarriedTies([tie('Ann Lee', 100)], copy([team(100, { players: [['Ann', 'Lee']] })]))).toEqual([]);
    const file = copy([carriedTeam(100, [['Cy', 'Day']])]);
    expect(findCarriedTies([tie('Ann Lee', 100)], file)).toEqual([]);
    expect(kinds([tie('Ann Lee', 100)], file.teams)).toEqual(['Ann Lee: not-listed']);
  });

  it('says where she is now when that team is carried, and names only current ties', () => {
    const file = copy([team(100, { players: [['Cy', 'Day']] }), carriedTeam(101, [['Dee', 'Fox']])]);
    const [m] = findMovedTies([tie('Dee Fox', 100)], file);
    expect(formatMovedTies([m], file)).toContain('carried forward since 2026-12-12');
    expect(findCarriedTies([tie('Dee Fox', 101, { status: 'past' }), tie('Eve Fox', 101, { season: '2023-24' })], file)).toEqual([]);
  });
});

describe('formatMovedTies', () => {
  it('prints player, school, club team, cited roster, the problem and where she is now', () => {
    const file = copy([team(100, { name: 'Rock 16 Red', players: [['Ann', 'Lee']] }), team(101, { name: 'Rock 16 Blue', players: [['Dee', 'Fox']] })]);
    const text = formatMovedTies(findMovedTies([tie('Dee Fox', 100), tie('Gus Fox', 999)], file), file, (s) => `School of ${s}`);
    expect(text).toBe(
      [
        'Current ties whose cited league roster no longer backs them (copy read 2026-12-15T10:00:00.000Z): 2 (1 not listed, 0 name spelled otherwise, 0 club differs, 0 team differs, 1 roster gone from the copy)',
        '',
        'Dee Fox (p-Dee Fox), School of gunn [gunn]: tied to rock, Rock 16 Red',
        `  cited roster: Rock 16 Red ${rosterUrl(100)}`,
        '  problem: the roster lists 1 players and none is her',
        `  now listed: Rock 16 Blue (16s, Rock VBC; her club; ncva-power-2027) ${rosterUrl(101)}`,
        '',
        'Gus Fox (p-Gus Fox), School of gunn [gunn]: tied to rock, Rock 16 Red',
        `  cited roster: not in the copy ${rosterUrl(999)}`,
        '  problem: roster gone from the kept copy (the league dropped the team, or the fetch now reads another of its rows)',
        '  now listed: on no other team of the club or the league in the copy',
        '',
      ].join('\n'),
    );
  });

  it('prints a count of none for a clean week', () => {
    expect(formatMovedTies([], copy([]))).toBe('Current ties whose cited league roster no longer backs them (copy read 2026-12-15T10:00:00.000Z): 0 (0 not listed, 0 name spelled otherwise, 0 club differs, 0 team differs, 0 roster gone from the copy)\n');
    expect(formatPastFindings([])).toBe('Past ties whose roster no longer backs them (0; stored in the copy; nothing to do: a past tie is a fact about an earlier season)\n');
  });
});

/**
 * The property the weekly run rests on: a copy it commits never turns the suite red, and a wrong tie added by hand still
 * does. Each copy below is built the way the run builds it (what the source serves, edited; the real carry rule and note;
 * the fetch's real club map rule; the real `--write`) from a small frozen base: the fetch's fixture copy
 * (tests/fixtures/tm2sign/roster-fetch-expected.json) plus made-up teams, against made-up ties, so no case depends on what
 * the live copy or clubs.json hold this week. Each is held to every expectation the suite has of the live copy
 * (tests/support/club-rosters-expectations.ts `copyFailures`, which tests/data/club-rosters-file.test.ts runs on the committed copy),
 * with the exact list `--write` stores.
 */
describe('copies the weekly run could commit pass every expectation the suite has of a copy', () => {
  const FIXTURE = JSON.parse(readFileSync(path.join(REPO, 'tests', 'fixtures', 'tm2sign', 'roster-fetch-expected.json'), 'utf8')) as Record<string, unknown>;
  const L26 = 'ncva-power-2026';
  const L27 = 'ncva-power-2027';
  const SEASON_OF: Record<string, string> = { [L26]: '2025-26', [L27]: '2026-27' };
  const made = (id: number, league: string, club: string, name: string, division: string, players: string[]): Team => ({
    league,
    division,
    teamId: id,
    teamName: name,
    clubId: club,
    clubName: club,
    url: rosterUrl(id),
    classYears: [2028, 2029],
    hidden: 0,
    tooYoung: 0,
    players: players.map((n) => ({ firstName: n.split(' ')[0], lastName: n.split(' ')[1], gradYear: null, position: null, playerType: null })),
  });
  const MADE: Team[] = [
    made(9201, L26, 'Rock VBC', 'Rock 16 Red', '16s', ['Ann Lee', 'Bo Park', 'Cara Diaz']),
    made(9202, L26, 'Rock VBC', 'Rock 15 Blue', '15s', ['Dana Cole', 'Eve Moss']),
    made(9203, L27, 'Rock VBC', 'Rock 15 Gold', '15s', ['Lily Whelan', 'Fran Hall']),
    made(9204, L27, 'Other VBC', 'Other 16', '16s', ['Gwen Ito', 'Hana Oda']),
    made(9205, L26, 'Other VBC', 'Other 15', '15s', ['Liv Nash', 'Ivy Roe']),
    made(9206, L26, 'Rock VBC', 'Rock 17 Black', '16s', ['Jo Kim', 'Kay Lin']),
    made(9207, L27, 'Near Club', 'Near 16 Gold', '16s', ['Mia Sato', 'Nia Ford']),
  ];
  const byId = new Map([...(FIXTURE.teams as Team[]), ...MADE].map((t) => [t.teamId as number, t]));
  /** A tie of the fixture, citing its roster as the league's tie-making writes it ("Team (div) | Last, First"). */
  const madeTie = (fullName: string, id: number, club: string, o: Partial<ClubAffiliation> = {}, rosterAs?: string): ClubAffiliation => {
    const t = byId.get(id)!;
    const [first, last] = (rosterAs ?? fullName).split(' ');
    return {
      teamSlug: 'gunn',
      playerId: `p-${fullName.toLowerCase().replace(' ', '-')}`,
      fullName,
      club,
      clubTeam: t.teamName,
      status: 'current',
      asOf: SEASON_OF[t.league],
      confidence: 'high',
      sources: [{ url: t.url, kind: 'league-roster', quote: `${t.teamName} (${t.division}) | ${last}, ${first}`, statedSchool: null, statedClassYear: null, sourceDate: SEASON_OF[t.league], ...(rosterAs ? { rosterName: rosterAs } : {}) }],
      basis: 'made up for the test',
      ...o,
    };
  };
  const TIES: ClubAffiliation[] = [
    madeTie('Ann Lee', 9201, 'rock'),
    madeTie('Bo Park', 9201, 'rock'),
    madeTie('Dana Cole', 9202, 'rock'),
    madeTie('Lily Whelan', 9203, 'rock'),
    madeTie('Gwen Ito', 9204, 'other'),
    madeTie('Liv Nash', 9205, 'other', { status: 'past' }),
    madeTie('Jo Kim', 9206, 'rock'),
    madeTie('Mia Sato', 9207, 'near-club'),
    madeTie('Ada Example', 9001, 'near-club'),
  ];
  const id = (fullName: string) => TIES.find((t) => t.fullName === fullName)!.playerId;
  const view = (ties: ClubAffiliation[] = TIES): ClubsForCopy => ({
    season: '26-27',
    clubs: ['rock', 'other', 'near-club'].map((slug) => ({ slug }) as ClubsForCopy['clubs'][number]),
    affiliations: ties,
    jvAffiliations: [],
  });
  const parse = (text: string) => ClubRostersFileSchema.parse(JSON.parse(text));
  const failures = (text: string, clubs: ClubsForCopy = view()) => Object.entries(copyFailures('volleyball', text, clubs)).filter(([, f]) => f.length > 0);
  const DAY0 = FIXTURE.fetchedAt as string;
  const day = (days: number) => new Date(Date.parse(DAY0) + days * 86_400_000).toISOString();

  /** What the source served at `previous`'s read: an emptied team lists nobody, a gone one is not listed. */
  const served = (previous: ClubRostersFile): Team[] =>
    previous.teams.filter((t) => t.carriedForward?.reason !== 'gone').map(({ carriedForward, ...t }) => (carriedForward ? { ...structuredClone(t), players: [] } : structuredClone(t)));

  /** The copy a refetch at `at` writes after `previous` when the source serves `serve(...)`, then what `--write` makes of it. */
  function refetch(previousText: string, serve: (teams: Team[]) => Team[], at: string, ties: ClubAffiliation[] = TIES): string {
    const previous = parse(previousText);
    const today = at.slice(0, 10);
    const carry = carryForward({ previous: previous as never, teams: serve(served(previous)) as never, leagues: previous.leagues as never, readLeagues: new Set(previous.leagues.map((l) => l.id)), today });
    const teams = carry.teams as unknown as Team[];
    const fetched: Record<string, unknown> = {
      ...(JSON.parse(previousText) as Record<string, unknown>),
      fetchedAt: at,
      notes: withCarryNote(previous.notes.filter((n) => !n.startsWith('Carried forward ')).map((n) => n.replace(/read on \d{4}-\d{2}-\d{2}/g, `read on ${today}`)), carry.note),
      leagues: carry.leagues,
      clubSlugs: keptClubSlugs(previous.clubSlugs, previous.teams, teams).clubSlugs,
      counts: { ...previous.counts, teams: teams.length, players: teams.reduce((n, t) => n + t.players.length, 0), emptyTeams: teams.filter((t) => t.players.length === 0).length },
      teams,
    };
    delete fetched.staleCitations; // the fetch writes no list
    return writeStaleCitations(`${JSON.stringify(fetched, null, 1)}\n`, ties).text;
  }

  /** The frozen base, as committed: the fixture and the made-up teams read a week before the base's own read, then Rock 17 Black emptied (carried). */
  const seedTeams = [...(FIXTURE.teams as Team[]), ...MADE];
  const seed = `${JSON.stringify(
    {
      ...FIXTURE,
      fetchedAt: day(-7),
      clubSlugs: { ...(FIXTURE.clubSlugs as object), 'tm2-Other VBC': 'other', 'tm2-Rock VBC': 'rock' },
      counts: { teams: seedTeams.length, players: seedTeams.reduce((n, t) => n + t.players.length, 0), hidden: 0, tooYoung: 0, emptyTeams: seedTeams.filter((t) => t.players.length === 0).length },
      teams: seedTeams,
    },
    null,
    1,
  )}\n`;
  const BASE = refetch(seed, (teams) => teams.map((t) => (t.teamId === 9206 ? { ...t, players: [] } : t)), DAY0);
  const base = parse(BASE);
  const lastRead = DAY0.slice(0, 10);
  const AT = day(7);
  const next = (serve: (teams: Team[]) => Team[], ties?: ClubAffiliation[]) => refetch(BASE, serve, AT, ties);
  const stored = (text: string) => (parse(text).staleCitations ?? []).map((c) => `${c.playerId} ${c.kind} ${rosterTeamId(c.url)}`);
  const edit = (ids: number[], change: (t: Team) => void) => (teams: Team[]) => {
    for (const t of teams) if (ids.includes(t.teamId as number)) change(t);
    return teams;
  };
  const without = (who: string) => (t: Team) => {
    t.players = [...t.players.filter((p) => rosterName(p) !== who), { firstName: 'Some', lastName: 'Body', gradYear: null, position: null, playerType: null }];
  };

  it('the base: every made-up tie backed, one carried, and the same copy read a week later with nothing changed', () => {
    expect(failures(BASE)).toEqual([]);
    expect(stored(BASE)).toEqual([]);
    expect(base.teams.filter((t) => t.carriedForward).map((t) => [t.teamId, t.carriedForward])).toEqual([[9206, { reason: 'emptied', lastListed: day(-7).slice(0, 10), since: lastRead }]]);
    expect(findCarriedTies(TIES, base).map((c) => c.fullName)).toEqual(['Jo Kim']);
    const later = next((t) => t);
    expect(failures(later)).toEqual([]);
    expect(describeChange(base, parse(later))).toMatchObject({ changed: false, shrunk: [] });
    expect(writeStaleCitations(later, TIES).text).toBe(later);
  });

  const cases: Array<[string, (teams: Team[]) => Team[], string[], (file: ClubRostersFile) => void]> = [
    ['a tied player leaves her roster', edit([9201], without('Ann Lee')), [`${id('Ann Lee')} not-listed 9201`], () => {}],
    ['a roster respells her name in a shorter form', edit([9203], (t) => void (t.players[0].firstName = 'Lil')), [`${id('Lily Whelan')} name-differs 9203`], () => {}],
    ['a team is renamed', edit([9202], (t) => void (t.teamName = 'Rock 15 Blue Renamed')), [`${id('Dana Cole')} team-differs 9202`], () => {}],
    [
      'a team is a club the copy maps to no record (the club renamed at the source, or another club)',
      edit([9204], (t) => Object.assign(t, { clubId: 'Brand New VBC', clubName: 'Brand New VBC' })),
      [`${id('Gwen Ito')} club-differs 9204`],
      (f) => expect(f.clubSlugs).toEqual({ 'tm2-Near Club': 'near-club', 'tm2-Other VBC': 'other', 'tm2-Rock VBC': 'rock' }),
    ],
    [
      'two problems on one citation: she leaves and the team is another club’s',
      edit([9207], (t) => {
        without('Mia Sato')(t);
        Object.assign(t, { clubId: 'Another New VBC', clubName: 'Another New VBC' });
      }),
      [`${id('Mia Sato')} club-differs 9207`, `${id('Mia Sato')} not-listed 9207`],
      () => {},
    ],
    ['a past tie’s roster drops her (stored, printed apart)', edit([9205], without('Liv Nash')), [`${id('Liv Nash')} not-listed 9205`], () => {}],
    [
      'the carried roster is listed again',
      (teams) => teams.map((t) => (t.teamId === 9206 ? structuredClone(byId.get(9206)!) : t)),
      [],
      (f) => {
        expect(f.teams.filter((t) => t.carriedForward)).toEqual([]);
        expect(f.notes.filter((n) => n.startsWith('Carried forward '))).toEqual([]);
      },
    ],
    [
      'the carried team is no longer in its league’s list (carried as gone)',
      (teams) => teams.filter((t) => t.teamId !== 9206),
      [],
      (f) => expect(f.teams.filter((t) => t.carriedForward).map((t) => [t.teamId, t.carriedForward!.reason])).toEqual([[9206, 'gone']]),
    ],
    [
      'the 2026 league’s clubs empty every roster for the new season (a wave of emptied teams, carried)',
      edit([9001, 9005, 9009, 9201, 9202, 9205], (t) => void (t.players = [])),
      [],
      (f) => expect(f.teams.filter((t) => t.league === L26 && t.players.length > 0).every((t) => t.carriedForward?.reason === 'emptied')).toBe(true),
    ],
    [
      'every kind at once',
      (teams) =>
        edit([9201], without('Ann Lee'))(
          edit([9203], (t) => void (t.players[0].firstName = 'Lil'))(
            edit([9202], (t) => void (t.teamName = 'Rock 15 Blue Renamed'))(edit([9204], (t) => Object.assign(t, { clubId: 'Brand New VBC', clubName: 'Brand New VBC' }))(edit([9205], without('Liv Nash'))(teams))),
          ),
        ),
      [`${id('Ann Lee')} not-listed 9201`, `${id('Dana Cole')} team-differs 9202`, `${id('Gwen Ito')} club-differs 9204`, `${id('Liv Nash')} not-listed 9205`, `${id('Lily Whelan')} name-differs 9203`],
      () => {},
    ],
  ];
  for (const [what, serve, expected, check] of cases) {
    it(`${what}: --write stores exactly what changed, the copy passes every expectation, and is committed (not refused)`, () => {
      const text = next(serve);
      expect(stored(text).sort()).toEqual([...expected].sort());
      check(parse(text));
      expect(failures(text)).toEqual([]);
      expect(describeChange(base, parse(text)).shrunk).toEqual([]);
    });
  }

  it('--write prints each entry it adds under a warning, and nothing when it adds none', () => {
    const text = next(edit([9201], without('Ann Lee')));
    const lines = formatNewlyStored(base.staleCitations ?? [], parse(text).staleCitations ?? [], TIES);
    expect(lines[0]).toMatch(/^newly stored, so now excused from the test suite \(1\): each must be a tie the source moved, not one just added or edited by hand/);
    expect(lines.slice(1)).toEqual([`  ${id('Ann Lee')} (Ann Lee) not-listed ${rosterUrl(9201)}`]);
    expect(formatNewlyStored(parse(text).staleCitations ?? [], parse(text).staleCitations ?? [], TIES)).toEqual([]);
  });

  it('the stored list is what makes the copy pass: without it the same copy fails, naming each citation; stored as another kind it fails too', () => {
    const text = next(edit([9201], without('Ann Lee')));
    const file = JSON.parse(text) as Record<string, unknown>;
    delete file.staleCitations;
    const stripped = failures(`${JSON.stringify(file, null, 1)}\n`);
    expect(stripped.map(([group]) => group)).toEqual(['citations']);
    expect(stripped[0][1].join('\n')).toContain('Ann Lee (rock, current) cites Rock 16 Red: not-listed');
    const wrongKind = JSON.parse(text) as { staleCitations: Array<{ kind: string }> };
    for (const c of wrongKind.staleCitations) c.kind = 'team-differs';
    expect(failures(`${JSON.stringify(wrongKind, null, 1)}\n`).map(([group]) => group)).toContain('citations');
  });

  it('a stored citation excuses nothing about the tie’s own quote: a quote naming another player still fails', () => {
    const text = next(edit([9201], without('Ann Lee')));
    const edited = TIES.map((t) => (t.fullName === 'Ann Lee' ? { ...t, sources: [{ ...t.sources[0], quote: 'Rock 16 Red (16s) | Body, Some' }] } : t));
    expect(failures(text, view(edited)).flatMap(([, f]) => f).join('\n')).toContain('the quote names another player');
  });

  it('a second source of one address quoting another player fails, though the first is backed', () => {
    const edited = TIES.map((t) => (t.fullName === 'Bo Park' ? { ...t, sources: [t.sources[0], { ...t.sources[0], quote: 'Rock 16 Red (16s) | Lee, Ann' }] } : t));
    expect(failures(BASE, view(edited)).flatMap(([, f]) => f).join('\n')).toContain('Bo Park (rock, current) cites Rock 16 Red: the quote names another player (Rock 16 Red (16s) | Lee, Ann)');
    // The same source twice is still one row and one stored entry per kind.
    const twice = TIES.map((t) => (t.fullName === 'Ann Lee' ? { ...t, sources: [t.sources[0], t.sources[0]] } : t));
    const text = next(edit([9201], without('Ann Lee')), twice);
    expect(stored(text)).toEqual([`${id('Ann Lee')} not-listed 9201`]);
    expect(failures(text, view(twice))).toEqual([]);
  });

  it('a tie a person adds that cites a roster which does not list the player still fails, on the base and on every copy above', () => {
    const added = madeTie('Nobody Listed', 9201, 'rock');
    const ties = [...TIES, added];
    for (const text of [BASE, ...cases.map(([, serve]) => next(serve))]) {
      const failed = failures(text, view(ties));
      expect(failed.map(([group]) => group)).toEqual(['citations']);
      expect(failed[0][1].join('\n')).toContain('Nobody Listed');
    }
    // A tie that names the wrong club for its roster fails as well.
    const wrongClub = failures(BASE, view([...TIES, madeTie('Cara Diaz', 9201, 'other')]));
    expect(wrongClub[0][1].join('\n')).toContain('Cara Diaz (other, current) cites Rock 16 Red: club-differs');
  });

  it('a person who has moved the tie needs to run nothing: a stored entry that is no longer a finding is allowed, and the next write drops it', () => {
    const text = next(edit([9201], without('Ann Lee')));
    const moved = TIES.filter((t) => t.fullName !== 'Ann Lee');
    expect(failures(text, view(moved))).toEqual([]);
    expect(writeStaleCitations(text, moved).stale).toEqual([]);
  });

  it('a club renamed at the source: a person adds the new name to clubSlugs by hand, the copy passes, and the next fetch keeps the entry', () => {
    const renamed = edit([9204, 9205], (t) => Object.assign(t, { clubId: 'Other Volleyball', clubName: 'Other Volleyball' }));
    const text = next(renamed);
    // The fetch drops the name no team has now; the change line names both.
    expect(parse(text).clubSlugs).toEqual({ 'tm2-Near Club': 'near-club', 'tm2-Rock VBC': 'rock' });
    expect(describeChange(base, parse(text)).clubs).toEqual({ gone: ['tm2-Other VBC'], unmapped: ['tm2-Other Volleyball'] });
    expect(stored(text)).toEqual([`${id('Gwen Ito')} club-differs 9204`, `${id('Liv Nash')} club-differs 9205`]);
    expect(failures(text)).toEqual([]);
    // The hand edit: the new name mapped, keys in the order the file keeps them.
    const handEdited = JSON.parse(text) as { clubSlugs: Record<string, string> };
    handEdited.clubSlugs = Object.fromEntries(Object.entries({ ...handEdited.clubSlugs, 'tm2-Other Volleyball': 'other' }).sort(([a], [b]) => a.localeCompare(b)));
    const edited = `${JSON.stringify(handEdited, null, 1)}\n`;
    expect(failures(edited)).toEqual([]);
    expect(findMovedTies(TIES, parse(edited))).toEqual([]);
    // The next weekly fetch keeps the entry, and its write drops the stored entries the map now backs.
    const after = refetch(edited, (t) => t, day(14));
    expect(parse(after).clubSlugs['tm2-Other Volleyball']).toBe('other');
    expect(stored(after)).toEqual([]);
    expect(failures(after)).toEqual([]);
  });

  it('a tie that spells a carried roster’s address with its row id padded ("09206") rests on that carried roster, and the copy passes', () => {
    const padded = TIES.map((t) => (t.fullName === 'Jo Kim' ? { ...t, sources: [{ ...t.sources[0], url: rosterUrl(9206).replace('/9206/', '/09206/') }] } : t));
    expect(findCarriedTies(padded, base).map((c) => c.fullName)).toEqual(['Jo Kim']);
    expect(failures(BASE, view(padded))).toEqual([]);
  });

  it('keeps the stored list in the content key, so a list that moved is a change', () => {
    const later = parse(next((t) => t));
    const withList = parse(next(edit([9201], without('Ann Lee'))));
    expect(withList.staleCitations?.length).toBeGreaterThan(0);
    expect(clubRostersContentKey({ ...withList, teams: later.teams })).not.toBe(clubRostersContentKey(later));
  });

  it('a roster the source empties is carried forward: no finding, no stored list for it, and the tie is named apart, with the read days', () => {
    const text = next(edit([9201], (t) => void (t.players = [])));
    const file = parse(text);
    expect(file.teams.find((t) => t.teamId === 9201)!.carriedForward).toEqual({ reason: 'emptied', lastListed: lastRead, since: AT.slice(0, 10) });
    expect(stored(text)).toEqual([]);
    expect(failures(text)).toEqual([]);
    const carried = findCarriedTies(TIES, file).filter((x) => rosterTeamId(x.url) === 9201);
    expect(carried.map((c) => c.fullName).sort()).toEqual(['Ann Lee', 'Bo Park']);
    expect(formatCarriedTies(carried)).toContain(`since ${AT.slice(0, 10)}; the players are those of the read of ${lastRead}`);
  });
});

/**
 * Every module a build reaches, walked from what the build starts from (as tests/operations/build-watch-paths.test.ts walks it): the
 * kept copies of the club rosters name players who are on no tracked roster. Until 2026-12-13 none could be imported, read
 * or rendered. Since then (owner decision, DESIGN §43) the volleyball build's team season pages list a team's roster from
 * its copy, through ONE module, src/store/clubs/league-rosters.ts, which reads the file at build time (never imports it, so no
 * byte of it is in a Worker) and takes a player's two names and jersey number and nothing else. No other module of a build may name a
 * club-rosters file, none may import one, and the comparison's modules stay out of every build. The weekly commit of the
 * volleyball copy therefore changes the team pages' rosters and nothing else the volleyball Worker serves.
 */
describe('the kept roster copy reaches a build through one reader only', () => {
  const entries = [
    ...modulesUnder(SITE_ROOTS),
    ...['proxy.ts', 'cloudflare.config.ts', 'next.config.ts', 'scripts/bundler/print-redirects.ts', 'vite.config.ts'].map((f) => path.join(REPO, f)),
  ];
  const reached = new Set<string>();
  for (const stack = [...entries]; stack.length > 0; ) {
    const file = stack.pop()!;
    if (reached.has(file)) continue;
    reached.add(file);
    if (!/\.(ts|tsx|js|mjs|jsx)$/.test(file)) continue;
    for (const spec of runtimeImports(readFileSync(file, 'utf8'))) {
      const base = specifierBase(spec, file, REPO);
      const target = base === null ? null : resolveFile(base);
      if (target !== null && !reached.has(target)) stack.push(target);
    }
  }
  const rels = [...reached].map((f) => repoPath(f, REPO));

  it('imports no club-rosters file, and none of the modules that read one', () => {
    expect(rels.length).toBeGreaterThan(500);
    expect(rels.filter((r) => /club-rosters/.test(r))).toEqual([]);
    for (const own of mustExist(['src/ingest/club-rosters/club-rosters.ts', 'src/ingest/club-rosters/compare-club-rosters.ts', 'src/ingest/club-rosters/moved-ties.ts', 'src/ingest/club-rosters/club-rosters-change.ts'])) expect(rels, own).not.toContain(own);
  });

  it('is named, in the code the build runs, by the one reader and no other file', () => {
    const naming = [...reached].filter((f) => /\.(ts|tsx|js|mjs|jsx)$/.test(f) && /club-rosters/.test(stripComments(readFileSync(f, 'utf8'))));
    expect(naming.map((f) => repoPath(f, REPO))).toEqual(['src/store/clubs/league-rosters.ts']);
  });

  it('the reader names the volleyball copy alone, reads it with node:fs inside the volleyball branch, and takes names and numbers only', () => {
    const code = stripComments(readFileSync(path.join(REPO, 'src', 'store', 'clubs', 'league-rosters.ts'), 'utf8'));
    // One path, volleyball's: no other sport's copy can be read by a build.
    expect(code.match(/data\/[a-z-]+\/club-rosters\.json/g)).toEqual(['data/volleyball/club-rosters.json']);
    // Read at build time, never imported: the file is in no bundle and no Worker.
    expect(code).not.toMatch(/from\s+['"][^'"]*\.json['"]|import\(\s*['"][^'"]*\.json['"]/);
    expect(code).toContain("process.env.SCVAL_SPORT === 'volleyball'");
    // What it parses of a player and a team: two names and a number, the address, the rows of the same roster, the carried day.
    const contract = stripComments(readFileSync(path.join(REPO, 'src', 'domain', 'clubs', 'league-rosters.ts'), 'utf8'));
    const [from, to] = [contract.indexOf('const LeagueRostersCopySchema'), contract.indexOf('export type LeagueRostersCopy')];
    expect(from).toBeGreaterThan(-1);
    expect(to).toBeGreaterThan(from);
    expect(code).toContain('LeagueRostersCopySchema');
    const copySchema = contract.slice(from, to);
    expect([...copySchema.matchAll(/\b([A-Za-z]+): z\./g)].map((m) => m[1]).sort()).toEqual(
      ['carriedForward', 'clubSeason', 'fetchedAt', 'firstName', 'id', 'lastListed', 'lastName', 'league', 'leagues', 'number', 'players', 'sameRoster', 'teams', 'url'].sort(),
    );
  });
});

/**
 * `--write` stores whatever the copy does not back, so run after a hand edit it would excuse a wrong tie. On a pull request,
 * `ci`'s "Stale citations" step (scripts/checks/stale-citations-check.ts, the rule src/ingest/club-rosters/moved-ties.ts
 * `staleEntriesForEditedTies`) fails when the change stores an entry for a tie source the same change adds or edits.
 */
describe('a stored entry for a tie the same change wrote (the pull-request check)', () => {
  const URL_A = rosterUrl(9201);
  const URL_B = rosterUrl(9202);
  const m = (playerId: string, url: string, o: Partial<MembershipForCheck> = {}): MembershipForCheck => ({ playerId, club: 'rock', clubTeam: 'Rock 16 Red', status: 'current', sources: [{ url, quote: 'Rock 16 Red (16s) | Lee, Ann' } as { url: string }], ...o });
  const s = (playerId: string, url: string, kind: StaleCitation['kind'] = 'not-listed'): StaleCitation => ({ playerId, url, kind });
  const before = { memberships: [m('p-ann', URL_A), m('p-bo', URL_B)], stale: [] as StaleCitation[] };

  it('names an entry for a tie the change adds', () => {
    const after = { memberships: [...before.memberships, m('p-new', URL_A)], stale: [s('p-new', URL_A)] };
    expect(staleEntriesForEditedTies(before, after)).toEqual([s('p-new', URL_A)]);
  });

  it('names an entry for a tie the change edits: its club, its team, its status, or the source it cites there', () => {
    for (const edit of [{ club: 'other' }, { clubTeam: 'Rock 16 Blue' }, { status: 'past' }, { sources: [{ url: URL_A, quote: 'Rock 16 Red (16s) | Lee, Anne' }] }]) {
      const after = { memberships: [m('p-ann', URL_A, edit as Partial<MembershipForCheck>), m('p-bo', URL_B)], stale: [s('p-ann', URL_A, 'club-differs')] };
      expect(staleEntriesForEditedTies(before, after), JSON.stringify(edit)).toEqual([s('p-ann', URL_A, 'club-differs')]);
    }
  });

  it('names an entry the base already stored for a tie the change edits, while it still excuses a finding (another wrong club rides on the old entry)', () => {
    const had = { ...before, stale: [s('p-ann', URL_A, 'club-differs')] };
    const after = { memberships: [m('p-ann', URL_A, { club: 'third' }), m('p-bo', URL_B)], stale: [s('p-ann', URL_A, 'club-differs')] };
    const key = `p-ann\n${URL_A}\nclub-differs`;
    expect(staleEntriesForEditedTies(had, after, new Set([key]))).toEqual([s('p-ann', URL_A, 'club-differs')]);
    expect(staleEntriesForEditedTies(had, after)).toEqual([s('p-ann', URL_A, 'club-differs')]);
    // The edit fixed the tie: the old entry excuses nothing now, and the next weekly write drops it.
    expect(staleEntriesForEditedTies(had, after, new Set())).toEqual([]);
  });

  it('allows an entry for a tie the change leaves as it was (the copy moved under it), an entry the base had for a tie it leaves alone, and an entry for a tie the change removes', () => {
    expect(staleEntriesForEditedTies(before, { memberships: before.memberships, stale: [s('p-ann', URL_A)] })).toEqual([]);
    const had = { ...before, stale: [s('p-ann', URL_A)] };
    expect(staleEntriesForEditedTies(had, { memberships: [m('p-ann', URL_A), m('p-bo', URL_B, { club: 'other' })], stale: [s('p-ann', URL_A)] }, new Set([`p-ann\n${URL_A}\nnot-listed`]))).toEqual([]);
    expect(staleEntriesForEditedTies(before, { memberships: [m('p-bo', URL_B)], stale: [s('p-ann', URL_A)] })).toEqual([]);
    // A field the citation does not rest on (its basis, its confidence) is no edit of it.
    expect(staleEntriesForEditedTies(before, { memberships: [{ ...m('p-ann', URL_A), basis: 'reworded' } as MembershipForCheck, m('p-bo', URL_B)], stale: [s('p-ann', URL_A)] })).toEqual([]);
  });

  it('the script compares the working tree with the base in git, fails on such an entry, and says so for GitHub', () => {
    const dir = mkdtempSync(path.join(tmpdir(), 'stale-citations-check-'));
    try {
      const git = (...args: string[]) => {
        const r = spawnSync('git', args, { cwd: dir, encoding: 'utf8' });
        if (r.status !== 0) throw new Error(r.stderr);
        return r.stdout.trim();
      };
      git('init', '-q', '-b', 'main');
      git('config', 'user.email', 'a@b.c');
      git('config', 'user.name', 'n');
      mkdirSync(path.join(dir, 'data', 'volleyball'), { recursive: true });
      const write = (memberships: MembershipForCheck[], stale: StaleCitation[]) => {
        writeFileSync(path.join(dir, 'data', 'volleyball', 'clubs.json'), JSON.stringify({ memberships }));
        writeFileSync(path.join(dir, 'data', 'volleyball', 'club-rosters.json'), JSON.stringify(stale.length > 0 ? { staleCitations: stale } : {}));
      };
      write(before.memberships, []);
      git('add', '.');
      git('commit', '-qm', 'base');
      const run = (...args: string[]) => runScript('scripts/checks/stale-citations-check.ts', args, { cwd: dir });

      // The pull-request skew: the entry is for a tie the change does not touch.
      write(before.memberships, [s('p-ann', URL_A)]);
      expect(run('--base', 'main')).toMatchObject({ status: 0 });
      // A tie added by hand, then --write.
      write([...before.memberships, m('p-new', URL_B)], [s('p-new', URL_B)]);
      const r = run('--base', 'main', '--github');
      expect(r.status).toBe(1);
      expect(r.stdout).toContain(`staleCitations stores not-listed for p-new ${URL_B}, a tie source this change adds or edits`);
      expect(r.stdout).toContain('::error file=data/volleyball/club-rosters.json::');
      expect(r.stdout).toContain('stale citations: 1 stored for a tie this change adds or edits (against main)');
      // A base that is not a commit here is a usage error, never a base with no ties.
      expect(run('--base', 'origin/nowhere').status).toBe(2);
      expect(run().status).toBe(2);
    } finally {
      rmSync(dir, { recursive: true, force: true });
    }
  });
});

describe('pnpm moved-club-ties:volleyball: its command line, checked before anything is read or written', () => {
  it('takes --write and --json <path>, and nothing else', () => {
    expect(parseArgs([])).toEqual({ write: false, jsonPath: null });
    expect(parseArgs(['--write', '--json', 'out.json'])).toEqual({ write: true, jsonPath: 'out.json' });
    expect(parseArgs(['--json', 'out.json', '--write'])).toEqual({ write: true, jsonPath: 'out.json' });
    for (const bad of [['--wrtie'], ['--write', '--wrtie'], ['--json', '--write'], ['--json'], ['--json', ''], ['--json', 'a', '--json', 'b'], ['--write', '--write'], ['extra']]) {
      expect(parseArgs(bad), bad.join(' ')).toBeNull();
    }
  });

  it('exits 2 with its usage on a bad command line, writing nothing', () => {
    const dir = mkdtempSync(path.join(tmpdir(), 'moved-club-ties-args-'));
    try {
      const r = runScript('scripts/refresh/moved-club-ties.ts', ['--json', '--write'], { cwd: dir, env: { ...process.env, SCVAL_SPORT: 'volleyball' } });
      expect(r.status).toBe(2);
      expect(r.stderr).toContain('Usage: pnpm moved-club-ties:volleyball [--write] [--json <path>]');
      expect(existsSync(path.join(dir, '--write'))).toBe(false);
      expect(runScript('scripts/refresh/moved-club-ties.ts', ['--wrtie'], { cwd: dir, env: { ...process.env, SCVAL_SPORT: 'volleyball' } }).status).toBe(2);
      // The other two commands of the check refuse a flag they do not know, too.
      expect(runScript('scripts/refresh/club-rosters-changed.ts', ['--x', 'b.json'], { cwd: dir }).status).toBe(2);
      expect(runScript('scripts/checks/stale-citations-check.ts', ['--base', 'main', '--githb'], { cwd: dir }).status).toBe(2);
      expect(runScript('scripts/checks/stale-citations-check.ts', ['--base', '--github'], { cwd: dir }).status).toBe(2);
    } finally {
      rmSync(dir, { recursive: true, force: true });
    }
  });
});
