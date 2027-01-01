/**
 * A live event's view builders (src/site/features/tournaments/event/*-view.ts and model/; DESIGN §35, §74) over the
 * committed data/field-hockey/festival.json and the festival's clubs in national-clubs.json, and over copies of the
 * file edited in memory: what a pool table ranks, who fills a placement game's side at each stage of its source pool,
 * how a level placement game reads, which slot is "latest" and which "up next" (from statuses, never the clock), how
 * clubs group and what each one's page lists of the event, a team's record, finish and line, and the clock words.
 *
 * The committed files move while an event is on (a refresh is a commit), so assertions on them are structural;
 * the stages are pinned on edited copies.
 */

import { createElement } from 'react';
import { renderToStaticMarkup } from 'react-dom/server';
import { afterEach, describe, expect, it, vi } from 'vitest';

import { dateSpan } from '../../../../src/core/dates';
import { ordinal } from '../../../../src/core/words';
import { clubNext, type NextLive } from '../../../../src/site/features/tournaments/clubs/club-next';
import PlacementPath from '../../../../src/site/features/tournaments/event/PlacementPath';
import { aheadWords } from '../../../../src/site/features/tournaments/event/ahead-words';
import { buildClubIndexView } from '../../../../src/site/features/tournaments/event/club-index-view';
import { clubProfile } from '../../../../src/site/features/tournaments/event/club-profile';
import { liveOutcome } from '../../../../src/site/features/tournaments/event/live-outcome';
import { cardOf, qualifyStates } from '../../../../src/site/features/tournaments/event/qualify-view';
import { ageBeside, liveTeamRow, withAge } from '../../../../src/site/features/tournaments/event/team-row';
import { buildDivisionView } from '../../../../src/site/features/tournaments/event/division-view';
import {
  SHOOTOUT_WORDS,
  playingTeamIds,
  sidesOf,
} from '../../../../src/site/features/tournaments/event/model/sides';
import {
  bracketColumns,
  columnTitle,
  finalLabel,
} from '../../../../src/site/features/tournaments/event/model/placement-bracket';
import {
  buildEventModel,
  eventModel,
} from '../../../../src/site/features/tournaments/event/model/build-model';
import { byDayAndSlot, gameRow, latestAndNext } from '../../../../src/site/features/tournaments/event/model/game-rows';
import { placeOf, poolTable } from '../../../../src/site/features/tournaments/event/model/pools';
import { placementPath } from '../../../../src/site/features/tournaments/event/model/placement-path';
import { gameRecord, teamCard } from '../../../../src/site/features/tournaments/event/model/team-card';
import { teamGame, teamGames } from '../../../../src/site/features/tournaments/event/model/team-games';
import { type EventModel } from '../../../../src/site/features/tournaments/event/model/event-model';
import { bothClocks, clockET, clockPT, dayLabelET, slotHeading, stampWords, whenET } from '../../../../src/site/features/tournaments/event/event-time';
import { buildHubView, californiaGroups, statusLine } from '../../../../src/site/features/tournaments/event/event-hub-view';
import { buildScheduleView } from '../../../../src/site/features/tournaments/event/schedule-view';
import { buildTeamView } from '../../../../src/site/features/tournaments/event/event-team-view';
import { siteClubInfo, type SiteClubLookup } from '../../../../src/site/features/tournaments/event/site-clubs';
import { festivalInfo, getFestival, getFestivalClubsFile } from '../../../../src/store/tournaments/live-event-files';
import { getNationalClubs } from '../../../../src/store/tournaments/national-clubs';
import { liveEditions } from '../../../../src/store/tournaments/tournaments';
import { resolveFestivalClubs } from '../../../../src/domain/tournaments/event-clubs';
import { type FestivalKey } from '../../../../src/domain/tournaments/event-keys';
import { FESTIVAL_EVENTS } from '../../../../src/domain/tournaments/live-events';
import { NITQ_SEASON } from '../../../../src/domain/tournaments/nitq-season';
import { localToUtc, type FestivalFile, type FestivalGame } from '../../../../src/domain/tournaments/event-file-schema';
import { clubOfPath } from '../../../support/club-paths';

// The real builder, watched: a club's page reads the committed models, so its tests hand it an edited one (festivalNext).
vi.mock('../../../../src/site/features/tournaments/event/model/build-model', { spy: true });

/** The festival's pages live at /tournaments/festival/2026 (DESIGN §57). */
const FESTIVAL_BASE = FESTIVAL_EVENTS.festival.base;

const FILE = getFestival();
const M = eventModel('festival');
/** Every live edition's model, the festival's among them. */
const EVERY = liveEditions().map((e) => ({ key: e.festivalKey, m: eventModel(e.festivalKey) }));

/** A deep copy of the committed file, edited by `edit`, as a model (the clubs resolved again on it). */
function edited(edit: (file: FestivalFile) => void): EventModel {
  const file = structuredClone(FILE) as FestivalFile;
  // Start every edit from unfilled placement sides, as the bracket reads before the event staff fill them, so a
  // refresh that fills them never changes what these cases test. An edit that names a team still does.
  for (const g of file.games) if (g.kind === 'placement') for (const side of g.sides) side.teamId = null;
  edit(file);
  return buildEventModel(file, resolveFestivalClubs(file, getFestivalClubsFile()));
}

function finalize(g: FestivalGame, score: [number, number] = [1, 0]): void {
  g.status = 'final';
  g.score = score;
}

/** Every game back to one still to play. */
function unplayed(f: FestivalFile): void {
  for (const g of f.games) {
    g.status = 'scheduled';
    g.score = null;
  }
}

/** Score a team's pool games in their order, from its side: 'W', 'L' or 'T' each; the rest are left as they are. */
function results(f: FestivalFile, teamId: string, letters: string): void {
  const own = f.games.filter((g) => g.kind === 'pool' && g.sides.some((s) => s.teamId === teamId));
  [...letters].forEach((letter, i) => {
    const mine = letter === 'W' ? 3 : 1;
    const theirs = letter === 'L' ? 3 : 1;
    finalize(own[i]!, own[i]!.sides[0].teamId === teamId ? [mine, theirs] : [theirs, mine]);
  });
}

/**
 * Give a pool's teams records that put each alone at its line of TourneyMachine's order (points falling by 3 a
 * place), so a test of a settled place does not hang on the committed records, where most places are level.
 */
function separate(f: FestivalFile, poolId: string): void {
  const pool = f.divisions.flatMap((d) => d.pools).find((p) => p.id === poolId)!;
  pool.teamIds.forEach((id, i) => {
    const w = pool.teamIds.length - i;
    f.teams.find((t) => t.id === id)!.record = { w, l: i, t: 0, pts: 3 * w, gf: w, ga: i, gd: w - i };
  });
}

/** Make the teams at `places` (1-based) of a pool level on points, wins, goal difference and goals for. */
function level(f: FestivalFile, poolId: string, places: readonly number[]): void {
  const pool = f.divisions.flatMap((d) => d.pools).find((p) => p.id === poolId)!;
  const model = f.teams.find((t) => t.id === pool.teamIds[places[0] - 1])!.record;
  for (const p of places.slice(1)) f.teams.find((t) => t.id === pool.teamIds[p - 1])!.record = { ...model };
}

const placement = FILE.games.filter((g) => g.kind === 'placement');
/** A placement game, its first side's source pool, and that pool's games. */
const P = placement[0];
const SOURCE = P.sides[0].source!;
const SOURCE_POOL = FILE.divisions.flatMap((d) => d.pools).find((p) => p.id === SOURCE.poolId)!;
const poolGamesOf = (file: FestivalFile, poolId: string) => file.games.filter((g) => g.kind === 'pool' && g.poolId === poolId);

