/**
 * The /game/[id] view model and route params (DESIGN §15.2):
 * `src/site/features/game/game-view.ts`, `src/site/features/game/*`, `src/site/features/game/ScoreBoard.tsx`,
 * `app/game/[id]/page.tsx` and `app/game/[id]/opengraph-image.tsx`.
 *
 * League-specific values are asserted on the all-2026-10-02 CORPUS snapshot (it holds
 * two si.com-only PCAL games and one si.com score on a score-pending MaxPreps contest). The MCAL
 * postseason note and a superseded game's aliases do not occur in the corpus, so one block runs on a
 * copy of it with one MCAL one-goal final tagged as a tournament game and one `supersededGames`
 * entry. Every assertion message names the module that produced the value.
 */

import { readFileSync } from 'node:fs';

import { createElement, type ReactElement } from 'react';
import { renderToStaticMarkup } from 'react-dom/server';
import { afterAll, beforeAll, describe, expect, it, vi } from 'vitest';

import { GAME_SLUG_RE } from '../../../../src/domain/games/game-slug';
import type { Game } from '../../../../src/model/game';
import type { Snapshot } from '../../../../src/model/snapshot';
import { corpusSnapshotPath, writeTempSnapshot } from '../../../support/helpers';
import { textOf } from '../../../support/html-text';
import { importSeason, type Season } from '../../../support/season';

type Data = Season;
type Model = typeof import('../../../../src/site/features/game/game-view') & typeof import('../../../../src/site/features/game/game-sentences');
type GameIds = typeof import('../../../../src/domain/games/game-id');

interface Loaded {
  d: Data;
  m: Model;
  ids: GameIds;
  pageParams: () => Array<{ id: string }>;
  ogParams: Array<{ id: string }>;
  renderPage: (id: string) => Promise<string>;
  metadata: (id: string) => Promise<import('next').Metadata>;
}

const priorEnv = process.env.SCVAL_SNAPSHOT;
let corpusPath: string;
let L: Loaded;

async function loadModules(): Promise<Loaded> {
  vi.resetModules();
  const d = await importSeason();
  const m = { ...(await import('../../../../src/site/features/game/game-view')), ...(await import('../../../../src/site/features/game/game-sentences')) };
  const ids = await import('../../../../src/domain/games/game-id');
  const page = await import('../../../../app/game/[id]/page');
  const og = await import('../../../../app/game/[id]/opengraph-image');
  // The page is at the game's slug; a test names a game by its contest id, so that is looked up here, and anything
  // else (a segment that is no game) goes to the page as written.
  const paramOf = (id: string): string => d.getGameById(id)?.slug ?? id;
  return {
    d,
    m,
    ids,
    pageParams: page.generateStaticParams,
    ogParams: await og.generateStaticParams(),
    renderPage: async (id) => {
      const el = await page.default({ params: Promise.resolve({ id: paramOf(id) }) } as never);
      return renderToStaticMarkup(el as ReactElement);
    },
    metadata: (id) => page.generateMetadata({ params: Promise.resolve({ id: paramOf(id) }) } as never),
  };
}

beforeAll(async () => {
  corpusPath = corpusSnapshotPath('all-2026-10-02');
  process.env.SCVAL_SNAPSHOT = corpusPath;
  L = await loadModules();
}, 600_000);

afterAll(() => {
  if (priorEnv === undefined) delete process.env.SCVAL_SNAPSHOT;
  else process.env.SCVAL_SNAPSHOT = priorEnv;
  vi.resetModules();
});

const leagueOfSlug = (slug: string | null) => (slug ? L.d.getTeamBySlug(slug)?.league : undefined);

function counted(league: string, status: Game['status'] = 'final'): Game {
  const game = L.d
    .getGames({ leagueOnly: true, status })
    .find((g) => leagueOfSlug(g.home.slug) === league && !g.contestId.startsWith('sblive:'));
  if (!game) throw new Error(`tests: no counted ${league} ${status} game in the corpus`);
  return game;
}

