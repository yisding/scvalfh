/**
 * The volleyball club rating's data (docs/design/volleyball-rating.md): the captured results are readable and name each event once,
 * the hand-made ties of codes and clubs point at something, and the rating files are what `pnpm build-volleyball-rating` makes of
 * today's results. How well it predicts is tests/ingest/volleyball-rating/volleyball-rating-forecast.test.ts.
 */

import { readdirSync, readFileSync, writeFileSync } from 'node:fs';
import path from 'node:path';

import { describe, expect, it, vi } from 'vitest';

import { main } from '../../scripts/by-hand/build-volleyball-rating';
import { buildVolleyballRating, DEFAULT_BUILD } from '../../src/ingest/volleyball-rating/build';
import { CLUB_SLUGS, SAME_CLUB } from '../../src/ingest/volleyball-rating/home-clubs';
import { rateableMatches, readResultFiles } from '../../src/ingest/volleyball-rating/matches';
import { VolleyballRatingSchema, type VolleyballRating } from '../../src/ingest/volleyball-rating/rating-schema';
import { REPO } from '../support/helpers';

vi.mock('node:fs', async (original) => ({ ...(await original<typeof import('node:fs')>()), writeFileSync: vi.fn() }));

const files = readResultFiles(REPO);
const results = rateableMatches(files);
const ratingFile = (season: string): VolleyballRating =>
  VolleyballRatingSchema.parse(JSON.parse(readFileSync(path.join(REPO, 'data/volleyball/club-rating', `${season}.json`), 'utf8')));

describe('the captured results', () => {
  it('are one file an event, named for it', () => {
    const names = readdirSync(path.join(REPO, 'data/volleyball/ranking-results')).map((f) => f.replace(/\.json$/, ''));
    expect(files.map((f) => f.id).sort()).toEqual(names.sort());
    expect(new Set(files.map((f) => f.url)).size).toBe(files.length);
  });

  it('hold matches of every season from 2022-23, all of them with a team that is not its own opponent', () => {
    expect(new Set(files.map((f) => f.season))).toEqual(new Set(['2022-23', '2023-24', '2024-25', '2025-26', '2026-27']));
    for (const f of files) {
      expect(f.matches.length, f.id).toBeGreaterThan(0);
      expect(f.matches.filter(([, , a, b]) => a === b), f.id).toEqual([]);
    }
  });

  it('name no person: a team is its code, its printed name and its club', () => {
    for (const f of files) expect(Object.keys(f).sort(), f.id).toEqual(['capturedOn', 'divisions', 'id', 'matches', 'name', 'season', 'source', 'teams', 'url', ...(f.partial === undefined ? [] : ['partial'])].sort());
  });
});

describe('the ties made by hand', () => {
  it('tie a code to a club that is not itself another code of a club', () => {
    for (const [code, club] of Object.entries(SAME_CLUB)) {
      expect(club, code).not.toBe(code);
      expect(SAME_CLUB[club], code).toBeUndefined();
    }
  });

  it('tie a club to one record of ours, which exists', () => {
    const { clubs } = JSON.parse(readFileSync(path.join(REPO, 'data/volleyball/clubs.json'), 'utf8')) as { clubs: { slug: string }[] };
    const ours = new Set(clubs.map((c) => c.slug));
    const seen = new Set([...results.teams.values()].map((t) => t.club));
    expect(new Set(Object.values(CLUB_SLUGS)).size).toBe(Object.keys(CLUB_SLUGS).length);
    for (const [club, slug] of Object.entries(CLUB_SLUGS)) {
      expect(ours.has(slug), slug).toBe(true);
      expect(seen.has(club), club).toBe(true);
    }
  });
});

describe('the rating files', () => {
  it('are what the script makes of today’s results, this season’s', () => {
    expect(buildVolleyballRating(results, { season: '2026-27', ...DEFAULT_BUILD })).toEqual(ratingFile('2026-27'));
  }, 60_000);

  it('are what the script makes of today’s results, last season’s (its rank draws left out, which this season’s test repeats)', () => {
    const withoutDraws = ({ method, ages, ...rest }: VolleyballRating) => ({
      ...rest,
      method: { ...method, draws: 0 },
      ages: Object.fromEntries(Object.entries(ages).map(([age, a]) => [age, { ...a, clubs: a.clubs.map((c) => ({ ...c, range: null, pTop: null })) }])),
    });
    expect(withoutDraws(buildVolleyballRating(results, { season: '2025-26', ...DEFAULT_BUILD, draws: 1 }))).toEqual(withoutDraws(ratingFile('2025-26')));
  }, 60_000);

  it('are not written from a quick look’s few draws', () => {
    vi.spyOn(console, 'log').mockImplementation(() => {});
    expect(main(['--season', '2022-23', '--draws', '1'])).toBe(0);
    expect(writeFileSync).not.toHaveBeenCalled();
  }, 60_000);

  it('rank only clubs with a team seen enough, by that team, and put each inside its own range', () => {
    for (const season of ['2025-26', '2026-27']) {
      const { ages, method } = ratingFile(season);
      for (const [age, { clubs }] of Object.entries(ages)) {
        expect(clubs.map((c) => c.rank), age).toEqual(clubs.map((_, i) => i + 1));
        for (const c of clubs) {
          const best = c.teams.filter((t) => t.matches >= method.minMatches).sort((a, b) => b.rating - a.rating)[0]!;
          expect(c.rating, `${season} ${age} ${c.name}`).toBe(best.rating);
          expect(c.range[0], `${season} ${age} ${c.name}`).toBeLessThanOrEqual(c.range[1]);
        }
      }
    }
  });
});
