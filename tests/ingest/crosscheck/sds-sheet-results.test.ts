/**
 * src/ingest/crosscheck/sds-sheet-results.ts — the San Diego Section's bracket sheet as a source of playoff results,
 * MaxPreps first. Run against last season: the 2025 sheet's 27 results (tests/fixtures/sds/sheet-2025/) over the
 * 26 San Diego playoff rows MaxPreps posted in 2025 (tests/fixtures/sds/brackets-2025.ts), which lack four of
 * the bracket's games: the Division II play-in, two Division II first-round games and a quarterfinal.
 *
 * Each scenario goes through `run`, which holds decideSdsSheet (the decisions) and applySdsSheetResults (the games
 * built from them) to what must be true whatever the scenario; a scenario then asserts its own decisions and games.
 */

import { readFileSync } from 'node:fs';
import path from 'node:path';

import { describe, expect, it } from 'vitest';

import { supersededGamesOf } from '../../../src/ingest/pipeline/steps/assemble-step';
import { keepUnread, staleTab } from '../../../src/ingest/pipeline/steps/sds-sheet-step';
import { describeGame } from '../../../src/site/shared/games/describe-game';
import { datesAtLocal } from '../../../src/core/dates';
import { SnapshotSchema } from '../../../src/domain/snapshot/snapshot-invariants';
import { loadSnapshot } from '../../../src/domain/snapshot/snapshot-load';
import { buildSdsBrackets } from '../../../src/domain/postseason/sds-bracket';
import { sdsDivisionTeams } from '../../../src/domain/postseason/sds-division-teams';
import { decideSdsSheet, sheetResultsFromGames, type SdsSheetApplyInput } from '../../../src/ingest/crosscheck/sds-sheet-results';
import { GameSchema } from '../../../src/domain/snapshot/snapshot-schema';
import { parseSdsBracketTab, type SdsSheetResult } from '../../../src/ingest/sources/sds-bracket-sheet';
import type { Game } from '../../../src/model/game';
import type { Snapshot } from '../../../src/model/snapshot';
import { SDS_2025_WINDOW, sdsGames2025, seedsFromHistory } from '../../fixtures/sds/brackets-2025';
import { REPO, final2026SnapshotRaw } from '../../support/helpers';
import { applySdsSheetResults } from '../../support/list-steps';

const file = seedsFromHistory('sds');
const SHEET = 'https://docs.google.com/spreadsheets/d/1P9J_VFYljarF0IxnE4SP8zHey9T6y97IHz6NZZbaBWg/edit';
const AT = '2025-11-13T15:00:00Z';

const results: SdsSheetResult[] = file.divisions.flatMap((d) => {
  const text = readFileSync(path.join(REPO, 'tests', 'fixtures', 'sds', 'sheet-2025', `${d.id}.csv`), 'utf8');
  const read = parseSdsBracketTab(text, { id: d.id, label: d.label, teams: sdsDivisionTeams(d) });
  if (!read.recognised) throw new Error(read.reason);
  return read.results;
});

const maxpreps = sdsGames2025();
const input = (games: readonly Game[], extra: Partial<SdsSheetApplyInput> = {}): SdsSheetApplyInput => ({
  games,
  results,
  file,
  windowFirst: SDS_2025_WINDOW.first,
  sheetUrl: SHEET,
  fetchedAt: AT,
  ...extra,
});

/**
 * decideSdsSheet and applySdsSheetResults on one input, checked for what they must hold whatever the scenario: the
 * input is left as it was, an existing game with no decision is returned as the same object, a `cifsds:` game of an
 * earlier run is dropped and decided again (never duplicated), and the result is sorted by date then contest id with
 * the published games included. The known values are each scenario's own assertions.
 */
