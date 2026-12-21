/**
 * The national club rating's data (DESIGN §52, §53, §56): the national club registry ties every team of every rated game, keeps
 * apart the clubs §51.2 found merged by name and joins the joint squads §51.3 decided; the rating files are what
 * `pnpm build-club-rating` makes of today's games; and every event is predicted from the games before it well enough
 * to publish (the forward-chain test, §53.1).
 */

import { readFileSync } from 'node:fs';
import path from 'node:path';

import { describe, expect, it } from 'vitest';

import { RatingFileSchema, type RatingFile } from '../lib/club-rating/schema';
import { buildRating, checkRating, DEFAULT_BUILD, poolChecks, seasonFits } from '../scripts/lib/club-rating/build';
import { RATED_EVENTS, RATING_AGES } from '../scripts/lib/club-rating/events';
import { readRatedGames } from '../scripts/lib/club-rating/games';
import { makeResolver, readIdentity } from '../scripts/lib/club-rating/identity';
import { DEFAULT_PARAMS, expectedBest } from '../scripts/lib/club-rating/model';
import { REPO } from './helpers';

const games = readRatedGames(REPO);
const identity = readIdentity(REPO);
const resolver = makeResolver(identity);
const fitOf = (season: string) => seasonFits(games, resolver, season).fits;
const ratingFile = (season: string): RatingFile =>
  RatingFileSchema.parse(JSON.parse(readFileSync(path.join(REPO, 'data/field-hockey/club-rating', `${season}.json`), 'utf8')));

describe('the rated games', () => {
  it('come from every listed event, scored, in the three age groups', () => {
    expect(new Set(games.map((g) => g.event))).toEqual(new Set(RATED_EVENTS.map((e) => e.id)));
    expect(games.length).toBe(10409);
    for (const g of games) {
      expect(g.score.every((s) => Number.isInteger(s) && s >= 0)).toBe(true);
      expect(RATING_AGES).toContain(g.age);
    }
  });
});

describe('the national club registry, as the rating reads it', () => {
  const names = [...new Set(games.flatMap((g) => g.teams))];

  it('ties every team of every rated game, or says in `teams` why it is left out', () => {
    expect(names.filter((n) => resolver.resolve(n).via === 'none')).toEqual([]);
    const left = identity.teams.filter((t) => t.club === null);
    for (const t of left) expect(t.note, t.name).toBeTruthy();
  });

  it('has no entry, and no club outside the tournament pages, that no rated team uses', () => {
    const used = new Set(names.flatMap((n) => {
      const r = resolver.resolve(n);
      return [r.matched, r.program];
    }));
    const atEvents = new Set(Object.values(identity.events).flatMap((e) => e.clubs));
    const unused = identity.clubs.filter((c) => !used.has(c.slug) && !c.joint && !atEvents.has(c.slug)).map((c) => c.slug);
    expect(unused).toEqual([]);
    const teamNames = new Set(names);
    expect(identity.teams.filter((t) => !teamNames.has(t.name)).map((t) => t.name)).toEqual([]);
  });

  it('keeps apart the clubs a name alone merges (§51.2)', () => {
    const of = (team: string) => resolver.resolve(team).club;
    expect(of('Aim Orange U16')).toBe('aim-fh');
    expect(of('AIM Athletes U19')).toBe('aim-athletes');
    expect(of('HTC')).toBe('htc-fhc');
    expect(of('HTC-CA U16')).toBe('htc-ca');
    expect(of('HTC California Burritos')).toBe('htc-ca');
    expect(of('Premier')).toBe('premier-fhc');
    expect(of('Pine Tree')).toBe('pine-tree-premier');
    expect(of('U16 BLUEGRASS PREMIERE')).toBe('bluegrass-premier');
    expect(of('Souderton Strikers')).toBe('souderton-strikers');
    expect(of('Strikers')).toBe('strikers-fh');
    expect(of('Strikers U16')).toBeNull();
    expect(of('Wolves')).toBe('washington-wolves');
    expect(of('NorCal Wolves U16')).toBe('norcal-impact');
    expect(of('Knights U16')).toBe('knights-fhc');
    expect(of('Mid-Jersey Knights U16')).toBe('mid-jersey-knights');
    // The 2025 Sunshine Showcase's "Knights FHC" is the New Jersey club's (knightsfhc.com), by a `teams` entry.
    expect(of('Knights FHC')).toBe('mid-jersey-knights');
    expect(of('Coastal')).toBe('coastal-fhc');
    expect(of('Coastal Clash U19')).toBe('coastal-clash');
    expect(of('Peak Colorado')).toBe('peak-colorado');
    expect(of('Next Level-PA U14')).toBe('next-level-pa');
    expect(of('Next Level U19 (PA)')).toBe('next-level-pa');
    expect(of('Next Level u16 Grey')).toBe('next-level-md');
    expect(of('U19 Saints Hockey Rocks')).toBe('saints-fhc');
    expect(of('AIM')).toBeNull();
    // SFH plays eastern events, beside SF Hawks' own teams at the 2026 U-14 NIT (§55.2).
    expect(of('SFH U14 Purple')).toBe('sun-field-hockey');
    expect(of('Sun Field Hockey Orange')).toBe('sun-field-hockey');
    expect(of('SF Hawks U14 COED')).toBe('sf-hawks');
  });

  it('ranks Rush Devils and Alpha/Empower as one line each, and Elevate/SURGE apart from both parents (§51.3)', () => {
    for (const t of ['Rush Devils', 'Rush Devils (Liberty)', 'RUSH', 'VCRD']) expect(resolver.resolve(t).club, t).toBe('rush-devils');
    for (const t of ['Alpha', 'Empower', 'Alpha/Empower Blue U16', 'Alpha-Empower Green', 'Alpha - Empower U14', 'Empower U14']) {
      expect(resolver.resolve(t).club, t).toBe('alpha-empower');
    }
    expect(resolver.resolve('Breakaway Recruit - Empower').club).toBeNull();
    expect(resolver.resolve('Elevate/SURGE U14').club).toBe('elevate-surge');
    expect(resolver.resolve('Elevate U14').club).toBe('elevate');
    expect(resolver.resolve('Electric Surge U14').club).toBe('electric-surge');
    const joint = identity.clubs.filter((c) => c.joint);
    expect(joint.map((c) => [c.slug, c.joint!.members, c.joint!.together])).toEqual([
      ['alpha-empower', ['alpha-hockey', 'empower-fha'], true],
      ['rush-devils', ['rush', 'vcrd'], true],
    ]);
  });

  it('gives a state or a country to every club in USA Field Hockey’s rankings', () => {
    for (const c of identity.clubs) {
      if ((c.usafh ?? []).length > 0) expect(c.state, c.slug).toMatch(/^([A-Z]{2}|Canada|England)$/);
    }
  });
});

