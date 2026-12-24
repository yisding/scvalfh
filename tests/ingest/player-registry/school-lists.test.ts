/**
 * A school's own list of a squad, in one shape whichever file holds it (src/ingest/player-registry/school-lists.ts): the varsity
 * lists of data/<sport>/rosters-enrichment.json (`otherRosters` `listed`) and the JV lists of
 * data/<sport>/jv-rosters-school-sites.json and the freshman lists of freshman-rosters-school-sites.json, read alike
 * and held to the same rule.
 */

import { existsSync, readFileSync } from 'node:fs';
import path from 'node:path';

import { describe, expect, it } from 'vitest';

import { FreshmanSchoolListInput, JvSchoolListInput, VarsitySchoolListInput, freshmanSchoolList, jvSchoolList, varsitySchoolList } from '../../../src/ingest/player-registry/school-lists';
import { SPORT_IDS } from '../../../src/catalog/sports/current';
import { SPORT_LISTS_PLAYERS } from '../../../src/catalog/sports/features';
import { publishedRosters, REPO } from '../../support/helpers';

describe('one shape for a school list', () => {
  const varsity = varsitySchoolList('mitty', {
    status: 'listed',
    checkedOn: '2026-11-26',
    source: 'https://example.org/varsity',
    players: [
      { firstName: 'Ann', lastName: 'Lee', position: 'GK', jersey: '1', grade: 12, height: '5\'6"', captain: true },
      { firstName: 'Bea', lastName: 'De La Cruz', position: null },
    ],
  });
  const jv = jvSchoolList({
    slug: 'mitty',
    pageUrl: 'https://example.org/jv',
    season: '2026-27',
    checkedOn: '2026-11-06',
    players: [
      { name: 'Ann Lee', jersey: '1', grade: 12, position: 'GK', height: '5\'6"', captain: true },
      { name: 'Bea De La Cruz', jersey: null, grade: null, position: null, height: null, captain: false },
    ],
  });

  it('a varsity list and a JV list of the same players read as the same rows, but for the name parts only one gives', () => {
    expect(varsity).toMatchObject({ team: 'mitty', level: 'varsity', url: 'https://example.org/varsity', checkedOn: '2026-11-26', season: null });
    expect(jv).toMatchObject({ team: 'mitty', level: 'jv', url: 'https://example.org/jv', checkedOn: '2026-11-06', season: '2026-27' });
    const bare = (rows: NonNullable<typeof varsity>['rows']) => rows.map((r) => ({ ...r, firstName: null, lastName: null }));
    expect(bare(varsity!.rows)).toEqual(bare(jv.rows));
    expect(varsity!.rows[1]).toEqual({ index: 1, name: 'Bea De La Cruz', firstName: 'Bea', lastName: 'De La Cruz', jersey: null, grade: null, position: null, height: null, captain: false, identifies: true, url: null });
    expect(jv.rows[1]).toMatchObject({ firstName: null, lastName: null });
  });

  it('only a listed otherRosters with players is a list', () => {
    expect(varsitySchoolList('mitty', undefined)).toBeNull();
    expect(varsitySchoolList('mitty', { status: 'partial', source: 'https://example.org/story' })).toBeNull();
    expect(varsitySchoolList('mitty', { status: 'listed' })).toBeNull();
  });

  it('a name two rows share under two numbers identifies neither, at either level; the same row twice is one player', () => {
    const two = jvSchoolList({
      slug: 'mitty',
      pageUrl: null,
      season: '2026-27',
      players: [
        { name: 'Ethan', jersey: '15', grade: null, position: null, height: null, captain: false },
        { name: 'ETHAN', jersey: '22', grade: null, position: null, height: null, captain: false },
        { name: 'Chloe Zakaria', jersey: null, grade: null, position: null, height: null, captain: false },
        { name: 'Chloe Zakaria', jersey: null, grade: null, position: null, height: null, captain: false },
      ],
    });
    expect(two.rows.map((r) => r.identifies)).toEqual([false, false, true, true]);
    expect(two.checkedOn).toBeNull();
    const varsityTwo = varsitySchoolList('mitty', {
      status: 'listed',
      players: [
        { firstName: 'Sam', lastName: 'Ortiz', position: null, jersey: '3' },
        { firstName: 'Sam', lastName: 'Ortíz', position: null, jersey: '30' },
      ],
    })!;
    expect(varsityTwo.rows.map((r) => r.identifies)).toEqual([false, false]);
  });

  it('a freshman list reads as a JV list does, at the freshman level, whichever squad it is of', () => {
    const entry = {
      slug: 'mitty',
      pageUrl: null,
      season: '2026-27',
      checkedOn: '2026-12-15',
      squad: 'Freshman B',
      players: [{ name: 'Ann Lee', jersey: '1', grade: 9, position: null, height: null, captain: false }],
    };
    const freshman = freshmanSchoolList(FreshmanSchoolListInput.parse(entry));
    expect(freshman).toMatchObject({ team: 'mitty', level: 'freshman', url: null, checkedOn: '2026-12-15', season: '2026-27' });
    expect(freshman.rows).toEqual(jvSchoolList(JvSchoolListInput.parse(entry)).rows);
    expect(FreshmanSchoolListInput.safeParse({ ...entry, squad: undefined }).success).toBe(false);
  });

  it('keeps only a height written as feet and inches', () => {
    const list = varsitySchoolList('mitty', { status: 'listed', players: [{ firstName: 'Ann', lastName: 'Lee', position: null, height: '168 cm' }] })!;
    expect(list.rows[0].height).toBeNull();
  });
});

