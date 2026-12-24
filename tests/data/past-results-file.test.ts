/**
 * The committed archive of last season's results (data/field-hockey/past-results/, DESIGN §44, DATA-SOURCES §1.16c):
 * every edition validates and joins the site's clubs and club calendar, the loader's checks catch a bad join, the
 * TourneyMachine editions are the capture script's list, and the facts a reader relies on hold in each file.
 */

import { readdirSync, readFileSync } from 'node:fs';
import path from 'node:path';

import { describe, expect, it } from 'vitest';

import {
  PAST_RESULTS_DIR,
  SITE_JOINS,
  getPastEditions,
  getPastMissing,
  pastEditionForCalendarEvent,
  readPastEditions,
  pastTeamsForClub,
} from '../../src/store/tournaments/past-results';
import { checkPastEditions } from '../../src/domain/tournaments/past-editions';
import {
  ROSTER_AGES,
  type PastEdition,
  loadPastEdition,
} from '../../src/domain/tournaments/past-results-schema';
import { getClubEvents } from '../../src/store/clubs/club-events';
import { TM_EDITIONS } from '../../src/ingest/tournament-captures/past-results-editions';
import { REPO } from '../support/helpers';
import { ALL_ROOTS } from '../support/import-graph';

const DIR = path.join(REPO, PAST_RESULTS_DIR);
const editions = getPastEditions();

