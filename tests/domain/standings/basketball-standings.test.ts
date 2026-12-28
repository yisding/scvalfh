/**
 * The standings engine under the basketball build (SCVAL_SPORT=basketball): a table ordered on the league record
 * (LeagueRules.orderBy 'win-pct', SCVAL Basketball By-Laws Article VI §1), the By-Laws' tiebreak walk
 * ('head-to-head', then 'record-vs-placed', then the 'coaches-vote' terminal: Article VI §1.1) and the notes the
 * rows carry. Every other engine test runs on field hockey (the default); this file sets the switch before
 * importing anything that reads it, as tests/catalog/leagues/soccer.test.ts does.
 *
 * The games are synthetic De Anza finals (Gunn, Homestead, Los Gatos, Lynbrook, Milpitas, Mountain View,
 * Palo Alto), and BVAL's where its own procedure is tested, built with tests/support/game-builder.ts so each carries
 * the official stamp that makes it count.
 */
import { beforeAll, describe, expect, it, vi } from 'vitest';

import type { Game } from '../../../src/model/game';
import type { Standing } from '../../../src/model/standings';
import { importWords, type Words } from '../../support/words';

type Modules = {
  engine: typeof import('../../../src/domain/standings/engine');
  builder: typeof import('../../support/game-builder');
  order: typeof import('../../../src/domain/standings/order');
  leagues: typeof import('../../../src/catalog/leagues/leagues');
  format: Words;
  ccs: typeof import('../../../src/ingest/sources/ccs');
  sections: typeof import('../../../src/catalog/leagues/config/sections');
};

let m: Modules;

beforeAll(async () => {
  vi.stubEnv('SCVAL_SPORT', 'basketball');
  vi.resetModules();
  m = {
    engine: await import('../../../src/domain/standings/engine'),
    builder: await import('../../support/game-builder'),
    order: await import('../../../src/domain/standings/order'),
    leagues: await import('../../../src/catalog/leagues/leagues'),
    format: await importWords(),
    ccs: await import('../../../src/ingest/sources/ccs'),
    sections: await import('../../../src/catalog/leagues/config/sections'),
  };
});

let day = 0;
/** `winner` beat `loser` (at the winner's gym), each game on its own January day. */
function win(winner: string, loser: string, score: [number, number] = [60, 50]): Game {
  day += 1;
  return m.builder.game({ home: winner, away: loser, hs: score[0], as: score[1], date: `2027-01-${String((day % 28) + 2).padStart(2, '0')}` });
}

/** A division's rows over `games` (De Anza's unless another is named), in table order. */
function table(games: Game[], division = 'de-anza'): Standing[] {
  return m.engine.sortStandings(m.engine.computeStandings(games).filter((s) => s.division === division));
}
const row = (rows: Standing[], slug: string): Standing => {
  const found = rows.find((r) => r.slug === slug);
  if (!found) throw new Error(`no row for ${slug}`);
  return found;
};

