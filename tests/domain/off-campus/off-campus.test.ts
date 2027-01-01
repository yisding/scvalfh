/**
 * The off-campus table (src/domain/off-campus/): what `offCampusSite` makes of a game, over built games and a built
 * table; and every sport's entries, each of the shape its reader needs. Whether MaxPreps still has the note an entry
 * reads depends on what it posts next, so no test asks: `pnpm off-campus` prints the entries no game answers to, and the
 * notes to read.
 */

import { describe, expect, it } from 'vitest';

import type { SportId } from '../../../src/catalog/sports/current';
import { SEEDS_BY_SPORT } from '../../../src/catalog/teams/all-sports-seeds';
import { BASKETBALL_OFF_CAMPUS } from '../../../src/domain/off-campus/basketball';
import { FIELD_HOCKEY_OFF_CAMPUS } from '../../../src/domain/off-campus/field-hockey';
import { mistakenNote, noteKey, offCampusProblems, offCampusSite, unreadNotes } from '../../../src/domain/off-campus/off-campus';
import type { OffCampusSite, OffCampusTable } from '../../../src/domain/off-campus/shape';
import { SOCCER_OFF_CAMPUS } from '../../../src/domain/off-campus/soccer';
import { VOLLEYBALL_OFF_CAMPUS } from '../../../src/domain/off-campus/volleyball';

const ONE = '00000000-0000-4000-8000-00000000c001';
const OTHER = '00000000-0000-4000-8000-00000000c002';
const SEASON = '26-27';

const hosted = (slug: string | null, text: string | null = null, contestId = OTHER) => ({ contestId, site: 'home' as const, home: { slug }, venue: { text } });

const TABLE: OffCampusTable = {
  notes: {
    fremont: { '@ gunn hs': 'gunn', 'kezar pavilion': { place: 'Kezar Pavilion' }, 'gunn tournament': null },
    cupertino: { 'gunn hs': 'gunn' },
  },
  seasons: { cupertino: { season: SEASON, at: 'homestead', source: 'Its gym is closed', url: null } },
  games: { [ONE]: { at: 'saratoga', source: 'Moved for the day', url: null } },
  mistakenNotes: { [ONE]: { host: 'fremont', note: 'gunn hs', source: 'The league has it at Fremont', url: null } },
};
const site = (g: ReturnType<typeof hosted>, season = SEASON) => offCampusSite(g, TABLE, season);

describe('offCampusSite', () => {
  it('reads a note as the table has it for that host, whatever its case, spaces and apostrophes', () => {
    expect(noteKey("  @ Carlmont  Scots’ Gym. ")).toBe("@ carlmont scots' gym.");
    expect(site(hosted('fremont', '@ Gunn  HS '))).toEqual({ at: 'gunn', source: null });
    expect(site(hosted('fremont', 'Kezar Pavilion'))).toEqual({ at: { place: 'Kezar Pavilion' }, source: null });
    expect(site(hosted('fremont', 'Gunn Tournament'))).toEqual({ at: null, source: null });
  });

  it('says nothing of a note it does not have, another school’s note, a game with no note and a host outside the registry', () => {
    for (const g of [hosted('fremont', 'Senior Night'), hosted('fremont', '@ Lynbrook HS'), hosted('lynbrook', '@ Gunn HS'), hosted('fremont'), hosted(null, '@ Gunn HS')]) {
      expect(site(g)).toBeNull();
    }
  });

  it('gives a team’s home games of the season the school they are at, with the citation, and no other season’s', () => {
    const at = { at: 'homestead', source: 'Its gym is closed' };
    expect(site(hosted('cupertino'))).toEqual(at);
    expect(site(hosted('cupertino', 'Senior Night'))).toEqual(at);
    expect(site(hosted('cupertino'), '27-28')).toBeNull();
  });

  it('a note that names a place is never overruled by the season: the table’s reading of it, or no place at all', () => {
    expect(site(hosted('cupertino', 'Gunn HS'))).toEqual({ at: 'gunn', source: null });
    for (const note of ['@ Wilcox', 'at Wilcox', 'Wilcox HS', 'Wilcox High School', 'Wilcox small gym', 'Kezar Pavilion']) {
      expect(site(hosted('cupertino', note)), note).toEqual({ at: null, source: null });
    }
  });

  it('a note read as the host’s own campus leaves the game there, whatever its season says', () => {
    const table = { ...TABLE, notes: { cupertino: { 'cupretino high school': 'cupertino' } } };
    expect(offCampusSite(hosted('cupertino', 'Cupretino High School'), table, SEASON)).toBeNull();
  });

  it('a game of its own comes before its note and its host’s season', () => {
    expect(site(hosted('fremont', '@ Gunn HS', ONE))).toEqual({ at: 'saratoga', source: 'Moved for the day' });
    expect(site(hosted('cupertino', null, ONE))).toEqual({ at: 'saratoga', source: 'Moved for the day' });
  });
});