describe('params (app/game/[id]/page.tsx and opengraph-image.tsx via game-view.ts gameStaticParams)', () => {
  it('page params === OG params, one per game: its slug, never an id', () => {
    const page = L.pageParams();
    const og = L.ogParams;
    expect(og, 'app/game/[id]/opengraph-image.tsx: OG params === page params').toEqual(page);
    const games = L.d.getGames();
    expect(page.length, 'src/site/features/game/game-view.ts gameStaticParams count').toBe(games.length);
    const params = new Set(page.map((p) => p.id));
    expect(params.size, 'src/site/features/game/game-view.ts: one param per game').toBe(games.length);
    for (const game of games) {
      expect(game.slug, `src/store/season/snapshot.ts ${game.contestId} has a slug`).toMatch(GAME_SLUG_RE);
      expect(params.has(game.slug!), `src/site/features/game/game-view.ts ${game.slug}`).toBe(true);
      expect(L.d.getGameBySlug(game.slug!)?.contestId, `src/store/season/games.ts getGameBySlug ${game.slug}`).toBe(game.contestId);
      // The id, the URL before slugs, is no page: it is the game's alias. (The corpus is a pipeline run with no
      // previous snapshot, where nothing says a game was NOT published at its id, so each keeps it reachable:
      // src/ingest/pipeline/steps/assemble-step.ts gameUrlsOf. tests/refresh/game-aliases.test.ts follows the committed
      // files' aliases.)
      expect(params.has(L.ids.gameIdToParam(game.contestId)), `src/site/features/game/game-view.ts ${game.contestId}`).toBe(false);
      // (A schedule-only game is not stored, so it has none: proxy.ts sends its old official- URL to its slug.)
      if (game.contestId !== `official:${game.slug}`) {
        expect(game.aliases, `src/domain/games/game-urls.ts ${game.contestId}`).toContain(L.ids.gameIdToParam(game.contestId));
      }
    }
    const sblive = games.filter((g) => g.contestId.startsWith('sblive:'));
    expect(sblive.length, 'src/store/season/snapshot.ts: the corpus has si.com-only games').toBeGreaterThan(0);
  });

  it('buildGameView takes the slug, and returns undefined for anything else: an id, an alias, an unknown segment', () => {
    const g = L.d.getGames().find((x) => x.contestId.startsWith('sblive:'))!;
    const model = L.m.buildGameView(g.slug!);
    expect(model?.game.contestId, 'src/site/features/game/game-view.ts by slug').toBe(g.contestId);
    expect(model?.param, 'src/site/features/game/game-view.ts param').toBe(g.slug);
    expect(model?.canonical, 'src/site/features/game/game-view.ts canonical').toBe(`/game/${g.slug}`);
    expect(L.ids.gameHref(g), 'src/domain/games/game-id.ts gameHref').toBe(`/game/${g.slug}`);
    expect(L.m.buildGameViewOf(g.contestId), 'src/site/features/game/game-view.ts by contest id').toEqual(model);
    for (const segment of ['nope', 'sblive-1', g.contestId, L.ids.gameIdToParam(g.contestId), ...(g.aliases ?? []), 'constructor', '__proto__']) {
      expect(L.m.buildGameView(segment), `src/site/features/game/game-view.ts "${segment}" is no page`).toBeUndefined();
    }
  });
});

describe('sub-lines, kicker and context (src/site/features/game/game-view.ts)', () => {
  it('sub-line is "<record> <division heading ?? league short>"', () => {
    const cases: Array<[string, RegExp]> = [
      ['scval', /^\d+-\d+-\d+ (De Anza|El Camino)$/],
      ['bval', /^\d+-\d+-\d+ (Mt\. Hamilton|Santa Teresa)$/],
      ['pcal', /^\d+-\d+-\d+ PCAL$/],
      ['mcal', /^\d+-\d+-\d+ MCAL$/],
    ];
    for (const [league, re] of cases) {
      const model = L.m.buildGameViewOf(counted(league).contestId)!;
      expect(model.home.sub, `src/site/features/game/game-view.ts ${league} home sub`).toMatch(re);
      expect(model.away.sub, `src/site/features/game/game-view.ts ${league} away sub`).toMatch(re);
    }
  });

  it('the kicker names the league (BVAL · Santa Teresa, MCAL, Non-league)', () => {
    const bval = L.m.buildGameViewOf(counted('bval').contestId)!;
    expect(L.m.gameKicker(bval), 'src/site/features/game/game-sentences.ts BVAL kicker').toMatch(
      /^FINAL( · \S+)? · BVAL · (Mt\. Hamilton|Santa Teresa)$/,
    );
    const mcal = L.m.buildGameViewOf(counted('mcal').contestId)!;
    expect(mcal.contextLabel, 'src/site/features/game/game-view.ts MCAL context').toBe('MCAL');
    expect(mcal.countsAs.label, 'src/site/features/game/game-view.ts MCAL counts as').toBe('League game · MCAL');
    expect(mcal.countsAs.detail, 'src/site/features/game/game-view.ts MCAL points').toBe(
      'Counts toward the MCAL standings — MCAL Field Hockey Handbook (rev. 10/19/24) §7a (3 points for a win, 1 for a tie).',
    );
    const scval = L.m.buildGameViewOf(counted('scval').contestId)!;
    expect(scval.countsAs.label, 'src/site/features/game/game-view.ts SCVAL counts as').toMatch(/^League game · (De Anza|El Camino) Division$/);
    const nonLeague = L.d.getGames().find((g) => g.countsFor === null && g.postseason === null)!;
    const nl = L.m.buildGameViewOf(nonLeague.contestId)!;
    expect(nl.contextLabel, 'src/site/features/game/game-view.ts non-league').toBe('Non-league');
    expect(L.m.gameKicker(nl).endsWith(' · Non-league'), 'src/site/features/game/game-sentences.ts non-league kicker').toBe(true);
  });

  it('the meta description names the league; the head-to-head note cites its own league', () => {
    const mcal = L.m.buildGameViewOf(counted('mcal').contestId)!;
    expect(L.m.gameDescription(mcal), 'src/site/features/game/game-sentences.ts MCAL description').toContain(
      'Marin County Athletic League girls varsity field hockey, Fall 2026',
    );
    expect(mcal.series.tiebreakNote, 'src/site/features/game/game-view.ts MCAL h2h').toContain('MCAL Tie-Breaking Criteria (rev. 3/26) step 1');
    const scval = L.m.buildGameViewOf(counted('scval').contestId)!;
    expect(scval.series.tiebreakNote, 'src/site/features/game/game-view.ts SCVAL h2h').toContain('Article VI §3');
    expect(L.m.gameDescription(scval), 'src/site/features/game/game-sentences.ts SCVAL description').toContain(
      'Santa Clara Valley Athletic League girls varsity field hockey, Fall 2026',
    );
    // A non-league game is in neither side's league.
    const nonLeague = L.d.getGames().find((g) => g.status === 'final' && g.countsFor === null && g.postseason === null)!;
    const description = L.m.gameDescription(L.m.buildGameViewOf(nonLeague.contestId)!);
    expect(description, 'src/site/features/game/game-sentences.ts non-league description').toContain(' Girls varsity field hockey, Fall 2026 ');
    expect(description).not.toContain('Athletic League');
  });
});

