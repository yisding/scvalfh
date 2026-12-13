/**
 * data/volleyball/club-recruiting.json and its reader, lib/players/club-recruiting.ts (DESIGN §43.6; owner decision,
 * 2026-12-13): the recruiting pages and commitments a club team's season page shows for a player of no tracked roster.
 *
 *   - the rule (`recruitingOf`, `classesOfTeam`), on lists built in memory;
 *   - the contract (`ClubRecruitingFileSchema`): what a file may hold;
 *   - the committed file: each list is a club with a record and teams on the league rosters; each kept player is one
 *     the read would keep today (`selectListed` over the committed league rosters: a name once on her club's list, on
 *     one team of the club a season, in an age group that admits her class), so a page cannot land on two girls of a
 *     name;
 *   - the file reaches a build through its one reader, which reads it at build time in the volleyball build alone.
 *
 * Structural: no count of the file is pinned.
 */
import { readFileSync } from 'node:fs';
import path from 'node:path';

import { describe, expect, it } from 'vitest';

import {
  CLUB_RECRUITING_PATH,
  ClubRecruitingFileSchema,
  PLAYING_UP,
  classesOfTeam,
  indexClubRecruiting,
  recruitingOf,
  type ClubRecruitingFile,
} from '../lib/players/club-recruiting';
import { nameKey } from '../lib/players/name-compare';
import { selectListed } from '../lib/sources/sportsrecruits-club';
import { rosterTeams } from '../scripts/fetch-club-recruiting.mjs';
import { REPO } from './helpers';
import { repoPath, sourceFiles, stripComments } from './import-graph';

const url = (id: string) => `https://my.sportsrecruits.com/athlete/${id}`;
const LIST = 'https://my.sportsrecruits.com/organization/example_club/embed/?type=players&teamid=all';

const file = (players: ClubRecruitingFile['players'], lists: ClubRecruitingFile['lists'] = [{ club: 'example-club', name: 'Example Club', url: LIST, listed: players.length }]): ClubRecruitingFile => ({
  builtBy: 'a test',
  fetchedAt: '2026-12-13T00:00:00.000Z',
  notes: ['a note'],
  lists,
  players,
});

describe('classesOfTeam', () => {
  it('admits the two classes of the oldest age, to PLAYING_UP classes younger than the youngest age’s own', () => {
    // The 2027 league's 16s: 2029, and the girls of 2028 born in July or August (the kept copy's classYears).
    expect(classesOfTeam('2026-27', [16])).toEqual({ first: 2028, last: 2029 + PLAYING_UP });
    expect(classesOfTeam('2025-26', [18])).toEqual({ first: 2025, last: 2026 + PLAYING_UP });
    // A team entered in two age groups: from the older one's classes.
    expect(classesOfTeam('2026-27', [18, 17])).toEqual({ first: 2026, last: 2028 + PLAYING_UP });
  });

  it('is null with no age or a season that is not two years', () => {
    expect(classesOfTeam('2026-27', [])).toBeNull();
    expect(classesOfTeam('2027', [16])).toBeNull();
  });
});

describe('recruitingOf', () => {
  const kept = indexClubRecruiting(
    file([
      { club: 'example-club', name: 'Ada Alpha', classYear: 2029, url: url('ada_alpha'), commitment: 'Example University' },
      { club: 'example-club', name: 'Bea Beta', classYear: 2027, url: url('bea_beta') },
      { club: 'example-club', name: 'Twin Name', classYear: 2029, url: url('twin_name') },
      { club: 'example-club', name: 'Twin Name', classYear: 2030, url: url('twin_name2') },
    ]),
  );
  const classes = { first: 2028, last: 2031 };

  it('finds a roster name the list gives once, case and accents aside, with a class the team admits', () => {
    const found = recruitingOf(kept, 'example-club', classes, ['ADA ALPHA', 'Nobody Here']);
    expect([...found.keys()]).toEqual([nameKey('Ada Alpha')]);
    expect(found.get(nameKey('Ada Alpha'))).toEqual({ name: 'Ada Alpha', classYear: 2029, url: url('ada_alpha'), commitment: 'Example University' });
  });

  it('finds nothing for a class the team does not admit, a name the list gives twice, another club, no club or no classes', () => {
    expect(recruitingOf(kept, 'example-club', classes, ['Bea Beta']).size).toBe(0);
    expect(recruitingOf(kept, 'example-club', { first: 2027, last: 2027 }, ['Bea Beta']).size).toBe(1);
    expect(recruitingOf(kept, 'example-club', classes, ['Twin Name']).size).toBe(0);
    expect(recruitingOf(kept, 'another-club', classes, ['Ada Alpha']).size).toBe(0);
    expect(recruitingOf(kept, null, classes, ['Ada Alpha']).size).toBe(0);
    expect(recruitingOf(kept, 'example-club', null, ['Ada Alpha']).size).toBe(0);
  });

  it('gives a player with no commitment none', () => {
    expect(recruitingOf(kept, 'example-club', { first: 2027, last: 2027 }, ['Bea Beta']).get(nameKey('Bea Beta'))?.commitment).toBeNull();
  });
});

