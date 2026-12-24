/**
 * src/domain/postseason/sds-bracket.ts — the San Diego Section's brackets from its published sheet, joined to MaxPreps'
 * results (plan final-07, 2026-10-29). Run against last season: the 2025 brackets in this season's file
 * shape and the 26 San Diego playoff rows MaxPreps posted (tests/fixtures/sds/brackets-2025.ts). Every joined
 * card's winner must be the one the Section's sheet records (data/field-hockey/history-brackets-2025-26.json).
 *
 * src/domain/postseason/sds-final-links.ts — a final's stream and tickets from the bracket file onto its game where the
 * game has none, on the same 2025 file with links added.
 */

import { describe, expect, it } from 'vitest';

import { getHistoryBrackets } from '../../../src/store/history/history';
import {
  buildSdsBrackets,
  type LiveBracketCard,
  type LiveBracketDivision,
  type LiveBracketSlot,
} from '../../../src/domain/postseason/sds-bracket';
import { winnerOf } from '../../../src/domain/postseason/game-winner';
import { SDS_BRACKETS_FILE } from '../../../src/store/postseason/sds-brackets-file';
import { withSdsFinalLinks } from '../../../src/domain/postseason/sds-final-links';
import type { Game } from '../../../src/model/game';
import { SEED_CLAIM } from '../../../scripts/checks/lib/copy/league-claims';
import { sdsGames2025, sdsPlayIn2025, seedsFromHistory } from '../../fixtures/sds/brackets-2025';
import { game } from '../../support/game-builder';
import { stubFinal2026Snapshot } from '../../support/helpers';

// The one test that reads the site's games (the last one) reads the finished 2026 season, not the committed snapshot.
stubFinal2026Snapshot();

const file = seedsFromHistory('sds');
const games = sdsGames2025();
const built = buildSdsBrackets(file, games);

const cards = (divs: LiveBracketDivision[]) => divs.flatMap((d) => d.rounds.flatMap((r) => r.cards));
const slugOf = (s: LiveBracketSlot) => ('slug' in s ? s.slug : null);
const division = (divs: LiveBracketDivision[], id: string) => divs.find((d) => d.id === id)!;
const pairKey = (a: string, b: string) => [a, b].sort().join(' v ');

/** The Section's 2025 winner of each pairing, from the history file. */
const historyWinner = new Map<string, string>(
  getHistoryBrackets()
    .find((b) => b.id === 'sds')!
    .bracket.divisions.flatMap((d) => d.rounds.flatMap((r) => r.games))
    .map((g) => [pairKey(g.top.slug, g.bottom.slug), g[g.winner].slug]),
);
const cardPair = (c: LiveBracketCard) => {
  const a = slugOf(c.top);
  const b = slugOf(c.bottom);
  return a && b ? pairKey(a, b) : null;
};
const cardWinner = (c: LiveBracketCard) => (c.winner ? slugOf(c[c.winner]) : null);
/** Every string a card carries that a page could print. */
const cardTexts = (divs: LiveBracketDivision[]) =>
  [
    ...divs.flatMap((d) => [d.label, ...d.rounds.map((r) => r.name)]),
    ...cards(divs).flatMap((c) => [c.top, c.bottom].flatMap((s) => ('text' in s ? [s.text] : []))),
  ];

const sds = (spec: Parameters<typeof game>[0]) =>
  game({
    league: false,
    contestTypes: { home: 4, away: 4 },
    official: null,
    postseason: { kind: 'section-playoffs', leagueId: null, via: 'section-postseason-window' },
    ...spec,
  });

describe('winnerOf', () => {
  it('reads the higher score, else the side marked W on a level score, else nothing', () => {
    expect(winnerOf(sds({ home: 'fallbrook', away: 'valley-center', hs: 5, as: 2, date: '2025-11-04' }))).toBe('fallbrook');
    expect(winnerOf(sds({ home: 'poway', away: 'university-city', hs: 0, as: 1, date: '2025-11-04' }))).toBe('university-city');
    const so = sds({ home: 'la-costa-canyon', away: 'mt-carmel', hs: 2, as: 2, date: '2025-11-15', results: { home: 'L', away: 'W' } });
    expect(so.decider).toBe('SO');
    expect(winnerOf(so)).toBe('mt-carmel');
    expect(winnerOf(sds({ home: 'la-costa-canyon', away: 'mt-carmel', hs: 2, as: 2, date: '2025-11-15' }))).toBeNull();
    expect(winnerOf(sds({ home: 'la-costa-canyon', away: 'mt-carmel', date: '2025-11-15' }))).toBeNull();
  });
});