describe('the clock words (from UTC instants, in the named zones)', () => {
  it('prints the venue time as ET and California as PT', () => {
    expect(clockET('2026-11-26T13:00:00Z')).toBe('8:00 AM');
    expect(clockPT('2026-11-26T13:00:00Z')).toBe('5:00 AM');
    expect(clockET('2026-11-26T17:00:00Z')).toBe('12:00 PM');
    expect(clockPT('2026-11-26T17:00:00Z')).toBe('9:00 AM');
    expect(clockET('2026-11-28T00:00:00Z')).toBe('7:00 PM');
  });

  it('writes slot headings, day labels, game times and the stamp with plain spaces', () => {
    expect(dayLabelET('2026-11-26T13:00:00Z')).toBe('Thu Nov 26');
    expect(bothClocks('2026-11-26T19:00:00Z')).toBe('2:00 PM ET · 11:00 AM PT');
    expect(slotHeading('2026-11-26T13:00:00Z')).toBe('Thu Nov 26 · 8:00 AM ET · 5:00 AM PT');
    expect(whenET('2026-11-28T14:00:00Z')).toBe('Sat Nov 28, 9:00 AM ET');
    expect(stampWords('2026-11-26T20:42:00.000Z')).toBe('Thu Nov 26, 3:42 PM ET · 12:42 PM PT');
    // A late-evening Eastern stamp is still the same Pacific afternoon; the day is the venue's.
    expect(stampWords('2026-11-27T03:10:00Z')).toBe('Thu Nov 26, 10:10 PM ET · 7:10 PM PT');
    expect(stampWords(FILE.fetchedAt)).not.toMatch(/[  ]/);
  });

  it('writes the event dates', () => {
    expect(dateSpan('2026-11-26', '2026-11-28')).toBe('Nov 26–28');
    expect(dateSpan('2026-11-30', '2026-12-02')).toBe('Nov 30–Dec 2');
  });

  it('labels every slot of the committed file from its startUtc, which is its start at the venue', () => {
    for (const g of FILE.games) {
      const [h, min] = g.start.slice(11, 16).split(':').map(Number);
      const h12 = h % 12 === 0 ? 12 : h % 12;
      expect(gameRow(M, g).time).toBe(`${h12}:${String(min).padStart(2, '0')} ${h < 12 ? 'AM' : 'PM'}`);
    }
  });
});

describe('pool tables', () => {
  it('lists every pool in TourneyMachine’s order, which is the rank where the records differ', () => {
    for (const d of FILE.divisions) {
      for (const p of d.pools) {
        const t = poolTable(M, p.id);
        expect(t.rows.map((r) => r.team.id)).toEqual(p.teamIds);
        const any = FILE.games.some((g) => g.poolId === p.id && g.status === 'final');
        for (const [i, row] of t.rows.entries()) expect(row.rank === null ? null : row.tied || row.rank === i + 1).toBe(any ? true : null);
        expect(t.hasResults).toBe(any);
      }
    }
    const m = edited((f) => {
      separate(f, SOURCE_POOL.id);
      finalize(poolGamesOf(f, SOURCE_POOL.id)[0]);
    });
    expect(poolTable(m, SOURCE_POOL.id).rows.map((r) => [r.rank, r.tied])).toEqual(SOURCE_POOL.teamIds.map((_, i) => [i + 1, false]));
  });

  // DESIGN §35.5: TourneyMachine lists teams level on points, wins, goal difference and goals for alphabetically
  // (Pool S, 2026-11-26: "Atlanta FHC U19" over "FHL" at 1-0-0, +1, 2 goals), and the feed has no head-to-head or
  // shoot-out result. That order is not a rank, so the rows share one.
  it('ranks teams level on every figure equal, "=1", and none of them 1st', () => {
    const m = edited((f) => {
      separate(f, SOURCE_POOL.id);
      level(f, SOURCE_POOL.id, [1, 2]);
      finalize(poolGamesOf(f, SOURCE_POOL.id)[0]);
    });
    const t = poolTable(m, SOURCE_POOL.id);
    expect(t.rows.slice(0, 3).map((r) => [r.rank, r.tied])).toEqual([
      [1, true],
      [1, true],
      [3, false],
    ]);
    const first = placeOf(m, SOURCE_POOL.teamIds[0])!;
    const second = placeOf(m, SOURCE_POOL.teamIds[1])!;
    const of = SOURCE_POOL.teamIds.length;
    expect([first.words, second.words]).toEqual([`tied for 1st of ${of}`, `tied for 1st of ${of}`]);
    expect(placeOf(m, SOURCE_POOL.teamIds[2])!.words).toBe(`3rd of ${of}`);
    // Even with every pool game played, a tied place is not final.
    const done = edited((f) => {
      separate(f, SOURCE_POOL.id);
      level(f, SOURCE_POOL.id, [1, 2]);
      poolGamesOf(f, SOURCE_POOL.id).forEach((g) => finalize(g));
    });
    expect(placeOf(done, SOURCE_POOL.teamIds[1])).toMatchObject({ tied: true, final: false, first: 1, last: 2 });
    expect(placeOf(done, SOURCE_POOL.teamIds[2])).toMatchObject({ tied: false, final: true });
  });

  it('counts the games left and says when a pool is complete', () => {
    const t = poolTable(M, SOURCE_POOL.id);
    const left = poolGamesOf(FILE, SOURCE_POOL.id).filter((g) => g.status !== 'final').length;
    expect(t.toPlay).toBe(left);
    expect(t.status).toBe(left === 0 ? 'Pool complete' : `${left} ${left === 1 ? 'game' : 'games'} to play`);
    const done = edited((f) => poolGamesOf(f, SOURCE_POOL.id).forEach((g) => finalize(g)));
    expect(poolTable(done, SOURCE_POOL.id).status).toBe('Pool complete');
    expect(poolTable(done, SOURCE_POOL.id).complete).toBe(true);
  });

  it('records come from TourneyMachine’s pool fields: W-L-T, points and a signed GD', () => {
    const team = FILE.teams.find((t) => t.record.gd < 0) ?? FILE.teams[0];
    const row = poolTable(M, team.poolId).rows.find((r) => r.team.id === team.id)!;
    expect(row.record).toBe(`${team.record.w}-${team.record.l}-${team.record.t}`);
    expect(row.pts).toBe(team.record.pts);
    if (team.record.gd < 0) expect(row.gd).toBe(`−${-team.record.gd}`);
  });
});

