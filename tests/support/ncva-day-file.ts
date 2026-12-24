/**
 * An event file built in memory for the day-of-play and hub tests (src/domain/club-season/club-day.ts,
 * src/site/features/club-season/league/day-view.ts, src/site/features/club-season/league/hub-view.ts), validated
 * against the event file contract so every case is one a real file can hold. One age group (the 16s) with two rounds
 * (the second can be hidden), two sites, two local teams (clubs with a record in data/volleyball/clubs.json, since a
 * team page needs one: Mountain View and Vision; the second team with a former slug), two with no club record, and the
 * matches the test gives: each a day, a seat pair and whether it is scored. Matches sit on the event's days, so `days`
 * is every Pacific day any start falls on. With `second`, a second age group (the 17s) of one round, public or
 * withheld, with two teams of no club record.
 */
import type { NcvaEventFile, NcvaMatch } from '../../src/domain/club-season/ncva-event-schema';
import type { NcvaEventEntry } from '../../src/domain/club-season/ncva-event-files';
import { loadNcvaEvent, pacificDay } from '../../src/domain/club-season/ncva-event-schema';
import type { NcvaEventInfo } from '../../src/domain/club-season/ncva-events';

export interface MatchSpec {
  /** An instant: '2027-03-14T17:00:00Z'. */
  start: string;
  /**
   * Seat rows: 11 Alpha 16 (local), 12 Beta 16 (local), 13 Gamma 16, 14 Delta 16 (no club record); with `second`, 15
   * Epsilon 17 and 16 Zeta 17 (no club record).
   */
  one: number;
  two: number;
  /**
   * The pool: 301 (round 10, public), 302 (round 11, public unless `hideRound2`) or, with `second`, 303 (the 17s' round
   * 12).
   */
  pool?: 301 | 302 | 303;
  /** Court 70 (Alpha Gym) or 71 (Beta Hall). */
  court?: 70 | 71;
  /** Scored 2-0 for `one`. */
  scored?: boolean;
  /** The sets' points when scored (default 25-20, 25-18). */
  points?: [number, number][];
}

export interface BuildOptions {
  matches: MatchSpec[];
  fetchedAt?: string;
  resultsPublic?: boolean;
  hideRound2?: boolean;
  /** Adds the 17s: 'public', or 'withheld' (their one round's flag off). */
  second?: 'public' | 'withheld';
  /** The source's listed days; the days of the matches by default. */
  listed?: string[];
  key?: string;
  season?: string;
  idBase?: number;
}