describe('the 2025 brackets joined to the 26 MaxPreps rows', () => {
  it('has the 26 San Diego playoff rows', () => {
    expect(games).toHaveLength(26);
    expect(games.every((g) => g.postseason?.kind === 'section-playoffs')).toBe(true);
  });

  it('draws the template: 7, 11 and 12 cards, Division II with its play-in round first', () => {
    expect(built.map((d) => [d.id, d.rounds.map((r) => r.cards.length)])).toEqual([
      ['open', [4, 2, 1]],
      ['division-1', [4, 4, 2, 1]],
      ['division-2', [1, 4, 4, 2, 1]],
    ]);
    expect(division(built, 'division-2').rounds[0]).toMatchObject({ name: 'Play-in', date: '2025-11-03', playIn: true });
  });

  it('joins every card MaxPreps has a row for, 26 of 30, each with the Section’s winner', () => {
    const joined = cards(built).filter((c) => c.game !== null);
    expect(joined).toHaveLength(26);
    expect(new Set(joined.map((c) => c.game!.contestId))).toEqual(new Set(games.map((g) => g.contestId)));
    for (const c of joined) {
      const pair = cardPair(c)!;
      expect(pairKey(c.game!.home.slug!, c.game!.away.slug!)).toBe(pair);
      expect(cardWinner(c), pair).toBe(historyWinner.get(pair));
    }
  });

  it('leaves the four cards with no row unscored, naming who came through only where a later game shows it', () => {
    const open = cards(built).filter((c) => c.game === null);
    expect(open.map((c) => c.id)).toEqual(['division-2-0-0', 'division-2-1-0', 'division-2-1-2', 'division-2-2-2']);
    const [playIn, bvWestview, rbvPlayIn, olympianRbv] = open;
    // No later game says who won the play-in: both teams stand, nobody is marked through.
    expect([slugOf(playIn.top), slugOf(playIn.bottom), playIn.winner]).toEqual(['helix', 'granite-hills', null]);
    // Del Norte v Bonita Vista (Nov 8) shows Bonita Vista came through; Eastlake v Rancho Buena Vista (Nov 12)
    // shows Rancho Buena Vista came through both of its earlier cards.
    expect(cardWinner(bvWestview)).toBe('bonita-vista');
    expect(cardWinner(rbvPlayIn)).toBe('rancho-buena-vista');
    // A place the play-in fills names its two schools (2026-11-03), not "Winner of the play-in".
    expect(rbvPlayIn.bottom).toEqual({ tbd: true, text: 'Helix or Granite Hills' });
    expect(cardWinner(olympianRbv)).toBe('rancho-buena-vista');
    for (const c of [bvWestview, olympianRbv]) expect(cardWinner(c)).toBe(historyWinner.get(cardPair(c)!));
  });

  it('gives Division I places 1-4 no first-round card and puts them in the quarterfinals', () => {
    const d1 = division(built, 'division-1');
    const firstRound = d1.rounds[0].cards.flatMap((c) => [c.top, c.bottom]).map((s) => ('seed' in s ? s.seed : null));
    expect(firstRound).toEqual([8, 9, 5, 12, 6, 11, 7, 10]);
    expect(d1.rounds[1].cards.map((c) => ('seed' in c.top ? c.top.seed : null))).toEqual([1, 4, 3, 2]);
    expect(d1.rounds[1].cards.map((c) => slugOf(c.top))).toEqual(['mt-carmel', 'cathedral-catholic', 'san-dieguito-academy', 'rancho-bernardo']);
    // The first-round winners filled the other places: 9 University City, 5 Fallbrook, 6 La Costa Canyon, 7 Clairemont.
    expect(d1.rounds[1].cards.map((c) => c.bottom)).toEqual([
      { seed: 9, slug: 'university-city' },
      { seed: 5, slug: 'fallbrook' },
      { seed: 6, slug: 'la-costa-canyon' },
      { seed: 7, slug: 'clairemont' },
    ]);
  });

  it('joins a game the Section moved a day early (Clairemont v Rancho Bernardo, Thu Nov 6)', () => {
    const c = division(built, 'division-1').rounds[1].cards[3];
    expect(c.game?.contestId).toBe('babdc9ec-2d98-4da4-b878-eec96cc94e6b');
    expect(c.dateKey).toBe('2025-11-06');
  });

  it('carries the file’s final site and the shootout winner of a level final', () => {
    const final = division(built, 'division-1').rounds[3].cards[0];
    expect(final.site).toBe('La Jolla HS');
    expect(final.game?.decider).toBe('SO');
    expect(cardWinner(final)).toBe('mt-carmel');
  });

  it('puts the Division II play-in winner in the 11th place once the play-in is posted', () => {
    const withPlayIn = buildSdsBrackets(file, [...games, sdsPlayIn2025()]);
    const d2 = division(withPlayIn, 'division-2');
    expect(d2.rounds[0].cards[0].winner).toBe('top');
    expect(d2.rounds[1].cards[2].top).toEqual({ seed: 6, slug: 'rancho-buena-vista' });
    expect(d2.rounds[1].cards[2].bottom).toEqual({ seed: 11, slug: 'helix' });
    expect(cards(withPlayIn).filter((c) => c.game !== null)).toHaveLength(27);
  });
});