describe('a placement game’s sides', () => {
  it('is only the slot before its source pool has a result', () => {
    const m = edited((f) => poolGamesOf(f, SOURCE.poolId).forEach((g) => ((g.status = 'scheduled'), (g.score = null))));
    const side = sidesOf(m, m.file.games.find((g) => g.key === P.key)!)[0];
    expect(side.state).toBe('placeholder');
    expect(side.team).toBeNull();
    expect(side.name).toBe(`${SOURCE_POOL.name} ${['1st', '2nd', '3rd', '4th', '5th', '6th'][SOURCE.place - 1]}`);
    expect(side.slot).toBe(side.name);
  });

  it('names the team at that place NOW while the pool is under way', () => {
    const m = edited((f) => {
      const games = poolGamesOf(f, SOURCE.poolId);
      games.forEach((g) => ((g.status = 'scheduled'), (g.score = null)));
      finalize(games[0]);
    });
    const side = sidesOf(m, m.file.games.find((g) => g.key === P.key)!)[0];
    expect(side.state).toBe('provisional');
    expect(side.team!.id).toBe(SOURCE_POOL.teamIds[SOURCE.place - 1]);
    // The line still leads with the slot: the team can change.
    expect(side.name).toBe(side.slot);
  });

  it('names the team from the final pool table once the pool is complete', () => {
    const m = edited((f) => {
      separate(f, SOURCE.poolId);
      poolGamesOf(f, SOURCE.poolId).forEach((g) => finalize(g));
    });
    const side = sidesOf(m, m.file.games.find((g) => g.key === P.key)!)[0];
    expect(side.state).toBe('pool-complete');
    expect(side.team!.id).toBe(SOURCE_POOL.teamIds[SOURCE.place - 1]);
    expect(side.name).toBe(side.team!.name);
    expect(gameRow(m, m.file.games.find((g) => g.key === P.key)!).teamSlugs).toContain(side.team!.slug);
  });

  // A full tie at the place, in a finished pool: TourneyMachine's first is only alphabetical (DESIGN §35.5), so the
  // side stays "Now: <team>" and nobody is filed under the game until the event staff fill it.
  it('keeps a place tied in the final pool table provisional, and files the game under nobody', () => {
    const neighbour = SOURCE.place === SOURCE_POOL.teamIds.length ? SOURCE.place - 1 : SOURCE.place + 1;
    const m = edited((f) => {
      separate(f, SOURCE.poolId);
      level(f, SOURCE.poolId, [SOURCE.place, neighbour]);
      poolGamesOf(f, SOURCE.poolId).forEach((g) => finalize(g));
    });
    const g = m.file.games.find((x) => x.key === P.key)!;
    const side = sidesOf(m, g)[0];
    expect(side.state).toBe('provisional');
    expect(side.team!.id).toBe(SOURCE_POOL.teamIds[SOURCE.place - 1]);
    expect(side.name).toBe(side.slot);
    expect(gameRow(m, g).teamSlugs).not.toContain(side.team!.slug);
    for (const p of [SOURCE.place, neighbour]) {
      const id = SOURCE_POOL.teamIds[p - 1];
      expect(teamGames(m, id).map((x) => x.key)).not.toContain(P.key);
      expect(placementPath(m, id).entries.flatMap((e) => e.games).some((x) => x.settled && x.number === P.number)).toBe(false);
    }
  });

  it('takes the team TourneyMachine names, whatever the pool says', () => {
    const named = SOURCE_POOL.teamIds.at(-1)!;
    const m = edited((f) => {
      const g = f.games.find((x) => x.key === P.key)!;
      g.sides[0].teamId = named;
    });
    const side = sidesOf(m, m.file.games.find((g) => g.key === P.key)!)[0];
    expect(side.state).toBe('team');
    expect(side.team!.id).toBe(named);
  });

  it('a level placement final says the shoot-out’s result is not posted, and has no winner; a decided one has one', () => {
    const tied = edited((f) => finalize(f.games.find((g) => g.key === P.key)!, [2, 2]));
    const g = tied.file.games.find((x) => x.key === P.key)!;
    expect(sidesOf(tied, g).map((s) => s.result)).toEqual([null, null]);
    expect(sidesOf(tied, g).map((s) => s.score)).toEqual(['2', '2']);
    expect(gameRow(tied, g).note).toContain(SHOOTOUT_WORDS);
    expect(SHOOTOUT_WORDS).toBe('Shoot-out, result not posted');
    const won = edited((f) => finalize(f.games.find((x) => x.key === P.key)!, [3, 1]));
    expect(sidesOf(won, won.file.games.find((x) => x.key === P.key)!).map((s) => s.result)).toEqual(['won', 'lost']);
  });

  it('says a shoot-out or a forfeit the scorer noted, on every row of the game', () => {
    const noted = (settledBy: 'shoot-out' | 'forfeit', score: [number, number]) => {
      const pool = FILE.games.find((g) => g.kind === 'pool')!;
      const m = edited((f) => {
        const g = f.games.find((x) => x.key === pool.key)!;
        finalize(g, score);
        g.settledBy = settledBy;
      });
      const g = m.file.games.find((x) => x.key === pool.key)!;
      return [gameRow(m, g).note, teamGame(m, g, g.sides[0].teamId!).note];
    };
    for (const note of noted('forfeit', [3, 0])) expect(note).toMatch(/Forfeit$/);
    for (const note of noted('shoot-out', [2, 1])) expect(note).toMatch(/Won on a shoot-out$/);
    for (const note of noted('shoot-out', [1, 1])) expect(note).toContain(SHOOTOUT_WORDS);
  });

  it('a level POOL game is a plain tie', () => {
    const pg = FILE.games.find((g) => g.kind === 'pool')!;
    const m = edited((f) => finalize(f.games.find((g) => g.key === pg.key)!, [0, 0]));
    const g = m.file.games.find((x) => x.key === pg.key)!;
    expect(gameRow(m, g).note).not.toContain('shoot-out');
    expect(teamGame(m, g, g.sides[0].teamId!).chip).toBe('T');
    // A real zero is a zero, never a dash.
    expect(teamGame(m, g, g.sides[0].teamId!).score).toBe('0–0');
  });

  it('never prints a score for a game not started', () => {
    const before = edited(unplayed);
    expect(before.file.games.length).toBeGreaterThan(0);
    for (const g of before.file.games) {
      expect(sidesOf(before, g).map((s) => s.score)).toEqual([undefined, undefined]);
      for (const s of g.sides) if (s.teamId) expect(teamGame(before, g, s.teamId).score).toBeNull();
    }
  });
});

describe('an event whose last day is past, with a game never scored', () => {
  const at = (day: string) => {
    const file = structuredClone(FILE) as FestivalFile;
    for (const g of file.games) if (g.status !== 'final') finalize(g);
    const g = file.games.find((x) => x.key === P.key)!;
    Object.assign(g, { status: 'scheduled', score: null });
    g.sides[0].teamId = SOURCE_POOL.teamIds[0]!;
    return buildEventModel(file, resolveFestivalClubs(file, getFestivalClubsFile()), undefined, day);
  };
  const unscored = (m: EventModel) => m.file.games.find((g) => g.key === P.key)!;
  const played = at('2026-11-28');
  const over = at('2026-11-29');
  const team = SOURCE_POOL.teamIds[0]!;

  it('is over from the day after: the results are final but for the one, and nothing is next', () => {
    expect(statusLine(played)).toEqual({ text: `Day 3 of 3 · ${FILE.games.length - 1} of ${FILE.games.length} games final`, complete: false });
    expect(statusLine(over)).toEqual({ text: 'Final results · 1 game with no score posted', complete: true });
    expect(teamCard(played, team).next?.key).toBe(P.key);
    expect(teamCard(over, team).next).toBeNull();
    expect(buildHubView(over).next).toBeNull();
  });

  it('says on the game’s rows that no score was posted, and not before', () => {
    expect(gameRow(over, unscored(over)).note).toMatch(/No score posted$/);
    expect(teamGame(over, unscored(over), team).note).toContain('No score posted');
    expect(gameRow(played, unscored(played)).note).not.toContain('No score posted');
  });
});

