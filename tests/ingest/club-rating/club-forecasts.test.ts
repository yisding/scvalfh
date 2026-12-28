/**
 * The frozen forecasts (DESIGN §72.3): made only before a game's day, never changed, and scored against the right game.
 */

import { describe, expect, it } from 'vitest';

import { RATED_EVENTS } from '../../../src/domain/club-rating/rated-events';
import { UPCOMING_EVENTS } from '../../../src/ingest/club-rating/forecast-events';
import { ForecastLogSchema, freeze, readForecastLogs, RENAMED_TEAMS, scoreLog, type FreezeInput } from '../../../src/ingest/club-rating/forecast-log';
import { readRatedGames, type RatedGame } from '../../../src/ingest/club-rating/games';
import { DEFAULT_PARAMS } from '../../../src/ingest/club-rating/params';
import { makeResolver, readIdentity } from '../../../src/ingest/club-rating/identity';
import { REPO } from '../../support/helpers';

const resolver = makeResolver(readIdentity(REPO));
const made = (date: string, teams: [string, string], score: [number, number] = [0, 0], event = 'next'): RatedGame => ({
  event,
  role: 'indoor',
  season: '2026-27',
  age: 'u16',
  date,
  teams,
  score,
});
const held = [made('2026-12-01', ['WC Eagles', 'Windy City'], [5, 0], 'before'), made('2026-12-01', ['Windy City', 'Mayhem'], [2, 0], 'before')];
const input = (over: Partial<FreezeInput>): FreezeInput => ({ event: 'next', log: null, scheduled: [], held, priors: undefined, resolver, today: '2026-12-10', days: 14, ...over });

describe('freezing', () => {
  it('forecasts the games from tomorrow to the last day asked for, and none of today, the past or later', () => {
    const teams: [string, string] = ['WC Eagles', 'Mayhem'];
    const scheduled = ['2026-12-09', '2026-12-10', '2026-12-11', '2026-12-24', '2026-12-25'].map((d) => made(d, teams));
    const { log, added } = freeze(input({ scheduled }));
    expect(added).toBe(2);
    expect(log!.freezes).toHaveLength(1);
    const [f] = log!.freezes;
    expect(f!.games.map((g) => g.date)).toEqual(['2026-12-11', '2026-12-24']);
    expect(f).toMatchObject({ frozenOn: '2026-12-10', from: { games: 2, through: '2026-12-01' } });
    expect(f!.games[0]!.margin).toBeGreaterThan(0);
    expect(f!.games[0]!.clubs).toEqual(['wc-eagles', 'mayhem']);
  });

  it('is made from no game after the day it is frozen', () => {
    const scheduled = [made('2026-12-12', ['WC Eagles', 'Mayhem'])];
    const later = [...held, made('2026-12-11', ['Mayhem', 'WC Eagles'], [5, 0], 'after')];
    expect(freeze(input({ scheduled, held: later })).log).toEqual(freeze(input({ scheduled })).log);
  });

  it('never changes a frozen game, and adds one whose teams became known, a second meeting of a day too', () => {
    const pair: [string, string] = ['WC Eagles', 'Mayhem'];
    const first = freeze(input({ scheduled: [made('2026-12-12', pair)] })).log!;
    const moreHeld = [...held, made('2026-12-11', ['Mayhem', 'WC Eagles'], [5, 0], 'after')];
    const again = freeze(input({ log: first, held: moreHeld, today: '2026-12-11', scheduled: [made('2026-12-12', ['Mayhem', 'WC Eagles'])] }));
    expect(again).toEqual({ log: first, added: 0 });
    const more = freeze(input({ log: first, held: moreHeld, today: '2026-12-11', scheduled: [made('2026-12-12', pair), made('2026-12-12', pair)] }));
    expect(more.added).toBe(1);
    expect(more.log!.freezes[0]).toEqual(first.freezes[0]);
    expect(more.log!.freezes[1]!.from.games).toBe(3);
  });

  it('refuses a log with a forecast of its own day or an earlier one', () => {
    const log = freeze(input({ scheduled: [made('2026-12-12', ['WC Eagles', 'Mayhem'])] })).log!;
    expect(ForecastLogSchema.safeParse(log).success).toBe(true);
    const late = { ...log, freezes: [{ ...log.freezes[0]!, frozenOn: '2026-12-12' }] };
    expect(ForecastLogSchema.safeParse(late).success).toBe(false);
  });
});