describe('si.com source line and the conflict block (src/site/features/game/GameSources.tsx, ScoreBoard.tsx)', () => {
  it('a si.com-only game: the source line, the † mark, the description', async () => {
    const g = L.d.getGames().find((x) => x.contestId.startsWith('sblive:'))!;
    const model = L.m.buildGameViewOf(g.contestId)!;
    const note = g.provenance.backfill!.note.replace(/[.\s]+$/, '');
    expect(model.source?.text, 'src/site/features/game/game-view.ts source line').toBe(
      `Score via High School on SI (si.com): ${note}.`,
    );
    expect(model.source?.sbliveUrl, 'src/site/features/game/game-view.ts source link').toBe(g.urls.sblive);
    const html = await L.renderPage(g.contestId);
    const text = textOf(html);
    expect(text, 'src/site/features/game/GameSources.tsx source line').toContain(`Score via High School on SI (si.com): ${note}.`);
    expect(text, 'src/site/features/game/ScoreBoard.tsx † mark').toContain('† Score via si.com');
    expect(html, 'app/game/[id]/page.tsx').not.toContain('sblive:');
    expect(L.m.gameDescription(model), 'src/site/features/game/game-sentences.ts PCAL description').toContain(
      'Pacific Coast Athletic League girls varsity field hockey, Fall 2026',
    );
  });

  it('a si.com score on a score-pending MaxPreps contest also carries the line', () => {
    const g = L.d.getGames().find((x) => !x.contestId.startsWith('sblive:') && x.provenance.scores === 'sblive');
    expect(g, 'src/store/season/snapshot.ts: the corpus has a rule-3 backfill').toBeDefined();
    const model = L.m.buildGameViewOf(g!.contestId)!;
    expect(model.source?.text, 'src/site/features/game/game-view.ts rule 3').toMatch(/^Score via High School on SI \(si\.com\): .+\.$/);
    expect(model.source?.maxprepsUrl, 'src/site/features/game/game-view.ts rule 3 MaxPreps link').toBe(g!.urls.maxpreps);
  });

  it('a plain disagreement keeps MaxPreps’ score and shows the note with both links', async () => {
    const g = L.d.getGames().find((x) => x.provenance.scoreConflict && x.provenance.scores !== 'sblive');
    expect(g, 'src/store/season/snapshot.ts: the corpus has a score conflict').toBeDefined();
    const model = L.m.buildGameViewOf(g!.contestId)!;
    expect(model.source, 'src/site/features/game/game-view.ts no source line on a MaxPreps score').toBeNull();
    expect(model.conflict?.note, 'src/site/features/game/game-view.ts conflict note').toBe(g!.provenance.scoreConflict!.note);
    expect(model.conflict?.sblive, 'src/site/features/game/game-view.ts conflict si.com value').toEqual(g!.provenance.scoreConflict!.sblive);
    const text = textOf(await L.renderPage(g!.contestId));
    expect(text, 'src/site/features/game/GameSources.tsx conflict').toContain(g!.provenance.scoreConflict!.note);
    expect(text, 'src/site/features/game/ScoreBoard.tsx no † on a MaxPreps score').not.toContain('Score via si.com');
  });
});