describe('the bracket columns', () => {
  it('titles each column from its source pools, as TourneyMachine groups them', () => {
    expect(columnTitle(['Pool A'])).toBe('Pool A');
    expect(columnTitle(['Pool R', 'Pool S'])).toBe('Pool R v Pool S');
    const u19 = FILE.divisions.find((d) => d.slug === 'u19')!;
    expect(bracketColumns(M, u19.key).map((c) => c.title)).toEqual(['Pool R v Pool S', 'Pool T v Pool U']);
    const u10 = FILE.divisions.find((d) => d.slug === 'u10')!;
    expect(bracketColumns(M, u10.key).map((c) => c.title)).toEqual(['Pool A']);
  });

  // No knockout bracket: finals between the same places of paired pools, or by place
  // within one pool.
  it('names each Saturday game by the places it draws on', () => {
    const game = (a: number, b: number) => ({ sides: [{ source: { place: a } }, { source: { place: b } }] }) as never;
    expect(finalLabel(game(1, 1))).toBe('1st-place final');
    expect(finalLabel(game(3, 3))).toBe('3rd-place final');
    expect(finalLabel(game(1, 2))).toBe('Final: 1st v 2nd');
    expect(finalLabel(game(4, 3))).toBe('3rd v 4th');
    const u19 = FILE.divisions.find((d) => d.slug === 'u19')!;
    expect(bracketColumns(M, u19.key)[0]!.games.map((g) => g.label)).toEqual([
      '1st-place final', '2nd-place final', '3rd-place final', '4th-place final', '5th-place final',
    ]);
  });

  // Checked against USA Field Hockey, not only TourneyMachine: the regulations' "crossover
  // competition" and shoot-out (D.4), and Pool Champion medals per pool or per pair of pools (the 2024 recap).
  it('says in words that there is no knockout bracket, what decides a champion, and which pools have no finals', () => {
    expect(buildDivisionView('u19', M)!.finalsSummary).toBe(
      'No knockout bracket. On Saturday paired pools play crossover finals, 1st v 1st, 2nd v 2nd and so on (Pool R v Pool S and Pool T v Pool U); the 1st-place final decides the pool champion (Pool R/S and Pool T/U). A tied final goes straight to a shoot-out. Pools P and Q have no finals: each one’s table winner is its champion.',
    );
    expect(buildDivisionView('u12', M)!.finalsSummary).toBe(
      'No knockout bracket. On Saturday Pool D’s teams play by place: 1st v 2nd, 3rd v 4th and 4th v 5th. A tied final goes straight to a shoot-out. Pools B and C have no finals: each one’s table winner is its champion.',
    );
    // A single pool's 1st v 2nd game is not said to decide its champion: no source says so.
    expect(buildDivisionView('u10', M)!.finalsSummary).not.toContain('champion');
    expect(buildDivisionView('u16', M)!.finalsSummary).toBeNull();
    expect(buildDivisionView('u16', M)!.poolsOnlyNote).toBe('No finals in this division: each pool’s table winner is its champion.');
    expect(buildDivisionView('u14-coed', M)!.poolsOnlyNote).toBe('No finals in this division: the pool’s table winner is its champion.');
    expect(buildDivisionView('u19', M)!.poolsOnlyNote).toBeNull();
  });

  it('puts every placement game in exactly one column, rows top to bottom', () => {
    for (const d of FILE.divisions) {
      const cols = bracketColumns(M, d.key);
      const keys = cols.flatMap((c) => c.games.map((g) => g.key)).sort((a, b) => a - b);
      expect(keys).toEqual(placement.filter((g) => g.divisionKey === d.key).map((g) => g.key).sort((a, b) => a - b));
      for (const c of cols) {
        const rows = c.games.map((g) => FILE.games.find((x) => x.key === g.key)!.layout!.row);
        expect(rows).toEqual([...rows].sort((a, b) => a - b));
      }
    }
  });

  it('a division without placement games has no bracket', () => {
    expect(buildDivisionView('u16', M)!.bracket).toBeNull();
    expect(buildDivisionView('u19', M)!.bracket).not.toBeNull();
    expect(buildDivisionView('nope', M)).toBeNull();
  });
});

describe('a team’s placement path', () => {
  const team = FILE.teams.find((t) => t.poolId === SOURCE.poolId)!;

  it('lists every place of its pool that feeds a placement game, with the opponent’s slot', () => {
    const path = placementPath(M, team.id);
    const fed = placement.flatMap((g) => g.sides.filter((s) => s.source?.poolId === SOURCE.poolId).map((s) => s.source!.place));
    expect(path.entries.map((e) => e.place)).toEqual([...new Set(fed)].sort((a, b) => a - b));
    expect(path.entries.flatMap((e) => e.games).length).toBe(fed.length);
    for (const e of path.entries) for (const g of e.games) expect(g.when).toMatch(/^\w{3} \w{3} \d{1,2}, \d{1,2}:\d{2} [AP]M ET$/);
  });

  it('marks the team’s place now, and the one game it plays once the pool is complete', () => {
    const m = edited((f) => {
      separate(f, SOURCE.poolId);
      poolGamesOf(f, SOURCE.poolId).forEach((g) => finalize(g));
    });
    const path = placementPath(m, team.id);
    const place = SOURCE_POOL.teamIds.indexOf(team.id) + 1;
    expect(path.poolComplete).toBe(true);
    expect(path.entries.filter((e) => e.current).map((e) => e.place)).toEqual(path.entries.some((e) => e.place === place) ? [place] : []);
    const settled = path.entries.flatMap((e) => e.games.filter((g) => g.settled).map(() => e.place));
    expect(new Set(settled)).toEqual(new Set(path.entries.some((e) => e.place === place) ? [place] : []));
  });

  it('a team tied in its finished pool is "tied for 1st" across the tie, and plays no game yet', () => {
    const m = edited((f) => {
      separate(f, SOURCE.poolId);
      level(f, SOURCE.poolId, [1, 2]);
      poolGamesOf(f, SOURCE.poolId).forEach((g) => finalize(g));
    });
    const second = SOURCE_POOL.teamIds[1];
    const path = placementPath(m, second);
    expect(path.place).toMatchObject({ tied: true, words: `tied for 1st of ${SOURCE_POOL.teamIds.length}` });
    const fed = path.entries.map((e) => e.place).filter((p) => p <= 2);
    expect(path.entries.filter((e) => e.current).map((e) => e.place)).toEqual(fed);
    for (const e of path.entries.filter((x) => x.current)) expect(e.nowWords).toBe('Tied for 1st now.');
    expect(path.entries.flatMap((e) => e.games).filter((g) => g.settled)).toEqual([]);
    expect(teamCard(m, second).place).toMatchObject({ final: false });
  });

  // In a one-pool division (U10, U12 Pool D, U14 7v7) both sides of B1 come from the same pool: on Blue Star
  // Warriors' page, 2nd in Pool F on 2026-11-26, "If 1st: plays Pool F 2nd (now Blue Star Warriors)". The team
  // cannot hold that place and play against it, so the slot prints alone.
  // The same once the pool is final: a pool-complete side carries the team's own name, so the slot (not the name)
  // is what prints.
  it('never names the team as its own opponent once the one pool is final either', () => {
    const single = placement.find((g) => g.sides[0].source!.poolId === g.sides[1].source!.poolId)!;
    const poolId = single.sides[0].source!.poolId;
    const pool = FILE.divisions.flatMap((d) => d.pools).find((p) => p.id === poolId)!;
    const m = edited((f) => {
      separate(f, poolId);
      poolGamesOf(f, poolId).forEach((g) => finalize(g));
    });
    for (const id of pool.teamIds) {
      for (const g of placementPath(m, id).entries.flatMap((e) => e.games)) {
        expect(g.opponent.team?.id).not.toBe(id);
        if (g.opponent.state === 'placeholder') expect(g.opponent.name).toBe(g.opponent.slot);
      }
    }
  });

  it('never names the team as its own opponent', () => {
    const single = placement.find((g) => g.sides[0].source!.poolId === g.sides[1].source!.poolId)!;
    const poolId = single.sides[0].source!.poolId;
    const pool = FILE.divisions.flatMap((d) => d.pools).find((p) => p.id === poolId)!;
    const holderPlace = single.sides[1].source!.place;
    const m = edited((f) => {
      separate(f, poolId);
      poolGamesOf(f, poolId).forEach((g) => ((g.status = 'scheduled'), (g.score = null)));
      finalize(poolGamesOf(f, poolId)[0]);
    });
    const self = pool.teamIds[holderPlace - 1];
    const path = placementPath(m, self);
    const line = path.entries.flatMap((e) => e.games).find((g) => g.number === single.number && g.opponent.slot === sidesOf(m, single)[1].slot)!;
    expect(line.opponent.state).toBe('placeholder');
    expect(line.opponent.team).toBeNull();
    // Every other team's page still names who holds that slot now.
    const other = pool.teamIds.find((id) => id !== self)!;
    for (const g of placementPath(m, other).entries.flatMap((e) => e.games)) {
      if (g.opponent.state === 'provisional') expect(g.opponent.team!.id).not.toBe(other);
    }
    for (const id of pool.teamIds) {
      for (const g of placementPath(m, id).entries.flatMap((e) => e.games)) expect(g.opponent.team?.id).not.toBe(id);
    }
  });

  it('is empty for a pool that feeds no placement game', () => {
    const fed = new Set(placement.flatMap((g) => g.sides.map((s) => s.source?.poolId)));
    const lone = FILE.teams.find((t) => !fed.has(t.poolId))!;
    expect(placementPath(M, lone.id).entries).toEqual([]);
    expect(teamCard(M, lone.id).placementAhead).toBe(false);
    // A team whose pool does feed one has it ahead while it is unplayed (an edited model, so the test holds after
    // the pools and Saturday's games are played too: a complete pool table would put the team in its final).
    const unplayed = edited((f) =>
      f.games
        .filter((g) => g.kind === 'placement' || (g.kind === 'pool' && g.poolId === team.poolId))
        .forEach((g) => ((g.status = 'scheduled'), (g.score = null))),
    );
    expect(teamCard(unplayed, team.id).placementAhead).toBe(true);
  });
});