describe('before any game is posted', () => {
  const empty = buildSdsBrackets(file, []);

  it('draws every first card as a pairing and every later place as the card that fills it', () => {
    expect(cards(empty).every((c) => c.game === null && c.winner === null)).toBe(true);
    const open = division(empty, 'open');
    expect(open.rounds[0].cards.map((c) => [slugOf(c.top), slugOf(c.bottom)].every(Boolean))).toEqual([true, true, true, true]);
    expect(open.rounds[1].cards.map((c) => [c.top, c.bottom])).toEqual([
      // A place whose card's two schools are known names them (2026-11-03); one two results away keeps its places.
      [{ tbd: true, text: 'Torrey Pines or Canyon Crest' }, { tbd: true, text: 'Canyon Hills or La Jolla' }],
      [{ tbd: true, text: 'Scripps Ranch or San Marcos' }, { tbd: true, text: "Bishop's or Mission Bay" }],
    ]);
    expect([open.rounds[2].cards[0].top, open.rounds[2].cards[0].bottom]).toEqual([
      { tbd: true, text: 'Winner of 1/8 v 4/5' },
      { tbd: true, text: 'Winner of 3/6 v 2/7' },
    ]);

    const d2 = division(empty, 'division-2');
    expect(d2.rounds[1].cards[2].bottom).toEqual({ tbd: true, text: 'Helix or Granite Hills' });
    // The 6 v 11 card waits on the play-in, so its winner's place keeps its numbers.
    expect(d2.rounds[2].cards.map((c) => c.bottom)).toEqual([
      { tbd: true, text: 'Bonita Vista or Westview' },
      { tbd: true, text: 'Mira Mesa or Mission Hills' },
      { tbd: true, text: 'Winner of 6 v 11' },
      { tbd: true, text: 'Point Loma or Otay Ranch' },
    ]);
    expect([d2.rounds[3].cards[0].top, d2.rounds[3].cards[0].bottom]).toEqual([
      { tbd: true, text: 'Winner of 1 v 8/9' },
      { tbd: true, text: 'Winner of 4 v 5/12' },
    ]);
    expect([d2.rounds[4].cards[0].top, d2.rounds[4].cards[0].bottom]).toEqual([
      { tbd: true, text: 'Winner of the top half' },
      { tbd: true, text: 'Winner of the bottom half' },
    ]);
  });

  it('dates each card from the file, with the finals’ site', () => {
    const d1 = division(empty, 'division-1');
    expect(d1.rounds.map((r) => r.cards[0].dateKey)).toEqual(['2025-11-04', '2025-11-07', '2025-11-11', '2025-11-15']);
    expect(d1.rounds[3].cards[0]).toMatchObject({ site: 'La Jolla HS', time: null });
  });

  it('writes no seed word and no "eliminat" anywhere', () => {
    for (const divs of [empty, built]) {
      for (const text of cardTexts(divs)) {
        expect(text).not.toMatch(SEED_CLAIM);
        expect(text).not.toMatch(/\bseed|eliminat/i);
      }
    }
  });
});

