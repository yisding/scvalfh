/**
 * The NCVA league's pages as data (src/domain/club-season; DESIGN §41), held over every committed event file. Each
 * assertion is an invariant that must hold for ANY valid file, this archived 2026 league's and the 2027 league's when it
 * is registered: no count of teams, matches or pages is pinned (docs/MULTI-SPORT.md has the numbers, dated).
 *
 *   - addresses: every age group and every round within its age group has its own address word, none of them a word the
 *     routes reserve; a team page's address is unique;
 *   - pool tables: every pool's wins equal its losses and its sets won its sets lost (one side's win is the other's
 *     loss), each team's matches played are its pool matches with a result, every stated finish is a place no other
 *     team of the pool holds, within the pool's size, and only on a complete pool;
 *   - brackets: every match of a bracket is drawn once, a match fed by another of the same bracket sits right of it;
 *   - seat sources: every `from` reads as a place or a match, and its words never print the raw tracking label when the
 *     label names a pool, a bracket or a match of the file;
 *   - a team's season: every match of every row of the team in a round with public results, once, by instant, each on
 *     its Pacific day, every day one of the event's;
 *   - a hidden round: no page, no match on a team page;
 *   - former slugs: each forwards to a team page, from an address that is no page;
 *   - every match is credited to its winner: each pool's W and L agree with its matches' `winner` and `loser`, and a
 *     team's pool seed is one number in every seat of the pool (so which seat it is read from cannot matter);
 *   - a pool's finish is a whole order or none: where the later seats' stated places name a team outside the pool or do
 *     not cover it (DATA-SOURCES §1.18), the table prints no finish at all;
 *   - with any earlier round hidden as the fetch would hide it, no seat of a public round names a place or an outcome of
 *     a hidden one;
 *   - every tracking label has the shape the Worker scan reads (LABEL_SHAPE);
 *   - every team's club slug is a record of the clubs file (the check every team address passes, DESIGN §41.1).
 *
 * Each committed file, and the archive reshaped to four states a new season's file will pass through (so a test that
 * holds only for a finished league fails here, not on the workflow's first commit): its first public snapshot (every
 * match scheduled, no result, no standing, no complete pool, a later round's seats not yet filled), a league seeded
 * directly (no seat names a source), the event's flag turned off and one round's flag turned off (results withdrawn
 * as the fetch withdraws them: what the NCVA withdraws must leave the site on the next build, so such a file must pass).
 */
import { readFileSync } from 'node:fs';
import path from 'node:path';

import { afterAll, beforeAll, describe, expect, it } from 'vitest';

import { bracketColumns, LABEL_SHAPE, sourceRound } from '../../src/domain/club-season/bracket';
import { formerSlugRedirects, teamPath } from '../../src/domain/club-season/addresses';
import { leagueOf, resultsShown, type LeagueIndex } from '../../src/domain/club-season/league-index';
import { placesCover, poolTable, readSeatSource } from '../../src/domain/club-season/pool-table';
import { pointsWords, seatSourceWords } from '../../src/site/features/club-season/league/league-words';
import { teamSeason } from '../../src/domain/club-season/team-season';
import { readNcvaEvents } from '../../src/store/club-season/ncva';
import {
  loadNcvaEvent,
  pacificDay,
  type NcvaEventFile,
} from '../../src/domain/club-season/ncva-event-schema';
import { ncvaFilePath, type NcvaEventEntry } from '../../src/domain/club-season/ncva-event-files';
import { REPO } from '../support/helpers';

const committed = readNcvaEvents(REPO);
/** The archived league, the one whose counts the tests below may hold (the dated figures of DATA-SOURCES §1.18). */
const ARCHIVE = committed.find((e) => e.info.key === 'power-league' && e.season === '2025-26');

// eslint-disable-next-line @typescript-eslint/no-explicit-any
type Raw = any;

/**
 * The archive's file as read from disk, changed by `change`, then validated as the loader validates it. Made when its
 * describe starts and let go when it ends, so a test worker holds one reshaped league at a time.
 */
function reshaped(label: string, change: (f: Raw) => void): (() => NcvaEventEntry)[] {
  const archive = ARCHIVE;
  if (!archive) return [];
  return [
    () => {
      const raw = JSON.parse(readFileSync(path.join(REPO, ncvaFilePath(archive.info)), 'utf8'));
      change(raw);
      return { ...archive, fileName: `${archive.fileName} (${label})`, file: loadNcvaEvent(label, raw) };
    },
  ];
}