describe('latest results and up next (statuses, never the clock)', () => {
  const slots = [...new Set(FILE.games.map((g) => g.startUtc))].sort();
  const reset = (f: FestivalFile) => f.games.forEach((g) => ((g.status = 'scheduled'), (g.score = null)));

  it('before any result: no latest, the first slot up next, and the start in the status line', () => {
    const m = edited(reset);
    expect(latestAndNext(m.file)).toEqual({ latest: null, next: slots[0] });
    expect(statusLine(m).text).toBe(`Starts ${dayLabelET(slots[0])}, ${clockET(slots[0])} ET`);
  });

  it('a late entry: the latest slot with a final, and the next slot after it with nothing started', () => {
    const m = edited((f) => {
      reset(f);
      finalize(f.games.find((g) => g.startUtc === slots[2])!);
      const live = f.games.find((g) => g.startUtc === slots[3])!;
      live.status = 'live';
      live.score = [0, 0];
    });
    expect(latestAndNext(m.file)).toEqual({ latest: slots[2], next: slots[4] });
    expect(statusLine(m).text).toBe(`Day 1 of 3 · 1 of ${FILE.games.length} games final`);
  });

  it('every game final: "Final results", nothing up next', () => {
    const m = edited((f) => f.games.forEach((g) => finalize(g)));
    expect(statusLine(m)).toEqual({ text: 'Final results', complete: true });
    expect(latestAndNext(m.file).next).toBeNull();
  });

  it('the committed file: the hub shows the latest slot’s every game and the next slot', () => {
    const hub = buildHubView(M);
    const { latest, next } = latestAndNext(FILE);
    expect(hub.latest?.startUtc ?? null).toBe(latest);
    expect(hub.next?.startUtc ?? null).toBe(next);
    if (latest) expect(hub.latest!.rows.length).toBe(FILE.games.filter((g) => g.startUtc === latest).length);
    expect(hub.cards.length).toBe(FILE.teams.length);
  });
});

describe('clubs and California', () => {
  const site: SiteClubLookup = (slug) =>
    ({
      'sf-hawks': { slug, name: 'SF Hawks', href: `/clubs/${slug}`, regionLabel: 'San Francisco', siteRegion: 'norcal' as const, website: null, description: null },
      'hayward-hawks': { slug, name: 'Hayward Hawks', href: `/clubs/${slug}`, regionLabel: 'East Bay', siteRegion: 'norcal' as const, website: null, description: null },
      'norcal-impact': { slug, name: 'NorCal Impact', href: `/clubs/${slug}`, regionLabel: 'South Bay', siteRegion: 'norcal' as const, website: null, description: null },
      htc: { slug, name: 'HTC', href: `/clubs/${slug}`, regionLabel: 'San Diego', siteRegion: 'socal' as const, website: null, description: null },
    })[slug] ?? null;

  it('groups the California clubs Northern then Southern by this site’s club region; HTC’s East Coast team is not one', () => {
    const groups = californiaGroups(M, site);
    expect(groups.map((g) => g.heading)).toEqual(['Northern California', 'Southern California']);
    const names = (i: number) => groups[i].clubs.flatMap((c) => c.teams.map((t) => t.team.name));
    expect(names(0)).toEqual(expect.arrayContaining(['San Francisco Hawks U16', 'San Francisco Hawks U19', 'NorCal Wolves U16', 'Hayward Hawks']));
    expect(names(1)).toEqual(['HTC CA U19']);
    expect([...names(0), ...names(1)]).not.toContain('HTC');
    expect(groups[1].clubs[0].region).toBe('San Diego');
    expect(groups[1].clubs[0].href).toBe('/clubs/htc#festival-2026');
  });

  it('uses the real club registry by default, and leads each club to its one page', () => {
    const hub = buildHubView(M);
    expect(hub.california.find((g) => g.id === 'socal')!.clubs.map((c) => c.slug)).toEqual(['htc-ca']);
    const north = hub.california.find((g) => g.id === 'norcal')!.clubs;
    expect(north.find((c) => c.slug === 'sf-hawks')!.href).toBe('/clubs/sf-hawks#festival-2026');
    // A program has no page of its own: its club's lists its teams.
    expect(north.find((c) => c.slug === 'norcal-wolves')!.href).toBe('/clubs/norcal-impact#festival-2026');
  });

  it('the festival’s club index lists California first, then every other club, each once, with all its teams', () => {
    const view = buildClubIndexView(M, site);
    expect(view.groups.map((g) => g.id)).toEqual(['norcal', 'socal', 'all']);
    const slugs = view.groups.flatMap((g) => g.clubs.map((c) => c.slug));
    expect(slugs.sort()).toEqual(M.clubs.map((c) => c.slug).sort());
    expect(view.groups.flatMap((g) => g.clubs.flatMap((c) => c.teams)).length).toBe(FILE.teams.length);
    expect(view.groups[2].clubs.map((c) => c.slug)).toContain('htc-fhc');
  });

  it('HTC and HTC CA are two clubs: each its own town, page and teams, and only the California one is /clubs/htc’s', () => {
    const rows = buildClubIndexView(M, site).groups.flatMap((g) => g.clubs);
    const htc = rows.find((c) => c.slug === 'htc-fhc')!;
    const ca = rows.find((c) => c.slug === 'htc-ca')!;
    expect([htc.region, htc.href, htc.teams.map((t) => t.name)]).toEqual(['Madison, Conn.', '/national-clubs/htc-fhc#festival-2026', ['HTC']]);
    expect([ca.region, ca.href, ca.teams.map((t) => t.name)]).toEqual(['San Diego', '/clubs/htc#festival-2026', ['HTC CA U19']]);
    expect(M.clubBySlug.get('htc-ca')).toMatchObject({ siteClub: 'htc', california: true });
    expect(M.clubBySlug.get('htc-fhc')).toMatchObject({ siteClub: null, california: false });
  });

  it('at every event a club’s name leads to a page that exists, at the event; one made from a team’s name to none', () => {
    for (const { key, m } of EVERY) {
      const anchor = `#${m.base.replace('/tournaments/', '').replace('/', '-')}`;
      for (const row of buildClubIndexView(m).groups.flatMap((g) => g.clubs)) {
        expect(row.href === null, `${key} ${row.slug}`).toBe(!m.clubBySlug.get(row.slug)!.curated);
        for (const team of row.teams) expect([team.clubName, team.clubHref], `${key} ${team.slug}`).toEqual([row.name, row.href]);
        if (row.href === null) continue;
        const [page, at] = row.href.split('#');
        expect(`#${at}`, `${key} ${row.slug}`).toBe(anchor);
        expect(clubOfPath(page!), row.href).toBeTruthy();
      }
    }
  });
});