describe('mistakenNote', () => {
  it('gives the citation for the game’s note while it is that note and the school named is the host, and no longer', () => {
    expect(mistakenNote(hosted('fremont', 'Gunn HS', ONE), TABLE)).toBe('The league has it at Fremont');
    expect(mistakenNote(hosted('gunn', 'Gunn HS', ONE), TABLE)).toBeNull();
    expect(mistakenNote(hosted('fremont', null, ONE), TABLE)).toBeNull();
    expect(mistakenNote(hosted('fremont', 'Senior Night', ONE), TABLE)).toBeNull();
    expect(mistakenNote(hosted('fremont', 'Gunn HS'), TABLE)).toBeNull();
  });
});

describe('offCampusProblems', () => {
  const answering = [
    hosted('fremont', '@ Gunn HS'), hosted('fremont', 'Kezar Pavilion'), hosted('fremont', 'Gunn Tournament'),
    hosted('cupertino', 'Gunn HS'), hosted('fremont', 'Gunn HS', ONE),
  ];

  it('is empty while a game answers to every entry, and names each entry none does', () => {
    expect(offCampusProblems(answering, TABLE, SEASON)).toEqual([]);
    expect(offCampusProblems([], TABLE, '27-28')).toEqual([
      'notes: no fremont home game has the note "@ gunn hs"',
      'notes: no fremont home game has the note "kezar pavilion"',
      'notes: no fremont home game has the note "gunn tournament"',
      'notes: no cupertino home game has the note "gunn hs"',
      'seasons: cupertino is for 26-27, not 27-28',
      `games: no game ${ONE}`,
      `mistakenNotes: no game ${ONE}`,
    ]);
    expect(offCampusProblems([...answering.slice(0, 4), hosted('gunn', 'Gunn HS', ONE)], TABLE, SEASON)).toEqual([
      `mistakenNotes: ${ONE} has another host or note`,
    ]);
    // The first game made neutral: its page names no school, so the entry does nothing.
    expect(offCampusProblems([{ ...answering[0], site: 'neutral' }, ...answering.slice(1)], TABLE, SEASON)).toEqual([
      'notes: no fremont home game has the note "@ gunn hs"',
    ]);
  });
});

describe('unreadNotes', () => {
  const noted = (slug: string, name: string, text: string | null, dateKey = '2026-12-10', contestId = OTHER) => ({
    ...hosted(slug, text, contestId),
    home: { slug, name },
    dateKey,
  });

  it('lists a note that names a place and not the host, once, with the days of its games', () => {
    expect(unreadNotes([
      noted('riordan', 'Archbishop Riordan', 'University of San Francisco', '2027-01-26'),
      noted('mitty', 'Archbishop Mitty', 'Newark Memorial High School', '2026-12-11'),
      noted('mitty', 'Archbishop Mitty', 'Newark  Memorial High School'),
      noted('santa-cruz', 'Santa Cruz', 'Santa Clara High School'),
    ], TABLE)).toEqual([
      'mitty: "newark memorial high school" (2026-12-10, 2026-12-11)',
      'riordan: "university of san francisco" (2027-01-26)',
      'santa-cruz: "santa clara high school" (2026-12-10)',
    ]);
  });

  it('leaves out a note that names the host or no place, a neutral game, and what the table has', () => {
    expect(unreadNotes([
      noted('mitty', 'Archbishop Mitty', 'Archbishop Mitty HS'),
      noted('james-lick', 'James Lick', 'Lick (James) High School'),
      noted('mitty', 'Archbishop Mitty', 'Senior Night'),
      noted('mitty', 'Archbishop Mitty', null),
      { ...noted('mitty', 'Archbishop Mitty', 'Newark Memorial High School'), site: 'neutral' as const },
      noted('cupertino', 'Cupertino', 'Gunn HS'),
      noted('fremont', 'Fremont', 'Gunn HS', '2026-12-10', ONE),
    ], TABLE)).toEqual([]);
  });

  it('lists an unread note of a team away from its gym for the season, whose game has no place until it is read', () => {
    expect(unreadNotes([noted('cupertino', 'Cupertino', 'Wilcox High School')], TABLE)).toEqual(['cupertino: "wilcox high school" (2026-12-10)']);
  });
});