describe('the committed lists, read through the one shape', () => {
  const read = (rel: string): unknown => (existsSync(path.join(REPO, rel)) ? JSON.parse(readFileSync(path.join(REPO, rel), 'utf8')) : null);

  for (const sport of SPORT_IDS.filter((s) => SPORT_LISTS_PLAYERS[s])) {
    it(`${sport}: every school list reads, and each is the school list its squad is published with`, () => {
      const dir = `data/${sport}`;
      const overlay = read(`${dir}/rosters-enrichment.json`) as { teams: Array<{ slug: string; otherRosters?: unknown }> } | null;
      const sites = read(`${dir}/jv-rosters-school-sites.json`) as { teams: unknown[] } | null;
      const lists = [
        ...(overlay?.teams ?? []).flatMap((t) => {
          const list = varsitySchoolList(t.slug, t.otherRosters === undefined ? undefined : VarsitySchoolListInput.parse(t.otherRosters));
          return list ? [list] : [];
        }),
        ...(sites?.teams ?? []).map((t) => jvSchoolList(JvSchoolListInput.parse(t))),
      ];
      const published = new Map(publishedRosters(sport).teams.map((t) => [t.slug, t]));
      for (const list of lists) {
        const where = `${list.team} ${list.level}`;
        expect(list.rows.length, where).toBeGreaterThan(0);
        expect(list.checkedOn, where).toMatch(/^\d{4}-\d{2}-\d{2}$/);
        // The squad names the school's list among its lists, by the page a reader opens and the day it was read.
        const squad = published.get(list.team)![list.level];
        const named = squad.lists.find((l) => l.source === 'school');
        expect(named, where).toMatchObject({ source: 'school', url: list.url, readAt: list.checkedOn });
      }
    });
  }
});

describe('the committed freshman lists', () => {
  const read = (rel: string): unknown => (existsSync(path.join(REPO, rel)) ? JSON.parse(readFileSync(path.join(REPO, rel), 'utf8')) : null);
  const registry = read('data/players.json') as {
    players: Array<{ id: string; stints: Array<{ sport: string; team: string; season: string; level: string; observations: Array<{ src: string; name?: string }> }> }>;
  };

  for (const sport of SPORT_IDS.filter((s) => SPORT_LISTS_PLAYERS[s])) {
    it(`${sport}: every freshman list's players are freshman stints in the registry, read from the list`, () => {
      const file = read(`data/${sport}/freshman-rosters-school-sites.json`) as { teams: unknown[] } | null;
      for (const entry of file?.teams ?? []) {
        const list = freshmanSchoolList(FreshmanSchoolListInput.parse(entry));
        expect(list.rows.length, list.team).toBeGreaterThan(0);
        for (const row of list.rows.filter((r) => r.identifies)) {
          const stint = registry.players
            .flatMap((p) => p.stints)
            .find(
              (s) =>
                s.sport === sport && s.team === list.team && s.level === 'freshman' && s.observations.some((o) => o.src === 'school-freshman-roster' && o.name === row.name),
            );
          expect(stint, `${sport} ${list.team} ${row.name}`).toBeDefined();
        }
      }
    });
  }
});