describe('an event on its clubs’ pages (DESIGN §74.3: Next)', () => {
  afterEach(() => {
    vi.mocked(eventModel).mockReset();
  });
  const edition = liveEditions().find((e) => e.festivalKey === 'festival')!;

  /** A club's Next on the festival's first day, with `m` standing for the committed model. */
  function festivalNext(m: EventModel, clubSlug: string): NextLive | null {
    vi.mocked(eventModel).mockReturnValue(m);
    const teams = m.clubBySlug.get(clubSlug)!.teamIds.map((teamId) => ({ club: clubSlug, team: { kind: 'live' as const, edition, teamId } }));
    const { events } = clubNext(teams, null, FILE.tournament.startDate, FILE.tournament.startDate);
    return (events[0] as NextLive | undefined) ?? null;
  }
  const rowsOf = (next: NextLive) => next.days!.flatMap((d) => d.slots.flatMap((s) => s.rows));

  it('merges every game of the club’s teams, once each, by day and slot, and names each team', () => {
    const m = edited(unplayed);
    for (const club of m.clubs) {
      const next = festivalNext(m, club.slug)!;
      const ids = new Set(club.teamIds);
      const games = FILE.games.filter((g) => g.kind === 'pool' && g.sides.some((s) => ids.has(s.teamId!)));
      expect(rowsOf(next).map((r) => r.key), club.slug).toEqual(games.map((g) => g.key));
      expect(rowsOf(next).every((r) => ids.has(r.team.id))).toBe(true);
      expect(next.teams.map((t) => t.slug)).toEqual(club.teamIds.map((id) => m.teamById.get(id)!.slug));
      expect(next.slugs).toEqual(next.teams.map((t) => t.slug));
      expect(next.games).toBe(games.length);
      expect(next.anchor).toBe('festival-2026');
    }
  });

  it('opens on the first day with a game still to play, the days before it after it, and is gone once every game is final', () => {
    const slug = 'texas-pride';
    const first = festivalNext(edited(unplayed), slug)!.days!.map((d) => d.key);
    expect(first).toEqual([...first].sort());
    const second = festivalNext(
      edited((f) => {
        unplayed(f);
        f.games.filter((g) => g.start.startsWith(first[0]!)).forEach((g) => finalize(g));
      }),
      slug,
    )!.days!.map((d) => d.key);
    expect(second).toEqual([first[1], first[0], ...first.slice(2)]);
    expect(festivalNext(edited((f) => f.games.forEach((g) => finalize(g))), slug)).toBeNull();
  });

  // TourneyMachine may leave a placement side unfilled after pool play (DESIGN §35.5). Once the source pool is complete
  // with the team alone at the place, the game is the team's on every page that lists its games, and its result reads
  // from that side.
  it('a placement game a final pool table settles is the team’s: its page, its card, its club’s Next and its line', () => {
    const holder = SOURCE_POOL.teamIds[SOURCE.place - 1];
    const unfilled = (f: FestivalFile) => {
      separate(f, SOURCE.poolId);
      poolGamesOf(f, SOURCE.poolId).forEach((g) => finalize(g));
      const g = f.games.find((x) => x.key === P.key)!;
      g.sides.forEach((s) => (s.teamId = null));
      g.status = 'scheduled';
      g.score = null;
    };
    const m = edited(unfilled);
    const g = m.file.games.find((x) => x.key === P.key)!;
    expect(sidesOf(m, g)[0].state).toBe('pool-complete');
    expect(teamGames(m, holder).map((x) => x.key)).toContain(P.key);
    const card = teamCard(m, holder);
    expect(card.next?.key).toBe(P.key);
    expect(card.placementAhead).toBe(false);
    const next = festivalNext(m, m.clubOfTeam.get(holder)!)!;
    expect(rowsOf(next).find((r) => r.key === P.key)?.team.id).toBe(holder);
    expect(next.teams.find((t) => t.slug === card.team.slug)!.words).toMatch(/^Sat Nov 28, 8:00 AM ET v /);

    // Played and final, still unfilled: the result is the team's, chip and score from its resolved side.
    const played = edited((f) => {
      unfilled(f);
      finalize(f.games.find((x) => x.key === P.key)!, [1, 3]);
    });
    const own = teamCard(played, holder).last!;
    expect(own.key).toBe(P.key);
    expect(own.chip).toBe('L');
    expect(own.score).toBe('1–3');
    const [w, l, t] = gameRecord(m, holder)!.split('-').map(Number);
    expect(gameRecord(played, holder)).toBe(`${w}-${l! + 1}-${t}`);
    expect(liveTeamRow(played, holder).outcome).toBe(`${ordinal(SOURCE.place)} in ${SOURCE_POOL.name}, lost the ${ordinal(SOURCE.place)}-place final`);
  });
});

describe('what a team’s page says of its club (DESIGN §35, §74.1)', () => {
  it('is one sentence: the registry’s of at most 25 words, or the one of the club’s page at /clubs, of at most 40', () => {
    // The schema caps the registry's; it never sees data/field-hockey/clubs.json's, so the cap is checked on what renders.
    const own = new Set(M.clubs.filter((c) => c.siteClub !== null).flatMap((c) => c.teamIds));
    for (const t of FILE.teams) {
      const { description } = buildTeamView(t.slug, M)!.club;
      if (!description) continue;
      expect(description.split(/\s+/).length, t.slug).toBeLessThanOrEqual(own.has(t.id) ? 40 : 25);
      expect(description, t.slug).toMatch(/\.$/);
    }
  });

  it('is the same on every page of the club: its one page’s hometown, description and website, but where the event has its own', () => {
    const registry = getNationalClubs();
    for (const { key, m } of EVERY) {
      const own = registry.events[key.startsWith('nitq/') ? 'nitq' : key]!.overrides ?? {};
      for (const club of m.clubs) {
        const [first, ...rest] = club.teamIds.map((id) => buildTeamView(m.teamById.get(id)!.slug, m)!.club);
        for (const other of rest) expect(other, `${key} ${club.slug}`).toEqual(first);
        const entry = registry.clubs.find((c) => c.slug === club.slug);
        if (!club.curated || !entry) {
          expect(first, `${key} ${club.slug}`).toEqual({ region: null, description: null, website: null, instagram: null });
          continue;
        }
        const page = clubProfile(entry, entry.siteClub ? siteClubInfo(entry.siteClub) : null);
        const kept = (['region', 'description', 'website', 'instagram'] as const).filter((k) => !(k in (own[club.slug] ?? {})));
        for (const k of kept) expect(first![k], `${key} ${club.slug} ${k}`).toBe(page[k]);
      }
    }
  });
});