function run(i: SdsSheetApplyInput) {
  const before = structuredClone(i);
  const d = decideSdsSheet(i);
  const whole = applySdsSheetResults(i);
  expect(i).toEqual(before);
  const mine = i.games.filter((g) => !g.contestId.startsWith('cifsds:'));
  expect(whole.games).toHaveLength(mine.length + d.added.length + d.listed.length);
  expect(new Set(whole.games.map((g) => g.contestId)).size).toBe(whole.games.length);
  for (const g of mine) {
    const out = whole.games.find((o) => o.contestId === g.contestId);
    if (d.decisions.has(g.contestId)) expect(out).not.toBe(g);
    else expect(out).toBe(g);
  }
  const keys = whole.games.map((g) => `${g.dateKey}|${g.contestId}`);
  expect(keys).toEqual([...keys].sort((a, b) => a.localeCompare(b)));
  return { d, whole };
}

/** The sheet's results `rs` applied to `games`, through `run`'s checks. */
const apply = (games: readonly Game[], rs: readonly SdsSheetResult[] = results) => run(input(games, { results: rs })).whole;

/** The full 2025 sheet over the 2025 MaxPreps rows (module scope, so not through `run`: the first test runs it). */
const applied = applySdsSheetResults(input(maxpreps));

/** A MaxPreps contest as it stands before its score is posted. */
const unscored = (g: Game): Game => ({
  ...g,
  status: 'scheduled',
  home: { ...g.home, score: null, result: null },
  away: { ...g.away, score: null, result: null },
  decider: null,
  otPeriods: 0,
  isOt: false,
});
const delNorteMiraMesa = maxpreps.find((g) => g.home.slug === 'del-norte' && g.away.slug === 'mira-mesa')!;
const withGame = (contest: Game) => maxpreps.map((g) => (g.contestId === contest.contestId ? contest : g));
const FOUR_ABSENT = [
  'cifsds:granite-hills-at-helix',
  'cifsds:westview-at-bonita-vista',
  'cifsds:helix-at-rancho-buena-vista',
  'cifsds:rancho-buena-vista-at-olympian',
];

describe('the 2025 playoffs', () => {
  it('adds the four games MaxPreps never posted, and agrees with it on the other 23', () => {
    const { d, whole } = run(input(maxpreps));
    expect(whole).toEqual(applied);
    expect(applied.added.map((g) => g.contestId)).toEqual(FOUR_ABSENT);
    expect(applied.added.every((g) => g.status === 'final')).toBe(true);
    expect(applied.agreed).toBe(23);
    expect(applied.filled).toEqual([]);
    expect(applied.disagreements).toEqual([]);
    expect(applied.games).toHaveLength(maxpreps.length + 4);
    // Nothing is decided for a contest MaxPreps has.
    expect(d.decisions.size).toBe(0);
    expect(d.steps).toEqual([]);
    expect(d.listed).toEqual([]);
  });

  it('writes a sheet game as a valid snapshot game, the better place hosting, with its overtime and its source', () => {
    // Olympian (3) hosted Rancho Buena Vista (6): "1PM @ Higher Seed".
    const rbv = applied.added.find((g) => g.contestId === 'cifsds:rancho-buena-vista-at-olympian')!;
    expect(GameSchema.safeParse(rbv).success).toBe(true);
    expect(rbv).toMatchObject({
      dateLocal: '2025-11-08T13:00:00',
      dateUtc: '2025-11-08T21:00:00Z',
      home: { slug: 'olympian', score: 0, result: 'L' },
      away: { slug: 'rancho-buena-vista', score: 1, result: 'W' },
      site: 'home',
      status: 'final',
      decider: '2OT',
      otPeriods: 2,
      isOt: true,
      urls: { maxpreps: null, cifsds: SHEET },
      provenance: { scores: 'cifsds-sheet', schedule: 'cifsds-sheet', sectionSheet: { rule: 'absent-game' } },
    });
    for (const g of applied.added) expect(GameSchema.safeParse(g).success, g.contestId).toBe(true);
    // The play-in is hosted by the file's `home`.
    expect(applied.added.find((g) => g.contestId === 'cifsds:granite-hills-at-helix')).toMatchObject({
      home: { slug: 'helix', score: 2 },
      away: { slug: 'granite-hills', score: 1 },
    });
  });

  it('completes the Division II bracket: every card up to the final has its game', () => {
    // Step 10 (src/domain/games/classify.ts) tags a sheet game as it tags MaxPreps' rows; its window is 2026's, so the tag is passed here.
    const tagged = applied.games.map((g) =>
      g.postseason ? g : { ...g, postseason: { kind: 'section-playoffs' as const, leagueId: null, via: 'section-postseason-window' as const } },
    );
    const d2 = buildSdsBrackets(file, tagged).find((d) => d.id === 'division-2')!;
    const cards = d2.rounds.slice(0, -1).flatMap((r) => r.cards);
    const before = buildSdsBrackets(file, maxpreps).find((d) => d.id === 'division-2')!;
    expect(before.rounds.slice(0, -1).flatMap((r) => r.cards).filter((c) => c.game === null && c.top && 'slug' in c.top && 'slug' in c.bottom)).not.toHaveLength(0);
    for (const c of cards) {
      if ('slug' in c.top && 'slug' in c.bottom) expect(c.game, c.id).not.toBeNull();
    }
  });

  it('is idempotent: applying the sheet again changes nothing', () => {
    const again = apply(applied.games);
    expect(again.games).toEqual(applied.games);
    expect(again.added).toHaveLength(4);
  });
});