describe('the cross-check paragraph under Elsewhere (src/site/features/game/GameSources.tsx GameElsewhere)', () => {
  /** The paragraph as every fixture-backed league and every non-league final prints it. */
  const FIXTURE_BACKED =
    'Scores come from MaxPreps and are cross-checked against High School on SI (si.com). When MaxPreps has no result for an official league game, or its row is clearly wrong, we publish si.com’s score and mark it; when both have a score and disagree, we publish MaxPreps’ and show the disagreement rather than choosing quietly.';

  it('is unchanged, as the whole paragraph, on a counted final of each fixture-backed league and on a non-league final', async () => {
    // DESIGN §33: method text lives on /about, so the game PAGE does not print the paragraph (it links
    // "About this data" once, in Details). The wording is GameElsewhere's, whole, for every such game.
    const { GameElsewhere } = await import('../../../../src/site/features/game/GameSources');
    const nonLeague = L.d.getGames({ status: 'final' }).find((g) => g.countsFor === null && g.postseason === null)!;
    const games: Array<[string, Game]> = [
      ...['scval', 'bval', 'pcal', 'mcal'].map((league): [string, Game] => [league, counted(league)]),
      ['non-league', nonLeague],
    ];
    for (const [label, game] of games) {
      const html = renderToStaticMarkup(createElement(GameElsewhere, { model: L.m.buildGameViewOf(game.contestId)! }));
      expect(html, `src/site/features/game/GameSources.tsx ${label} paragraph`).toContain(`>${FIXTURE_BACKED}</p>`);
      expect(html, `src/site/features/game/GameSources.tsx ${label}: no 1 v 1 clause`).not.toContain('1 v 1s');
      const page = await L.renderPage(game.contestId);
      expect(page, `app/game/[id]/page.tsx ${label}: the method paragraph is not on the page`).not.toContain('cross-checked against');
      expect(page.match(/>About this data</g)?.length, `app/game/[id]/page.tsx ${label}: one About link`).toBe(1);
    }
  });

  it('renders, with the fixture-backed wording, when a league-postseason tag names a league no longer configured', async () => {
    // The snapshot schema checks a tag's league id only for shape, so the lookup must not throw.
    const { GameElsewhere } = await import('../../../../src/site/features/game/GameSources');
    const nonLeague = L.d.getGames({ status: 'final' }).find((g) => g.countsFor === null && g.postseason === null)!;
    const model = L.m.buildGameViewOf(nonLeague.contestId)!;
    const tagged = {
      ...model,
      game: { ...model.game, postseason: { kind: 'league-postseason', leagueId: 'not-a-league', via: 'league-postseason-window' } },
    } as unknown as typeof model;
    const html = renderToStaticMarkup(createElement(GameElsewhere, { model: tagged }));
    expect(html).toContain(`>${FIXTURE_BACKED}</p>`);
  });
});