function toFirstSnapshot(f: Raw): void {
  const first = new Map<number, number>();
  for (const r of f.rounds) first.set(r.ageGroupId, Math.min(first.get(r.ageGroupId) ?? Infinity, r.order));
  const laterRounds = new Set(f.rounds.filter((r: Raw) => r.order !== first.get(r.ageGroupId)).map((r: Raw) => r.id));
  const roundOfPool = new Map(f.pools.map((p: Raw) => [p.id, f.groups.find((g: Raw) => g.id === p.groupId).roundId]));
  for (const p of f.pools) p.complete = false;
  for (const m of f.matches) {
    const later = laterRounds.has(roundOfPool.get(m.poolId));
    const seat = (x: Raw) => ({ ...x, sets: null, team: later && x.from !== null ? null : x.team });
    Object.assign(m, { points: [], winner: null, loser: null, split: false, one: seat(m.one), two: seat(m.two) });
  }
  f.standings = [];
}
const firstSnapshot = reshaped('first snapshot', toFirstSnapshot);
const seededDirectly = reshaped('seeded directly', (f) => {
  for (const m of f.matches) Object.assign(m, { one: { ...m.one, from: null }, two: { ...m.two, from: null } });
});

/**
 * Results hidden as the fetch hides them (scripts/refresh/fetch-ncva.ts, the schema's resultsPublic): with the event's flag off,
 * every match's result and every standing goes; with a round's flag off, that round's results and its age group's
 * standings. A file the NCVA withdraws must pass here, or the refresh would hold back the withdrawal (review B1).
 */
function hideAsFetched(f: Raw, rounds: Set<number>, eventOff: boolean): void {
  if (eventOff) f.event.resultsPublic = false;
  for (const r of f.rounds) if (rounds.has(r.id)) r.resultsPublic = false;
  const pool = new Map(f.pools.map((p: Raw) => [p.id, p]));
  const group = new Map(f.groups.map((g: Raw) => [g.id, g]));
  const hiddenAgeGroups = new Set(f.rounds.filter((r: Raw) => eventOff || rounds.has(r.id)).map((r: Raw) => r.ageGroupId));
  for (const m of f.matches) {
    const roundId = (group.get((pool.get(m.poolId) as Raw).groupId) as Raw).roundId;
    if (eventOff || rounds.has(roundId)) Object.assign(m, { points: [], winner: null, loser: null, one: { ...m.one, sets: null }, two: { ...m.two, sets: null } });
  }
  f.standings = f.standings.filter((x: Raw) => !hiddenAgeGroups.has(x.ageGroupId));
}
const eventOff = reshaped('event flag off', (f) => hideAsFetched(f, new Set(), true));
/** The shape of the withdrawal the review found held back (B1): an early file, its event's flag then turned off. */
const earlyEventOff = reshaped('first snapshot, event flag off', (f) => {
  toFirstSnapshot(f);
  hideAsFetched(f, new Set(), true);
});
/** The first round of the first age group with a later round: a hidden round whose winners seat a public one. */
const roundHidden = reshaped('one round hidden', (f) => {
  const later = f.rounds.find((r: Raw) => f.rounds.some((x: Raw) => x.ageGroupId === r.ageGroupId && x.order > r.order));
  hideAsFetched(f, new Set([later.id]), false);
});

const name = (e: Pick<NcvaEventEntry, 'info' | 'season'>) => `${e.info.key} ${e.season}`;
const entries = [
  ...committed.map((e) => [name(e), () => e] as const),
  ...firstSnapshot.map((make) => [`${name(ARCHIVE!)}, reshaped to a first snapshot`, make] as const),
  ...seededDirectly.map((make) => [`${name(ARCHIVE!)}, reshaped to a league seeded directly`, make] as const),
  ...eventOff.map((make) => [`${name(ARCHIVE!)}, reshaped to its event flag off`, make] as const),
  ...roundHidden.map((make) => [`${name(ARCHIVE!)}, reshaped to one round hidden`, make] as const),
  ...earlyEventOff.map((make) => [`${name(ARCHIVE!)}, reshaped to a first snapshot with its event flag off`, make] as const),
];
const clubSlugs = new Set<string>(
  (JSON.parse(readFileSync(path.join(REPO, 'data/volleyball/clubs.json'), 'utf8')) as { clubs: { slug: string }[] }).clubs.map((c) => c.slug),
);
const isClub = (slug: string) => clubSlugs.has(slug);