describe('the schedule and team views', () => {
  it('the schedule holds every game once, by venue day then slot', () => {
    const view = buildScheduleView(M);
    const rows = view.days.flatMap((d) => d.slots.flatMap((s) => s.rows));
    expect(rows.map((r) => r.key)).toEqual(FILE.games.map((g) => g.key));
    expect(view.days.map((d) => d.label)).toEqual(['Thu Nov 26', 'Fri Nov 27', 'Sat Nov 28']);
  });

  // An id printed twice makes a link to the second slot open the first: a qualifier's games start on the half hour too.
  it('a start time’s anchor is its day and its minute, and no two slots of an event share one', () => {
    const at = (start: string): FestivalGame => ({ ...FILE.games[0]!, start, startUtc: localToUtc(start, FILE.tournament.utcOffset) });
    const days = byDayAndSlot([at('2026-11-26T08:00:00'), at('2026-11-26T08:30:00'), at('2026-11-26T08:30:00'), at('2026-11-27T08:30:00')], (g) => g.start);
    expect(days.map((d) => d.slots.map((s) => [s.id, s.rows.length]))).toEqual([
      [['t-202611260800', 1], ['t-202611260830', 2]],
      [['t-202611270830', 1]],
    ]);
    for (const { key, m } of EVERY) {
      const ids = buildScheduleView(m).days.flatMap((d) => [d.id, ...d.slots.map((s) => s.id)]);
      expect(new Set(ids).size, key).toBe(ids.length);
      expect(ids.filter((id) => id.startsWith('t-')).length, key).toBe(new Set(m.file.games.map((g) => g.startUtc)).size);
    }
  });

  it('a team page lists every game the team plays, from its side', () => {
    for (const t of FILE.teams) {
      const view = buildTeamView(t.slug, M)!;
      expect(view.games.map((g) => g.key)).toEqual(FILE.games.filter((g) => playingTeamIds(M, g).includes(t.id)).map((g) => g.key));
      expect(view.games.every((g) => g.team.id === t.id && g.opponent.team?.id !== t.id)).toBe(true);
    }
    expect(buildTeamView('nope', M)).toBeNull();
  });

});

/** A team's id by its name and its division's short one ('U19'). */
const teamNamed = (m: EventModel, name: string, short: string) => m.file.teams.find((t) => t.name === name && m.divisionByKey.get(t.divisionKey)!.short === short)!.id;
const BRIGHTON = eventModel('nitq/brighton');

describe('a team’s record (gameRecord, DESIGN §74.5: every game with a score, a level one a tie)', () => {
  const team = SOURCE_POOL.teamIds[0]!;

  it('counts the games with a final score, and is nothing before the first', () => {
    expect(gameRecord(edited(unplayed), team)).toBeNull();
    const of = (letters: string) => gameRecord(edited((f) => (unplayed(f), results(f, team, letters))), team);
    expect(of('W')).toBe('1-0-0');
    expect(of('L')).toBe('0-1-0');
    expect(of('T')).toBe('0-0-1');
    expect(of('WLTW')).toBe('2-1-1');
    // A game in progress has a score and no result yet.
    const live = edited((f) => {
      unplayed(f);
      results(f, team, 'WL');
      f.games.filter((g) => g.kind === 'pool' && g.sides.some((s) => s.teamId === team))[1]!.status = 'live';
    });
    expect(gameRecord(live, team)).toBe('1-0-0');
  });

  it('counts the games after the pools, a level one a tie whatever its shoot-out, which TourneyMachine does not post', () => {
    const after = (score: [number, number]) =>
      gameRecord(
        edited((f) => {
          unplayed(f);
          results(f, team, 'WWL');
          const final = f.games.find((g) => g.key === P.key)!;
          final.sides[0].teamId = team;
          finalize(final, score);
        }),
        team,
      );
    expect(after([4, 2])).toBe('3-1-0');
    expect(after([0, 2])).toBe('2-2-0');
    expect(after([2, 2])).toBe('2-1-1');
    // A 1-1-1 that the pool's table, whose games are its own, prints as 0-1-1.
    const id = teamNamed(BRIGHTON, 'SF Hawks U19', 'U19');
    expect(gameRecord(BRIGHTON, id)).toBe('1-1-1');
    expect(poolTable(BRIGHTON, BRIGHTON.teamById.get(id)!.poolId).rows.find((r) => r.team.id === id)!.record).toBe('0-1-1');
  });

  it('counts an exhibition, a game with a score: the record is what the W, L and T chips on the team’s page add up to', () => {
    const one = edited((f) => {
      unplayed(f);
      results(f, team, 'WL');
      f.games.find((g) => g.status === 'final' && g.sides.some((s) => s.teamId === team))!.exhibition = true;
    });
    expect(gameRecord(one, team)).toBe('1-1-0');
    for (const { key, m } of EVERY) {
      for (const t of m.file.teams) {
        const chips = buildTeamView(t.slug, m)!.games.map((g) => g.chip);
        const [w, l, d] = (['W', 'L', 'T'] as const).map((c) => chips.filter((x) => x === c).length);
        expect(gameRecord(m, t.id), `${key} ${t.slug}`).toBe(w! + l! + d! === 0 ? null : `${w}-${l}-${d}`);
      }
    }
  });

  it('is the same on the team’s page, its card and its line on its club’s page', () => {
    for (const { key, m } of EVERY) {
      for (const t of m.file.teams) {
        const record = gameRecord(m, t.id);
        expect([buildTeamView(t.slug, m)!.card.record, cardOf(m, t.id).record, liveTeamRow(m, t.id).record], `${key} ${t.slug}`).toEqual([record, record, record]);
      }
    }
  });
});

describe('how a team did, in words (liveOutcome)', () => {
  const [first, second, third] = SOURCE_POOL.teamIds as [string, string, string];

  it('is its place in its pool, "tied" when the feed leaves it level, and nothing before the pool has a result', () => {
    expect(liveOutcome(edited(unplayed), first)).toBeNull();
    const m = edited((f) => {
      unplayed(f);
      separate(f, SOURCE_POOL.id);
      level(f, SOURCE_POOL.id, [2, 3]);
      finalize(poolGamesOf(f, SOURCE_POOL.id)[0]!);
    });
    expect([first, second, third].map((id) => liveOutcome(m, id))).toEqual([`1st in ${SOURCE_POOL.name}`, `tied 2nd in ${SOURCE_POOL.name}`, `tied 2nd in ${SOURCE_POOL.name}`]);
  });

  it('then says how it did in each game after the pools once final, by what the game was; level names no winner', () => {
    /** The festival with the pool finished in its order and the final its 1st plays scored from the 1st's side. */
    const final = (poolName: string, mine: number, theirs: number) => {
      const pool = FILE.divisions.flatMap((d) => d.pools).find((p) => p.name === poolName)!;
      const m = edited((f) => {
        unplayed(f);
        separate(f, pool.id);
        poolGamesOf(f, pool.id).forEach((g) => finalize(g));
        const g = f.games.find((x) => x.sides.some((s) => s.source?.poolId === pool.id && s.source.place === 1))!;
        finalize(g, g.sides[0].source!.poolId === pool.id && g.sides[0].source!.place === 1 ? [mine, theirs] : [theirs, mine]);
      });
      return liveOutcome(m, pool.teamIds[0]!);
    };
    // Between two pools; within one.
    expect(final('Pool R', 2, 0)).toBe('1st in Pool R, won the 1st-place final');
    expect(final('Pool R', 0, 2)).toBe('1st in Pool R, lost the 1st-place final');
    expect(final('Pool R', 1, 1)).toBe('1st in Pool R, level in the 1st-place final');
    expect(final('Pool A', 2, 0)).toBe('1st in Pool A, won the 1st v 2nd final');
    // A crossover decides no place, so it is named by the two that met, whichever side the feed lists first.
    const brighton = (name: string, short: string) => liveOutcome(BRIGHTON, teamNamed(BRIGHTON, name, short));
    expect(brighton('SF Hawks U19', 'U19')).toBe('2nd in Pool C, won the 2nd v 3rd crossover');
    expect(brighton('FDL U19 White', 'U19')).toBe('3rd in Pool D, lost the 2nd v 3rd crossover');
    expect(brighton('SF Hawks U16', 'U16')).toBe('4th in Pool E, level in the 4th v 4th crossover');
  });

  it('is never a title: no source names a champion at a live event', () => {
    for (const { key, m } of EVERY) {
      for (const t of m.file.teams) {
        expect(liveOutcome(m, t.id) ?? '', `${key} ${t.slug}`).not.toMatch(/champion|title/i);
        expect(liveTeamRow(m, t.id).champion).toBe(false);
      }
    }
  });

  it('names a game two others feed as a game, never "won Winners of B1 and B2"', () => {
    // The Winter Escape's 7v7 draw (DESIGN §54), made of the festival's U10: B1 and B2 between pool places, then a game
    // between their winners or their losers.
    const { key, pools } = FILE.divisions.find((d) => d.slug === 'u10')!;
    const ids = pools[0]!.teamIds;
    for (const outcome of ['winner', 'loser'] as const) {
      const file = structuredClone(FILE) as FestivalFile;
      const game = (number: string) => file.games.find((g) => g.kind === 'placement' && g.divisionKey === key && g.number === number)!;
      const sides = (number: string, a: string, b: string) => [a, b].forEach((id, i) => (game(number).sides[i]!.teamId = id));
      sides('B1', ids[0]!, ids[3]!);
      sides('B2', ids[1]!, ids[2]!);
      const [a, b] = outcome === 'winner' ? [ids[0]!, ids[1]!] : [ids[3]!, ids[2]!];
      game('B3').sides = [
        { teamId: a, label: '', source: null, from: { game: 'B1', outcome } },
        { teamId: b, label: '', source: null, from: { game: 'B2', outcome } },
      ];
      for (const number of ['B1', 'B2', 'B3']) finalize(game(number), [2, 1]);
      const m = buildEventModel(file, resolveFestivalClubs(file, getFestivalClubsFile()), FESTIVAL_EVENTS.winterescape);
      expect(teamGames(m, a).filter((g) => g.kind === 'placement').map((g) => g.number).sort()).toEqual(['B1', 'B3']);
      for (const id of [a, b]) expect(liveOutcome(m, id)).not.toMatch(/(won|lost|level in) (Winners|Losers) of/);
    }
  });
});