describe('MCAL postseason note and superseded aliases (corpus copy)', () => {
  let S: Loaded;
  let tournament: Game;
  let target: Game;
  let flagged: Game;
  const SUPERSEDED = 'sblive:999999';

  beforeAll(async () => {
    const snap = JSON.parse(readFileSync(corpusPath, 'utf8')) as Snapshot;
    const mcalIds = new Set(snap.teams.filter((t) => t.league === 'mcal').map((t) => t.id));
    const oneGoal = snap.games.find(
      (g) =>
        mcalIds.has(g.home.teamId ?? '') &&
        mcalIds.has(g.away.teamId ?? '') &&
        g.status === 'final' &&
        Math.abs((g.home.score ?? 0) - (g.away.score ?? 0)) === 1,
    )!;
    // MaxPreps' playoff type (4) on the row, so the tag is the one the config derives: a snapshot whose
    // tags differ from the current config is reclassified on load (src/domain/snapshot/snapshot-migrate.ts).
    oneGoal.contestTypes = { home: 4, away: 4 };
    oneGoal.postseason = { kind: 'mcal-tournament', leagueId: 'mcal', via: 'contest-type-4' };
    oneGoal.countsFor = null;
    tournament = oneGoal;
    target = snap.games.find((g) => g.countsFor !== null && !g.contestId.startsWith('sblive:') && mcalIds.has(g.home.teamId ?? ''))!;
    snap.supersededGames = { [SUPERSEDED]: target.contestId, 'cifsds:alpha-at-beta': target.contestId };
    // …and, as the pipeline run that recorded them would have left it (src/ingest/pipeline/steps/assemble-step.ts
    // gameUrlsOf): the superseded ids' legacy params, and the game's own, are its aliases.
    target.aliases = ['cifsds-alpha-at-beta', 'sblive-999999', target.contestId].sort();
    // A level non-league final MaxPreps flags W/L (the Gilroy–University shape): a single meeting.
    const pairKey = (g: Game) => [g.home.slug ?? g.home.name, g.away.slug ?? g.away.name].sort().join('|');
    const pairs = new Map<string, number>();
    for (const g of snap.games) pairs.set(pairKey(g), (pairs.get(pairKey(g)) ?? 0) + 1);
    // Every opponent in the corpus that is not one of its 49 teams is a San Diego school, and all of them are
    // registry teams: one single-meeting non-league final gets an away side from outside the
    // registry, so the corpus copy has a game against a non-member.
    const outside = snap.games.find(
      (g) =>
        g.status === 'final' &&
        g.countsFor === null &&
        g.postseason === null &&
        !g.provenance.backfill &&
        !g.contestId.startsWith('sblive:') &&
        g.home.slug !== null &&
        g.away.slug !== null &&
        pairs.get(pairKey(g)) === 1,
    )!;
    outside.away = { ...outside.away, teamId: 'eeeeeeee-0000-4000-8000-0000000000ee', slug: null, name: 'Outside Prep' };
    outside.leagueDivision = null;
    pairs.set(pairKey(outside), 1);
    flagged = snap.games.find(
      (g) =>
        g.status === 'final' &&
        g.countsFor === null &&
        g.postseason === null &&
        !g.provenance.backfill &&
        !g.contestId.startsWith('sblive:') &&
        (g.home.slug === null) !== (g.away.slug === null) &&
        pairs.get(pairKey(g)) === 1,
    )!;
    flagged.home.score = 0;
    flagged.away.score = 0;
    flagged.home.result = 'L';
    flagged.away.result = 'W';
    flagged.provenance.resultConflict = `MaxPreps marks ${flagged.home.name} L and ${flagged.away.name} W on a 0-0 score.`;
    flagged.provenance.scoreConflict = undefined;
    process.env.SCVAL_SNAPSHOT = writeTempSnapshot(snap, 'game-view');
    S = await loadModules();
  }, 600_000);

  it('FormGoingIn counts the teams this site follows for a side outside them (src/site/features/game/FormGoingIn.tsx)', async () => {
    const g = S.d.getGames().find((x) => (x.home.slug === null) !== (x.away.slug === null))!;
    expect(g, 'tests: the corpus copy has a game against a non-member').toBeDefined();
    const { FormGoingIn } = await import('../../../../src/site/features/game/FormGoingIn');
    const html = renderToStaticMarkup(createElement(FormGoingIn, { model: S.m.buildGameViewOf(g.contestId)! }));
    expect(textOf(html), 'src/site/features/game/FormGoingIn.tsx').toContain(
      `Not one of the ${S.d.getTeams().length} teams this site follows — no record is kept here.`,
    );
  });

  it('an MCAL tournament game: the not-counted sentence and the shootout caveat', async () => {
    const model = S.m.buildGameViewOf(tournament.contestId)!;
    const { SHOOTOUT_NOTE } = await import('../../../../src/domain/postseason/league-tournament');
    expect(model.postseasonNotes, 'src/site/features/game/game-view.ts MCAL postseason notes').toEqual([
      'MCAL tournament game — it does not count in the league table.',
      SHOOTOUT_NOTE,
    ]);
    expect(model.contextLabel, 'src/site/features/game/game-view.ts MCAL tournament kicker').toMatch(/^MCAL (tournament|play-in|quarterfinal|semifinal|final)$/);
    const text = textOf(await S.renderPage(tournament.contestId));
    expect(text, 'app/game/[id]/page.tsx MCAL note').toContain('MCAL tournament game — it does not count in the league table.');
    expect(text.split('it does not count in the league table.').length - 1, 'app/game/[id]/page.tsx: said once (DESIGN §33)').toBe(1);
    expect(text, 'app/game/[id]/page.tsx shootout caveat').toContain(SHOOTOUT_NOTE);
    expect(text, 'app/game/[id]/page.tsx MCAL: no CCS concept').not.toMatch(/automatic qualifier|at-large|CCS picture/i);
  });

  it('a level final MaxPreps flags W/L: the note under the score, and the series never says just "a draw"', async () => {
    expect(flagged, 'tests: a single-meeting non-league final in the corpus').toBeDefined();
    const model = S.m.buildGameViewOf(flagged.contestId)!;
    expect(model.resultConflictNote, 'src/site/features/game/game-view.ts resultConflictNote').toBe(
      `${flagged.provenance.resultConflict!.replace(/\.$/, '')}. The score is level, so this site counts it as a tie.`,
    );
    expect(model.series.summary, 'src/site/features/game/game-view.ts series summary').toBe(
      `Their only meeting this season ended 0-0, which this site counts as a draw; MaxPreps lists ${model.away.name} as the winner.`,
    );
    expect(model.series.summary).not.toContain('was a draw.');
    const text = textOf(await S.renderPage(flagged.contestId));
    expect(text, 'src/site/features/game/GameSources.tsx ResultFlagConflict').toContain('The score is level, so this site counts it as a tie.');
    // A backfilled game explains itself in the source line instead.
    const plain = S.m.buildGameViewOf(tournament.contestId)!;
    expect(plain.resultConflictNote, 'src/site/features/game/game-view.ts: no conflict, no note').toBeNull();
  });

  it('a superseded id is no page: it is an alias of the game that replaced it, which proxy.ts redirects', async () => {
    // si.com (`sblive:`) and San Diego bracket-sheet (`cifsds:`) ids alike: neither param list carries them,
    // so no page or card is prerendered that the redirect would hide.
    const page = S.pageParams().map((p) => p.id);
    expect(S.ogParams.map((p) => p.id), 'app/game/[id]/opengraph-image.tsx: OG params === page params').toEqual(page);
    const replaced = S.d.getGameById(target.contestId)!;
    for (const param of ['sblive-999999', 'cifsds-alpha-at-beta']) {
      expect(page, `src/site/features/game/game-view.ts gameStaticParams: no page for ${param}`).not.toContain(param);
      expect(S.m.buildGameView(param), `src/site/features/game/game-view.ts: ${param} has no game model`).toBeUndefined();
      expect(replaced.aliases, `src/domain/games/game-urls.ts: ${param} is an alias of the game that replaced it`).toContain(param);
    }
    // The table proxy.ts answers from (the corpus copy via SCVAL_SNAPSHOT) leads each to that game's slug.
    const { legacyGameTarget } = await import('../../../../src/store/redirects/games');
    expect(legacyGameTarget('sblive-999999'), 'src/store/redirects/games.ts').toBe(replaced.slug);
    expect(legacyGameTarget('cifsds-alpha-at-beta'), 'src/store/redirects/games.ts').toBe(replaced.slug);
    expect(legacyGameTarget(target.contestId), 'src/store/redirects/games.ts: its own id, the URL before slugs').toBe(replaced.slug);
    expect(legacyGameTarget('cifsds-gamma-at-delta'), 'src/store/redirects/games.ts: an id that never was a game').toBeUndefined();
  });
});

