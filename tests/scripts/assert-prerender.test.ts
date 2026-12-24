/**
 * scripts/checks/assert-prerender.ts, the `next build` gate, over a synthetic `.next/server/app`, and the one-line preflight of
 * its vinext twin (scripts/checks/assert-vinext-prerender.ts).
 *
 * One tree is built for the whole file, holding exactly what the build prerenders: the fixed pages and each family's
 * params as scripts/checks/lib/prerender/ derives them (FIXED_PAGES, expectedFamilies) for the finished 2026
 * field hockey season (tests/fixtures/field-hockey-2026-final, which the script reads through SCVAL_SNAPSHOT too) and
 * the committed clubs, JV and festival files. Each case changes a few files in it, runs the script, and puts them back.
 *
 * `next start` caches the 404 of an unknown param's opengraph-image there (a 0-byte `.body` + a `.meta` with status
 * 404), so the assertion must still pass on a `.next` that has served the smoke script or a crawler.
 */

import { existsSync, mkdirSync, mkdtempSync, readFileSync, rmSync, writeFileSync } from 'node:fs';
import { tmpdir } from 'node:os';
import path from 'node:path';

import { afterAll, beforeAll, describe, expect, it } from 'vitest';

import type { ExpectedFamilies } from '../../scripts/checks/lib/prerender/expected-families';
import { FINAL_2026_SNAPSHOT, runScript, stubFinal2026Snapshot } from '../support/helpers';

const OK_META = JSON.stringify({ status: 200, headers: { 'content-type': 'image/png' } });
const NOT_FOUND_META = JSON.stringify({ headers: {}, status: 404 });
/** A team page carries both sections on every team, in every league. */
const TEAM_PAGE = '<main><section id="player-stats"></section><section id="roster"></section></main>';

// src/store/season/ (and so the expectations' loaders) reads the frozen season, as the script does below.
stubFinal2026Snapshot();

let root: string;
let app: string;
let expected: ExpectedFamilies;

beforeAll(async () => {
  const { getSnapshot } = await import('../../src/store/season/snapshot');
  const { FIXED_PAGES } = await import('../../scripts/checks/lib/prerender/fixed-pages');
  const { expectedFamilies } = await import('../../scripts/checks/lib/prerender/expected-families');
  expected = expectedFamilies(getSnapshot(), (msg) => {
    throw new Error(`tests/scripts/assert-prerender.test.ts: ${msg}`);
  });

  root = mkdtempSync(path.join(tmpdir(), 'scvalfh-prerender-'));
  app = path.join(root, '.next', 'server', 'app');
  for (const p of FIXED_PAGES) put(`${p}.html`);
  // The index pages' own cards.
  put('opengraph-image.body');
  put('standings/opengraph-image.body');
  /** The families of app/, and whether each page has an OG card of its own (the others take the root one). */
  const families: Array<[family: string, params: readonly string[], card: boolean]> = [
    ['standings', expected.leagueIds, true],
    ['schedule', expected.leagueIds, true],
    ['playoffs', expected.tournament, true],
    ['game', expected.gameParams, true],
    ['scores', expected.dates, true],
    ['teams', expected.slugs, true],
    ['jv', expected.leagueIds, false],
    ['jv/game', expected.jvGameParams, true],
    ['freshman', expected.freshmanLeagueIds, false],
    ['freshman/game', expected.freshmanGameParams, false],
    ['clubs', expected.clubSlugs, false],
    // National clubs (DESIGN §59).
    ['national-clubs', expected.nationalClubs, false],
  ];
  for (const [family, params, card] of families) {
    for (const p of params) {
      put(`${family}/${p}.html`, family === 'teams' ? TEAM_PAGE : '');
      if (card) {
        put(`${family}/${p}/opengraph-image.body`, 'png');
        put(`${family}/${p}/opengraph-image.meta`, OK_META);
      }
    }
  }
  // The tournaments' pages (DESIGN §57, §58: the archive's among them), nested under tournaments/<series>/<edition>/: each expected path as is.
  for (const p of [
    ...expected.tournamentSeries,
    ...expected.tournamentEditions,
    ...expected.tournamentPages,
    ...expected.tournamentClubs,
    ...expected.tournamentTeams,
  ]) {
    put(`${p}.html`);
  }
}, 120_000);

afterAll(() => {
  if (root) rmSync(root, { recursive: true, force: true });
});

function put(rel: string, body = ''): void {
  mkdirSync(path.dirname(path.join(app, rel)), { recursive: true });
  writeFileSync(path.join(app, rel), body);
}

/**
 * The script's verdict on the tree with `write` written into it (a new file, or a page's new body) and `remove`
 * taken out; the tree is as it was afterwards.
 */
function run(change: { write?: Record<string, string>; remove?: readonly string[] } = {}) {
  const before = new Map<string, string | null>();
  const made = new Set<string>();
  for (const rel of [...Object.keys(change.write ?? {}), ...(change.remove ?? [])]) {
    const file = path.join(app, rel);
    before.set(rel, existsSync(file) ? readFileSync(file, 'utf8') : null);
    // The topmost directory this file's write will make (standings/nope/), to take away again.
    let dir = path.dirname(file);
    let top: string | null = null;
    while (!existsSync(dir)) {
      top = dir;
      dir = path.dirname(dir);
    }
    if (top) made.add(top);
  }
  try {
    for (const [rel, body] of Object.entries(change.write ?? {})) put(rel, body);
    for (const rel of change.remove ?? []) rmSync(path.join(app, rel));
    return runScript('scripts/checks/assert-prerender.ts', [], { cwd: root, env: { ...process.env, SCVAL_SNAPSHOT: FINAL_2026_SNAPSHOT } });
  } finally {
    for (const [rel, body] of before) {
      if (body === null) rmSync(path.join(app, rel), { force: true });
      else put(rel, body);
    }
    for (const dir of made) rmSync(dir, { recursive: true, force: true });
  }
}