describe('MaxPreps first', () => {
  it('writes the sheet’s score onto a MaxPreps contest that has none (rule 2), keeping its id', () => {
    const target = delNorteMiraMesa;
    const { d, whole: out } = run(input(withGame(unscored(target))));
    expect([...d.decisions.keys()]).toEqual([target.contestId]);
    const decision = d.decisions.get(target.contestId)!;
    expect(decision).toMatchObject({ kind: 'score', rule: 'score-pending', fetchedAt: AT, sheetUrl: SHEET });
    expect(decision.kind === 'score' && decision.result).toMatchObject({ winner: 'del-norte', loser: 'mira-mesa', winnerGoals: 1, loserGoals: 0, otPeriods: 1 });
    expect(d.agreed).toBe(22);
    expect(d.added.map((g) => g.contestId)).toEqual(FOUR_ABSENT);
    // Del Norte hosts: the sheet's 1-0 (OT) lands home 1, away 0.
    expect(out.filled.map((g) => g.contestId)).toEqual([target.contestId]);
    const filled = out.games.find((g) => g.contestId === target.contestId)!;
    expect(filled).toMatchObject({
      status: 'final',
      home: { slug: 'del-norte', score: 1, result: 'W' },
      away: { slug: 'mira-mesa', score: 0, result: 'L' },
      decider: 'OT',
      urls: { cifsds: SHEET },
      provenance: { scores: 'cifsds-sheet', sectionSheet: { rule: 'score-pending' } },
    });
    expect(filled.urls.maxpreps).toBe(target.urls.maxpreps);
    expect(GameSchema.safeParse(filled).success).toBe(true);
  });

  it('keeps a MaxPreps final the sheet disagrees with, and says so (rule 1)', () => {
    const target = maxpreps.find((g) => g.home.slug === 'point-loma' && g.away.slug === 'otay-ranch')!;
    const off: Game = { ...target, home: { ...target.home, score: 6 } };
    const { d, whole: out } = run(input(withGame(off)));
    expect(d.decisions.size).toBe(0);
    expect(d.agreed).toBe(22);
    expect(out.games.find((g) => g.contestId === target.contestId)).toBe(off);
    expect(out.disagreements).toEqual([expect.stringContaining(`${target.contestId} (2025-11-05): MaxPreps has Otay Ranch 0, Point Loma 6`)]);
  });

  it('never joins a regular-season meeting before the playoffs, nor a postponed row', () => {
    const helixGames = applied.added.filter((g) => g.contestId.includes('helix'));
    expect(helixGames).toHaveLength(2);
    const target = maxpreps.find((g) => g.home.slug === 'del-norte' && g.away.slug === 'bonita-vista')!;
    const postponed: Game = { ...target, status: 'postponed', home: { ...target.home, score: null, result: null }, away: { ...target.away, score: null, result: null }, decider: null };
    const out = apply(withGame(postponed));
    expect(out.added.map((g) => g.contestId)).toContain('cifsds:bonita-vista-at-del-norte');
  });
});