describe('the model', () => {
  it('rates Rush Devils from its championship side and the two clubs’ Cal Cup teams', () => {
    const u19 = fitOf('2025-26').u19;
    const rush = u19.clubs.get('rush-devils')!;
    const sides = rush.sides.map((s) => JSON.stringify([s.event, s.teams])).sort();
    expect(sides).toEqual([
      JSON.stringify(['cal-cup-2026', ['RUSH']]),
      JSON.stringify(['cal-cup-2026', ['VCRD']]),
      JSON.stringify([null, ['Rush Devils']]),
    ]);
    const championship = games.filter((g) => g.age === 'u19' && g.role === 'championship' && g.teams.includes('Rush Devils'));
    expect(new Set(championship.map((g) => g.event))).toEqual(new Set(['rcc-region-11-2026', 'ncc-2026']));
    expect(u19.clubs.has('rush')).toBe(false);
    expect(u19.clubs.has('vcrd')).toBe(false);
  });

  it('keeps a weak showcase side apart from the club’s best: WC Eagles at Shooting Star 2026 (§51.4)', () => {
    const wc = fitOf('2026-27').u19.clubs.get('wc-eagles')!;
    expect(wc.sides.map((s) => s.teams)).toEqual([['WC Eagles U19 2'], ['WC Eagles U19 1']]);
    expect(wc.sides[0]!.strength - wc.sides[1]!.strength).toBeGreaterThan(3);
    // Before its championship side has played, the club rates what two teams' depth expects of its best (§60): above
    // its level, and no longer whichever side happened to do best.
    expect(wc.depth).toBe(2);
    expect(wc.rating).toBeCloseTo(wc.effect + DEFAULT_PARAMS.depthSpread * expectedBest(2), 10);
  });
});