describe('the files', () => {
  it('are each loaded: every edition file in the folder, and nothing else', () => {
    const files = readdirSync(DIR)
      .filter((f) => f.endsWith('.json'))
      .map((f) => f.slice(0, -'.json'.length))
      .sort();
    expect(editions.map((e) => e.id).sort()).toEqual(files);
    for (const id of files) expect(loadPastEdition(JSON.parse(readFileSync(path.join(DIR, `${id}.json`), 'utf8'))).id).toBe(id);
  });

  it('hold every TourneyMachine edition of the capture list', () => {
    for (const c of TM_EDITIONS) {
      const e = editions.find((x) => x.id === c.id);
      expect(e, c.id).toBeDefined();
      expect(e!.resultsUrl).toContain(c.tournamentId);
    }
  });

  it('are oldest first, each with a source quoted and a next edition on this site', () => {
    expect(editions.map((e) => e.start)).toEqual([...editions.map((e) => e.start)].sort());
    for (const e of editions) {
      expect(e.sources.length, e.id).toBeGreaterThan(0);
      expect(e.next.calendarId !== null || e.next.href !== null, e.id).toBe(true);
      expect(e.capturedOn >= (e.end ?? e.start), e.id).toBe(true);
    }
  });

  it('tie a team to a club, or a joint squad to its clubs, only with a note saying how', () => {
    for (const e of editions) {
      const tied = e.divisions.some((d) => d.teams.some((t) => t.club !== null || t.joint));
      if (tied) expect(e.clubNote, e.id).not.toBeNull();
    }
  });

  it('refuse a joint squad that also has a club, names a club twice, or names one club (DESIGN §51.3)', () => {
    const file = structuredClone(editions.find((x) => x.id === 'ncc-2026')!);
    const squad = file.divisions.find((d) => d.slug === 'u16-girls')!.teams.find((t) => t.key === 'rush-devils')!;
    expect(squad).toEqual({ key: 'rush-devils', name: 'Rush Devils', club: null, joint: ['rush', 'vcrd'] });
    squad.club = 'rush';
    expect(() => loadPastEdition(file)).toThrow(/a club and a joint squad's clubs/);
    squad.club = null;
    squad.joint = ['rush', 'rush'];
    expect(() => loadPastEdition(file)).toThrow(/names a joint squad's club twice/);
    squad.joint = ['rush'];
    expect(() => loadPastEdition(file)).toThrow();
  });

  it('name players only in a roster of a division of high school age or older (DESIGN §45)', () => {
    const outside = new Set<string>();
    const walk = (v: unknown, inRoster: boolean) => {
      if (Array.isArray(v)) v.forEach((x) => walk(x, inRoster));
      else if (v && typeof v === 'object') {
        for (const [k, x] of Object.entries(v)) {
          if (!inRoster) outside.add(k);
          walk(x, inRoster || k === 'rosters');
        }
      }
    };
    walk(editions, false);
    for (const k of ['players', 'player', 'roster', 'gradYear', 'grade', 'school', 'email', 'phone', 'position']) expect(outside.has(k), k).toBe(false);
    for (const e of editions) {
      for (const d of e.divisions) {
        if (!d.rosters) continue;
        expect(ROSTER_AGES, `${e.id} ${d.slug}`).toContain(d.age);
        for (const r of d.rosters) for (const p of r.players) expect(Object.keys(p).sort()).toEqual(['name', 'number']);
      }
    }
  });

  it('refuse a roster in a U12 division, in one with no age, or with more than a name and a number (a position in the name included)', () => {
    const file = structuredClone(editions.find((x) => x.id === 'usa-gold-cup-2026')!);
    const u12 = file.divisions.find((d) => d.age === 'u12')!;
    expect(u12.rosters).toBeUndefined();
    u12.rosters = [{ team: u12.teams[0].key, url: 'https://example.com/', players: [{ name: 'A Player', number: null }] }];
    expect(() => loadPastEdition(file)).toThrow(/age u12/);
    delete u12.age;
    expect(() => loadPastEdition(file)).toThrow(/age not given/);
    const extra = structuredClone(editions.find((x) => x.id === 'usa-gold-cup-2026')!);
    const open = extra.divisions.find((d) => d.age === 'open')!;
    (open.rosters![0].players[0] as Record<string, unknown>).gradYear = 2030;
    expect(() => loadPastEdition(extra)).toThrow();
    const marked = structuredClone(editions.find((x) => x.id === 'usa-gold-cup-2026')!);
    const first = marked.divisions.find((d) => d.age === 'open')!.rosters![0].players[0];
    first.name = `${first.name} (GK)`;
    expect(() => loadPastEdition(marked)).toThrow(/parenthesis/);
  });
});

describe('read at build time, never imported', () => {
  function* sourceFiles(dir: string): Generator<string> {
    for (const e of readdirSync(dir, { withFileTypes: true })) {
      const p = path.join(dir, e.name);
      if (e.isDirectory()) yield* sourceFiles(p);
      else if (/\.(ts|tsx|mts|js|mjs)$/.test(e.name)) yield p;
    }
  }
  /** An import, re-export, import() or require naming the folder, or a glob over data/. */
  const IMPORT = /(?:\bfrom|\bimport|\bimport\s*\(|\brequire\s*\()\s*['"`][^'"`]*past-results\/[^'"`]*['"`]|\bimport\.meta\.glob/;

  it('no module of the site or the scripts imports an edition file', () => {
    expect(IMPORT.test("import x from '../../data/field-hockey/past-results/sunshine-showcase-2026.json';")).toBe(true);
    expect(IMPORT.test('const x = await import(`../data/field-hockey/past-results/${id}.json`);')).toBe(true);
    expect(IMPORT.test("import { getPastEditions } from '../store/past-results/past-results';")).toBe(true);
    const files = ALL_ROOTS.flatMap((r) => [...sourceFiles(path.join(REPO, r))]);
    expect(files.length).toBeGreaterThan(300);
    const offenders = files.filter((f) => {
      const text = readFileSync(f, 'utf8');
      return text.split('\n').some((line) => IMPORT.test(line) && /data\/field-hockey\/past-results\//.test(line));
    });
    expect(offenders).toEqual([]);
  });

  it('reads a folder holding the files, and refuses a root with none', () => {
    expect(readPastEditions(REPO).map((e) => e.id)).toEqual(editions.map((e) => e.id));
    expect(() => readPastEditions(path.join(REPO, 'tests'))).toThrow(/build time only/);
  });
});

describe('the joins', () => {
  const base: PastEdition = editions[0];

  it('refuse a team tied to a club the site does not have, a joint squad’s clubs included', () => {
    const bad = structuredClone(base);
    bad.divisions[0].teams[0].club = 'no-such-club';
    expect(() => checkPastEditions([bad], SITE_JOINS)).toThrow(/no-such-club/);
    const joint = structuredClone(base);
    joint.divisions[0].teams[0].club = null;
    joint.divisions[0].teams[0].joint = ['rush', 'no-such-club'];
    expect(() => checkPastEditions([joint], SITE_JOINS)).toThrow(/names club no-such-club/);
  });

  it('refuse a calendar entry the club calendar does not have, and a repeated id', () => {
    const bad = structuredClone(base);
    bad.next.calendarId = 'no-such-event';
    expect(() => checkPastEditions([bad], SITE_JOINS)).toThrow(/no-such-event/);
    expect(() => checkPastEditions([base, base], SITE_JOINS)).toThrow(/two editions/);
  });

  it('lead from a calendar entry to its own results or last year’s', () => {
    const ids = new Set(getClubEvents().map((e) => e.id));
    for (const e of editions) {
      if (e.calendarId) {
        expect(ids.has(e.calendarId)).toBe(true);
        expect(pastEditionForCalendarEvent(e.calendarId)).toEqual({
          edition: e,
          relation: 'this',
        });
      }
      if (e.next.calendarId) {
        // The calendar entry the edition leads to is the next edition's: its own results once archived, else this one's.
        const next = editions.find((x) => x.calendarId === e.next.calendarId);
        expect(pastEditionForCalendarEvent(e.next.calendarId)?.relation).toBe(next ? 'this' : 'previous');
      }
    }
    expect(pastEditionForCalendarEvent('roseville-league-fall-2026')).toBeNull();
  });

  it('list a club’s teams across editions', () => {
    const hawks = pastTeamsForClub('sf-hawks').map((t) => `${t.edition.id} ${t.team.name}`);
    expect(hawks).toEqual(expect.arrayContaining(['sunshine-showcase-2026 SF Hawks U16', 'sunshine-showcase-2026 SF Hawks U19']));
  });

  it('list a joint squad’s teams with each of its clubs: Rush Devils with RUSH and VCRD (DESIGN §51.3)', () => {
    const squad = [
      'winter-escape-2026 open-division RUSH Devils',
      'rcc-region-11-2026 u16-girls Rush Devils',
      'rcc-region-11-2026 u19-girls Rush Devils',
      'ncc-2026 u16-girls Rush Devils',
      'ncc-2026 u19-girls Rush Devils',
    ];
    const joint = editions.flatMap((e) => e.divisions.flatMap((d) => d.teams.filter((t) => t.joint).map((t) => `${e.id} ${d.slug} ${t.name}`)));
    expect(joint).toEqual(squad);
    for (const club of ['rush', 'vcrd']) {
      const teams = pastTeamsForClub(club)
        .filter((t) => t.team.joint)
        .map((t) => `${t.edition.id} ${t.division.slug} ${t.team.name}`);
      expect(teams, club).toEqual(squad);
    }
  });
});

describe('what a reader relies on', () => {
  it('the 2026 Sunshine Showcase: seven divisions, every champion, 308 teams and 808 games', () => {
    const e = editions.find((x) => x.id === 'sunshine-showcase-2026')!;
    expect(e.divisions.map((d) => d.slug)).toEqual([
      'u10-co-ed',
      'u12-co-ed',
      'u14-co-ed',
      'u14-girls-11v11',
      'u14-girls-7v7',
      'u16-girls',
      'u19-girls',
    ]);
    expect(e.divisions.every((d) => d.placements.some((p) => p.place === 1))).toBe(true);
    expect(e.divisions.reduce((n, d) => n + d.teams.length, 0)).toBe(308);
    expect(e.divisions.reduce((n, d) => n + d.games.length, 0)).toBe(808);
  });

  it('a pool table’s figures agree with its games where the source prints both (the Spring Fling’s round robin)', () => {
    const d = editions.find((x) => x.id === 'infinity-spring-fling-2026')!.divisions[0];
    for (const row of d.pools[0].rows) {
      const games = d.games.filter((g) => g.stage === 'pool' && g.sides.some((s) => s.team === row.team));
      const side = (g: (typeof games)[number]) => g.sides.findIndex((s) => s.team === row.team);
      expect(games.filter((g) => g.winner === side(g)).length, row.team).toBe(row.w);
      expect(games.filter((g) => g.winner !== null && g.winner !== side(g)).length, row.team).toBe(row.l);
      expect(games.filter((g) => g.winner === null).length, row.team).toBe(row.t);
      expect(
        games.reduce((n, g) => n + g.score![side(g)], 0),
        row.team,
      ).toBe(row.gf);
    }
  });

  it('the rosters: Cal Cup’s Super divisions both years, the NCFHA league, Roseville FHC’s Gold Cup teams but its U12', () => {
    const count = (id: string) =>
      editions
        .find((x) => x.id === id)!
        .divisions.map((d) => [d.slug, (d.rosters ?? []).length, (d.rosters ?? []).reduce((n, r) => n + r.players.length, 0)]);
    expect(count('cal-cup-2025')).toEqual([
      ['super-division-m', 8, 148],
      ['super-division-w', 9, 163],
      ['u19-women', 1, 16],
    ]);
    expect(count('cal-cup-2026').filter(([, n]) => n !== 0)).toEqual([
      ['super-womens', 10, 166],
      ['super-mens', 8, 148],
    ]);
    expect(count('ncfha-womens-league-2026')).toEqual([['women', 3, 48]]);
    expect(count('usa-gold-cup-2026')).toEqual([
      ['open', 1, 11],
      ['u-12', 0, 0],
      ['u-14', 1, 11],
      ['women', 1, 11],
    ]);
  });

  it('two editions of the Cal Cup, the older leading to the newer', () => {
    const cal = editions.filter((e) => e.series === 'cal-cup').map((e) => [e.id, e.next.calendarId]);
    expect(cal).toEqual([
      ['cal-cup-2025', 'cal-cup-2026'],
      ['cal-cup-2026', 'cal-cup-2027'],
    ]);
    expect(pastEditionForCalendarEvent('cal-cup-2027')?.edition.id).toBe('cal-cup-2026');
  });

  it('the missing list names events, not editions the archive has, each with the pages read', () => {
    const series = new Set(editions.map((e) => e.series));
    for (const m of getPastMissing().events) {
      expect(series.has(m.series), m.series).toBe(false);
      expect(m.looked.length).toBeGreaterThan(0);
    }
  });
});
