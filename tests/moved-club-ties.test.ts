/**
 * The weekly roster check's rule for whether the kept copy backs a tie (lib/players/moved-ties.ts `checkCitations`) and
 * its reports, on made-up rosters and ties: a player who moved to another team of her club, a roster that lists nobody
 * she is, a roster the copy no longer has, a form of her name the roster now uses (`name-differs`, never taken for her), a
 * citation with two problems, a past tie (checked and stored, printed apart), a season the copy does not keep, and the
 * report a person reads. Then copies of volleyball's committed copy built the way the weekly run builds them (the real
 * carry rule, the real `--write`), each held to every expectation the suite has of the live copy
 * (tests/club-rosters-expectations.ts): a commit the run makes cannot turn the suite red, and a wrong tie added by hand
 * still does.
 */

import { readFileSync } from 'node:fs';
import path from 'node:path';

import { describe, expect, it } from 'vitest';

import { ClubRostersFileSchema, rosterName, type ClubRostersFile } from '../lib/players/club-rosters';
import { clubRostersContentKey, describeChange } from '../lib/players/club-rosters-change';
import type { ClubAffiliation } from '../lib/players/clubs-schema';
import { nameKey } from '../lib/players/name-compare';
import {
  checkCitations,
  findCarriedTies,
  findMovedTies,
  formatCarriedTies,
  formatMovedTies,
  formatPastFindings,
  staleCitationsOf,
  writeStaleCitations,
  type CheckedCitation,
  type TieToCheck,
} from '../lib/players/moved-ties';
import { rosterUrl } from '../lib/sources/tm2sign';
import { carryForward, withCarryNote } from '../scripts/lib/club-rosters-carry.mjs';
import { copyFailures, type ClubsForCopy } from './club-rosters-expectations';
import { REPO, clubsViewOf } from './helpers';
import { repoPath, resolveFile, runtimeImports, sourceFiles, specifierBase, stripComments } from './import-graph';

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

  it('ignores a source that is not a TM2Sign league roster of the copy', () => {
    const t = tie('Dee Fox', 100);
    t.sources = [
      { url: 'https://example.com/team', kind: 'league-roster', sourceDate: '2026-27' },
      { url: rosterUrl(105), kind: 'club-site', sourceDate: '2026-27' },
    ];
    expect(findMovedTies([t], copy([home]))).toEqual([]);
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
      expect(formatMovedTies(found, copy([roster]))).toContain('problem: the roster now spells her name "Lil Whelan": set the tie\'s rosterName, or she is another player');
      // Set as the report says, the tie is backed.
      expect(kinds([tie('Lily Whelan', 100, { rosterName: 'Lil Whelan' })], [roster])).toEqual([]);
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
 * The property the weekly run rests on: a copy it commits never turns the suite red. Each copy below is built from the
 * committed one the way the run builds it (what the source serves, edited; the real carry rule and note; the real `--write`),
 * and held to every expectation the suite has of the live copy (tests/club-rosters-expectations.ts, which
 * tests/club-rosters-file.test.ts runs on the committed copy). Dates come from the committed copy's own `fetchedAt`.
 */
describe('copies the weekly run could commit pass every expectation the suite has of the live copy', () => {
  const TEXT = readFileSync(path.join(REPO, 'data', 'volleyball', 'club-rosters.json'), 'utf8');
  const committed = ClubRostersFileSchema.parse(JSON.parse(TEXT));
  const clubs = clubsViewOf('volleyball');
  const ties: ClubAffiliation[] = [...clubs.affiliations, ...(clubs.jvAffiliations ?? [])];
  const day = (days: number) => new Date(Date.parse(committed.fetchedAt) + days * 86_400_000).toISOString();
  const lastRead = committed.fetchedAt.slice(0, 10);

  /** What the source served at the committed read: an emptied team lists nobody, a gone one is not listed. */
  const served = (): Team[] =>
    committed.teams.filter((t) => t.carriedForward?.reason !== 'gone').map(({ carriedForward, ...t }) => (carriedForward ? { ...structuredClone(t), players: [] } : structuredClone(t)));

  /** The copy a refetch at `at` writes when the source serves `serve(served())`, then what `--write` makes of it: the text committed. */
  function refetch(serve: (teams: Team[]) => Team[], at = day(7)): string {
    const today = at.slice(0, 10);
    const read = serve(served());
    const carry = carryForward({ previous: committed as never, teams: read as never, leagues: committed.leagues as never, readLeagues: new Set(committed.leagues.map((l) => l.id)), today });
    const teams = carry.teams as unknown as Team[];
    const fetched: Record<string, unknown> = {
      ...(JSON.parse(TEXT) as Record<string, unknown>),
      fetchedAt: at,
      notes: withCarryNote(committed.notes.map((n) => n.replace(/read on \d{4}-\d{2}-\d{2}/g, `read on ${today}`)), carry.note),
      leagues: carry.leagues,
      counts: { ...committed.counts, teams: teams.length, players: teams.reduce((n, t) => n + t.players.length, 0), emptyTeams: teams.filter((t) => t.players.length === 0).length },
      teams,
    };
    delete fetched.staleCitations; // the fetch writes no list
    return writeStaleCitations(`${JSON.stringify(fetched, null, 1)}\n`, ties).text;
  }

  const parse = (text: string) => ClubRostersFileSchema.parse(JSON.parse(text));
  const failures = (text: string, view: ClubsForCopy = clubs) => Object.entries(copyFailures('volleyball', text, view)).filter(([, f]) => f.length > 0);

  /** Backed citations of distinct, uncarried rosters of 2 players or more, of current ties (or `status`), for the edits below. */
  const used = new Set<string>();
  function pick(ok: (c: CheckedCitation) => boolean = () => true, status: TieToCheck['status'] = 'current'): CheckedCitation | undefined {
    const c = checkCitations(ties, committed).find(
      (x) => x.tie.status === status && x.problems.length === 0 && x.team !== undefined && !x.team.carriedForward && x.team.players.length >= 2 && !used.has(x.team.url) && ok(x),
    );
    if (c) used.add(c.team!.url);
    return c;
  }
  const her = (c: CheckedCitation) => nameKey(c.source.rosterName ?? c.tie.fullName);
  const on = (teams: Team[], c: CheckedCitation) => teams.find((t) => t.url === c.source.url)!;
  /** She leaves her roster; somebody else joins it. */
  const leaves = (c: CheckedCitation) => (teams: Team[]) => {
    const t = on(teams, c);
    t.players = [...t.players.filter((p) => nameKey(rosterName(p)) !== her(c)), { firstName: 'Some', lastName: 'Body', gradYear: null, position: null, playerType: null }];
    return teams;
  };
  /** The roster now spells her first name in a shorter form ("Lily Whelan" as "Lil Whelan"). */
  const respelled = (c: CheckedCitation) => (teams: Team[]) => {
    for (const p of on(teams, c).players) if (nameKey(rosterName(p)) === her(c)) p.firstName = p.firstName.slice(0, 3);
    return teams;
  };
  const carriedUrls = new Set(committed.teams.filter((t) => t.carriedForward).map((t) => t.url));
  /** Every carried roster listed again by the source, with the players it last listed. */
  const refills = (teams: Team[]) => [
    ...teams.filter((t) => !carriedUrls.has(t.url)),
    ...committed.teams.filter((t) => t.carriedForward).map(({ carriedForward, ...t }) => (void carriedForward, structuredClone(t))),
  ];

  const leaving = pick();
  const leavingPast = pick(() => true, 'past');
  const spelled = pick((c) => c.source.rosterName === undefined && c.tie.fullName.split(' ')[0].length >= 5);
  const renamed = pick();
  const moved = pick();
  const both = pick();

  it('the committed copy itself, and the same copy read a week later with nothing changed', () => {
    expect(failures(TEXT)).toEqual([]);
    const later = refetch((t) => t);
    expect(failures(later)).toEqual([]);
    expect(describeChange(committed, parse(later))).toMatchObject({ changed: false, shrunk: [] });
    // Writing again changes nothing, with or without a stored list.
    expect(writeStaleCitations(later, ties).text).toBe(later);
  });

  const cases: Array<[string, (teams: Team[]) => Team[], (file: ClubRostersFile) => void]> = [
    [
      'a tied player leaves her roster',
      leaving ? leaves(leaving) : (t) => t,
      (f) => expect(f.staleCitations?.some((c) => c.playerId === leaving!.tie.playerId && c.kind === 'not-listed')).toBe(true),
    ],
    [
      'every carried roster is listed again, so nothing is carried',
      refills,
      (f) => {
        expect(f.teams.filter((t) => t.carriedForward)).toEqual([]);
        expect(f.notes.filter((n) => n.startsWith('Carried forward '))).toEqual([]);
      },
    ],
    [
      'every carried team is no longer in its league’s list (carried as gone)',
      (teams) => teams.filter((t) => !carriedUrls.has(t.url)),
      (f) => expect(f.teams.filter((t) => t.carriedForward).every((t) => t.carriedForward!.reason === 'gone' && t.carriedForward!.lastListed <= lastRead)).toBe(true),
    ],
    [
      'a tied player leaves AND every carried roster refills',
      (teams) => refills(leaving ? leaves(leaving)(teams) : teams),
      (f) => expect(f.teams.some((t) => t.carriedForward)).toBe(false),
    ],
    [
      'a stale list of several kinds: a player leaves, a roster respells a name, a team is renamed, a team is another club’s, two problems on one citation, a past tie’s roster drops her',
      (teams) => {
        if (leaving) leaves(leaving)(teams);
        if (spelled) respelled(spelled)(teams);
        if (renamed) on(teams, renamed).teamName = `${on(teams, renamed).teamName} Renamed`;
        if (moved) Object.assign(on(teams, moved), { clubId: 'Brand New VBC', clubName: 'Brand New VBC' });
        if (both) {
          leaves(both)(teams);
          Object.assign(on(teams, both), { clubId: 'Another New VBC', clubName: 'Another New VBC' });
        }
        if (leavingPast) leaves(leavingPast)(teams);
        return teams;
      },
      (f) => {
        const kinds = new Set(f.staleCitations?.map((c) => c.kind));
        for (const [c, k] of [[leaving, 'not-listed'], [spelled, 'name-differs'], [renamed, 'team-differs'], [moved, 'club-differs'], [both, 'club-differs'], [leavingPast, 'not-listed']] as const) {
          if (c) expect(f.staleCitations?.some((s) => s.playerId === c.tie.playerId && s.url === c.source.url && s.kind === k), `${c.tie.fullName}: ${k}`).toBe(true);
        }
        if (both) expect(f.staleCitations?.filter((s) => s.playerId === both.tie.playerId && s.url === both.source.url).map((s) => s.kind)).toEqual(['club-differs', 'not-listed']);
        expect(kinds.size).toBeGreaterThanOrEqual(3);
      },
    ],
  ];
  for (const [what, serve, check] of cases) {
    it(`${what}: the written copy passes every expectation, and is committed (not refused)`, () => {
      const text = refetch(serve);
      check(parse(text));
      expect(failures(text)).toEqual([]);
      expect(describeChange(committed, parse(text)).shrunk).toEqual([]);
    });
  }

  it('the stored list is what makes the copy pass: without it the same copy fails, naming each citation', () => {
    const text = refetch((teams) => (leaving ? leaves(leaving)(teams) : teams));
    const file = JSON.parse(text) as Record<string, unknown>;
    if (file.staleCitations === undefined) return; // no tie to move in this copy
    delete file.staleCitations;
    const stripped = failures(`${JSON.stringify(file, null, 1)}\n`);
    expect(stripped.map(([group]) => group)).toEqual(['citations']);
    expect(stripped[0][1].join('\n')).toContain(`${leaving!.tie.fullName} (`);
    // A stored entry excuses only its own kind: storing it as another kind does not.
    const wrongKind = JSON.parse(text) as { staleCitations: Array<{ kind: string }> };
    for (const c of wrongKind.staleCitations) c.kind = c.kind === 'not-listed' ? 'team-differs' : 'not-listed';
    expect(failures(`${JSON.stringify(wrongKind, null, 1)}\n`).map(([group]) => group)).toContain('citations');
  });

  it('a stored citation excuses nothing about the tie’s own quote: a quote naming another player still fails', () => {
    if (!leaving) return;
    const text = refetch(leaves(leaving));
    const edited = structuredClone(clubs);
    for (const a of [...edited.affiliations, ...(edited.jvAffiliations ?? [])]) {
      if (a.playerId !== leaving.tie.playerId) continue;
      for (const s of a.sources) if (s.url === leaving.source.url) s.quote = `${s.quote.slice(0, s.quote.indexOf(' | '))} | Body, Some`;
    }
    expect(failures(text, edited).flatMap(([, f]) => f).join('\n')).toContain('the quote names another player');
  });

  it('a tie a person adds that cites a roster which does not list the player still fails', () => {
    const c = pick() ?? leaving;
    if (!c) return;
    const added: ClubAffiliation = { ...(c.tie as ClubAffiliation), playerId: 'p-new-tie', fullName: 'Nobody Listed', sources: [{ ...(c.source as ClubAffiliation['sources'][number]), quote: `${(c.source.quote ?? '').slice(0, (c.source.quote ?? '').indexOf(' | '))} | Listed, Nobody` }] };
    const view = { ...clubs, affiliations: [...clubs.affiliations, added] };
    const failed = failures(TEXT, view);
    expect(failed.map(([group]) => group)).toEqual(['citations']);
    expect(failed[0][1].join('\n')).toContain('Nobody Listed');
  });

  it('a person who has moved the tie needs to run nothing: a stored entry that is no longer a finding is allowed, and the next write drops it', () => {
    if (!leaving) return;
    const text = refetch(leaves(leaving));
    const view = { ...clubs, affiliations: clubs.affiliations.filter((a) => a.playerId !== leaving.tie.playerId), jvAffiliations: (clubs.jvAffiliations ?? []).filter((a) => a.playerId !== leaving.tie.playerId) };
    expect(failures(text, view)).toEqual([]);
    const rewritten = writeStaleCitations(text, [...view.affiliations, ...view.jvAffiliations]);
    expect(rewritten.stale.some((s) => s.playerId === leaving.tie.playerId)).toBe(false);
  });

  it('keeps the stored list in the content key, so a list that moved is a change', () => {
    if (!leaving) return;
    const later = parse(refetch((t) => t));
    const withList = parse(refetch(leaves(leaving)));
    expect(withList.staleCitations?.length).toBeGreaterThan(0);
    expect(clubRostersContentKey({ ...withList, teams: later.teams })).not.toBe(clubRostersContentKey(later));
  });

  it('a roster the source empties is carried forward: no finding, no stored list for it, and the tie is named apart, with the read days', () => {
    const c = pick();
    if (!c) return;
    const text = refetch((teams) => {
      on(teams, c).players = [];
      return teams;
    });
    const file = parse(text);
    expect(on(file.teams, c).carriedForward).toEqual({ reason: 'emptied', lastListed: lastRead, since: day(7).slice(0, 10) });
    expect((file.staleCitations ?? []).filter((s) => s.url === c.source.url)).toEqual([]);
    expect(failures(text)).toEqual([]);
    const carried = findCarriedTies(ties, file).filter((x) => x.url === c.source.url);
    expect(carried.length).toBeGreaterThan(0);
    expect(formatCarriedTies(carried)).toContain(`since ${day(7).slice(0, 10)}; the players are those of the read of ${lastRead}`);
  });
});

/**
 * Every module a build reaches, walked from what the build starts from (as tests/build-watch-paths.test.ts walks it): the
 * kept copies of the club rosters name players who are on no tracked roster, so none may be imported, read or rendered, and
 * the weekly commit of one data/volleyball/ file therefore changes what the volleyball Worker serves not at all.
 */
describe('the kept roster copy is outside every build', () => {
  const entries = [
    ...sourceFiles(path.join(REPO, 'app')),
    ...sourceFiles(path.join(REPO, 'components')),
    ...['proxy.ts', 'cloudflare.config.ts', 'next.config.ts', 'vite.config.ts'].map((f) => path.join(REPO, f)),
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
    for (const own of ['lib/players/club-rosters.ts', 'lib/players/moved-ties.ts', 'lib/players/club-rosters-change.ts']) expect(rels, own).not.toContain(own);
  });

  it('is named, in the code the build runs, by no file path', () => {
    const naming = [...reached].filter((f) => /\.(ts|tsx|js|mjs|jsx)$/.test(f) && /club-rosters/.test(stripComments(readFileSync(f, 'utf8'))));
    expect(naming.map((f) => repoPath(f, REPO))).toEqual([]);
  });
});