const notFound = (rel: string) => ({ [`${rel}.body`]: '', [`${rel}.meta`]: NOT_FOUND_META });

describe('assert:prerender on a .next that has served traffic', () => {
  describe('the build, with the opengraph-image 404s next start cached for unknown params', () => {
    let r: ReturnType<typeof run>;
    beforeAll(() => {
      r = run({
        write: {
          ...notFound('standings/nope/opengraph-image'),
          ...notFound('standings/__proto__/opengraph-image'),
          ...notFound('schedule/nope/opengraph-image'),
          ...notFound('playoffs/scval/opengraph-image'),
          ...notFound('scores/2026-01-01/opengraph-image'),
          ...notFound('teams/nope/opengraph-image'),
          // A raw contest id in a path is the ':' check's business, unless it is one of these cached 404s.
          ...notFound('game/sblive:1/opengraph-image'),
        },
      });
    });

    it('passes, ignoring them', () => {
      expect(r.output).toContain('ignoring 7 opengraph-image 404(s)');
      expect(r.output).toContain('assert-prerender: ok');
      expect(r.status).toBe(0);
    });

    it('counts each tournament family on its own: an edition’s schedule and clubs pages are among its pages, not its clubs', () => {
      const pages = expected.tournamentPages.length;
      expect(pages).toBeGreaterThan(0);
      const { tournamentSeries: series, tournamentEditions: editions, tournamentClubs: clubs, tournamentTeams: teams } = expected;
      expect(r.output).toContain(
        `tournaments ${series.length} series, ${editions.length} editions, ${pages} edition pages, ${clubs.length} clubs, ${teams.length} teams`,
      );
    });
  });

  describe('a build with pages and cards it should not have, and without some it should', () => {
    // One run: the script reports every problem it finds, each on its own FAIL line.
    let r: ReturnType<typeof run>;
    let club: string;
    let festivalTeam: string;
    let team: string;
    beforeAll(() => {
      club = expected.clubSlugs[0];
      festivalTeam = expected.tournamentTeams[0];
      team = expected.slugs.at(-1)!;
      r = run({
        write: {
          'clubs/nope.html': '',
          'tournaments/festival/2026/nope.html': '',
          'tournaments/festival/2026/teams/nope.html': '',
          // A served card without its page, with a .meta and without one.
          'standings/nope/opengraph-image.body': 'png',
          'standings/nope/opengraph-image.meta': OK_META,
          'schedule/nope/opengraph-image.body': 'png',
          [`teams/${team}.html`]: '<main><section id="roster"></section></main>',
        },
        remove: [`clubs/${club}.html`, `${festivalTeam}.html`],
      });
    });

    it('fails', () => {
      expect(r.status).toBe(1);
      expect(r.output).not.toContain('assert-prerender: ok');
    });

    it('names a clubs page that is not a club of the clubs file, and a club with no page', () => {
      expect(r.output).toContain('FAIL clubs/: 1 unexpected page(s) prerendered: nope');
      expect(r.output).toContain(`FAIL clubs/: 1 expected page(s) not prerendered: ${club}`);
    });

    it('holds each tournament family to its own pages: a stray one is named, and a team with none', () => {
      expect(r.output).toContain('FAIL tournament pages: 1 unexpected page(s) prerendered: tournaments/festival/2026/nope');
      expect(r.output).toContain('FAIL tournament teams: 1 unexpected page(s) prerendered: tournaments/festival/2026/teams/nope');
      expect(r.output).toContain(`FAIL tournament teams: 1 expected page(s) not prerendered: ${festivalTeam}`);
    });

    it('names a served card without its page, with or without a .meta', () => {
      expect(r.output).toContain('FAIL standings/: opengraph-image without its page: standings/nope/opengraph-image');
      expect(r.output).toContain('FAIL schedule/: opengraph-image without its page: schedule/nope/opengraph-image');
    });

    it('names a team page that lost its Roster or Player stats section', () => {
      expect(r.output).toContain(`team page section(s) missing: ${team} (#player-stats)`);
    });
  });
});

/**
 * scripts/checks/assert-vinext-prerender.ts reports like the other build-output gates: a missing build is
 * one line and exit 1, never a stack trace.
 */
describe('assert-vinext-prerender before a vinext build', () => {
  it('fails in one line, naming the file it needs and the build that writes it', () => {
    const empty = mkdtempSync(path.join(tmpdir(), 'scvalfh-vinext-'));
    try {
      const res = runScript('scripts/checks/assert-vinext-prerender.ts', [], { cwd: empty });
      expect(res.status).toBe(1);
      const lines = res.stderr.trim().split('\n');
      expect(lines).toHaveLength(1);
      expect(lines[0]).toContain('dist/server/vinext-prerender.json does not exist');
      expect(lines[0]).toContain('pnpm build:vinext');
    } finally {
      rmSync(empty, { recursive: true, force: true });
    }
  });
});
