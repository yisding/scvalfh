/**
 * si.com's league scoreboards (src/ingest/sources/sblive/requests.ts sbliveLeagueScoresUrl): read for a day the
 * statewide scoreboard cut short (its page holds a day's first 24 games), for the leagues of ours that played that day.
 * The plan, the parser over a real page, and the field hockey corpus run with one statewide day cut short, with and
 * without the league page.
 */

import { readFileSync } from 'node:fs';
import path from 'node:path';

import { describe, expect, it } from 'vitest';

import { stepSblive } from '../../../src/ingest/pipeline/steps/sblive-step';
import {
  leagueScoreboardPlan,
  SBLIVE_LEAGUE_SCOREBOARD_CAP,
  SBLIVE_LEAGUE_SCOREBOARD_FAILURES,
} from '../../../src/ingest/pipeline/steps/sblive/scoreboards';
import { stepOfficial } from '../../../src/ingest/pipeline/steps/official-step';
import { getLeague } from '../../../src/catalog/leagues/leagues';
import { parseLeagueScoresPage, parseScoresDay } from '../../../src/ingest/sources/sblive/games';
import { sbliveLeagueScoresUrl } from '../../../src/ingest/sources/sblive/requests';
import { teamsInLeague } from '../../../src/catalog/teams/teams';
import type { SourceStatus } from '../../../src/model/run-report';
import { corpusDir, REPO } from '../../support/helpers';
import { snapshotOf, writeTempVariant } from '../../pipeline/support/run-corpus';

const STEPS = { official: stepOfficial, sblive: stepSblive };
const SBLIVE = path.join(corpusDir('all-2026-10-02'), 'sblive');
const DAY = '2026-09-30';

