/**
 * src/store/clubs/league-rosters.ts: the kept copy of the NCVA league's team rosters as a club team's season page reads it
 * (DESIGN §43; owner decision, 2026-12-13). Pure functions on copies built in memory, then the committed copy held to
 * what the pages need of it: a roster for the teams of the committed event files, found by the rows they are entered
 * under.
 */
import { readFileSync } from 'node:fs';
import path from 'node:path';

import { afterEach, describe, expect, it, vi } from 'vitest';

import { ClubRostersFileSchema } from '../../../src/ingest/club-rosters/club-rosters';
import { LEAGUE_ROSTERS_PATH, leagueRosters, readLeagueRosters } from '../../../src/store/clubs/league-rosters';
import { indexLeagueRosters, rosterOfRows } from '../../../src/domain/clubs/league-rosters';
import type { LeagueRostersCopy } from '../../../src/domain/clubs/league-rosters';
import { REPO } from '../../support/helpers';
import { rosterUrl } from '../../../src/ingest/sources/tm2sign/requests';

const team = (league: string, id: number, names: Array<[string, string]>, more: Partial<LeagueRostersCopy['teams'][number]> = {}): LeagueRostersCopy['teams'][number] => ({
  league,
  url: rosterUrl(id),
  players: names.map(([firstName, lastName]) => ({ firstName, lastName })),
  ...more,
});

const copy = (teams: LeagueRostersCopy['teams']): LeagueRostersCopy => ({
  fetchedAt: '2026-12-12T06:05:40.108Z',
  leagues: [
    { id: 'l26', clubSeason: '2025-26' },
    { id: 'l27', clubSeason: '2026-27' },
    { id: 'undated' },
  ],
  teams,
});

describe('indexLeagueRosters', () => {
  it('finds a team’s roster by its row id in its league’s club season, and in no other season', () => {
    const r = indexLeagueRosters(copy([team('l26', 11, [['Ann', 'Lee']]), team('l27', 21, [['Bo', 'Park']])]));
    expect(r.fetchedAt).toBe('2026-12-12T06:05:40.108Z');
    expect(r.ofRow('2025-26', 11)?.players.map((p) => p.name)).toEqual(['Ann Lee']);
    expect(r.ofRow('2026-27', 11)).toBeUndefined();
    expect(r.ofRow('2026-27', 21)?.players.map((p) => p.name)).toEqual(['Bo Park']);
    expect(r.ofRow('2025-26', 99)).toBeUndefined();
  });

  it('prints a name as the roster spells it, spaces collapsed, each spelling once, and no blank row', () => {
    const r = indexLeagueRosters(
      copy([
        team('l26', 11, [
          ['YuEn   (Aries)', 'Ng'],
          [' MURIEL', 'HARRIS '],
          ['hannah', 'wu'],
          ['Solo', ''],
          ['', ''],
          ['MURIEL', 'HARRIS'],
        ]),
      ]),
    );
    expect(r.ofRow('2025-26', 11)!.players).toEqual([
      { firstName: 'YuEn (Aries)', lastName: 'Ng', name: 'YuEn (Aries) Ng', number: null },
      { firstName: 'MURIEL', lastName: 'HARRIS', name: 'MURIEL HARRIS', number: null },
      { firstName: 'hannah', lastName: 'wu', name: 'hannah wu', number: null },
      { firstName: 'Solo', lastName: '', name: 'Solo', number: null },
    ]);
  });

  it('gives a player her jersey number where the copy has one, 0 included, and null where it has none', () => {
    const r = indexLeagueRosters(
      copy([
        {
          ...team('l26', 11, []),
          players: [
            { firstName: 'Ann', lastName: 'Lee', number: 7 },
            { firstName: 'Bo', lastName: 'Park', number: 0 },
            { firstName: 'Cy', lastName: 'Ng' },
          ],
        },
      ]),
    );
    expect(r.ofRow('2025-26', 11)!.players.map((p) => [p.name, p.number])).toEqual([
      ['Ann Lee', 7],
      ['Bo Park', 0],
      ['Cy Ng', null],
    ]);
    // A spelling the roster gives twice is one player, with the first number given for her.
    const twice = indexLeagueRosters(
      copy([{ ...team('l26', 12, []), players: [{ firstName: 'Ann', lastName: 'Lee' }, { firstName: 'Ann', lastName: 'Lee', number: 7 }, { firstName: 'Ann', lastName: 'Lee', number: 9 }] }]),
    );
    expect(twice.ofRow('2025-26', 12)!.players.map((p) => [p.name, p.number])).toEqual([['Ann Lee', 7]]);
  });

  it('leaves out a team of a league with no club season, and a team whose page is not a TM2Sign roster', () => {
    const r = indexLeagueRosters(copy([team('undated', 11, [['Ann', 'Lee']]), { ...team('l26', 12, [['Bo', 'Park']]), url: 'https://example.org/roster/12' }]));
    expect(r.ofRow('2025-26', 11)).toBeUndefined();
    expect(r.ofRow('2025-26', 12)).toBeUndefined();
  });

  it('gives a row of the same registered team the roster that was read, but never over a roster of its own', () => {
    const r = indexLeagueRosters(
      copy([team('l26', 11, [['Ann', 'Lee']], { sameRoster: [12, 13] }), team('l26', 13, [['Own', 'Roster']])]),
    );
    expect(r.ofRow('2025-26', 12)).toBe(r.ofRow('2025-26', 11));
    expect(r.ofRow('2025-26', 13)!.players.map((p) => p.name)).toEqual(['Own Roster']);
  });

  it('says when a roster’s players are carried from an earlier read', () => {
    const r = indexLeagueRosters(copy([team('l27', 21, [['Bo', 'Park']], { carriedForward: { lastListed: '2026-11-27' } }), team('l27', 22, [['Cy', 'Diaz']])]));
    expect(r.ofRow('2026-27', 21)!.lastListed).toBe('2026-11-27');
    expect(r.ofRow('2026-27', 22)!.lastListed).toBeNull();
  });
});