describe('what never joins', () => {
  it('a date-TBA row, an untagged row, or a row outside its round’s window', () => {
    const base = { home: 'fallbrook', away: 'valley-center', hs: 5, as: 2 };
    const tba = { ...sds({ ...base, date: '2025-11-04' }), isDateTba: true };
    const untagged = sds({ ...base, date: '2025-11-04', postseason: null });
    const early = sds({ ...base, date: '2025-11-02' });
    const late = sds({ ...base, date: '2025-11-07' });
    for (const g of [tba, untagged, early, late]) {
      const card = division(buildSdsBrackets(file, [g]), 'division-1').rounds[0].cards[1];
      expect(card.game).toBeNull();
    }
    const dayEarly = sds({ ...base, date: '2025-11-03' });
    expect(division(buildSdsBrackets(file, [dayEarly]), 'division-1').rounds[0].cards[1].game).not.toBeNull();
  });

  it('a scheduled game joins with no winner, and its time comes from MaxPreps', () => {
    const g = sds({ home: 'fallbrook', away: 'valley-center', date: '2025-11-04' });
    const card = division(buildSdsBrackets(file, [g]), 'division-1').rounds[0].cards[1];
    expect(card.game?.contestId).toBe(g.contestId);
    expect(card.winner).toBeNull();
    expect(card.time).toBe('16:00');
    // Its winner's place in the next round is still open.
    expect(division(buildSdsBrackets(file, [g]), 'division-1').rounds[1].cards[1].bottom).toEqual({ tbd: true, text: 'Fallbrook or Valley Center' });
  });
});

describe('withSdsFinalLinks: a final’s stream and tickets from the bracket file', () => {
  /** The 2025 file with a stream and a ticket page on each division's Final, as the owner copies them in. */
  const linked = structuredClone(file);
  for (const d of linked.divisions) {
    const r = d.rounds.at(-1)!;
    r.stream = `https://www.nfhsnetwork.com/events/cifsds/gam${d.id.length}a`;
    r.tickets = `https://gofan.co/event/${d.id.length}?schoolId=CIFSD`;
  }
  const d1 = linked.divisions.find((d) => d.id === 'division-1')!;
  const final = d1.rounds.at(-1)!;
  const side = (slug: string) => ({ teamId: slug, slug, name: slug, score: null, result: null });
  const outsider = linked.divisions.find((d) => d.id !== 'division-1')!.seeds[0].slug;

  /** A game of two Division I teams on the Final's date, as the Section's sheet lists it (no MaxPreps contest, no links). */
  function finalGame(over: Partial<Game> = {}): Game {
    return {
      contestId: 'cifsds:a-at-b',
      dateKey: final.date,
      isDateTba: false,
      status: 'scheduled',
      home: side(d1.seeds[0].slug),
      away: side(d1.seeds[1].slug),
      urls: { maxpreps: null, nfhsStream: null, goFan: null },
      ...over,
    } as Game;
  }

  it('fills the final’s stream and tickets where the game has none', () => {
    const [g] = withSdsFinalLinks([finalGame()], linked);
    expect(g.urls.nfhsStream).toBe(final.stream);
    expect(g.urls.goFan).toBe(final.tickets);
    expect(g.urls.maxpreps).toBeNull();
  });

  it('keeps a link the game already has (MaxPreps first)', () => {
    const own = 'https://www.nfhsnetwork.com/events/cifsds/gam0000000000?maxpreps=maxpreps';
    const [g] = withSdsFinalLinks([finalGame({ urls: { maxpreps: null, nfhsStream: own, goFan: null } })], linked);
    expect(g.urls.nfhsStream).toBe(own);
    expect(g.urls.goFan).toBe(final.tickets);
  });

  it('leaves every other game as it is', () => {
    const others = [
      finalGame({ dateKey: d1.rounds.at(-2)!.date }), // the same pair on another day
      finalGame({ away: side(outsider) as Game['away'] }), // a team of another division
      finalGame({ status: 'postponed' }),
    ];
    const out = withSdsFinalLinks(others, linked);
    out.forEach((g, i) => expect(g).toBe(others[i]));
  });

  it('a file with no links changes nothing', () => {
    const g = finalGame();
    expect(withSdsFinalLinks([g], file)[0]).toBe(g);
  });

  it('the site’s games carry the links on each final of the finished 2026 season', async () => {
    // src/store/season/ applies the committed bracket file to the snapshot it serves (here the frozen 2026 one). A season
    // whose bracket file no longer matches that snapshot lists no final, and this holds nothing.
    const { getGames } = await import('../../../src/store/season/games');
    for (const d of SDS_BRACKETS_FILE.divisions) {
      const r = d.rounds.at(-1)!;
      if (r.stream === undefined || r.tickets === undefined) continue;
      const teams = new Set<string>(d.seeds.map((s) => s.slug));
      const listed = getGames({ date: r.date }).filter((g) => teams.has(g.home.slug ?? '') && teams.has(g.away.slug ?? ''));
      for (const g of listed) {
        expect(g.urls.nfhsStream, g.contestId).toBeTruthy();
        expect(g.urls.goFan, g.contestId).toBeTruthy();
      }
    }
  });
});