describe('a team’s age group beside its name (ageBeside)', () => {
  it('is left out where the name says it, however it writes it, and kept where the name says another or less', () => {
    for (const [name, division] of [['SF Hawks U19', 'U19'], ['X-Calibur U-16 Steel', 'U16'], ['Mayhem 16U', 'U16'], ['Rye FHA u16', 'U16']] as const) expect(ageBeside(name, division), name).toBeNull();
    for (const [name, division] of [['WC Eagles', 'U16'], ['WC Eagles U16', 'U19'], ['Myto U14', 'U14 7v7'], ['Open Hawks', 'Open'], ['Club 1916', 'U16']] as const) expect(ageBeside(name, division), name).toBe(division);
    expect([withAge('WC Eagles', 'U16'), withAge('SF Hawks U16', 'U16')]).toEqual(['WC Eagles (U16)', 'SF Hawks U16']);
  });
});

describe('what a team with no game on the schedule has ahead (aheadWords)', () => {
  const day = '2026-12-24';
  const at = (key: FestivalKey) => {
    const m = eventModel(key);
    return { ...cardOf(m, m.file.teams[0]!.id), placementAhead: false, fedAhead: null, qualify: null };
  };

  it('a game its place in the pool puts it in, in the event’s own word for one, or its result in a game already named', () => {
    const words = (key: FestivalKey) => aheadWords({ ...at(key), placementAhead: true }, day);
    expect(words('festival')).toBe('A Saturday final, set by its place in the pool');
    expect(words('shootingstar')).toBe('A final, set by its place in the pool');
    expect(words('nitq/brighton')).toBe('A crossover, set by its place in the pool');
    expect(words('winterescape')).toBe('A placement game, set by its place in the pool');
    expect(aheadWords({ ...at('winterescape'), fedAhead: 'B1' }, day)).toBe('A placement game, set by its result in B1');
  });

  it('the National Indoor Tournament of its age group once it has qualified, until that is over', () => {
    for (const [short, words] of [['U16', 'National Indoor Tournament, Feb 19–21, Manheim, Pa.'], ['U19', 'National Indoor Tournament, Feb 26–28, Richmond, Va.']] as const) {
      const card = cardOf(BRIGHTON, BRIGHTON.file.teams.find((t) => cardOf(BRIGHTON, t.id).qualify?.state === 'qualified' && BRIGHTON.divisionByKey.get(t.divisionKey)!.short === short)!.id);
      const { end } = NITQ_SEASON.nit[short];
      expect(aheadWords(card, day)).toBe(words);
      expect(aheadWords(card, end)).toBe(words);
      expect(aheadWords(card, '2027-03-01')).toBe('No more games on the schedule');
    }
  });

  it('else nothing more, in words that say whether it has played', () => {
    const last = cardOf(M, SOURCE_POOL.teamIds[0]!).last;
    expect(last).not.toBeNull();
    for (const state of ['out', 'open'] as const) expect(aheadWords({ ...at('nitq/brighton'), last, qualify: { state, official: false, how: null } }, day)).toBe('No more games on the schedule');
    expect(aheadWords({ ...at('festival'), last: null }, day)).toBe('No games on the schedule');
  });

  // Brighton's U19 had one pool of four and no 4th v 4th: its 4th was done when the pool was.
  const fourth = BRIGHTON.divisionBySlug.get('u19')!.pools.find((p) => p.teamIds.length === 4)!.teamIds[3]!;

  it('nothing more, for a team whose settled place no game draws on', () => {
    const card = cardOf(BRIGHTON, fourth);
    expect([card.place!.final, card.next, card.qualify!.state]).toEqual([true, null, 'out']);
    expect(aheadWords(card, day)).toBe('No more games on the schedule');
  });

  it('and its page does not say its pool is still to decide which game it plays', () => {
    const path = placementPath(BRIGHTON, fourth);
    expect([path.poolComplete, path.place!.tied, path.entries.some((e) => e.current)]).toEqual([true, false, false]);
    expect(renderToStaticMarkup(createElement(PlacementPath, { path, teamName: 'It' }))).not.toContain('the pool’s final order decides which of these it plays');
  });
});

describe('a team as one line (liveTeamRow, DESIGN §74.3)', () => {
  const row = (name: string, short: string) => liveTeamRow(BRIGHTON, teamNamed(BRIGHTON, name, short));

  it('is its name, linked to its own page, its age, record and finish, and at a qualifier whether it went on', () => {
    expect(row('SF Hawks U19', 'U19')).toEqual({
      key: '/tournaments/nitq-brighton/2027/u19-sf-hawks',
      name: 'SF Hawks U19',
      href: '/tournaments/nitq-brighton/2027/teams/u19-sf-hawks',
      age: null,
      record: '1-1-1',
      outcome: '2nd in Pool C, won the 2nd v 3rd crossover',
      champion: false,
      status: 'Qualified for the NIT',
      then: null,
      slug: 'u19-sf-hawks',
    });
    expect(row('SF Hawks U16', 'U16')).toMatchObject({ age: null, record: '0-2-2', status: 'Did not qualify for the NIT' });
  });

  it('says nothing of the NIT before it is settled, nor at an event that is no qualifier', () => {
    const file = structuredClone(getFestival('nitq/brighton')) as FestivalFile;
    unplayed(file);
    for (const g of file.games) if (g.kind === 'placement') g.sides.forEach((s) => (s.teamId = null));
    const before = buildEventModel(file, BRIGHTON, festivalInfo('nitq/brighton'));
    // The states are kept per model: asked first with no list of USA Field Hockey's posted, they are the results' own.
    qualifyStates(before, []);
    for (const t of before.file.teams) expect(liveTeamRow(before, t.id)).toMatchObject({ record: null, outcome: null, status: null });
    for (const t of FILE.teams) expect(liveTeamRow(M, t.id).status).toBeNull();
  });

  it('is told apart from every other team’s, at its event and across events, whose team slugs repeat', () => {
    const keys = EVERY.flatMap(({ m }) => m.file.teams.map((t) => liveTeamRow(m, t.id).key));
    expect(new Set(keys).size).toBe(keys.length);
    for (const t of FILE.teams) expect(liveTeamRow(M, t.id).href).toBe(`${FESTIVAL_BASE}/teams/${t.slug}`);
  });
});