describe('rosterOfRows', () => {
  const r = indexLeagueRosters(
    copy([
      team('l26', 11, [['Ann', 'Lee'], ['Bo', 'Park']], { sameRoster: [12] }),
      team('l26', 14, [['Zoë', 'O’Brien'], ['Bo', 'Park'], ['Cy', 'Diaz']]),
      team('l26', 15, []),
      team('l26', 16, [['Old', 'Name']], { carriedForward: { lastListed: '2026-11-27' } }),
      team('l26', 17, [['Older', 'Name']], { carriedForward: { lastListed: '2026-11-20' } }),
    ]),
  );

  it('is the union of the rows’ rosters, in order, each player once (two rows of one roster are one roster)', () => {
    expect(rosterOfRows(r, '2025-26', [11, 12]).players.map((p) => p.name)).toEqual(['Ann Lee', 'Bo Park']);
    expect(rosterOfRows(r, '2025-26', [11, 14]).players.map((p) => p.name)).toEqual(['Ann Lee', 'Bo Park', 'Zoë O’Brien', 'Cy Diaz']);
  });

  it('keeps a player’s number, and takes the first one given for a player two rosters list', () => {
    const two = indexLeagueRosters(
      copy([
        { ...team('l26', 31, []), players: [{ firstName: 'Ann', lastName: 'Lee' }, { firstName: 'Bo', lastName: 'Park', number: 4 }] },
        { ...team('l26', 32, []), players: [{ firstName: 'ANN', lastName: 'LEE', number: 9 }, { firstName: 'Bo', lastName: 'Park', number: 12 }, { firstName: 'Cy', lastName: 'Diaz', number: 1 }] },
      ]),
    );
    expect(rosterOfRows(two, '2025-26', [31, 32]).players.map((p) => [p.name, p.number])).toEqual([
      ['Ann Lee', 9],
      ['Bo Park', 4],
      ['Cy Diaz', 1],
    ]);
  });

  it('tells a team with no kept roster from one whose roster lists nobody', () => {
    expect(rosterOfRows(r, '2025-26', [99])).toEqual({ kept: false, players: [], lastListed: null });
    expect(rosterOfRows(r, '2025-26', [15])).toEqual({ kept: true, players: [], lastListed: null });
    expect(rosterOfRows(r, '2026-27', [11]).kept).toBe(false);
  });

  it('is carried only when every roster that lists a player is, and then by the latest day', () => {
    expect(rosterOfRows(r, '2025-26', [16]).lastListed).toBe('2026-11-27');
    expect(rosterOfRows(r, '2025-26', [16, 17]).lastListed).toBe('2026-11-27');
    expect(rosterOfRows(r, '2025-26', [16, 15]).lastListed).toBe('2026-11-27');
    expect(rosterOfRows(r, '2025-26', [16, 11]).lastListed).toBeNull();
  });
});