describe('scoring', () => {
  const log = freeze(input({ scheduled: [made('2026-12-12', ['WC Eagles', 'Mayhem']), made('2026-12-12', ['Windy City', 'WC Eagles'])] })).log!;

  it('reads a result whichever team it prints first', () => {
    const one = scoreLog(log, [made('2026-12-12', ['WC Eagles', 'Mayhem'], [3, 0])]);
    const turned = scoreLog(log, [made('2026-12-12', ['MAYHEM', 'WC Eagles'], [0, 3])]);
    expect(one).toMatchObject({ frozen: 2, played: 1 });
    expect(one.results[0]).toMatchObject({ games: 1, decisive: 1, hit: 1 });
    expect(turned.results[0]!.rmse).toBeCloseTo(one.results[0]!.rmse, 10);
    expect(turned.results[0]!.odds!.logLoss).toBeCloseTo(one.results[0]!.odds!.logLoss, 10);
  });

  it('leaves out a game played on another day, at another event, or not at all', () => {
    const other = [made('2026-12-13', ['WC Eagles', 'Mayhem'], [3, 0]), made('2026-12-12', ['WC Eagles', 'Mayhem'], [3, 0], 'elsewhere')];
    expect(scoreLog(log, other)).toEqual({ frozen: 2, played: 0, results: [], missing: ['Windy City'] });
  });

  it('names a team the results do not have, and scores its game once its new name is listed', () => {
    const results = [made('2026-12-12', ['WC Eagles', 'Mayhem 1'], [3, 0]), made('2026-12-12', ['WC Eagles', 'Windy City'], [1, 0])];
    expect(scoreLog(log, results)).toMatchObject({ frozen: 2, played: 1, missing: ['Mayhem'] });
    const listed = scoreLog(log, results, DEFAULT_PARAMS, { next: { Mayhem: 'Mayhem 1' } });
    expect(listed).toMatchObject({ frozen: 2, played: 2, missing: [] });
    // As it would have scored had the name never changed; a rename of another event's team changes nothing.
    expect(listed.results).toEqual(scoreLog(log, [made('2026-12-12', ['WC Eagles', 'Mayhem'], [3, 0]), results[1]!]).results);
    expect(scoreLog(log, results, DEFAULT_PARAMS, { before: { Mayhem: 'Mayhem 1' } })).toMatchObject({ played: 1 });
  });

  it('names a missing team as the log does, though its rename is listed', () => {
    const results = [made('2026-12-12', ['Windy City', 'WC Eagles'], [1, 0])];
    expect(scoreLog(log, results, DEFAULT_PARAMS, { next: { Mayhem: 'Mayhem 1' } }).missing).toEqual(['Mayhem']);
  });

  it('scores a game frozen again under a team’s new name once, by its first forecast, and the next meeting by its own', () => {
    const [old, now]: [string, string][] = [['WC Eagles', 'Mayhem'], ['WC Eagles', 'Mayhem 1']];
    const first = freeze(input({ scheduled: [made('2026-12-12', old)] })).log!;
    // Renamed since, and a second meeting that day is known: the new name's two games are both new to the log.
    const moreHeld = [...held, made('2026-12-11', ['Mayhem 1', 'WC Eagles'], [5, 0], 'after')];
    const { log: both, added } = freeze(input({ log: first, held: moreHeld, today: '2026-12-11', scheduled: [made('2026-12-12', now), made('2026-12-12', now)] }));
    expect(added).toBe(2);
    const [opener, again, next] = both!.freezes.flatMap((f) => f.games);
    expect(again!.margin).not.toBe(opener!.margin);
    const renamed = { next: { Mayhem: 'Mayhem 1' } };
    const results = [made('2026-12-12', now, [3, 0]), made('2026-12-12', now, [0, 4])];
    const scored = scoreLog(both!, results, DEFAULT_PARAMS, renamed);
    expect(scored).toMatchObject({ frozen: 2, played: 2, missing: [] });
    // The log it would be had the name never changed: the first forecast, then the second meeting's.
    const kept = { ...both!, freezes: [first.freezes[0]!, { ...both!.freezes[1]!, games: [{ ...next!, teams: old }] }] };
    expect(scored.results).toEqual(scoreLog(kept, results, DEFAULT_PARAMS, renamed).results);
  });

  it('expects no result yet of a game after the event’s last', () => {
    expect(scoreLog(log, [made('2026-12-11', ['WC Eagles', 'Mayhem'], [3, 0])])).toMatchObject({ played: 0, missing: [] });
  });
});

describe('the logs the repository holds', () => {
  const logs = readForecastLogs(REPO);

  it('are of events listed to come, or rated since', () => {
    const known = new Set([...UPCOMING_EVENTS.map((u) => u.event.id), ...RATED_EVENTS.map((e) => e.id)]);
    expect(logs.length).toBeGreaterThanOrEqual(4);
    for (const l of logs) expect(known.has(l.event), l.event).toBe(true);
  });

  it('are read through renames that are real: of a frozen name the results lack, to one they have, and none left to find at that event', () => {
    const results = readRatedGames(REPO);
    for (const [event, names] of Object.entries(RENAMED_TEAMS)) {
      const log = logs.find((l) => l.event === event)!;
      expect(scoreLog(log, results).missing, event).toEqual([]);
      const frozen = new Set(log.freezes.flatMap((f) => f.games.flatMap((g) => g.teams)));
      const now = new Set(results.filter((g) => g.event === event).flatMap((g) => g.teams));
      for (const [then, since] of Object.entries(names)) expect([frozen.has(then), now.has(then), now.has(since)], `${event}: ${then}`).toEqual([true, false, true]);
    }
  });

  it('list an event to come in one place: only the league under way is rated already', () => {
    const rated = new Set(RATED_EVENTS.map((e) => e.id));
    expect(UPCOMING_EVENTS.map((u) => u.event.id).filter((id) => rated.has(id))).toEqual(['jpil-2027']);
  });
});
