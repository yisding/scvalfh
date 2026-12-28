/**
 * The JV game pages (app/jv/game/[id], src/site/features/levels/jv-game-view.ts and level-game-view.ts) over the
 * bundled JV file, and the varsity twin rule both game pages link each other by (src/domain/levels/jv-standings.ts
 * jvVarsityTwins).
 */
import { describe, expect, it } from 'vitest';

import { buildJvGameView, jvGameStaticParams } from '../../../../src/site/features/levels/jv-game-view';
import { buildDayJvView, buildTeamJvView } from '../../../../src/site/features/levels/jv-view';
import { getGameDates } from '../../../../src/store/season/games';
import { getSnapshot } from '../../../../src/store/season/snapshot';
import { GAME_SLUG_RE, baseGameSlug } from '../../../../src/domain/games/game-slug';
import {
  getJvGameBySlug,
  getJvGameForVarsity,
  getJvGameSlug,
  getJvGames,
  getJvVarsityGame,
  jvGameHref,
} from '../../../../src/store/levels/jv';
import { mergeJvOfficial } from '../../../../src/domain/levels/jv-official';
import { jvVarsityTwins } from '../../../../src/domain/levels/jv-standings';
import { JV } from '../../../../src/site/features/levels/jv';
import { describeGame } from '../../../../src/site/shared/games/describe-game';
import { regionOf } from '../../../../src/catalog/leagues/leagues';
import { TEAMS, getTeamBySlug } from '../../../../src/catalog/teams/teams';
import { game as makeGame } from '../../../support/game-builder';

const games = getJvGames();
const varsityDates = new Set(getGameDates());

describe('JV game slugs', () => {
  it('gives every listed JV game one slug, a page param, unique, in the varsity slug form', () => {
    const params = jvGameStaticParams().map((p) => p.id);
    expect(params).toHaveLength(games.length);
    expect(new Set(params).size).toBe(params.length);
    for (const id of params) expect(id).toMatch(GAME_SLUG_RE);
  });

  it('names a game by its date and sides, `-2` only on a same-day pair', () => {
    for (const g of games) {
      const slug = getJvGameSlug(g.contestId)!;
      const base = baseGameSlug(g);
      expect(slug === base || /^-\d+$/.test(slug.slice(base.length))).toBe(true);
      expect(getJvGameBySlug(slug)?.contestId).toBe(g.contestId);
      expect(jvGameHref(g)).toBe(`/jv/game/${slug}`);
    }
  });
});