export function buildDayFile(opts: BuildOptions): NcvaEventFile {
  const { matches: specs, fetchedAt = '2027-03-14T20:00:00Z', resultsPublic = true, hideRound2 = false, key = 'power-league', season = '2026-27' } = opts;
  const base = opts.idBase ?? 1000;
  const closed = !resultsPublic;
  const matches: NcvaMatch[] = specs.map((m, i) => {
    const scored = (m.scored ?? false) && !closed && !(hideRound2 && m.pool === 302) && !(opts.second === 'withheld' && m.pool === 303);
    const seat = (team: number, poolSeed: number, sets: number | null) => ({ team, seed: poolSeed, poolSeed, from: null, sets });
    return {
      id: base + i,
      poolId: m.pool ?? 301,
      courtId: m.court ?? 70,
      start: m.start,
      label: m.pool === 303 ? `17R1G1P1M${i + 1}` : `16R${m.pool === 302 ? 2 : 1}G1P1M${i + 1}`,
      one: seat(m.one, 1, scored ? 2 : null),
      two: seat(m.two, 2, scored ? 0 : null),
      points: scored ? (m.points ?? [[25, 20], [25, 18]]) : [],
      winner: scored ? m.one : null,
      loser: scored ? m.two : null,
      split: false,
      tiebreaker: false,
      workTeam: null,
    };
  });
  const days = [...new Set(specs.map((m) => pacificDay(m.start)))].sort();
  const row = (id: number, name: string, club: string | null, ageGroupId = 1) => ({ id, ageGroupId, name, club });
  const second = opts.second !== undefined;
  const file = {
    fetchedAt,
    key,
    season,
    source: 'https://api.example.invalid/events/9',
    event: { id: 9, name: 'Test League', dates: opts.listed ?? days, resultsPublic },
    ageGroups: [
      { id: 1, name: '16', abbreviation: '16', ages: [16], dates: days, order: 1 },
      ...(second ? [{ id: 2, name: '17', abbreviation: '17', ages: [17], dates: days, order: 2 }] : []),
    ],
    rounds: [
      { id: 10, ageGroupId: 1, name: 'League 1', abbreviation: 'R1', order: 1, resultsPublic: !closed, standingsRound: true },
      { id: 11, ageGroupId: 1, name: 'League 2', abbreviation: 'R2', order: 2, resultsPublic: !closed && !hideRound2, standingsRound: true },
      ...(second ? [{ id: 12, ageGroupId: 2, name: 'League 1', abbreviation: 'R1', order: 1, resultsPublic: !closed && opts.second === 'public', standingsRound: true }] : []),
    ],
    groups: [
      { id: 20, roundId: 10, name: 'Gold', abbreviation: 'G1', order: 1 },
      { id: 21, roundId: 11, name: 'Gold', abbreviation: 'G1', order: 1 },
      ...(second ? [{ id: 22, roundId: 12, name: 'Gold', abbreviation: 'G1', order: 1 }] : []),
    ],
    pools: [
      { id: 301, groupId: 20, kind: 'pool', name: 'Pool 1', abbreviation: 'P1', label: '16R1G1P1', order: 1, teams: 4, complete: false, winnerFinishes: null },
      { id: 302, groupId: 21, kind: 'pool', name: 'Pool 1', abbreviation: 'P1', label: '16R2G1P1', order: 1, teams: 4, complete: false, winnerFinishes: null },
      ...(second ? [{ id: 303, groupId: 22, kind: 'pool', name: 'Pool 1', abbreviation: 'P1', label: '17R1G1P1', order: 1, teams: 2, complete: false, winnerFinishes: null }] : []),
    ],
    sites: [
      { id: 60, name: 'Alpha Gym' },
      { id: 61, name: 'Beta Hall' },
    ].filter((s) => matches.some((m) => m.courtId === s.id + 10)),
    courts: [
      { id: 70, siteId: 60, name: 'Alpha 1', abbreviation: 'CT 1' },
      { id: 71, siteId: 61, name: 'Beta 1', abbreviation: 'CT 1' },
    ].filter((c) => matches.some((m) => m.courtId === c.id)),
    teams: [
      { slug: 'g16aaa1nc', byRow: false, code: 'G16AAA1NC', name: 'Alpha 16', club: 'Alpha', clubSlug: 'mountain-view-volleyball-club', rows: [row(11, 'Alpha 16', 'Alpha')] },
      { slug: 'g16bbb1nc', byRow: false, code: 'G16BBB1NC', name: 'Beta 16', club: 'Beta', clubSlug: 'vision-volleyball-club', rows: [row(12, 'Beta 16', 'Beta')], formerSlugs: [`${key}-12`] },
      { slug: 'g16ccc1nc', byRow: false, code: 'G16CCC1NC', name: 'Gamma 16', club: 'Gamma', clubSlug: null, rows: [row(13, 'Gamma 16', 'Gamma')] },
      { slug: 'g16ddd1nc', byRow: false, code: 'G16DDD1NC', name: 'Delta 16', club: null, clubSlug: null, rows: [row(14, 'Delta 16', null)] },
      ...(second
        ? [
            { slug: 'g17eee1nc', byRow: false, code: 'G17EEE1NC', name: 'Epsilon 17', club: null, clubSlug: null, rows: [row(15, 'Epsilon 17', null, 2)] },
            { slug: 'g17fff1nc', byRow: false, code: 'G17FFF1NC', name: 'Zeta 17', club: null, clubSlug: null, rows: [row(16, 'Zeta 17', null, 2)] },
          ]
        : []),
    ],
    matches,
    standings: [],
  };
  return loadNcvaEvent('built in memory', file);
}

/** A registry entry for a built file, as `ncvaEvents()` gives one. */
export function entryOf(file: NcvaEventFile, over: Partial<NcvaEventInfo> = {}): NcvaEventEntry {
  const info: NcvaEventInfo = { key: file.key as NcvaEventInfo['key'], season: 'current', eventId: file.event.id, title: 'Girls Power League', ages: { min: 14, max: 18 }, ...over };
  return { info, season: file.season, fileName: `ncva-${file.key}-${file.season}.json`, file };
}
