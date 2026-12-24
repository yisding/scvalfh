/**
 * The games after the pools as results (src/site/features/tournaments/event/model/crossover-results.ts, DESIGN §74.4):
 * who won, by how much, and nobody where the shoot-out is not posted. A qualifier's games between pool winners; the
 * finals for 1st place an event of finals has, and no other; and a qualifier's crossovers in groups by what they decide
 * (model/placement-bracket.ts crossoverColumns), the winner marked qualified only where the game decided it.
 */
import { createElement } from 'react';
import { renderToStaticMarkup } from 'react-dom/server';
import { describe, expect, it } from 'vitest';

import PlacementBracket from '../../../../src/site/features/tournaments/event/PlacementBracket';
import { buildDivisionView } from '../../../../src/site/features/tournaments/event/division-view';
import { divisionRows } from '../../../../src/site/features/tournaments/event/event-hub-view';
import { buildEventModel, eventModel } from '../../../../src/site/features/tournaments/event/model/build-model';
import { firstPlaceFinals, poolWinnerGames } from '../../../../src/site/features/tournaments/event/model/crossover-results';
import { SHOOTOUT_WORDS } from '../../../../src/site/features/tournaments/event/model/sides';
import { bracketColumns, crossoverColumns } from '../../../../src/site/features/tournaments/event/model/placement-bracket';
import { qualifiedByDivision, readsTwelve } from '../../../../src/site/features/tournaments/event/qualify-view';
import { festivalInfo, getFestival, nitqSites } from '../../../../src/store/tournaments/live-event-files';
import type { FestivalFile, FestivalGame } from '../../../../src/domain/tournaments/event-file-schema';
import type { FestivalKey } from '../../../../src/domain/tournaments/event-keys';
import { stripTags } from '../../../support/html-text';

const KEY = 'nitq/brighton' as const;
const m = eventModel(KEY);
const U16 = m.divisionBySlug.get('u16')!.key;

function modelWith(edit: (file: FestivalFile) => void, key: FestivalKey = KEY) {
  const file = structuredClone(getFestival(key));
  edit(file);
  const { clubs, clubOfTeam } = eventModel(key);
  return buildEventModel(file, { clubs, clubOfTeam }, festivalInfo(key));
}
/** The pool places a game's sides draw on, the lower first: '1-1', '2-3'. */
const places = (g: FestivalGame) => g.sides.map((s) => s.source?.place ?? 0).sort((a, b) => a - b).join('-');
const names = (games: ReturnType<typeof poolWinnerGames>) => games.map((g) => `${g.sides[0].name} ${g.score ?? 'v'} ${g.sides[1].name}`);

describe('poolWinnerGames', () => {
  it('prints the winner first with its goals first', () => {
    expect(names(poolWinnerGames(m, U16))).toEqual(['Pinnacle Sky 5–3 Texas Pride Red', 'FHL Red 5–3 Texas Pride White', 'IFHCK Spirit 3–2 Windy City Frost']);
  });

  it('names no winner of a level one, whose shoot-out is not posted', () => {
    const level = modelWith((f) => {
      f.games.find((g) => g.divisionKey === U16 && g.number === 'B1')!.score = [2, 2];
    });
    const [game] = poolWinnerGames(level, U16);
    expect(game).toMatchObject({ score: '2–2', note: SHOOTOUT_WORDS });
    expect(game!.sides.map((s) => s.result)).toEqual([null, null]);
  });

  it('says when a game still to be played is on, in the feed’s order', () => {
    const before = modelWith((f) => {
      const g = f.games.find((x) => x.divisionKey === U16 && x.number === 'B1')!;
      g.status = 'scheduled';
      g.score = null;
    });
    const game = poolWinnerGames(before, U16).find((g) => g.sides[0].name === 'Texas Pride Red')!;
    expect(game).toMatchObject({ score: null, note: null });
    expect(game.when).toMatch(/ ET$/);
  });
});