describe('the JV game page model', () => {
  it('builds for every slug, with its canonical URL and two sides', () => {
    for (const { id } of jvGameStaticParams()) {
      const model = buildJvGameView(id)!;
      expect(model).toBeDefined();
      expect(model.canonical).toBe(`/jv/game/${id}`);
      expect(model.param).toBe(id);
      expect(model.countsAs.label).not.toBe('');
    }
    expect(buildJvGameView('2026-01-01-nobody-at-nowhere')).toBeUndefined();
  });

  it('links the date to its region’s JV block on the score day only when the day has a varsity game', () => {
    let socal = 0;
    for (const { id } of jvGameStaticParams()) {
      const model = buildJvGameView(id)!;
      const slug = model.game.home.slug ?? model.game.away.slug;
      const region = slug ? regionOf(getTeamBySlug(slug)!.league) : null;
      if (varsityDates.has(model.game.dateKey) && region) {
        expect(model.dayHref).toBe(`/scores/${model.game.dateKey}#jv${region === 'socal' ? '-socal' : ''}`);
        if (region === 'socal') socal += 1;
      }
      else expect(model.dayHref).toMatch(new RegExp(`^/jv(/[a-z-]+#d-${model.game.dateKey})?$`));
    }
    // The bundled field hockey file has SoCal JV games: the #jv-socal branch is exercised.
    if (!process.env.SCVAL_SPORT || process.env.SCVAL_SPORT === 'field-hockey') expect(socal).toBeGreaterThan(0);
  });

  it('counts a final in the records under the names, and a game still to play in neither', () => {
    const final = games.find((g) => g.status === 'final' && g.home.slug && g.away.slug && g.home.score! > g.away.score!);
    expect(final).toBeDefined();
    const model = buildJvGameView(getJvGameSlug(final!.contestId)!)!;
    expect(model.home.outcome).toBe('W');
    expect(model.away.outcome).toBe('L');
    expect(model.home.sub).toMatch(/^\d+-\d+(-\d+)? JV$/);
    expect(model.recordsCaption).toMatch(/after this game$/);
  });

  it('says once that only the league’s schedule has a game: in the page’s notes before its day, with the status after it', () => {
    const slot = {
      fixtureId: 'de-anza:2027-01-06:homestead@los-altos',
      division: 'de-anza', source: 'scval-pdf', homeSlug: 'los-altos', awaySlug: 'homestead', dateKey: '2027-01-06', time: '17:30',
    } as const;
    const listed = (today: string) => mergeJvOfficial({ games: [], slots: [slot], today, fetchedAt: `${today}T20:00:00.000Z` }).games[0];
    const ahead = listed('2027-01-05');
    expect([JV.gamePage.notes(ahead, null), describeGame(ahead).note]).toEqual([['Listed from the league’s own JV schedule; no source lists this game yet.'], null]);
    const past = listed('2027-01-07');
    expect([JV.gamePage.notes(past, null), describeGame(past).note]).toEqual([[], 'On the league’s schedule for this day; no source has listed the game or a score.']);
  });

  it('lists the two teams’ JV meetings as the series, this game among them', () => {
    for (const { id } of jvGameStaticParams().slice(0, 200)) {
      const model = buildJvGameView(id)!;
      expect(model.series.filter((m) => m.isThisGame).map((m) => m.game.contestId)).toEqual([model.game.contestId]);
      for (const m of model.series) expect(m.href).toBe(jvGameHref(m.game));
    }
  });

  it('every JV row on a team page and a day page links its page', () => {
    for (const team of TEAMS) for (const row of buildTeamJvView(team.slug)?.rows ?? []) expect(row.href).toBe(jvGameHref(row.game));
    for (const date of new Set(games.map((g) => g.dateKey))) {
      for (const row of buildDayJvView(date).rows) expect(row.href).toMatch(/^\/jv\/game\//);
    }
  });
});

describe('jvVarsityTwins', () => {
  it('pairs a JV game with the nearest varsity game of the two schools within three days', () => {
    const v = makeGame({ home: 'cupertino', away: 'los-gatos', date: '2026-09-15', hs: 1, as: 2 });
    const far = makeGame({ home: 'cupertino', away: 'los-gatos', date: '2026-10-15', hs: 0, as: 0 });
    const jv = makeGame({ home: 'los-gatos', away: 'cupertino', date: '2026-09-16', hs: 3, as: 0 });
    const { varsityOf, jvOf } = jvVarsityTwins([jv], [v, far]);
    expect(varsityOf.get(jv.contestId)?.contestId).toBe(v.contestId);
    expect(jvOf.get(v.contestId)).toBe(jv.contestId);
    expect(jvOf.has(far.contestId)).toBe(false);
  });

  it('decides nothing on two equally near varsity games, and links no JV game back to a varsity game two claim', () => {
    const a = makeGame({ home: 'cupertino', away: 'los-gatos', date: '2026-09-14' });
    const b = makeGame({ home: 'cupertino', away: 'los-gatos', date: '2026-09-16' });
    const between = makeGame({ home: 'cupertino', away: 'los-gatos', date: '2026-09-15' });
    expect(jvVarsityTwins([between], [a, b]).varsityOf.has(between.contestId)).toBe(false);

    const v = makeGame({ home: 'cupertino', away: 'los-gatos', date: '2026-09-15' });
    const jv1 = makeGame({ home: 'cupertino', away: 'los-gatos', date: '2026-09-15' });
    const jv2 = makeGame({ home: 'cupertino', away: 'los-gatos', date: '2026-09-15' });
    const twins = jvVarsityTwins([jv1, jv2], [v]);
    expect(twins.varsityOf.get(jv1.contestId)?.contestId).toBe(v.contestId);
    expect(twins.jvOf.has(v.contestId)).toBe(false);
  });

  it('agrees both ways over the bundled files: a varsity page’s JV game names that varsity game', () => {
    let linked = 0;
    for (const v of getSnapshot().games) {
      const jv = getJvGameForVarsity(v.contestId);
      if (!jv) continue;
      linked += 1;
      expect(getJvVarsityGame(jv.contestId)?.contestId).toBe(v.contestId);
    }
    expect(linked).toBeGreaterThan(0);
  });
});