describe('the sheet’s games with no score yet', () => {
  const at = (date: string, time: string | null) => ({ division: 'division-2', dateKey: date, time, venue: null });
  it('lists a game MaxPreps has not posted, with the sheet’s time, the better place hosting', () => {
    const out = apply(maxpreps, []);
    expect(out.listed).toEqual([]);
    const fixtures = [{ ...at('2025-11-12', '19:00'), teams: ['mira-mesa', 'del-norte'] as ['mira-mesa', 'del-norte'] }];
    const listed = run(input(maxpreps, { results: [], fixtures, today: '2025-11-10' })).whole;
    // MaxPreps has Del Norte v Mira Mesa on Nov 12: nothing is listed and its time stays MaxPreps'.
    expect(listed.listed).toEqual([]);
    expect(listed.timed).toEqual([]);

    const without = maxpreps.filter((g) => !(g.home.slug === 'del-norte' && g.away.slug === 'mira-mesa'));
    const fresh = run(input(without, { results: [], fixtures, today: '2025-11-10' })).whole;
    expect(fresh.listed).toHaveLength(1);
    const g = fresh.listed[0];
    expect(GameSchema.safeParse(g).success).toBe(true);
    expect(g).toMatchObject({
      contestId: 'cifsds:mira-mesa-at-del-norte',
      dateLocal: '2025-11-12T19:00:00',
      isTimeTba: false,
      status: 'scheduled',
      home: { slug: 'del-norte', score: null },
      away: { slug: 'mira-mesa', score: null },
      urls: { maxpreps: null, cifsds: SHEET },
      provenance: { scores: 'cifsds-sheet', schedule: 'cifsds-sheet', sectionSheet: { rule: 'absent-game' } },
    });
    // Its day passed with no score posted: score pending.
    const later = run(input(without, { results: [], fixtures, today: '2025-11-13' }));
    expect(later.whole.listed[0].status).toBe('score-pending');
    expect(later.d.decisions.size).toBe(0);
    expect(later.d.added).toEqual([]);
  });

  it('lists nothing when MaxPreps has the pair on another date, or with none (update-data, 2026-11-14)', () => {
    // Two teams meet once in the playoffs: MaxPreps' contest for the pair is the fixture, whatever its date says.
    const scheduled = unscored(delNorteMiraMesa);
    const withContest = (contest: Game) =>
      run(input(withGame(contest), { results: [], fixtures: [{ ...at('2025-11-12', '19:00'), teams: ['mira-mesa', 'del-norte'] }], today: '2025-11-10' })).whole;
    const farOff = { ...scheduled, ...datesAtLocal('2025-11-20', '16:00') };
    expect(withContest(farOff).listed, 'a date MaxPreps has not moved yet').toEqual([]);
    expect(withContest(farOff).games.filter((g) => g.contestId.startsWith('cifsds:mira-mesa'))).toEqual([]);
    expect(withContest({ ...scheduled, isDateTba: true }).listed, 'no date yet').toEqual([]);
    // A postponed row is no contest: the sheet's game is listed.
    expect(withContest({ ...farOff, status: 'postponed' }).listed.map((g) => g.contestId)).toEqual(['cifsds:mira-mesa-at-del-norte']);
  });

  it('times a MaxPreps contest that has none, on the same date, and only that', () => {
    const target = delNorteMiraMesa;
    const tba: Game = { ...unscored(target), isTimeTba: true, dateLocal: `${target.dateKey}T16:00:00` };
    const on = (date: string) => run(input(withGame(tba), { results: [], fixtures: [{ ...at(date, '19:00'), teams: ['del-norte', 'mira-mesa'] }] }));
    const { d, whole: timed } = on(target.dateKey);
    expect(d.steps).toEqual([{ contestId: target.contestId, decision: { kind: 'time', time: '19:00', sheetUrl: SHEET } }]);
    expect(d.added).toEqual([]);
    expect(timed.timed.map((g) => g.contestId)).toEqual([target.contestId]);
    expect(timed.games.find((g) => g.contestId === target.contestId)).toMatchObject({
      dateLocal: `${target.dateKey}T19:00:00`,
      isTimeTba: false,
      provenance: { scores: tba.provenance.scores, schedule: 'cifsds-sheet' },
    });
    expect(timed.listed).toEqual([]);
    // A different date on the sheet: MaxPreps' date stands and the time is not guessed.
    expect(on('2025-11-11').whole.timed).toEqual([]);
  });

  it('turns a listed game final with the same id once its result is posted', () => {
    const without = maxpreps.filter((g) => !(g.home.slug === 'del-norte' && g.away.slug === 'mira-mesa'));
    const result = results.find((r) => r.winner === 'del-norte' && r.loser === 'mira-mesa')!;
    const out = apply(without, [result]);
    expect(out.added.map((g) => g.contestId)).toEqual(['cifsds:mira-mesa-at-del-norte']);
    expect(out.added[0].status).toBe('final');
  });
});