describe('a division’s qualified teams', () => {
  it('are the pool winners’ games and the crossover winners, each team once', () => {
    for (const d of qualifiedByDivision(m)) {
      const met = d.winners.flatMap((g) => g.sides.map((s) => s.team!.id));
      expect([...met, ...d.others.map((t) => t.team.id)].sort()).toEqual(d.teams.map((t) => t.team.id).sort());
      expect(d.winners).toHaveLength(3);
      for (const t of d.others) expect(t.game!.sides[0].team!.id).toBe(t.team.id);
    }
  });
});

describe('crossoverColumns: a qualifier’s crossovers by what they decide', () => {
  const titles = (columns: ReturnType<typeof crossoverColumns>) => columns.map((c) => [c.title, c.decides, c.games.length]);

  it('the pool winners’ games, the games a team qualifies by, then the rest', () => {
    expect(titles(crossoverColumns(m, U16))).toEqual([
      ['1st v 1st · both already qualified', false, 3],
      ['2nd v 3rd · winner qualifies', true, 6],
      ['4th v 4th', false, 2],
    ]);
  });

  it('at every site: each crossover once, with its own pair of places alone, in TourneyMachine’s order', () => {
    for (const { key } of nitqSites()) {
      const site = eventModel(key);
      for (const d of site.file.divisions) {
        const games = new Map(site.file.games.filter((g) => g.divisionKey === d.key && g.kind === 'placement').map((g) => [g.key, g]));
        const known = readsTwelve(site, d.key);
        const columns = crossoverColumns(site, d.key, known);
        const printed = columns.flatMap((c) => c.games.map((g) => g.key));
        expect([...printed].sort((a, b) => a - b), `${key} ${d.slug}`).toEqual([...games.keys()].sort((a, b) => a - b));
        const drawn = bracketColumns(site, d.key).flatMap((c) => c.games.map((g) => g.key));
        const pairs = columns.map((c) => new Set(c.games.map((g) => places(games.get(g.key)!))));
        for (const [i, c] of columns.entries()) {
          expect(pairs[i]!.size, `${key} ${d.slug} ${c.title}`).toBe(1);
          expect(c.decides, `${key} ${d.slug} ${c.title}`).toBe(known && pairs[i]!.has('2-3'));
          expect(c.games.map((g) => g.key)).toEqual(drawn.filter((k) => c.games.some((g) => g.key === k)));
        }
        const all = pairs.flatMap((p) => [...p]);
        expect(new Set(all).size, `${key} ${d.slug}`).toBe(all.length);
        expect(all.indexOf('1-1'), `${key} ${d.slug}`).toBeLessThanOrEqual(0);
      }
    }
  });

  it('a pairing no rule names says who meets and claims nothing, and one with no pool place behind it is "Other crossovers"', () => {
    const odd = modelWith((f) => {
      const games = f.games.filter((g) => g.divisionKey === U16 && g.kind === 'placement');
      const [a, b] = games.filter((g) => places(g) === '1-1');
      a!.sides[1].source!.place = 2;
      b!.sides = b!.sides.map((s) => ({ ...s, source: null, labelOnly: true as const })) as typeof b.sides;
    });
    const columns = titles(crossoverColumns(odd, U16));
    expect(columns.slice(0, 2)).toEqual([['1st v 1st · both already qualified', false, 1], ['2nd v 3rd · winner qualifies', true, 6]]);
    expect(columns.slice(2)).toEqual(expect.arrayContaining([['1st v 2nd', false, 1], ['4th v 4th', false, 2], ['Other crossovers', false, 1]]));
  });

  it('groups a division’s page, which marks each side "Qualified" only in the games that decided it', () => {
    const view = buildDivisionView('u16', m)!;
    expect(view.bracket).toEqual(crossoverColumns(m, U16));
    expect(view.bracketPlayed).toBe(true);
    expect(view.through.size).toBe(12);
    const [firsts, decided, fourths] = view.bracket!.map((c) => stripTags(renderToStaticMarkup(createElement(PlacementBracket, { columns: [c], label: 'U16', through: view.through }))));
    const marks = (html: string | undefined) => html!.match(/· Qualified\b/g)?.length ?? 0;
    expect([marks(firsts), marks(decided), marks(fourths)]).toEqual([0, 6, 0]);
    // The festival's finals stay in columns by the pools they pair, as TourneyMachine draws them.
    const festival = eventModel('festival');
    expect(buildDivisionView('u19', festival)!.bracket).toEqual(bracketColumns(festival, festival.divisionBySlug.get('u19')!.key));
    expect(buildDivisionView('u19', festival)!.through.size).toBe(0);
  });

  it('before a crossover is played marks nobody, and the page leads with the pools', () => {
    const before = modelWith((f) => {
      for (const g of f.games) {
        g.status = 'scheduled';
        g.score = null;
        if (g.kind === 'placement') g.sides.forEach((s) => (s.teamId = null));
      }
    });
    const view = buildDivisionView('u16', before)!;
    expect(view.bracketPlayed).toBe(false);
    expect(view.bracket!.map((c) => c.title)).toEqual(crossoverColumns(m, U16).map((c) => c.title));
    expect(view.bracket!.flatMap((c) => c.games.flatMap((g) => g.sides.map((s) => s.state)))).toEqual(Array(22).fill('placeholder'));
  });
});

