/**
 * The weekly roster check's report of moved ties (lib/players/moved-ties.ts), on made-up rosters and ties: a player
 * who moved to another team of her club, a roster that lists nobody she is, a roster that was emptied, a roster the
 * copy no longer has, a past season's citation (not a finding), a form of her name the comparison treats as hers (not
 * a finding), and the report a person reads. Then the committed copy and ties, which must be clean today.
 */

import { readFileSync } from 'node:fs';
import path from 'node:path';

import { describe, expect, it } from 'vitest';

import { ClubRostersFileSchema, clubKey, rosterName, type ClubRostersFile } from '../lib/players/club-rosters';
import { clubRostersContentKey } from '../lib/players/club-rosters-change';
import { nameKey } from '../lib/players/name-compare';
import { findCarriedTies, findMovedTies, formatCarriedTies, formatMovedTies, staleCitationsOf, withStaleCitations, type TieToCheck } from '../lib/players/moved-ties';
import { rosterUrl } from '../lib/sources/tm2sign';
import { carryForward } from '../scripts/lib/club-rosters-carry.mjs';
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

const kinds = (ties: TieToCheck[], teams: Team[]) => findMovedTies(ties, copy(teams)).map((f) => `${f.fullName}: ${f.kind}`);

describe('findMovedTies', () => {
  const home = team(100, { name: 'Rock 16 Red', players: [['Ann', 'Lee'], ['Bea', 'Cruz']] });

  it('finds nothing where every cited roster still lists its player', () => {
    expect(kinds([tie('Ann Lee', 100), tie('Bea Cruz', 100)], [home])).toEqual([]);
  });

  it('names a player whose cited roster lists others, with the team of her club that lists her now', () => {
    const other = team(101, { name: 'Rock 16 Blue', players: [['Cy', 'Day'], ['Dee', 'Fox']] });
    const moved = findMovedTies([tie('Dee Fox', 100)], copy([home, other]));
    expect(moved).toHaveLength(1);
    expect(moved[0]).toMatchObject({ kind: 'not-listed', fullName: 'Dee Fox', teamSlug: 'gunn', club: 'rock', clubTeam: 'Rock 16 Red', url: rosterUrl(100), citedTeam: 'Rock 16 Red', rosterPlayers: 2 });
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
    expect(found.map((f) => `${f.fullName}: ${f.kind} ${f.rosterPlayers} ${f.citedTeam}`)).toEqual(['Ann Lee: not-listed 0 Rock 17', 'Bea Cruz: roster-gone null null']);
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

  it('leaves out a past tie, and a citation of a season the copy does not keep', () => {
    expect(kinds([tie('Dee Fox', 100, { status: 'past' }), tie('Eve Fox', 191405, { season: '2023-24' })], [home])).toEqual([]);
    // The same address with a kept season is the finding; a source that gives no season is checked too.
    expect(kinds([tie('Eve Fox', 191405, { season: '2025-26' }), tie('Fay Fox', 191406, { season: null })], [home])).toEqual(['Eve Fox: roster-gone', 'Fay Fox: roster-gone']);
  });

  it('ignores a source that is not a TM2Sign league roster', () => {
    const t = tie('Dee Fox', 100);
    t.sources = [
      { url: 'https://example.com/team', kind: 'league-roster', sourceDate: '2026-27' },
      { url: rosterUrl(100), kind: 'club-site', sourceDate: '2026-27' },
    ];
    expect(findMovedTies([t], copy([home]))).toEqual([]);
  });

  describe('a form of her name the comparison treats as hers is no finding', () => {
    it('the same name once folded (accents, case, hyphens)', () => {
      expect(kinds([tie('Zoe O’Brien-Smith', 100)], [team(100, { players: [['ZOË', 'OBrien Smith']] })])).toEqual([]);
    });
    it('a nickname or a middle name, by the comparison’s own rule (isAnotherFormOf)', () => {
      expect(kinds([tie('Giuliana Rossi', 100), tie('Ranvijay Abhimanyu Sinha', 100)], [team(100, { players: [['Gigi', 'Rossi'], ['Ranvijay', 'Sinha']] })])).toEqual([]);
    });
    it('the spelling the tie says the roster uses (rosterName)', () => {
      expect(kinds([tie('Elle Martin', 100, { rosterName: 'Elle Maslin' })], [team(100, { players: [['Elle', 'Maslin']] })])).toEqual([]);
    });
    it('but not a different first name on the same surname', () => {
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

  it('says where she is now when that team is carried, and ignores past ties and past seasons', () => {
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
        'Ties whose cited league roster no longer lists the player (copy read 2026-12-15T10:00:00.000Z): 2 (1 on a roster that changed, 1 roster gone from the copy)',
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
    expect(formatMovedTies([], copy([]))).toBe('Ties whose cited league roster no longer lists the player (copy read 2026-12-15T10:00:00.000Z): 0 (0 on a roster that changed, 0 roster gone from the copy)\n');
  });
});

describe('the stored list: a refetch the weekly check commits passes the suite whatever the league did', () => {
  const raw = JSON.parse(readFileSync('data/volleyball/club-rosters.json', 'utf8')) as Record<string, unknown>;
  const committed = ClubRostersFileSchema.parse(raw);
  const clubs = clubsViewOf('volleyball');
  const ties = [...clubs.affiliations, ...(clubs.jvAffiliations ?? [])];
  const current = ties.filter((t) => t.status === 'current');
  const byUrl = new Map(committed.teams.map((t) => [t.url, t]));
  /** Current ties of the 2026 league's rosters, one with a tie to a roster of 3 or more players for each case below. */
  const citing = (min: number) => current.flatMap((a) => a.sources.filter((s) => s.kind === 'league-roster' && byUrl.has(s.url) && !byUrl.get(s.url)!.carriedForward && byUrl.get(s.url)!.players.length >= min).map((s) => ({ a, s })));

  /** The three copy-dependent expectations of tests/club-rosters-file.test.ts's block, for one citation. */
  function unbacked(file: ClubRostersFile, a: TieToCheck, s: TieToCheck['sources'][number]): boolean {
    const team = file.teams.find((t) => t.url === s.url);
    if (team === undefined) return false; // not cited as a kept roster: the block never reaches it
    const listedAs = s.rosterName ?? a.fullName;
    return (
      file.clubSlugs[clubKey(team)] !== a.club ||
      !team.players.some((p) => nameKey(rosterName(p)) === nameKey(listedAs)) ||
      !(s.quote ?? '').startsWith(`${team.teamName} (${team.division}) | `)
    );
  }
  /** The test's logic: every citation is backed or named in the stored list, and every finding is named. */
  function suitePasses(file: ClubRostersFile): boolean {
    const stored = new Set((file.staleCitations ?? []).map((c) => `${c.playerId}\n${c.url}`));
    const storedKinds = new Set((file.staleCitations ?? []).map((c) => `${c.playerId}\n${c.url}\n${c.kind}`));
    const backed = ties.every((a) => a.sources.every((s) => stored.has(`${a.playerId}\n${s.url}`) || !unbacked(file, a, s)));
    return backed && findMovedTies(ties, file).every((f) => storedKinds.has(`${f.playerId}\n${f.url}\n${f.kind}`));
  }
  /** What `pnpm moved-club-ties:volleyball --write` does to a refetched copy. */
  function written(refetched: ClubRostersFile): ClubRostersFile {
    return ClubRostersFileSchema.parse(withStaleCitations(JSON.parse(JSON.stringify(refetched)), staleCitationsOf(findMovedTies(ties, refetched))));
  }
  /**
   * A refetch of the committed copy in which `change` happened at the source to one team a tie cites, written as the fetch
   * writes it: the teams read fresh (nothing carried), then scripts/lib/club-rosters-carry.mjs keeps what an earlier copy
   * listed for a team the source emptied or dropped. `carry: false` is a copy as written before the carry rule.
   */
  const refetch = (change: (f: ClubRostersFile, url: string, a: TieToCheck) => void, { carry = true, min = 1 }: { carry?: boolean; min?: number } = {}): ClubRostersFile => {
    const f = structuredClone(committed);
    // What the source serves now: a team carried as emptied serves nobody, one carried as gone is not served.
    f.teams = f.teams
      .filter((t) => t.carriedForward?.reason !== 'gone')
      .map(({ carriedForward, ...t }) => (carriedForward ? { ...t, players: [] } : t));
    const { a, s } = citing(min)[0];
    change(f, s.url, a);
    if (carry) {
      const out = carryForward({ previous: committed as never, teams: f.teams as never, leagues: f.leagues as never, readLeagues: new Set(f.leagues.map((l) => l.id)), today: '2026-12-19' });
      f.teams = out.teams as never;
      f.leagues = out.leagues as never;
    }
    f.fetchedAt = '2026-12-19T10:30:00.000Z';
    f.counts = { ...f.counts, teams: f.teams.length, players: f.teams.reduce((n, t) => n + t.players.length, 0) };
    return f;
  };

  it('the committed copy is as the command writes it: nothing stale, no key, and the suite passes', () => {
    expect(committed.staleCitations).toBeUndefined();
    expect(Object.keys(written(committed))).toEqual(Object.keys(raw));
    expect(JSON.stringify(withStaleCitations(raw, staleCitationsOf(findMovedTies(ties, committed))), null, 1)).toBe(JSON.stringify(raw, null, 1));
    expect(suitePasses(committed)).toBe(true);
  });

  type Change = (f: ClubRostersFile, url: string, a: TieToCheck) => void;
  const team_ = (f: ClubRostersFile, url: string) => f.teams.find((t) => t.url === url)!;
  const leave: Change = (f, url, a) => void (team_(f, url).players = team_(f, url).players.filter((p) => nameKey(rosterName(p)) !== nameKey(a.fullName)).concat([{ firstName: 'Some', lastName: 'Body', gradYear: null, position: null, playerType: null }]));
  const empty: Change = (f, url) => void (team_(f, url).players = []);
  const drop: Change = (f, url) => void (f.teams = f.teams.filter((t) => t.url !== url));
  const cases: Array<[string, string, Change, { carry?: boolean }]> = [
    ['a tied player leaves her cited roster', 'not-listed', leave, {}],
    ['a cited team is renamed', 'team-differs', (f, url) => void (team_(f, url).teamName = 'A New Name'), {}],
    ['a cited team is another club’s now', 'club-differs', (f, url) => void Object.assign(team_(f, url), { clubId: 'Brand New VBC', clubName: 'Brand New VBC' }), {}],
    // The shapes that outlive the carry rule: a copy written before it, a team the fetch never kept.
    ['a copy written before the carry rule, with the cited roster emptied', 'not-listed', empty, { carry: false }],
    ['a cited roster the fetch did not keep (a read-once skip, or never listed anyone)', 'roster-gone', drop, { carry: false }],
  ];
  for (const [what, kind, change, opts] of cases) {
    it(`${what}: the written copy passes, and fails with the list removed`, () => {
      const after = written(refetch(change, opts));
      expect(after.staleCitations?.map((c) => c.kind)).toContain(kind);
      expect(after.staleCitations!.every((c, i, all) => i === 0 || `${all[i - 1].playerId}${all[i - 1].url}${all[i - 1].kind}` < `${c.playerId}${c.url}${c.kind}`)).toBe(true);
      expect(suitePasses(after)).toBe(true);
      const stripped = ClubRostersFileSchema.parse(JSON.parse(JSON.stringify({ ...after, staleCitations: undefined })));
      expect(suitePasses(stripped)).toBe(false);
    });
  }

  // As the real fetch writes them (carried forward): the roster still lists her, so no finding, no stored list, and the suite
  // passes on its own; the report names the tie in its own section.
  for (const [what, change, reason] of [
    ['a cited roster is emptied', empty, 'emptied'],
    ['a cited roster disappears from the league', drop, 'gone'],
  ] as const) {
    it(`${what}: carried forward, so no finding and no stored list, and the tie is reported as resting on a carried roster`, () => {
      const refetched = refetch(change);
      const { s } = citing(1)[0];
      expect(team_(refetched, s.url).carriedForward).toEqual({ reason, lastListed: '2026-12-12', since: '2026-12-19' });
      const after = written(refetched);
      expect(after.staleCitations).toBeUndefined();
      expect(suitePasses(after)).toBe(true);
      const carried = findCarriedTies(ties, after).filter((c) => c.url === s.url);
      expect(carried.length).toBeGreaterThan(0);
      expect(carried[0]).toMatchObject({ reason, lastListed: '2026-12-12', since: '2026-12-19' });
      expect(formatCarriedTies(carried)).toContain('since 2026-12-19; the players are those of the read of 2026-12-12');
    });
  }

  it('reports the ties on the committed copy’s carried rosters, and none as a finding', () => {
    const carried = findCarriedTies(ties, committed);
    expect(committed.teams.filter((t) => t.carriedForward).length).toBeGreaterThan(0);
    expect(carried.length).toBeGreaterThan(0);
    for (const c of carried) expect(byUrl.get(c.url)!.carriedForward, c.fullName).toBeDefined();
    expect(findMovedTies(ties, committed)).toEqual([]);
  });

  it('a person who has moved the tie needs to run nothing: a stored entry that is no longer a finding is allowed, and the next write drops it', () => {
    const after = written(refetch(leave));
    const stale = after.staleCitations!;
    const fixed = { ...after, staleCitations: [...stale, { playerId: 'p-moved-away', url: rosterUrl(1), kind: 'not-listed' as const }].sort((x, y) => x.playerId.localeCompare(y.playerId)) };
    expect(suitePasses(ClubRostersFileSchema.parse(fixed))).toBe(true);
    expect(written(committed).staleCitations).toBeUndefined();
  });

  it('a tie a person adds that cites a roster which does not list the player still fails', () => {
    const { a, s } = citing(1)[0];
    const added: TieToCheck = { ...a, playerId: 'p-new-tie', fullName: 'Nobody Listed', sources: [{ ...s, quote: s.quote }] };
    const file = committed;
    const found = findMovedTies([...ties, added], file);
    expect(found.map((f) => f.playerId)).toEqual(['p-new-tie']);
    expect(found.every((f) => (file.staleCitations ?? []).some((c) => c.playerId === f.playerId && c.url === f.url))).toBe(false);
  });

  it('keeps the stored list in the content key, so a list that moved is a change', () => {
    const [base, withList] = [committed, written(refetch(leave))];
    expect(clubRostersContentKey(base)).not.toBe(clubRostersContentKey(withList));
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