describe('a corrected sheet score', () => {
  it('replaces the score an earlier run wrote onto a carried MaxPreps contest, even when the winner changes', () => {
    const target = delNorteMiraMesa;
    const first = apply(withGame(unscored(target)));
    // The contest comes back carried with the sheet's 1-0 Del Norte; the sheet now says Mira Mesa won 2-1.
    const corrected = results.map((r) =>
      r.winner === 'del-norte' && r.loser === 'mira-mesa'
        ? { ...r, winner: 'mira-mesa', loser: 'del-norte', winnerGoals: 2, loserGoals: 1, otPeriods: 0, scoreText: '2-1' }
        : r,
    );
    const { d, whole: second } = run(input(first.games, { results: corrected }));
    expect([...d.decisions.keys()]).toEqual([target.contestId]);
    expect(d.decisions.get(target.contestId)).toMatchObject({ kind: 'score', result: { winner: 'mira-mesa', winnerGoals: 2, loserGoals: 1 } });
    expect(second.games.find((g) => g.contestId === target.contestId)).toMatchObject({
      home: { slug: 'del-norte', score: 1, result: 'L' },
      away: { slug: 'mira-mesa', score: 2, result: 'W' },
      decider: 'REG',
      provenance: { scores: 'cifsds-sheet' },
    });
    expect(second.disagreements).toEqual([]);
  });

  it('a result the sheet repeats for one pair is a step each, and the last one stands', () => {
    const target = delNorteMiraMesa;
    const r = results.find((x) => x.winner === 'del-norte' && x.loser === 'mira-mesa')!;
    const { d, whole } = run(input(withGame(unscored(target)), { results: [r, { ...r, winnerGoals: 5, scoreText: '5-0' }] }));
    expect(d.steps.map((s) => [s.contestId, s.decision.kind])).toEqual([[target.contestId, 'score'], [target.contestId, 'score']]);
    expect(d.steps.map((s) => s.decision.kind === 'score' && s.decision.result.winnerGoals)).toEqual([1, 5]);
    expect(d.decisions.size).toBe(1);
    expect(d.decisions.get(target.contestId)).toBe(d.steps[1].decision);
    const out = whole.games.find((g) => g.contestId === target.contestId)!;
    expect([out.home.score, out.away.score]).toEqual([5, 0]);
    expect(whole.filled).toHaveLength(2);
  });

  it('a cifsds: game of an earlier run is dropped and decided again', () => {
    const without = maxpreps.filter((g) => g.contestId !== delNorteMiraMesa.contestId);
    const earlier = apply(without).games;
    expect(earlier.filter((g) => g.contestId.startsWith('cifsds:'))).toHaveLength(5);
    const { d } = run(input(earlier));
    expect(d.added.map((g) => g.contestId)).toEqual([...FOUR_ABSENT, 'cifsds:mira-mesa-at-del-norte']);
    expect(d.decisions.size).toBe(0);
  });
});