describe('ClubRecruitingFileSchema', () => {
  const ok = { club: 'example-club', name: 'Ada Alpha', classYear: 2029, url: url('ada_alpha') };
  const issues = (f: unknown) => {
    const r = ClubRecruitingFileSchema.safeParse(f);
    return r.success ? [] : r.error.issues.map((i) => `${i.path.join('.')}: ${i.message}`);
  };

  it('takes a list a club and its players', () => {
    expect(issues(file([ok, { ...ok, name: 'Bea Beta', url: url('bea_beta'), commitment: 'Example University' }]))).toEqual([]);
  });

  it('refuses a profile or a list on another host or of another shape, and any field it does not name', () => {
    expect(issues(file([{ ...ok, url: 'https://example.com/athlete/ada_alpha' }]))).toHaveLength(1);
    expect(issues(file([{ ...ok, url: 'https://my.sportsrecruits.com/organization/example_club' }]))).toHaveLength(1);
    expect(issues(file([ok], [{ club: 'example-club', name: 'Example Club', url: 'https://sportsrecruits.com/organization/example_club', listed: 1 }]))).toHaveLength(1);
    expect(issues(file([{ ...ok, position: 'Setter' } as never]))).toHaveLength(1);
    expect(issues(file([{ ...ok, commitment: ' ' }]))).toHaveLength(1);
  });

  it('refuses two lists for a club, a player of a club with no list, a profile twice, and a name with no letter', () => {
    const list = { club: 'example-club', name: 'Example Club', url: LIST, listed: 1 };
    expect(issues(file([ok], [list, list]))).toEqual(['lists.1.club: one list a club']);
    expect(issues(file([{ ...ok, club: 'another-club' }]))).toEqual(['players.0.club: a player of a club with no list']);
    expect(issues(file([ok, { ...ok, name: 'Ada A. Alpha' }]))).toEqual(['players.1.url: a profile kept twice for one club']);
    expect(issues(file([{ ...ok, name: '…' }]))).toEqual(['players.0.name: a name with no letter']);
  });
});

describe('the committed file', () => {
  const committed = ClubRecruitingFileSchema.parse(JSON.parse(readFileSync(path.join(REPO, CLUB_RECRUITING_PATH), 'utf8')));
  const rosters = JSON.parse(readFileSync(path.join(REPO, 'data', 'volleyball', 'club-rosters.json'), 'utf8')) as Parameters<typeof rosterTeams>[0];
  const clubs = (JSON.parse(readFileSync(path.join(REPO, 'data', 'volleyball', 'clubs.json'), 'utf8')) as { clubs: { slug: string }[] }).clubs;
  const teams = rosterTeams(rosters);

  it('lists clubs with a record and teams on the league rosters, each list with players', () => {
    expect(committed.lists.length).toBeGreaterThan(0);
    for (const l of committed.lists) {
      expect(clubs.some((c) => c.slug === l.club), l.club).toBe(true);
      expect(teams.get(l.club)?.length ?? 0, l.club).toBeGreaterThan(0);
      expect(l.listed, l.club).toBeGreaterThan(0);
      expect(committed.players.filter((p) => p.club === l.club).length, l.club).toBeLessThanOrEqual(l.listed);
    }
  });

  it('keeps only players the read would keep today: a name once on the list, on one team of the club a season, her class admitted', () => {
    expect(committed.players.length).toBeGreaterThan(0);
    for (const l of committed.lists) {
      const hers = committed.players.filter((p) => p.club === l.club);
      const kept = selectListed(hers.map((p) => ({ team: null, name: p.name, classYear: p.classYear, url: p.url })), teams.get(l.club) ?? []);
      const keptUrls = new Set(kept.map((r) => r.player.url));
      expect(hers.filter((p) => !keptUrls.has(p.url)).map((p) => p.name), l.club).toEqual([]);
    }
  });

  it('names a college only in plain words, never an address or markup', () => {
    for (const p of committed.players) {
      if (p.commitment === undefined) continue;
      expect(p.commitment, p.name).not.toMatch(/https?:|<|>|•/);
      expect(p.commitment.length, p.name).toBeLessThan(80);
    }
  });
});

describe('the file reaches a build through its one reader', () => {
  const files = [...sourceFiles(path.join(REPO, 'app')), ...sourceFiles(path.join(REPO, 'components')), ...sourceFiles(path.join(REPO, 'lib'))].filter((f) => /\.(ts|tsx|js|mjs|jsx)$/.test(f));

  it('is named, in code, by lib/players/club-recruiting.ts and no other file of the app, the components or lib', () => {
    const naming = files.filter((f) => /club-recruiting\.json/.test(stripComments(readFileSync(f, 'utf8'))));
    expect(naming.map((f) => repoPath(f, REPO))).toEqual(['lib/players/club-recruiting.ts']);
  });

  it('is read with node:fs inside the volleyball branch, never imported', () => {
    const code = stripComments(readFileSync(path.join(REPO, 'lib', 'players', 'club-recruiting.ts'), 'utf8'));
    expect(code.match(/data\/[a-z-]+\/club-recruiting\.json/g)).toEqual(['data/volleyball/club-recruiting.json']);
    expect(code).not.toMatch(/from\s+['"][^'"]*\.json['"]|import\(\s*['"][^'"]*\.json['"]/);
    expect(code).toContain("process.env.SCVAL_SPORT === 'volleyball'");
  });
});