const PROPS_RE = /data-react-props="([^"]*)"/;
const unescape = (s: string) =>
  s.replace(/&quot;/g, '"').replace(/&#39;/g, "'").replace(/&lt;/g, '<').replace(/&gt;/g, '>').replace(/&amp;/g, '&');
const escape = (s: string) =>
  s.replace(/&/g, '&amp;').replace(/"/g, '&quot;').replace(/'/g, '&#39;').replace(/</g, '&lt;').replace(/>/g, '&gt;');
const block = (className: string, props: unknown) =>
  `<div data-react-class="${className}" data-react-props="${escape(JSON.stringify(props))}"></div>`;

describe('the league scoreboard plan', () => {
  const scval = teamsInLeague('scval').map((t) => t.slug);
  const bval = teamsInLeague('bval').map((t) => t.slug);

  it('reads, newest day first, each league that played on a day cut short, every si.com slug of it, in config order', () => {
    const sides = [
      { dateKey: '2026-09-29', slugs: [scval[0], 'somewhere-else'] },
      { dateKey: '2026-09-30', slugs: [bval[0], null] },
      { dateKey: '2026-09-30', slugs: [scval[1], scval[2]] },
      // A day the statewide page did not cut: nothing planned for it.
      { dateKey: '2026-09-28', slugs: [scval[3], bval[1]] },
    ];
    const plan = leagueScoreboardPlan(['2026-09-29', '2026-09-30', '2026-09-29'], sides, ['scval', 'bval', 'pcal']);
    const slugs = (l: string) => getLeague(l).sblive.leagueSlugs;
    expect(plan.pages).toEqual([
      ...slugs('scval').map((slug) => ({ league: 'scval', slug, date: '2026-09-30' })),
      ...slugs('bval').map((slug) => ({ league: 'bval', slug, date: '2026-09-30' })),
      ...slugs('scval').map((slug) => ({ league: 'scval', slug, date: '2026-09-29' })),
    ]);
    expect(plan.deferred).toEqual([]);
  });

  it('reads no league outside the run, and holds the rest past the cap for a later run', () => {
    const sides = [{ dateKey: '2026-09-30', slugs: [scval[0], bval[0]] }];
    expect(leagueScoreboardPlan(['2026-09-30'], sides, ['bval']).pages.map((p) => p.league)).toEqual(
      getLeague('bval').sblive.leagueSlugs.map(() => 'bval'),
    );
    const capped = leagueScoreboardPlan(['2026-09-30'], sides, ['scval', 'bval'], 1);
    expect(capped.pages).toHaveLength(1);
    expect(capped.pages.length + capped.deferred.length).toBe(
      getLeague('scval').sblive.leagueSlugs.length + getLeague('bval').sblive.leagueSlugs.length,
    );
    expect(SBLIVE_LEAGUE_SCOREBOARD_CAP).toBeGreaterThanOrEqual(15);
  });
});

describe('parseLeagueScoresPage', () => {
  const html = readFileSync(
    path.join(REPO, 'tests', 'fixtures', 'sblive', 'winter-2026-11-21', 'girls-soccer-league-3912-scval-de-anza-scores-2026-12-08.html'),
    'utf8',
  );

  it('reads every game of the league’s members that day from a real page, with no 24-game cut', () => {
    const warnings: string[] = [];
    const games = parseLeagueScoresPage(html, '3912-scval-de-anza', '2026-12-08', undefined, (w) => warnings.push(w));
    expect(warnings).toEqual([]);
    expect(games.map((g) => g.sbliveGameId).sort()).toEqual(['5950822', '6752329', '6841241', '6852554']);
    for (const g of games) {
      expect(g.dateKey).toBe('2026-12-08');
      expect(g.origin).toBe('scoreboard');
      expect(g.url).toMatch(/^https:\/\/www\.si\.com\/high-school\/stats\/california\/girls-soccer\/games\/\d+-/);
    }
    expect(games.flatMap((g) => g.sides.map((s) => s.name)).sort()).toEqual(
      ['Aptos', 'Archbishop Mitty', 'Carlmont', 'Homestead', 'Los Gatos', 'Mountain View', 'Pacific Collegiate', 'Santa Clara'].sort(),
    );
  });

  it('gives no rows when si.com serves another day: a league with no game on the date asked for gets its last day with games', () => {
    // The same page asked for as another date: si.com's answer for a day the league did not play.
    expect(parseLeagueScoresPage(html, '3912-scval-de-anza', '2026-12-07')).toEqual([]);
    expect(parseLeagueScoresPage(html, '3912-scval-de-anza', '2026-12-08')).toHaveLength(4);
  });

  it('refuses a page for another league than the one asked for (si.com renumbers leagues), and one that names none', () => {
    expect(() => parseLeagueScoresPage(html, '3913-scval-el-camino', '2026-12-08')).toThrow(/is for 3912-scval-de-anza, not 3913-scval-el-camino/);
    const noSlug = html.replace(/&quot;slug&quot;:&quot;3912-scval-de-anza&quot;/g, '&quot;slug&quot;:null');
    expect(noSlug).not.toBe(html);
    expect(() => parseLeagueScoresPage(noSlug, '3912-scval-de-anza', '2026-12-08')).toThrow(/is for no league slug, not 3912-scval-de-anza/);
  });

  it('refuses the statewide page, and the statewide parser refuses a league page', () => {
    expect(() => parseLeagueScoresPage(readFileSync(path.join(SBLIVE, `scores/${DAY}.html`), 'utf8'), '3912-scval-de-anza', DAY)).toThrow(
      /no data-react-props for "organizations\/Scores"/,
    );
    expect(() => parseScoresDay(html)).toThrow(/no data-react-props for "games\/GenderSportIndex"/);
  });
});

describe('a corpus run with a statewide day cut short', () => {
  // The all-2026-10-02 corpus's 2026-09-30 statewide page, made to look cut short: SCVAL's games are taken off it and
  // `hasNextPage` set. A SCVAL league page that day holds exactly the games taken off.
  const statewide = readFileSync(path.join(SBLIVE, `scores/${DAY}.html`), 'utf8');
  const props = JSON.parse(unescape(PROPS_RE.exec(statewide)![1])) as {
    query: { scoreboardDate: { date: string; games: { nodes: Array<{ id: string | number }>; totalCount?: number; pageInfo?: unknown } } };
  };
  const scval = new Set(teamsInLeague('scval').map((t) => t.slug));
  const scvalIds = new Set(
    parseScoresDay(statewide).games.filter((g) => g.sides.some((s) => s.slug && scval.has(s.slug))).map((g) => g.sbliveGameId),
  );
  const nodes = props.query.scoreboardDate.games.nodes;
  const kept = nodes.filter((n) => !scvalIds.has(String(n.id)));
  const moved = nodes.filter((n) => scvalIds.has(String(n.id)));
  const cut = {
    ...props,
    query: { ...props.query, scoreboardDate: { ...props.query.scoreboardDate, games: { ...props.query.scoreboardDate.games, nodes: kept, totalCount: nodes.length, pageInfo: { hasNextPage: true, endCursor: 'MjQ' } } } },
  };
  const cutPage = statewide.replace(PROPS_RE, () => `data-react-props="${escape(JSON.stringify(cut))}"`);
  const deAnza = getLeague('scval').sblive.leagueSlugs[0];
  const leaguePage = block('organizations/Scores', {
    query: { organization: { slug: deAnza, scoreboardDate: { date: DAY, games: { nodes: moved, pageInfo: { hasNextPage: false } } } } },
  });

  it('the setup moves SCVAL games, and the statewide parser sees the day as cut short', () => {
    expect(moved.length).toBeGreaterThan(0);
    expect(kept.length).toBeGreaterThan(0);
    expect(parseScoresDay(cutPage).truncated).toBe(true);
    expect(parseScoresDay(statewide).truncated).toBe(false);
  });

  it('reads the league page for that day, and publishes what the uncut page gave: same games, same cross-check', async () => {
    const base = await snapshotOf({ steps: STEPS });
    const variant = writeTempVariant({
      [`sblive/scores/${DAY}`]: { rel: 'scores.html', body: cutPage },
      [`sblive/league-scores/${deAnza}/${DAY}`]: { rel: 'league.html', body: leaguePage },
    });
    const { snapshot, run } = await snapshotOf({ variants: [variant], steps: STEPS });
    expect(snapshot.games).toEqual(base.snapshot.games);
    expect(snapshot.sbliveCrossCheck?.compared).toBe(base.snapshot.sbliveCrossCheck?.compared);
    // The league page is a source row; the El Camino page, not in the corpus, is no row at all.
    const rows = snapshot.sources.filter((r) => r.kind === 'sblive-scoreboard' && r.url.includes('/leagues/'));
    expect(rows.map((r) => [r.label, r.status, r.rowCount])).toEqual([[`sblive ${deAnza} scoreboard ${DAY}`, 'ok', moved.length]]);
    expect(rows[0].url).toBe(sbliveLeagueScoresUrl(deAnza, DAY));
    expect(run.result?.logLines.some((l) => /lists \d+ of \d+ games/.test(l))).toBe(true);
  });

  /** The statewide page of DAY with `nodes` and the cut flag set; the league page of `leagueNodes` for `slug`. */
  const pageWith = (keep: typeof nodes) =>
    statewide.replace(PROPS_RE, () =>
      `data-react-props="${escape(JSON.stringify({ ...props, query: { ...props.query, scoreboardDate: { ...props.query.scoreboardDate, games: { ...props.query.scoreboardDate.games, nodes: keep, totalCount: nodes.length + 10, pageInfo: { hasNextPage: true, endCursor: 'MjQ' } } } } }))}"`,
    );
  const leagueWith = (slug: string, leagueNodes: unknown[]) =>
    block('organizations/Scores', { query: { organization: { slug, scoreboardDate: { date: DAY, games: { nodes: leagueNodes, pageInfo: { hasNextPage: false } } } } } });
  const leagueRows = (snap: { sources: readonly SourceStatus[] }) =>
    snap.sources.filter((r) => r.kind === 'sblive-scoreboard' && r.url.includes('/leagues/'));

  it('reads no league page for a cut day whose games of ours the statewide rows all gave', async () => {
    const variant = writeTempVariant({
      [`sblive/scores/${DAY}`]: { rel: 'scores.html', body: pageWith(nodes) },
      [`sblive/league-scores/${deAnza}/${DAY}`]: { rel: 'league.html', body: leaguePage },
    });
    const { snapshot } = await snapshotOf({ variants: [variant], steps: STEPS });
    expect(leagueRows(snapshot)).toEqual([]);
  });

  it("keeps a league page's scored row over the statewide page's unscored one of the same game", async () => {
    const base = await snapshotOf({ steps: STEPS });
    // One SCVAL game stays on the cut statewide page, its scores blanked; the league page has them all, as read.
    const [first, ...others] = moved as Array<{ id: string | number; gameTeams: Array<Record<string, unknown>> }>;
    expect(first.gameTeams.some((t) => t.scoreText !== null)).toBe(true);
    const blanked = { ...first, statusId: 1, gameTeams: first.gameTeams.map((t) => ({ ...t, scoreText: null, isWinner: false, isLoser: false })) };
    expect(others.length).toBeGreaterThan(0);
    const variant = writeTempVariant({
      [`sblive/scores/${DAY}`]: { rel: 'scores.html', body: pageWith([...kept, blanked]) },
      [`sblive/league-scores/${deAnza}/${DAY}`]: { rel: 'league.html', body: leagueWith(deAnza, moved) },
    });
    const { snapshot } = await snapshotOf({ variants: [variant], steps: STEPS });
    expect(leagueRows(snapshot).map((r) => r.status)).toEqual(['ok']);
    expect(snapshot.games).toEqual(base.snapshot.games);
    expect(snapshot.sbliveCrossCheck?.compared).toBe(base.snapshot.sbliveCrossCheck?.compared);
  });

  it('stops reading league pages after three fail, and says the rest wait', async () => {
    // Every registry game off the statewide page, so every league of ours that played plans its pages; all fail.
    const ours = new Set(parseScoresDay(statewide).games.filter((g) => g.sides.some((x) => x.slug)).map((g) => g.sbliveGameId));
    const failing: Record<string, number | { rel: string; body: string }> = {
      [`sblive/scores/${DAY}`]: { rel: 'scores.html', body: pageWith(nodes.filter((n) => !ours.has(String(n.id)))) },
    };
    for (const l of ['scval', 'bval', 'pcal', 'mcal', 'eal', 'sunset', 'city', 'north-county', 'metro', 'independents']) {
      for (const slug of getLeague(l).sblive.leagueSlugs) failing[`sblive/league-scores/${slug}/${DAY}`] = 500;
    }
    const { snapshot, run } = await snapshotOf({ variants: [writeTempVariant(failing)], steps: STEPS });
    const rows = leagueRows(snapshot);
    expect(rows).toHaveLength(SBLIVE_LEAGUE_SCOREBOARD_FAILURES);
    for (const r of rows) expect(['error', 'stale']).toContain(r.status);
    expect(run.result?.logLines.some((l) => /3 league scoreboards failed; the other \d+ wait for a later run/.test(l))).toBe(true);
  });

  it('without the league page the cut day costs those games, and nothing else changes', async () => {
    const base = await snapshotOf({ steps: STEPS });
    const variant = writeTempVariant({ [`sblive/scores/${DAY}`]: { rel: 'scores.html', body: cutPage } });
    const { snapshot } = await snapshotOf({ variants: [variant], steps: STEPS });
    expect(snapshot.sources.filter((r) => r.kind === 'sblive-scoreboard' && r.url.includes('/leagues/'))).toEqual([]);
    expect(snapshot.sbliveCrossCheck!.compared).toBeLessThan(base.snapshot.sbliveCrossCheck!.compared);
  });
});