describe('firstPlaceFinals: an event’s finals for 1st place', () => {
  const festival = eventModel('festival');
  const key = (slug: string, of = festival) => of.divisionBySlug.get(slug)!.key;

  it('are between the winners of two pools, or the 1st and 2nd of one', () => {
    for (const d of festival.file.divisions) {
      const expected = festival.file.games.filter((g) => {
        const [a, b] = g.sides.map((s) => s.source);
        return g.divisionKey === d.key && !!a && !!b && (a.poolId === b.poolId ? places(g) === '1-2' : places(g) === '1-1');
      });
      const finals = firstPlaceFinals(festival, d.key);
      expect(finals.map((g) => g.key), d.slug).toEqual(expected.map((g) => g.key));
      for (const [i, g] of finals.entries()) expect(g.betweenPools, d.slug).toBe(places(expected[i]!) === '1-1');
    }
    expect(names(firstPlaceFinals(festival, key('u14-11v11')))).toEqual(['Texas Pride Red 3–0 Polar Bears U14', 'Texas Pride White 4–0 U14 Gateway Red Stripes']);
    expect(names(firstPlaceFinals(festival, key('u12')))).toEqual(['Dynasty Black 2–0 U12 Gateway Red Spirit']);
    // A division of pools alone has none.
    expect(firstPlaceFinals(festival, key('u16'))).toEqual([]);
  });

  it('exist only where an event plays finals: a qualifier’s 1st v 1st and a showcase’s placement games decide no such thing', () => {
    for (const site of [eventModel('winterescape'), ...nitqSites().map((s) => eventModel(s.key))]) {
      for (const d of site.file.divisions) expect(firstPlaceFinals(site, d.key), `${site.base} ${d.slug}`).toEqual([]);
    }
    expect(poolWinnerGames(m, U16).every((g) => g.betweenPools)).toBe(true);
  });

  it('are on the event’s own page once played, winner first; a level one names no winner', () => {
    const u19 = key('u19');
    const [first, second] = firstPlaceFinals(festival, u19).map((g) => g.key);
    const edited = modelWith((f) => {
      const game = (k: number) => f.games.find((g) => g.key === k)!;
      game(first!).score = [1, 1];
      Object.assign(game(second!), { status: 'scheduled', score: null });
    }, 'festival');
    const row = (model: typeof festival, slug: string) => divisionRows(model).find((d) => d.slug === slug)!;
    expect(row(edited, 'u19').finals).toHaveLength(1);
    expect(row(edited, 'u19').finals[0]).toMatchObject({ key: first, score: '1–1', note: SHOOTOUT_WORDS });
    expect(row(edited, 'u19').finals[0]!.sides.map((s) => s.result)).toEqual([null, null]);
    expect([row(edited, 'u19'), row(festival, 'u19'), row(festival, 'u12')].map((d) => d.finalsLabel)).toEqual(['1st-place final', '1st-place finals', 'Final, 1st v 2nd']);
    for (const d of divisionRows(festival)) for (const g of d.finals) expect(g.sides.map((s) => s.result), d.slug).toEqual(['won', 'lost']);
  });
});