describe('the forward-chain test (§53.1): each event predicted from the season’s games before it', () => {
  const results = ['2025-26', '2026-27'].flatMap((season) => checkRating(games, identity, season));
  const of = (season: string) => results.filter((r) => r.season === season);

  it('picks most championship winners, at every age, and their margins within 2.25 goals', () => {
    const championships = of('2025-26').filter((r) => r.role === 'championship');
    expect(championships.map((r) => r.age)).toEqual(['u14', 'u16', 'u19']);
    for (const r of championships) {
      expect(r.decisive, r.age).toBeGreaterThan(150);
      expect(r.hit, r.age).toBeGreaterThan(0.7);
    }
    const pooled = poolChecks(of('2025-26'), 'championship');
    expect(pooled.hit).toBeGreaterThan(0.75);
    expect(pooled.rmse).toBeLessThan(2.25);
  });

  it('predicts the championships better with a club’s depth than without it, in both seasons (§60)', () => {
    const champs = (season: string, depthSpread: number) =>
      poolChecks(checkRating(games, identity, season, { ...DEFAULT_PARAMS, depthSpread }), 'championship');
    for (const season of ['2024-25', '2025-26']) {
      const [w, wo] = [champs(season, DEFAULT_PARAMS.depthSpread), champs(season, 0)];
      expect(w.hit, season).toBeGreaterThan(wo.hit);
      expect(w.rmse, season).toBeLessThan(wo.rmse - 0.1);
    }
  });

  it('picks most showcase and indoor winners, from last season alone at this season’s first showcases', () => {
    expect(poolChecks(of('2025-26'), 'showcase').hit).toBeGreaterThan(0.57);
    expect(poolChecks(of('2026-27'), 'showcase').hit).toBeGreaterThan(0.64);
    expect(poolChecks(results, 'indoor').hit).toBeGreaterThan(0.63);
  });

  it('predicts indoor games better for knowing a named team from its earlier events (§61)', () => {
    const all = (lambdaTeam: number) =>
      ['2024-25', '2025-26', '2026-27'].flatMap((season) => checkRating(games, identity, season, { ...DEFAULT_PARAMS, lambdaTeam }));
    const [w, wo] = [all(DEFAULT_PARAMS.lambdaTeam), all(0)];
    expect(poolChecks(w, 'indoor').hit).toBeGreaterThan(poolChecks(wo, 'indoor').hit + 0.02);
    expect(poolChecks(w, 'indoor').rmse).toBeLessThan(poolChecks(wo, 'indoor').rmse - 0.05);
    expect(poolChecks(w, 'championship').rmse).toBeLessThan(poolChecks(wo, 'championship').rmse);
  });

  it('weighs the National Indoor Festivals so they cost the championships next to nothing (§55.3)', () => {
    const without = games.filter((g) => g.role !== 'festival');
    expect(without.length).toBeLessThan(games.length);
    const champs = (gs: typeof games, season: string) => poolChecks(checkRating(gs, identity, season), 'championship');
    for (const season of ['2024-25', '2025-26']) {
      const [w, wo] = [champs(games, season), champs(without, season)];
      expect(w.hit, season).toBeGreaterThan(wo.hit - 0.005);
      expect(w.rmse, season).toBeLessThan(wo.rmse + 0.01);
    }
  });

  it('never predicts a game from itself or a later one: an event’s first day bounds what is fit', () => {
    const nit = games.filter((g) => g.event === 'nit-u16-2026');
    const first = nit.reduce((m, g) => (g.date < m ? g.date : m), nit[0]!.date);
    const before = seasonFits(games, resolver, '2025-26', DEFAULT_BUILD.params, first).fits.u16;
    expect([...before.clubs.values()].some((c) => c.events.includes('nit-u16-2026'))).toBe(false);
    expect([...fitOf('2025-26').u16.clubs.values()].some((c) => c.events.includes('nit-u16-2026'))).toBe(true);
  });
});

describe('the rating files', () => {
  it('hold this season as the build makes it from today’s games', () => {
    const built = buildRating(games, identity, { ...DEFAULT_BUILD, season: '2026-27' });
    expect(ratingFile('2026-27')).toEqual(built);
  }, 60_000);

  for (const season of ['2025-26', '2026-27']) {
    it(`${season}: publishes ten clubs an age group, ranked 1 to 10, with ranges and no club-less team above them`, () => {
      const f = ratingFile(season);
      expect(f.topSize).toBe(10);
      for (const age of RATING_AGES) {
        const a = f.ages[age];
        expect(a.top.map((c) => c.rank)).toEqual([1, 2, 3, 4, 5, 6, 7, 8, 9, 10]);
        expect(a.unattachedAbove).toEqual([]);
        for (const c of [...a.top, ...a.contenders]) {
          expect(c.range[0]).toBeLessThanOrEqual(c.range[1]);
          expect(c.state === null || /^[A-Z]{2}$/.test(c.state), c.club).toBe(true);
        }
        for (const c of a.contenders) expect(c.range[0]).toBeLessThanOrEqual(10);
        const ratings = a.top.map((c) => c.rating);
        expect([...ratings].sort((x, y) => y - x)).toEqual(ratings);
      }
    });
  }

  it('2025-26: has its championships, starts from 2024-25, and WC Eagles first at every age; its point order is today’s fit', () => {
    const f = ratingFile('2025-26');
    expect(f.championships).toBe(true);
    expect(f.priorSeason).toBe('2024-25');
    for (const age of RATING_AGES) {
      expect(f.ages[age].top[0]!.club).toBe('wc-eagles');
      const fit = fitOf('2025-26')[age];
      for (const c of f.ages[age].top) expect(Math.round(fit.clubs.get(c.club)!.rating * 100) / 100, c.club).toBe(c.rating);
    }
  });

  it('2026-27: is provisional, with no championship yet, and starts from 2025-26', () => {
    const f = ratingFile('2026-27');
    expect(f.championships).toBe(false);
    expect(f.priorSeason).toBe('2025-26');
    expect(f.events.sort()).toEqual([
      'national-hockey-festival-2026',
      'nif-ocean-city-2026',
      'nitq-brighton-2027',
      'nitq-collegeville-2027',
      'nitq-ithaca-2027',
      'shootingstar-2026',
    ]);
  });
});