describe('basketball: the table is ordered on the league record', () => {
  it('a game builds as a counted De Anza final, and the record prints W-L', () => {
    const g = win('gunn', 'milpitas');
    expect(g.countsFor).toBe('de-anza');
    expect(m.format.SPORT_HAS_NO_TIES).toBe(true);
    expect(m.format.recordString({ w: 3, l: 1, t: 0 })).toBe('3-1');
    expect(m.format.recordWords({ w: 3, l: 1, t: 0 })).toBe('3 wins, 1 loss');
    // A tie a source records anyway is never hidden.
    expect(m.format.recordString({ w: 3, l: 1, t: 1 })).toBe('3-1-1');
  });

  it('2-0 is ahead of 2-1 though both have two wins (the same `pts`), and the note cites the record', () => {
    const rows = table([
      win('gunn', 'milpitas'),
      win('gunn', 'mountain-view'),
      win('homestead', 'mountain-view'),
      win('homestead', 'mountain-view'),
      win('milpitas', 'homestead'),
    ]);
    const gunn = row(rows, 'gunn');
    const homestead = row(rows, 'homestead');
    expect(gunn.computed.pts).toBe(homestead.computed.pts);
    expect(rows.slice(0, 4).map((r) => [r.slug, r.computed.place])).toEqual([
      ['gunn', 1],
      ['homestead', 2],
      ['milpitas', 3],
      ['mountain-view', 4],
    ]);
    expect(gunn.tiebreak.resolvedBy).toBe('points');
    expect(gunn.tiebreak.note).toBe(
      '2-0 in division games (1.000) — placed on its league record alone, SCVAL Basketball By-Laws (approved 3.23.23), Article VI §1 (a team’s league record determines its finish).',
    );
    // Teams with no result are listed last, with the order named as the league record.
    expect(row(rows, 'palo-alto').tiebreak.note).toMatch(/^No division results reported for Palo Alto, so it is listed last; De Anza order is the order of league record \(/);
  });

  it('the order helpers print PCT for the league and a winning percentage for a row', () => {
    const { rules } = m.leagues.getLeague('scval');
    const { order } = m;
    expect(order.ordersByRecord(rules)).toBe(true);
    expect(order.orderHead(rules)).toBe('PCT');
    expect(order.orderNoun(rules)).toBe('league record');
    const r = { pts: 7, winPct: 0.875, gp: 8 };
    expect(order.orderValue(rules, r)).toBe('.875');
    expect(order.orderValueShort(rules, r)).toBe('.875');
    expect(order.orderValueWords(rules, r)).toBe('winning percentage .875');
    expect(order.levelInOrder(rules, { pts: 3, winPct: 1, gp: 3 }, { pts: 3, winPct: 0.75, gp: 4 })).toBe(false);
    expect(order.compareInOrder(rules, { pts: 3, winPct: 1, gp: 3 }, { pts: 4, winPct: 0.8, gp: 5 })).toBeLessThan(0);
  });
});

describe('basketball: teams level on their record (Article VI §1.1)', () => {
  it('two teams: head-to-head separates them', () => {
    const rows = table([
      win('gunn', 'homestead'),
      win('gunn', 'mountain-view'),
      win('milpitas', 'gunn'),
      win('homestead', 'mountain-view'),
      win('homestead', 'milpitas'),
    ]);
    const gunn = row(rows, 'gunn');
    const homestead = row(rows, 'homestead');
    expect([gunn.computed.place, homestead.computed.place]).toEqual([1, 2]);
    expect(gunn.tiebreak.resolvedBy).toBe('head-to-head');
    expect(gunn.tiebreak.shared).toBe(false);
    expect(gunn.tiebreak.note).toBe('Level at 2-1 (.667); separated by Article VI §1.1 (head-to-head competition).');
  });

  it('three teams: head-to-head partitions them 2-0, 1-1, 0-2', () => {
    const rows = table([
      win('gunn', 'homestead'),
      win('gunn', 'los-gatos'),
      win('homestead', 'los-gatos'),
      win('lynbrook', 'gunn'),
      win('lynbrook', 'gunn'),
      win('lynbrook', 'homestead'),
      win('homestead', 'mountain-view'),
      win('los-gatos', 'mountain-view'),
      win('los-gatos', 'mountain-view'),
    ]);
    expect(rows.slice(0, 5).map((r) => [r.slug, r.computed.place, r.tiebreak.resolvedBy])).toEqual([
      ['lynbrook', 1, 'points'],
      ['gunn', 2, 'head-to-head'],
      ['homestead', 3, 'head-to-head'],
      ['los-gatos', 4, 'head-to-head'],
      ['mountain-view', 5, 'points'],
    ]);
  });

  it('a split head-to-head goes to the record against the highest-placed opponent', () => {
    const rows = table([
      win('gunn', 'homestead'),
      win('homestead', 'gunn'),
      win('gunn', 'lynbrook'),
      win('lynbrook', 'homestead'),
      win('homestead', 'milpitas'),
      win('milpitas', 'gunn'),
      win('lynbrook', 'milpitas'),
      win('lynbrook', 'mountain-view'),
      win('lynbrook', 'mountain-view'),
      win('lynbrook', 'palo-alto'),
    ]);
    const gunn = row(rows, 'gunn');
    const homestead = row(rows, 'homestead');
    expect(row(rows, 'lynbrook').computed.place).toBe(1);
    expect([gunn.computed.place, homestead.computed.place]).toEqual([2, 3]);
    expect(gunn.tiebreak.resolvedBy).toBe('record-vs-placed');
    expect(gunn.tiebreak.note).toBe(
      'Level at 2-2 (.500); separated by Article VI §1.1 (record against the highest-placed opponent in the division, then the next, in descending order).',
    );
  });

  it('level against the teams above, the walk goes on to the teams below, in order', () => {
    const rows = table([
      win('gunn', 'homestead'),
      win('homestead', 'gunn'),
      win('lynbrook', 'gunn'),
      win('lynbrook', 'homestead'),
      win('gunn', 'palo-alto'),
      win('gunn', 'palo-alto'),
      win('homestead', 'palo-alto'),
      win('homestead', 'palo-alto'),
      // Milpitas (2-3) is the first team below the tie: Gunn beat it, Homestead lost to it.
      win('gunn', 'milpitas'),
      win('milpitas', 'homestead'),
      win('homestead', 'mountain-view'),
      win('mountain-view', 'gunn'),
      win('milpitas', 'mountain-view'),
      win('lynbrook', 'milpitas'),
      win('lynbrook', 'milpitas'),
    ]);
    expect(rows.map((r) => r.slug).slice(0, 6)).toEqual(['lynbrook', 'gunn', 'homestead', 'milpitas', 'mountain-view', 'palo-alto']);
    expect(row(rows, 'gunn').tiebreak.resolvedBy).toBe('record-vs-placed');
    expect(row(rows, 'homestead').tiebreak.shared).toBe(false);
  });

  it('a meeting not yet played stops the walk: the teams stay level, for the coaches’ vote', () => {
    const rows = table([
      win('lynbrook', 'gunn'),
      win('lynbrook', 'mountain-view'),
      win('lynbrook', 'milpitas'),
      win('gunn', 'mountain-view'),
      win('homestead', 'mountain-view'),
      win('milpitas', 'homestead'),
      win('milpitas', 'mountain-view'),
    ]);
    const gunn = row(rows, 'gunn');
    const homestead = row(rows, 'homestead');
    // Gunn and Homestead (1-1) have not met, and only Gunn has played first-place Lynbrook.
    expect(gunn.computed.place).toBe(homestead.computed.place);
    expect(gunn.tiebreak.shared).toBe(true);
    expect(gunn.tiebreak.resolvedBy).toBe('coaches-vote');
    expect(gunn.tiebreak.tiedWith).toEqual([homestead.teamId]);
    expect(gunn.tiebreak.note).toBe(
      'Level at 1-1 (.500) with Homestead; not separable yet, because the tied teams have not all played the opponents the next step compares them on. We show them level.',
    );
  });

  // Two cases an adversarial review found (2026-11-10): both ended the walk on the wrong opponent.
  const [A, B, C, D, E, F, G] = ['gunn', 'homestead', 'los-gatos', 'lynbrook', 'milpitas', 'mountain-view', 'palo-alto'];

  it('a lower tie that head-to-head settles is read in its settled order, not as a level group', () => {
    // Gunn and Homestead (4-3) split and are level against first-place Milpitas. Los Gatos and Lynbrook are
    // level at 3-3 beneath them, and Los Gatos swept Lynbrook, so Los Gatos is the next opponent down: Gunn is
    // 2-0 against it, Homestead 1-1.
    const rows = table([
      win(A, B), win(B, A),
      win(A, C), win(A, C), win(D, A),
      win(B, C), win(C, B), win(B, D),
      win(C, D), win(C, D),
      win(E, A), win(E, B), win(D, F), win(D, F), win(A, F), win(B, F),
    ]);
    expect([A, B, C, D].map((slug) => row(rows, slug).computed.place)).toEqual([2, 3, 4, 5]);
    expect(row(rows, A).tiebreak).toMatchObject({ resolvedBy: 'record-vs-placed', shared: false });
    expect(row(rows, C).tiebreak.resolvedBy).toBe('head-to-head');
  });

  it('after head-to-head splits a tie, the upper teams’ walk reads the tie-mates placed beneath them first', () => {
    // Four teams at .500: head-to-head puts Gunn and Homestead (3-2 among the four) above Los Gatos and
    // Lynbrook. The two split and are level against Milpitas, so the next opponent down is Los Gatos (Gunn 2-0,
    // Homestead 1-1), not sixth-place Palo Alto, which beat Gunn and lost to Homestead.
    const rows = table([
      win(A, B), win(B, A),
      win(A, C), win(A, C), win(D, A),
      win(B, C), win(C, B), win(B, D),
      win(C, D), win(C, D),
      win(E, A), win(E, B), win(D, F), win(D, F),
      win(A, F), win(F, B), win(G, A), win(B, G), win(E, G),
    ]);
    expect([A, B, C, D].map((slug) => row(rows, slug).computed.place)).toEqual([2, 3, 4, 5]);
    expect(row(rows, A).tiebreak.resolvedBy).toBe('record-vs-placed');
  });

  it('teams that split against a level group do not separate, above the group or below it', () => {
    const rows = table([
      win('gunn', 'homestead'),
      win('homestead', 'gunn'),
      win('lynbrook', 'gunn'),
      win('lynbrook', 'homestead'),
      win('gunn', 'palo-alto'),
      win('gunn', 'palo-alto'),
      win('homestead', 'palo-alto'),
      win('homestead', 'palo-alto'),
      // Milpitas and Mountain View finish level (1-3) without meeting: Gunn beat one, Homestead the other.
      win('gunn', 'milpitas'),
      win('milpitas', 'homestead'),
      win('homestead', 'mountain-view'),
      win('mountain-view', 'gunn'),
      win('lynbrook', 'milpitas'),
      win('lynbrook', 'milpitas'),
      win('lynbrook', 'mountain-view'),
      win('lynbrook', 'mountain-view'),
    ]);
    const gunn = row(rows, 'gunn');
    const homestead = row(rows, 'homestead');
    const milpitas = row(rows, 'milpitas');
    const mountainView = row(rows, 'mountain-view');
    expect([gunn.computed.place, homestead.computed.place]).toEqual([2, 2]);
    expect(gunn.tiebreak.resolvedBy).toBe('coaches-vote');
    // Every meeting has been played, so the note does not say that one is still to come.
    expect(gunn.tiebreak.note).toBe(
      'Level at 4-3 (.571) with Homestead; not separable, because they fared differently against teams level with each other on league record — Article VI §1.1 (a blind coaches’ vote of the division, then a coin flip — we cannot compute either, so the teams stay level). We show them level.',
    );
    // The lower pair is level too: it split against the level pair above it, which has no order to walk.
    expect([milpitas.computed.place, mountainView.computed.place]).toEqual([4, 4]);
    expect(milpitas.tiebreak.shared).toBe(true);
    expect(row(rows, 'palo-alto').computed.place).toBe(6);
  });

  it('a level group is asked for a meeting not yet played before it is called a split', () => {
    // Gunn and Homestead (2-3) split and are level against Lynbrook. Milpitas and Mountain View (1-3) are level beneath
    // them: Gunn beat Milpitas, which beat Homestead, and Homestead has not played Mountain View.
    const rows = table([
      win('gunn', 'homestead'),
      win('homestead', 'gunn'),
      win('lynbrook', 'gunn'),
      win('lynbrook', 'homestead'),
      win('gunn', 'milpitas'),
      win('milpitas', 'homestead'),
      win('mountain-view', 'gunn'),
      win('homestead', 'palo-alto'),
      win('lynbrook', 'milpitas'),
      win('lynbrook', 'milpitas'),
      win('lynbrook', 'mountain-view'),
      win('lynbrook', 'mountain-view'),
      win('lynbrook', 'mountain-view'),
    ]);
    expect(row(rows, 'milpitas').tiebreak.tiedWith).toEqual([row(rows, 'mountain-view').teamId]);
    expect(row(rows, 'homestead').tiebreak.note).toMatch(
      /^Level at 2-3 \(\.400\) with Gunn; not separable yet, because the tied teams have not all played the opponents/,
    );
  });
});

describe('basketball: BVAL seeds one team at a time (By-Laws §10.3)', () => {
  /** `a` and `b` share first; `x` and `y`, level beneath them, each beat one of the two and lost to the other. */
  const splitAgainstTheLeaders = (a: string, b: string, x: string, y: string, last: string): Game[] => [
    win(a, b), win(b, a), win(x, y), win(y, x),
    win(x, a), win(b, x), win(a, y), win(y, b),
    win(a, last), win(a, last), win(b, last), win(b, last),
  ];

  it('teams that split against the level leaders are level too, whichever leader’s name sorts first', () => {
    for (const [a, b] of [['christopher', 'willow-glen'], ['willow-glen', 'christopher']]) {
      const rows = table(splitAgainstTheLeaders(a, b, 'leigh', 'westmont', 'pioneer'), 'mt-hamilton');
      expect([a, b, 'leigh', 'westmont', 'pioneer'].map((slug) => row(rows, slug).computed.place), a).toEqual([1, 1, 3, 3, 5]);
      expect(row(rows, 'leigh').tiebreak, a).toMatchObject({ resolvedBy: 'coin-flip', shared: true });
      expect(row(rows, 'leigh').tiebreak.note, a).toMatch(
        /^Level at 2-2 \(\.500\) with Westmont; not separable, because they fared differently against teams level with each other on league record — BVAL Basketball By-Laws/,
      );
    }
  });

  it('a tie that waits on a meeting not yet played says so, not that every criterion was tried', () => {
    // Leigh and Westmont (1-1) have not met, and only Leigh has played first-place Christopher.
    const rows = table([
      win('christopher', 'leigh'), win('christopher', 'pioneer'), win('christopher', 'pioneer'),
      win('leigh', 'pioneer'), win('westmont', 'pioneer'), win('santa-teresa', 'westmont'), win('christopher', 'santa-teresa'),
    ], 'mt-hamilton');
    expect(row(rows, 'christopher').computed.place).toBe(1);
    expect(row(rows, 'leigh').tiebreak.shared).toBe(true);
    expect(row(rows, 'leigh').tiebreak.note).toMatch(/not separable yet, because the tied teams have not all played the opponents/);
  });

  it('when a step narrows a tie to two teams, their walk reads the tie-mates left behind first', () => {
    // The De Anza case above, seeded one team at a time: head-to-head leaves Andrew Hill and Del Mar ahead of Gunderson
    // and James Lick. They split and are level against Mt. Pleasant, so the next opponent down is Gunderson (Andrew
    // Hill 2-0, Del Mar 1-1), not sixth-place Yerba Buena, which beat Andrew Hill and lost to Del Mar. The other three
    // then start again, and head-to-head brings Gunderson out before Del Mar.
    const [ah, dm, gu, jl, mp, sj, yb] = ['andrew-hill', 'del-mar', 'gunderson', 'james-lick', 'mt-pleasant', 'san-jose', 'yerba-buena'];
    const rows = table([
      win(ah, dm), win(dm, ah),
      win(ah, gu), win(ah, gu), win(jl, ah),
      win(dm, gu), win(gu, dm), win(dm, jl),
      win(gu, jl), win(gu, jl),
      win(mp, ah), win(mp, dm), win(jl, sj), win(jl, sj),
      win(ah, sj), win(sj, dm), win(yb, ah), win(dm, yb), win(mp, yb),
    ], 'west-valley');
    expect([ah, gu, dm, jl].map((slug) => row(rows, slug).computed.place)).toEqual([2, 3, 4, 5]);
    expect(row(rows, ah).tiebreak.resolvedBy).toBe('record-vs-placed');
  });

  // Christopher and Leigh split and are level for 1st over a three-team tie of Pioneer, Westmont and Willow Glen.
  const [CH, LE, PI, WE, WG, ST] = ['christopher', 'leigh', 'pioneer', 'westmont', 'willow-glen', 'santa-teresa'];

  it('a lower tie is read only as far as its own seeding is certain', () => {
    // Pioneer leads the lower tie on head-to-head. Westmont won one of three in it and Willow Glen one of four, but the
    // two split, so once Pioneer is out nothing before their own walk orders them. Christopher beat Westmont and lost to
    // Willow Glen, Leigh the reverse: neither result may decide 1st.
    const rows = table([
      win(CH, LE), win(LE, CH),
      win(CH, PI), win(CH, PI), win(LE, PI), win(LE, PI),
      win(CH, WE), win(WG, CH), win(WE, LE), win(LE, WG),
      win(PI, WG), win(PI, WG), win(PI, WE), win(WG, WE), win(WE, WG),
      win(WG, ST), win(WE, ST), win(ST, WE),
    ], 'mt-hamilton');
    for (const slug of [PI, WE, WG]) expect(row(rows, slug).computed.winPct, slug).toBeCloseTo(3 / 7);
    expect([CH, LE, PI, WE, WG].map((slug) => row(rows, slug).computed.place)).toEqual([1, 1, 3, 4, 4]);
    expect(row(rows, CH).tiebreak.note).toMatch(/fared differently against teams level with each other on league record/);
  });

  it('a team beaten by both of an unsettled pair is certain to be below them, so the walk reads it', () => {
    // Pioneer and Westmont split and each beat Willow Glen. Christopher and Leigh are level against the pair, and only
    // Christopher beat Willow Glen.
    const rows = table([
      win(CH, LE), win(LE, CH),
      win(CH, PI), win(LE, PI), win(CH, WE), win(LE, WE), win(CH, WG), win(WG, LE),
      win(PI, WE), win(WE, PI), win(PI, WG), win(WE, WG),
      win(ST, CH), win(LE, ST), win(WG, ST),
    ], 'mt-hamilton');
    for (const slug of [PI, WE, WG]) expect(row(rows, slug).computed.winPct, slug).toBe(0.4);
    expect([CH, LE, PI, WE, WG].map((slug) => row(rows, slug).computed.place)).toEqual([1, 2, 3, 3, 5]);
    expect(row(rows, CH).tiebreak.resolvedBy).toBe('record-vs-placed');
  });
});

/** The CCS basketball calendar's ten events (cifccs.org/calendar/Basketball?print=ical, read 2026-11-10). */
const BASKETBALL_FEED: ReadonlyArray<[string, string]> = [
  ['2027-02-17', '(Basketball) CCS Seeding Meeting at CCS Office'],
  ['2027-02-19', '(Basketball) CCS D1-D5 1st Round & Open Game #1 at Home Sites'],
  ['2027-02-20', '(Basketball) CCS D1-D5 2nd Round at Home Sites'],
  ['2027-02-22', '(Basketball) CCS Open Game #2 at Neutral Sites'],
  ['2027-02-23', '(Basketball) CCS D1-D5 Quarterfinals at Home Sites'],
  ['2027-02-24', '(Basketball) CCS Open Game #3 at Home Sites'],
  ['2027-02-25', '(Basketball) CCS D1-D5 Semifinals at Home Sites'],
  ['2027-02-26', '(Basketball) CCS Open Finals at Neutral Sites'],
  ['2027-02-27', '(Basketball) CCS D1-D5 Finals at Neutral Sites'],
  ['2027-03-11', '(Basketball) Evaluation Meeting at TBD'],
];

describe('basketball: the CCS bracket opens with a first round', () => {
  it('the first CCS day is the first round, and the last the Division 1-5 finals', () => {
    const { requireCcs, ccsFirstDay, ccsLastDay } = m.sections;
    expect(requireCcs().keyDates.firstRound).toBe('2027-02-19');
    expect(requireCcs().keyDates.secondRound).toBe('2027-02-20');
    expect(ccsFirstDay(requireCcs().keyDates)).toBe('2027-02-19');
    expect(ccsLastDay(requireCcs().keyDates)).toBe('2027-02-27');
    // A sport with no first round opens at the quarterfinals.
    expect(ccsFirstDay({ quarterfinals: '2026-11-07' })).toBe('2026-11-07');
  });

  it('the calendar feed’s summaries are read as their rounds, and confirm every date and site config publishes', () => {
    const { classifyCcsSummary, cleanCcsSummary, confirmKeyDates } = m.ccs;
    expect(BASKETBALL_FEED.map(([, s]) => classifyCcsSummary(s))).toEqual([
      'seeding', 'first-round', 'second-round', 'other', 'quarterfinals', 'other', 'semifinals', 'finals', 'finals', 'evaluation',
    ]);
    expect(cleanCcsSummary('(Basketball) CCS D1-D5 2nd Round at Home Sites')).toBe('CCS D1-D5 2nd Round at Home Sites');
    expect(cleanCcsSummary('Basketball: (Basketball) CCS Seeding Meeting at CCS Office, 12:00 noon')).toBe('CCS Seeding Meeting at CCS Office, 12:00 noon');
    const events = BASKETBALL_FEED.map(([date, summary]) => ({
      date, summary: cleanCcsSummary(summary), kind: classifyCcsSummary(summary), uid: null, detail: null,
    }));
    const check = confirmKeyDates(events);
    expect(check.differences).toEqual([]);
    expect(check.confirmed).toBe(true);
    // A first round the feed moves is reported, never adopted.
    const moved = events.map((e) => (e.kind === 'first-round' ? { ...e, date: '2027-02-18' } : e));
    expect(confirmKeyDates(moved).differences).toEqual(['first round: we publish 2027-02-19, CCS calendar says 2027-02-18']);
  });

  it('a CCS pair dated in the first round is inside the CCS window', () => {
    const g = m.builder.game({ home: 'gunn', away: 'los-altos', hs: 60, as: 50, date: '2027-02-19', league: false, official: null });
    expect(g.postseason).toMatchObject({ kind: 'ccs', via: 'ccs-window' });
    const before = m.builder.game({ home: 'gunn', away: 'los-altos', hs: 60, as: 50, date: '2026-12-05', league: false, official: null });
    expect(before.postseason).toBeNull();
  });
});