describe('Southern California games (corpus copy with synthetic SoCal games, DESIGN §24)', () => {
  let C: Loaded;
  let shootoutWin: Game;
  let playoff: Game;
  let crossDivision: Game;
  let counted: Game;
  let sunsetTie: Game;
  let toc: Game;

  beforeAll(async () => {
    const { game } = await import('../../../support/game-builder');
    const { loadSnapshot } = await import('../../../../src/domain/snapshot/snapshot-load');
    const { computeStandings } = await import('../../../../src/domain/standings/engine');
    const { countsOf } = await import('../../../../src/domain/snapshot/counts');
    const { getLeague } = await import('../../../../src/catalog/leagues/leagues');
    const base = loadSnapshot(JSON.parse(readFileSync(corpusPath, 'utf8')) as unknown);
    // Clairemont (City Eastern) 0, Eastlake (Metro Mesa) 0, flagged W/L, Sep 1: a San Diego shootout win
    // between two conferences, so no table counts it.
    shootoutWin = game({ home: 'clairemont', away: 'eastlake', hs: 0, as: 0, date: '2026-09-01', league: false, results: { home: 'L', away: 'W' } });
    // A Section playoff game between two conferences: the tag carries no league.
    playoff = game({ home: 'la-jolla', away: 'torrey-pines', date: '2026-11-05' });
    // Mission Bay (City Western) at Clairemont (City Eastern), flagged by MaxPreps: neither table.
    crossDivision = game({ home: 'clairemont', away: 'mission-bay', hs: 2, as: 1, date: '2026-09-16' });
    counted = game({ home: 'la-jolla', away: 'scripps-ranch', hs: 2, as: 1, date: '2026-09-15', league: false });
    sunsetTie = game({ home: 'bonita', away: 'marina', hs: 1, as: 1, date: '2026-08-18' });
    // Round 1 of the Tournament of Champions (SectionConfig.outsideTournament): a Sunset team against an LA
    // independent, so no shared league; MaxPreps marks Huntington Beach's row a playoff.
    toc = game({ home: 'huntington-beach', away: 'bonita', hs: 3, as: 0, date: '2026-10-22', league: false, contestTypes: { home: 4, away: 4 } });
    const games = [...base.games, shootoutWin, playoff, crossDivision, counted, sunsetTie, toc];
    const socal = new Set(['sunset', 'city', 'north-county', 'metro'].flatMap((id) => getLeague(id).divisions.map((d) => d.id)));
    const rows = new Map(computeStandings(games).filter((r) => socal.has(r.division)).map((r) => [r.teamId, r]));
    const standings = base.standings.map((r) => rows.get(r.teamId) ?? r);
    const snap: Snapshot = { ...base, games, standings, counts: countsOf(games, standings) };
    process.env.SCVAL_SNAPSHOT = writeTempSnapshot(snap, 'game-view-socal');
    C = await loadModules();
  }, 600_000);

  it('a San Diego level final MaxPreps marks W/L: the win credited, no SO tag, the rule cited, no shootout asserted', () => {
    // SectionConfig.shootout.inference 'unverified': si.com and the Section's power rankings record
    // Mt. Carmel–Poway (Sep 11) as 2-0 where MaxPreps has 0-0 marked W/L, so no view says a shootout decided
    // this game.
    const model = C.m.buildGameViewOf(shootoutWin.contestId)!;
    expect(model.game.decider).toBe('SO');
    expect(model.display.deciderTag, 'src/site/shared/games/how-decided.ts deciderTagFor').toBeNull();
    expect(model.display.shootoutLabel, 'src/site/shared/games/describe-game.ts shootoutLabel').toBeNull();
    expect([model.display.home.chip, model.display.away.chip]).toEqual(['L', 'W']);
    expect(model.display.sentence, 'src/site/shared/games/describe-game.ts sentence').toBe(
      'Clairemont 0, Eastlake 0, final; Eastlake credited with the win (MaxPreps lists 0–0 with no tally).',
    );
    expect(model.scoreNote, 'src/site/features/game/game-view.ts scoreNote').toBe(
      'MaxPreps lists 0–0 with no tally and marks Eastlake the winner; a level San Diego Section varsity game outside a tournament goes to a sudden-victory period and then a shootout (San Diego Field Hockey Officials Association 2026 Mercy & Overtime Procedures), so this site counts it as Eastlake’s win. si.com and the Section’s power rankings record some of these games with a decisive score (Mt. Carmel–Poway, Sep 11: 2-0).',
    );
    expect(model.scoreNote).not.toMatch(/decided it|1 v 1s/);
    expect(C.m.gameTitle(model)).not.toContain('(SO)');
    expect(C.m.gameKicker(model)).not.toContain('SO');
  });

  it('the sentence on level scores names the San Diego Section and its shootout (src/site/features/game/GameSources.tsx)', async () => {
    const { GameElsewhere } = await import('../../../../src/site/features/game/GameSources');
    const html = renderToStaticMarkup(createElement(GameElsewhere, { model: C.m.buildGameViewOf(shootoutWin.contestId)! }));
    expect(textOf(html)).toContain(
      'A level si.com score between two San Diego Section teams is not used: a varsity game there outside a tournament is decided by a shootout, and si.com does not say who won it.',
    );
    expect(textOf(html)).not.toContain('1 v 1s');
    // A Sunset pair has no shootout rule: no such sentence.
    const sunset = renderToStaticMarkup(createElement(GameElsewhere, { model: C.m.buildGameViewOf(sunsetTie.contestId)! }));
    expect(textOf(sunset)).not.toMatch(/never used: a varsity game there/);
  });

  it('says under When that a date was corrected, from what, and on whose word (src/site/features/game/GameDetails.tsx)', async () => {
    const { GameDetails } = await import('../../../../src/site/features/game/GameDetails');
    const model = C.m.buildGameViewOf(counted.contestId)!;
    const plain = textOf(renderToStaticMarkup(createElement(GameDetails, { model })));
    expect(plain).not.toContain('Date corrected');
    const source = 'CIF-SDS power-rankings details, school_id 662 (Fallbrook) and 746 (Valley Center): both list the game on 09/29/2026 with no time; MaxPreps dates it 09/25 at 4:00 PM, the same slot as Fallbrook’s game against Rancho Buena Vista';
    const corrected = {
      ...model,
      game: {
        ...model.game,
        dateLocal: '2026-09-29T00:00:00', dateUtc: '2026-09-29T07:00:00Z', dateKey: '2026-09-29', isTimeTba: true,
        provenance: { ...model.game.provenance, dateCorrection: { maxprepsDateLocal: '2026-09-25T16:00:00', maxprepsTimeTba: false, source } },
      },
    };
    const text = textOf(renderToStaticMarkup(createElement(GameDetails, { model: corrected })));
    // The date and the time are the header's facts now (ScoreBoard.tsx GameFacts); Details keeps the correction.
    const { GameFacts } = await import('../../../../src/site/features/game/ScoreBoard');
    expect(textOf(renderToStaticMarkup(createElement(GameFacts, { game: corrected.game as Game })))).toMatch(
      /Tuesday, September 29 ?, time TBA/,
    );
    expect(text).toContain(`Date corrected from MaxPreps’ Sep 25 — ${source}.`);
    // A start corrected on MaxPreps' own day is a time, not a date.
    const cited = 'the Section’s listing has it from 5:25 to 6:30 PM';
    const retimed = {
      ...model,
      game: {
        ...model.game,
        dateLocal: '2026-09-25T17:25:00', dateUtc: '2026-09-26T00:25:00Z', dateKey: '2026-09-25', isTimeTba: false,
        provenance: { ...model.game.provenance, dateCorrection: { maxprepsDateLocal: '2026-09-25T19:00:00', maxprepsTimeTba: false, source: cited } },
      },
    };
    const time = textOf(renderToStaticMarkup(createElement(GameDetails, { model: retimed })));
    expect(time).toContain(`Start time corrected from MaxPreps’ 7:00 PM — ${cited}.`);
    expect(time).not.toContain('Date corrected');
  });

  it('a San Diego Section playoff game: one label, whether or not the sides share a conference', () => {
    const model = C.m.buildGameViewOf(playoff.contestId)!;
    expect(model.game.postseason).toEqual({ kind: 'section-playoffs', leagueId: null, via: 'section-postseason-window' });
    expect(model.contextLabel).toBe('San Diego Section playoffs');
    expect(model.postseasonNotes).toEqual(['San Diego Section playoffs game — it does not count in the league table.']);
    expect(model.countsAs).toEqual({
      label: 'San Diego Section playoffs',
      detail: 'San Diego Section playoffs game — it does not count in the league table.',
      classificationNote: null,
    });
    expect(model.display.postseasonTag, 'src/site/shared/games/game-kind.ts postseasonTagOf').toBe('San Diego Section playoffs');
  });

  it('a Tournament of Champions game: the event’s name, its organizer, not a CIF event, counted nowhere', () => {
    const model = C.m.buildGameViewOf(toc.contestId)!;
    expect(model.game.postseason).toEqual({ kind: 'outside-tournament', leagueId: null, via: 'outside-tournament-window' });
    expect(model.contextLabel).toBe('Tournament of Champions');
    expect(model.postseasonNotes).toEqual([
      'Tournament of Champions game (Los Angeles Field Hockey Association, not a CIF event) — it does not count in any league table.',
    ]);
    expect(model.countsAs.label).toBe('Tournament of Champions game');
    expect(model.display.postseasonTag, 'src/site/shared/games/game-kind.ts postseasonTagOf').toBe('Tournament of Champions');
  });

  it('a game MaxPreps flags between two City divisions: non-league, with the classifier’s note', () => {
    const model = C.m.buildGameViewOf(crossDivision.contestId)!;
    expect(model.countsAs).toEqual({
      label: 'Non-league game',
      detail: 'Counts in the overall record only, not in a league table.',
      classificationNote:
        'MaxPreps marks this as a league game; it is between two divisions of the City Conference, so it counts in neither table.',
    });
  });

  it('a counted San Diego game names its league without "Division" and cites this site’s points', () => {
    const model = C.m.buildGameViewOf(counted.contestId)!;
    expect(model.game.countsFor).toBe('city-western');
    expect(model.countsAs.label).toBe('League game · City Western');
    expect(model.countsAs.detail).toBe(
      'Counts toward the City Western standings — this site’s 3-1-0 points (the league publishes no points rule).',
    );
    expect(C.m.gameDescription(model)).toMatch(/ City Western league game against .+\. City Conference girls varsity field hockey/);
    expect(C.m.gameDescription(model)).not.toMatch(/City Western Division/);
  });
});