describe('review follow-ups', () => {
  it('stores the sheet’s shootout tally, and says the shootout decided it', () => {
    const so = results.find((r) => r.shootout)!;
    expect(so).toMatchObject({ winner: 'canyon-crest-academy', loser: 'torrey-pines', shootoutTally: [2, 1] });
    const without = maxpreps.filter((g) => !(g.home.slug === 'torrey-pines' && g.away.slug === 'canyon-crest-academy'));
    const g = apply(without, [so]).added[0];
    expect(g).toMatchObject({
      home: { slug: 'torrey-pines', score: 1, result: 'L' },
      away: { slug: 'canyon-crest-academy', score: 1, result: 'W' },
      decider: 'SO',
      shootout: { home: 1, away: 2 },
    });
    expect(GameSchema.safeParse(g).success).toBe(true);
    const words = describeGame(g).sentence;
    expect(words).not.toContain('MaxPreps');
  });

  it('keeps the host of a carried game, so its id and home side do not change', () => {
    const r = results.find((x) => x.winner === 'del-norte' && x.loser === 'bonita-vista')!;
    const without = maxpreps.filter((g) => !(g.home.slug === 'del-norte' && g.away.slug === 'bonita-vista'));
    // The sheet put the game at Bonita Vista's field: the first run publishes it there.
    const first = apply(without, [{ ...r, venue: 'Bonita Vista HS' }]).added[0];
    expect(first.contestId).toBe('cifsds:del-norte-at-bonita-vista');
    const carried = sheetResultsFromGames([first], file);
    expect(apply(without, carried).added[0]).toMatchObject({ contestId: first.contestId, home: { slug: 'bonita-vista' }, site: 'home' });
  });

  it('reads a tab dated in another year as not recognised', () => {
    const read = { recognised: true as const, results, fixtures: [], warnings: [] };
    expect(staleTab(read, '2025-11-02')).toBe(read);
    expect(staleTab(read, '2026-11-02')).toMatchObject({ recognised: false });
  });

  it('claims no time in the hour daylight time skips', () => {
    expect(datesAtLocal('2027-03-14', '02:30')).toMatchObject({ isTimeTba: true });
    expect(datesAtLocal('2026-11-06', '17:00')).toMatchObject({ dateLocal: '2026-11-06T17:00:00', dateUtc: '2026-11-07T01:00:00Z', isTimeTba: false });
  });

  it('accepts a cifsds: game, and an added (official:) game, superseded by a MaxPreps contest in the snapshot', () => {
    // A whole valid snapshot to hold the map: the finished 2026 season's (tests/fixtures/field-hockey-2026-final).
    const snapshot = loadSnapshot(final2026SnapshotRaw());
    const to = snapshot.games.find((g) => !g.contestId.includes(':'))!.contestId;
    for (const from of ['cifsds:del-norte-at-torrey-pines-x', 'official:2026-11-24-santa-teresa-at-cupertino']) {
      const out = SnapshotSchema.safeParse({ ...snapshot, supersededGames: { [from]: to } });
      expect(out.success ? [] : out.error.issues.map((i) => i.message), from).toEqual([]);
    }
  });
});

describe('carry-forward and supersede', () => {
  it('keeps the earlier results of the pairs a partly unreadable tab did not give', () => {
    const d2 = results.filter((r) => r.division === 'division-2');
    const freshPart = d2.slice(0, 3);
    expect(keepUnread(d2, freshPart)).toEqual(d2.slice(3));
    expect(keepUnread(d2, d2)).toEqual([]);
  });

  it('reads the results back from the games, so a run that cannot read the sheet publishes the same games', () => {
    const back = sheetResultsFromGames(applied.games, file);
    expect(back).toHaveLength(4);
    expect(apply(maxpreps, back).games).toEqual(applied.games);
  });

  it('maps a sheet game MaxPreps has posted since to its contest', () => {
    const sheetGame = applied.added.find((g) => g.contestId === 'cifsds:westview-at-bonita-vista')!;
    const posted: Game = { ...sheetGame, contestId: '0b7a9c3e-1111-4222-8333-944455556666', dateLocal: '2025-11-06T19:30:00', dateKey: '2025-11-06' };
    const previous = { games: applied.games, supersededGames: {} } as unknown as Snapshot;
    const now = apply([...maxpreps, posted]);
    expect(now.added.map((g) => g.contestId)).not.toContain(sheetGame.contestId);
    expect(supersededGamesOf(now.games, previous)).toEqual({ [sheetGame.contestId]: posted.contestId });
  });
});