describe.each(entries)('the league pages of %s', (_, make) => {
  let entry: NcvaEventEntry;
  let file: NcvaEventFile;
  let season: string;
  let league: LeagueIndex;
  let isArchive: boolean;
  beforeAll(() => {
    entry = make();
    ({ file, season } = entry);
    league = leagueOf(file);
    isArchive = entry === ARCHIVE;
  });
  afterAll(() => {
    entry = file = league = undefined as never;
  });

  it('orders every age group best first: by the NCVA’s points where it gives any, else by each team’s last finish', () => {
    for (const a of league.ageGroups) {
      const places = a.standings.map((s) => s.place);
      // Places only ever grow down the table, a line with no place last.
      for (let i = 1; i < places.length; i++) {
        if (places[i - 1] === null) expect(places[i], a.slug).toBeNull();
        else if (places[i] !== null) expect(places[i]!, a.slug).toBeGreaterThanOrEqual(places[i - 1]!);
      }
      if (a.order.kind === 'points') {
        // The NCVA's points order: no total under one below it.
        for (let i = 1; i < a.standings.length; i++) expect(a.standings[i].score ?? 0, a.slug).toBeLessThanOrEqual(a.standings[i - 1].score ?? 0);
      }
    }
    if (!isArchive) return;
    // The 2026 17 and 18 Championship give no points and list the teams in Round 1's pools' order: by the last round
    // (Round 3, the final brackets), the 18s' winner is UVA 18 Matt, listed 13th by the NCVA; Lakas 18 Power, listed
    // 2nd, finished 24th.
    const byName = (slug: string) => {
      const a = league.ageGroups.find((x) => x.slug === slug)!;
      return { a, names: a.standings.map((s) => [s.place, league.teamOfRow.get(s.team)!.row.name] as const) };
    };
    const eighteens = byName('18-championship');
    expect(eighteens.a.order).toMatchObject({ kind: 'last-finish', round: { name: 'Round 3' } });
    expect(eighteens.names.slice(0, 3)).toEqual([[1, 'UVA 18 Matt'], [2, 'Academy West 18 National'], [3, 'Vision 18 Blue']]);
    expect(eighteens.names.find(([, n]) => n === 'Lakas 18 Power')?.[0]).toBe(24);
    expect(eighteens.names.map(([p]) => p)).toEqual(eighteens.names.map((_, i) => i + 1));
    const seventeens = byName('17-championship');
    expect(seventeens.names.slice(0, 3)).toEqual([[1, 'Vision 17 Gold'], [2, 'Absolute 17 Black'], [3, 'VVA 17-Wiechmann']]);
    // Apex 17 played Round 1 only: its finish there (50th) places it.
    expect(seventeens.names.find(([, n]) => n === 'Apex 17')?.[0]).toBe(50);
    expect(byName('16').a.order.kind).toBe('points');
  });

  it('gives every age group, and every round within its age group, an address word of its own', () => {
    const ages = league.ageGroups.map((a) => a.slug);
    expect(new Set(ages).size).toBe(ages.length);
    for (const a of league.ageGroups) {
      expect(a.slug).toMatch(/^[a-z0-9]+(?:-[a-z0-9]+)*$/);
      const rounds = a.rounds.map((r) => r.slug);
      expect(new Set(rounds).size, a.slug).toBe(rounds.length);
      for (const r of rounds) expect(r).toMatch(/^[a-z0-9]+(?:-[a-z0-9]+)*$/);
    }
    const teams = file.teams.map((t) => teamPath(season, t, isClub)).filter((p) => p !== null);
    expect(new Set(teams).size).toBe(teams.length);
  });

  it('indexes every round, group, pool and match once, in the source order', () => {
    const rounds = league.ageGroups.flatMap((a) => a.rounds);
    expect(rounds.length).toBe(file.rounds.length);
    const pools = rounds.flatMap((r) => r.groups.flatMap((g) => g.pools));
    expect(pools.length).toBe(file.pools.length);
    expect(pools.reduce((n, p) => n + p.matches.length, 0)).toBe(file.matches.length);
    for (const a of league.ageGroups) {
      const given = file.standings.filter((s) => s.ageGroupId === a.ageGroup.id);
      // Points order keeps the file's lines as given; the last-finish order keeps every line, each but its place as given.
      if (a.order.kind === 'points') expect(a.standings).toEqual(given);
      else {
        const unplaced = (s: (typeof given)[number]) => ({ ...s, place: null });
        expect(a.standings.map(unplaced)).toEqual(expect.arrayContaining(given.map(unplaced)));
      }
      expect(a.standings.length).toBe(given.length);
      // The schema's rule, which the age group page's empty state rests on: no standings while a round is hidden.
      if (a.rounds.some((r) => !r.shown)) expect(a.standings).toEqual([]);
    }
  });

  it('counts every pool table so that one side’s win is the other’s loss, and states a finish only where it may', () => {
    for (const p of league.ageGroups.flatMap((a) => a.rounds.flatMap((r) => r.groups.flatMap((g) => g.pools)))) {
      if (p.pool.kind !== 'pool') continue;
      const rows = poolTable(p.matches, league.places.get(p.pool.id), p.pool.complete, p.pool.teams);
      const sum = (f: (r: (typeof rows)[number]) => number) => rows.reduce((n, r) => n + f(r), 0);
      expect(sum((r) => r.won), p.pool.label).toBe(sum((r) => r.lost));
      expect(sum((r) => r.setsWon), p.pool.label).toBe(sum((r) => r.setsLost));
      const scored = p.matches.filter((m) => m.one.sets !== null && m.two.sets !== null && m.one.team !== null && m.two.team !== null).length;
      expect(sum((r) => r.played), p.pool.label).toBe(2 * scored);
      const finishes = rows.map((r) => r.finish).filter((f): f is number => f !== null);
      expect(new Set(finishes).size, p.pool.label).toBe(finishes.length);
      for (const f of finishes) expect(f).toBeLessThanOrEqual(Math.max(p.pool.teams, rows.length));
      if (!p.pool.complete) expect(finishes).toEqual([]);
      const seeds = rows.map((r) => r.seed ?? Number.MAX_SAFE_INTEGER);
      expect(seeds, p.pool.label).toEqual([...seeds].sort((a, b) => a - b));
    }
  });

  it('draws every bracket match once, each fed match right of the match that feeds it', () => {
    for (const p of league.ageGroups.flatMap((a) => a.rounds.flatMap((r) => r.groups.flatMap((g) => g.pools)))) {
      if (p.pool.kind !== 'bracket') continue;
      const columns = bracketColumns(p.matches);
      const drawn = columns.flat().map((m) => m.id);
      expect(drawn.sort(), p.pool.label).toEqual(p.matches.map((m) => m.id).sort());
      const columnOf = new Map(columns.flatMap((c, i) => c.map((m) => [m.label, i] as const)));
      for (const m of p.matches) {
        for (const seat of [m.one, m.two]) {
          if (seat.from === null) continue;
          const src = readSeatSource(seat.from);
          if (src.kind === 'match' && columnOf.has(src.label)) expect(columnOf.get(m.label)!, m.label).toBeGreaterThan(columnOf.get(src.label)!);
        }
      }
    }
  });

  it('reads every seat source, and words every one that names something of the file', () => {
    for (const m of file.matches) {
      const here = league.pool.get(m.poolId)!;
      for (const seat of [m.one, m.two]) {
        if (seat.from === null) continue;
        const src = readSeatSource(seat.from);
        expect(src.kind, `${m.label} ${seat.from}`).not.toBe('other');
        if (src.kind === 'other') continue;
        const known = league.poolByLabel.has(src.label) || league.matchByLabel.has(src.label);
        const words = seatSourceWords(league, seat.from, here);
        if (known) expect(words, seat.from).not.toContain(src.label);
      }
    }
  });

  it('gives every team its season: each of its matches in a public round once, by instant, on its Pacific day', () => {
    for (const team of file.teams) {
      const rows = new Set(team.rows.map((r) => r.id));
      const expected = file.matches.filter((m) => {
        if (!rows.has(m.one.team ?? -1) && !rows.has(m.two.team ?? -1)) return false;
        const round = league.round.get(league.group.get(league.pool.get(m.poolId)!.groupId)!.roundId)!;
        return resultsShown(file, round);
      });
      const s = teamSeason(league, team);
      const got = s.days.flatMap((d) => d.matches);
      expect(got.map((x) => x.match.id).sort(), team.slug).toEqual(expected.map((m) => m.id).sort());
      const starts = got.map((x) => x.match.start);
      expect(starts, team.slug).toEqual([...starts].sort());
      for (const d of s.days) {
        expect(file.event.dates, team.slug).toContain(d.day);
        for (const x of d.matches) {
          expect(pacificDay(x.match.start)).toBe(d.day);
          expect(rows.has(x.row)).toBe(true);
          // The team's side: its sets, from its seat.
          const mine = x.match.one.team === x.row ? x.match.one : x.match.two;
          expect(x.side.mine).toBe(mine);
          if (x.side.points.length > 0) expect(pointsWords(x.side.points).split(', ')).toHaveLength(x.match.points.length);
        }
      }
      expect(s.rows.map((r) => r.row.id)).toEqual(team.rows.map((r) => r.id));
    }
  });

  it('credits every pool match to its winner, and seats each team under one pool seed', () => {
    for (const p of league.ageGroups.flatMap((a) => a.rounds.flatMap((r) => r.groups.flatMap((g) => g.pools)))) {
      if (p.pool.kind !== 'pool') continue;
      const rows = poolTable(p.matches, league.places.get(p.pool.id), p.pool.complete, p.pool.teams);
      for (const r of rows) {
        const won = p.matches.filter((m) => !m.split && m.winner === r.row).length;
        const lost = p.matches.filter((m) => !m.split && m.loser === r.row).length;
        expect([r.won, r.lost], `${p.pool.label} row ${r.row}`).toEqual([won, lost]);
        const seeds = new Set(p.matches.flatMap((m) => [m.one, m.two]).filter((x) => x.team === r.row && x.poolSeed !== null).map((x) => x.poolSeed));
        expect(seeds.size, `${p.pool.label} row ${r.row}`).toBeLessThanOrEqual(1);
      }
    }
  });

  it('prints a pool’s finish as a whole order of its teams or not at all', () => {
    let refused = 0;
    let stated = 0;
    for (const p of league.ageGroups.flatMap((a) => a.rounds.flatMap((r) => r.groups.flatMap((g) => g.pools)))) {
      if (p.pool.kind !== 'pool' || !p.pool.complete) continue;
      const places = league.places.get(p.pool.id);
      if (!places || places.size === 0) continue;
      stated += 1;
      const rows = poolTable(p.matches, places, true, p.pool.teams);
      const whole = rows.length === p.pool.teams && placesCover(places, rows.map((r) => r.row));
      if (!whole) refused += 1;
      const finished = rows.filter((r) => r.finish !== null).length;
      expect(finished, p.pool.label).toBe(whole ? rows.length : 0);
    }
    // The pools refused are the source's fault, counted and dated in DATA-SOURCES §1.18 (11 of 1,185 on 2026-12-12); the
    // rule must leave the order of nearly every pool that states one standing. A file with no finish stated yet (a first
    // snapshot) has nothing to hold; the archive must have some.
    if (stated > 0) expect(refused).toBeLessThan(stated / 10);
    if (isArchive) expect(stated).toBeGreaterThan(0);
  });

  it('names no place or outcome of a hidden round on a public round’s seats', () => {
    // Every round but each age group's last hidden, as the fetch would hide them (their results gone; the later
    // rounds' seats keep their teams and labels). The file object is copied, not validated: the words read only flags.
    const copy = structuredClone(file);
    const last = new Map<number, number>();
    for (const r of copy.rounds) if ((last.get(r.ageGroupId) ?? -Infinity) < r.order) last.set(r.ageGroupId, r.order);
    for (const r of copy.rounds) if (r.order !== last.get(r.ageGroupId)) r.resultsPublic = false;
    const hiddenLeague = leagueOf(copy);
    let named = 0;
    for (const m of copy.matches) {
      const pool = hiddenLeague.pool.get(m.poolId)!;
      if (!resultsShown(copy, hiddenLeague.round.get(hiddenLeague.group.get(pool.groupId)!.roundId)!)) continue;
      for (const seat of [m.one, m.two]) {
        if (seat.from === null) continue;
        const src = readSeatSource(seat.from);
        if (src.kind === 'other') continue;
        const from = sourceRound(hiddenLeague, src.label);
        if (!from || resultsShown(copy, from)) continue;
        named += 1;
        expect(seatSourceWords(hiddenLeague, seat.from, pool), seat.from).toBe(`From ${from.name}`);
      }
    }
    // The archive's later rounds are fed by its earlier ones, so the branch above is exercised there; a league seeded
    // directly has no such seat, and nothing to hold.
    if (isArchive) expect(named).toBeGreaterThan(0);
  });

  it('gives every tracking label the shape the Worker scan reads', () => {
    const whole = new RegExp(`^${LABEL_SHAPE.source}$`);
    const bad = [...file.pools.map((p) => p.label), ...file.matches.map((m) => m.label)].filter((l) => !whole.test(l));
    expect(bad).toEqual([]);
  });

  it('gives every team a club slug that is a record of the clubs file, or none', () => {
    const stale = file.teams.filter((t) => t.clubSlug !== null && !isClub(t.clubSlug)).map((t) => `${t.slug} → ${t.clubSlug}`);
    expect(stale).toEqual([]);
  });

  it('forwards every former slug to a team page, from an address that is no page', () => {
    const pages = new Set(file.teams.map((t) => teamPath(season, t, isClub)).filter((p) => p !== null));
    for (const r of formerSlugRedirects([entry], isClub)) {
      expect(pages.has(r.destination)).toBe(true);
      expect(pages.has(r.source)).toBe(false);
    }
  });
});