describe('the game page after the refresh (DESIGN §33; app/game/[id]/page.tsx, ScoreBoard.tsx, GameDetails.tsx)', () => {
  it('has exactly one h1, visible, holding both sides; the status is its own line; no other block', async () => {
    const game = counted('scval');
    const html = await L.renderPage(L.ids.gameIdToParam(game.contestId));
    const h1s = html.match(/<h1\b[^>]*>/g) ?? [];
    expect(h1s.length, 'one h1').toBe(1);
    expect(h1s[0], 'the h1 is visible').not.toContain('sr-only');
    const h1 = html.slice(html.indexOf('<h1'), html.indexOf('</h1>'));
    expect(h1).toContain(`href="/teams/${game.away.slug}"`);
    expect(h1).toContain(`href="/teams/${game.home.slug}"`);
    expect(h1, 'the team links are in the tab order: the header is the route to both teams').not.toContain('tabindex');
    expect(html).toMatch(/<div class="sx-scoreboard"><span class="sx-sb-status" aria-hidden="true"><span class="sx-status"><span>Final/);
    // A final marks exactly one side won and the other lost, name and score alike; a tie neither.
    const won = h1.match(/data-won=""/g)?.length ?? 0;
    const lost = h1.match(/data-lost=""/g)?.length ?? 0;
    expect([won, lost]).toEqual(game.home.score === game.away.score ? [0, 0] : [2, 2]);
    expect(html, 'no pill, recap section or Elsewhere block').not.toMatch(/sx-pill|game-sources-kicker|where-it-stands/);
  });

  it('says the date once (the link back to that score day) and what the game counts for once', async () => {
    const { longDate } = await import('../../../../src/core/dates');
    const game = counted('scval');
    const model = L.m.buildGameViewOf(game.contestId)!;
    const html = await L.renderPage(model.param);
    const text = textOf(html.slice(html.indexOf('<h1')));
    const date = longDate(game.dateLocal);
    expect(text.split(date).length - 1, 'the date appears once').toBe(1);
    expect(html).toContain(`<a class="sx-link inline-flex min-h-6 items-center" href="/scores/${game.dateKey}">${date}</a>`);
    expect(text.split(model.countsAs.detail).length - 1, 'counts-as appears once').toBe(1);
    // The competition line links the standings the game counts in, at its division.
    expect(html).toContain(`href="/standings/scval#${game.countsFor}"`);
  });

  it('Details carries the game’s off-site links and Report an error', async () => {
    const { GameDetails } = await import('../../../../src/site/features/game/GameDetails');
    const game = L.d.getGames().find((g) => g.urls.maxpreps && g.home.slug && g.away.slug)!;
    const html = renderToStaticMarkup(createElement(GameDetails, { model: L.m.buildGameViewOf(game.contestId)! }));
    expect(html).toContain(`href="${game.urls.maxpreps!.replace(/&/g, '&amp;')}"`);
    for (const url of [game.urls.nfhsStream, game.urls.goFan]) {
      if (url) expect(html).toContain(`href="${url.replace(/&/g, '&amp;')}"`);
    }
    expect(textOf(html)).toContain('Report an error');
    expect(html.match(/<dt/g)?.length ?? 0, 'a plain dl').toBeGreaterThan(0);
  });
});