describe('leagueRosters (the build’s read)', () => {
  afterEach(() => vi.unstubAllEnvs());

  it('is empty in every build but volleyball’s, and reads nothing there', () => {
    for (const sport of ['field-hockey', 'soccer', 'basketball', 'val-soccer']) {
      vi.stubEnv('SCVAL_SPORT', sport);
      const r = leagueRosters();
      expect(r.fetchedAt, sport).toBeNull();
      expect(r.ofRow('2025-26', 249025), sport).toBeUndefined();
    }
  });

  it('throws, naming the file, where the project folder has none', () => {
    expect(() => readLeagueRosters(path.join(REPO, 'tests'))).toThrow(/cannot read data\/volleyball\/club-rosters\.json/);
  });

  it('reads the committed copy: every TM2Sign team of a league with a club season is found by its row', () => {
    const file = ClubRostersFileSchema.parse(JSON.parse(readFileSync(path.join(REPO, LEAGUE_ROSTERS_PATH), 'utf8')));
    const r = readLeagueRosters(REPO);
    expect(r.fetchedAt).toBe(file.fetchedAt);
    const seasonOf = new Map(file.leagues.map((l) => [l.id, l.clubSeason]));
    let found = 0;
    for (const t of file.teams) {
      const season = seasonOf.get(t.league);
      expect(season, t.teamName).toBeDefined();
      const kept = r.ofRow(season!, t.teamId as number);
      expect(kept?.url, t.teamName).toBe(t.url);
      expect(kept!.players.length, t.teamName).toBeLessThanOrEqual(t.players.length);
      expect(kept!.lastListed, t.teamName).toBe(t.carriedForward?.lastListed ?? null);
      for (const id of t.sameRoster ?? []) expect(r.ofRow(season!, id)?.url, `${t.teamName} ${id}`).toBe(t.url);
      found += 1;
    }
    expect(found).toBeGreaterThan(1000);
  });

  it('keeps for a player her two names and her jersey number, and nothing a page could print beyond them', () => {
    const file = JSON.parse(readFileSync(path.join(REPO, LEAGUE_ROSTERS_PATH), 'utf8')) as { teams: Array<{ players: Array<Record<string, unknown>> }> };
    let numbered = 0;
    let players = 0;
    for (const t of file.teams) {
      for (const p of t.players) {
        players += 1;
        const keys = Object.keys(p).sort();
        if ('number' in p) {
          numbered += 1;
          expect(keys).toEqual(['firstName', 'gradYear', 'lastName', 'number', 'playerType', 'position']);
          expect(Number.isInteger(p.number) && (p.number as number) >= 0 && (p.number as number) <= 999, JSON.stringify(p)).toBe(true);
        } else {
          expect(keys).toEqual(['firstName', 'gradYear', 'lastName', 'playerType', 'position']);
        }
        expect([p.gradYear, p.playerType, p.position]).toEqual([null, null, null]);
      }
    }
    // The committed copy: nearly every player has a number (a carried roster, or a player the source dropped since, has none).
    expect(numbered / players).toBeGreaterThan(0.9);
  });
});