const TABLES: ReadonlyArray<[SportId, OffCampusTable]> = [
  ['field-hockey', FIELD_HOCKEY_OFF_CAMPUS],
  ['soccer', SOCCER_OFF_CAMPUS],
  ['basketball', BASKETBALL_OFF_CAMPUS],
  ['volleyball', VOLLEYBALL_OFF_CAMPUS],
];
const GUID = /^[0-9a-f]{8}-[0-9a-f]{4}-[0-9a-f]{4}-[0-9a-f]{4}-[0-9a-f]{12}$/;

describe.each(TABLES)('the entries of %s', (sport, table) => {
  const registry = new Set(SEEDS_BY_SPORT[sport].map((s) => s.slug));
  const placed = Object.entries(table.notes).flatMap(([host, notes]) => Object.entries(notes).map(([note, at]) => ({ host, note, at })));
  const cited = [...Object.values(table.seasons), ...Object.values(table.games), ...Object.values(table.mistakenNotes)];

  it('name schools of the sport’s registry', () => {
    const at = (value: OffCampusSite, where: string) => {
      if (typeof value === 'string') expect(registry.has(value), `${where}: ${value}`).toBe(true);
      // The pages print "at <place>".
      else if (value !== null) expect(value.place, where).toMatch(/^[A-Z][^@]*[^.\s]$/);
    };
    for (const { host, note, at: value } of placed) {
      expect(registry.has(host), host).toBe(true);
      at(value, `${host}: ${note}`);
    }
    for (const [host, entry] of Object.entries(table.seasons)) {
      expect([registry.has(host), entry.at === host, entry.season], host).toEqual([true, false, expect.stringMatching(/^\d\d-\d\d$/)]);
      at(entry.at, host);
    }
    for (const [id, entry] of Object.entries(table.games)) at(entry.at, id);
    for (const [id, entry] of Object.entries(table.mistakenNotes)) expect(registry.has(entry.host), id).toBe(true);
  });

  it('key a note as noteKey writes it and a game by its contest id', () => {
    for (const { note } of [...placed, ...Object.values(table.mistakenNotes)]) expect(note).toBe(noteKey(note));
    for (const id of [...Object.keys(table.games), ...Object.keys(table.mistakenNotes)]) expect(id).toMatch(GUID);
  });

  it('cite one sentence with no final period, which the page adds, and a public page or none', () => {
    for (const { source, url } of cited) {
      expect(source).toMatch(/^[A-Z].*[^.\s]$/);
      expect(source).not.toMatch(/\. [A-Z][a-z]+ [a-z]/);
      if (url !== null) expect(new URL(url).protocol).toBe('https:');
    }
  });
});

describe('Mountain View’s home games in the gym, 2026-27', () => {
  it.each([['basketball', BASKETBALL_OFF_CAMPUS], ['volleyball', VOLLEYBALL_OFF_CAMPUS]] as const)('%s: at Los Altos, whether or not the note says so', (_, table) => {
    expect(offCampusSite(hosted('mountain-view'), table, SEASON)).toMatchObject({ at: 'los-altos', source: expect.stringContaining('gyms') });
    expect(offCampusSite(hosted('mountain-view', 'Los Altos High School-Los Altos'), table, SEASON)).toEqual({ at: 'los-altos', source: null });
    expect(offCampusSite(hosted('mountain-view'), table, '27-28')).toBeNull();
    expect(offCampusSite(hosted('los-altos'), table, SEASON)).toBeNull();
  });

  it('a freshman game at another school of the league is at that school, by its note', () => {
    expect(offCampusSite(hosted('mountain-view', 'Gunn HS'), BASKETBALL_OFF_CAMPUS, SEASON)).toEqual({ at: 'gunn', source: null });
  });
});
