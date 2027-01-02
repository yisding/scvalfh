/**
 * The college rankings' files against each other (DESIGN §83, DATA-SOURCES §1.22): the seasons of results, the schools'
 * names and places, and the ranking, which is what the build makes of them today.
 */

import { readFileSync, readdirSync, statSync } from 'node:fs';
import path from 'node:path';

import { describe, expect, it } from 'vitest';

import { project } from '../../src/domain/club-rating/us-projection';
import { CONFERENCES } from '../../src/ingest/college-rating/conferences';
import { buildCollegeRankings, rankable, rankingsText } from '../../src/ingest/college-rating/build';
import { COLLEGE_RANKINGS_FILE, COLLEGE_RESULTS_DIR, readCollegeCorrections, readCollegeResults, readCollegeSchools } from '../../src/ingest/college-rating/files';
import { isComplete } from '../../src/ingest/college-rating/results';
import { resultsText } from '../../src/ingest/college-rating/results-schema';
import { US_STATES } from '../../src/site/features/tournaments/rankings/us-states';
import { COLLEGE_RANKINGS_FILE as READ, readCollegeRankings } from '../../src/store/college/rankings';
import { REPO } from '../support/helpers';

const results = readCollegeResults(REPO);
/** Without one that has just begun: the page stays at the finished season. */
const seasons = rankable(results);
const { schools } = readCollegeSchools(REPO);
const rankings = readCollegeRankings(REPO);
const now = seasons.at(-1)!;
const read = (file: string) => readFileSync(path.join(REPO, file), 'utf8');

describe('the seasons of results', () => {
  it('are every fall since 2021, each file as it is written', () => {
    expect(results[0]!.season).toBe(2021);
    expect(readdirSync(path.join(REPO, COLLEGE_RESULTS_DIR)).sort()).toEqual(results.map((s) => `${s.season}.json`));
    for (const s of results) expect(read(`${COLLEGE_RESULTS_DIR}/${s.season}.json`) === resultsText(s), String(s.season)).toBe(true);
  });

  it('have their shootouts marked, each a win by one goal', () => {
    // A finished season has some: without one, the boards have changed how they say so (src/ingest/sources/ncaa.ts).
    for (const s of results.filter(isComplete)) expect(s.games.some((g) => g[6]), String(s.season)).toBe(true);
    for (const g of results.flatMap((s) => s.games)) if (g[6]) expect(Math.abs(g[3] - g[4]), g.join(' ')).toBe(1);
  });

  it('name a conference the page has a name for, this season', () => {
    for (const [slug, , , conference] of now.schools) expect(conference === null || conference in CONFERENCES, `${slug}: ${conference}`).toBe(true);
  });
});

describe('the games put right by hand', () => {
  it('are each in its season’s results as the correction has it', () => {
    const games = readCollegeCorrections(REPO);
    expect(games.length).toBeGreaterThan(0);
    for (const { date, home, away, score, shootout, source } of games) {
      const season = results.find((s) => s.season === Number(date.slice(0, 4)));
      // Once: not beside the board's own row.
      const there = season?.games.filter((g) => g[0] === date && g[1] === home && g[2] === away) ?? [];
      expect(there.map((g) => [[g[3], g[4]], g[6] === 1]), `${date} ${away} at ${home}, ${source}`).toEqual([[score, shootout === true]]);
    }
  });
});

describe('the schools', () => {
  it('are this season’s, each under its own name', () => {
    expect(schools.map((s) => s.slug).sort()).toEqual(now.schools.map(([slug]) => slug).sort());
    expect(new Set(schools.map((s) => s.name)).size).toBe(schools.length);
  });

  it('are in their state on the map, or within ten units of its box', () => {
    for (const { slug, state, lonlat } of schools) {
      const [x, y] = project(lonlat);
      const [left, top, right, bottom] = US_STATES[state]!.box;
      expect(x > left - 10 && x < right + 10 && y > top - 10 && y < bottom + 10, `${slug}, ${state}`).toBe(true);
    }
  });
});

describe('the ranking', () => {
  it('is what the build makes of those files', () => {
    expect(READ).toBe(COLLEGE_RANKINGS_FILE);
    expect(read(COLLEGE_RANKINGS_FILE) === rankingsText(buildCollegeRankings(seasons, schools)), 'run pnpm build-college-rating').toBe(true);
  }, 60_000);

  it('has every school of the season, and is small enough for a page that holds all of it', () => {
    expect(rankings.teams).toHaveLength(now.schools.length);
    expect(statSync(path.join(REPO, COLLEGE_RANKINGS_FILE)).size / rankings.teams.length).toBeLessThan(450);
  });
});
