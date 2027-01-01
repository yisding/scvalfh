/**
 * `recordAsOf` (src/site/features/game/game-sides.ts) — the scoreboard sub-line is the league record AT
 * the game, not today's.
 *
 * Built from the all-2026-10-02 CORPUS snapshot, like the other game-view tests, so
 * the run is deterministic and a frozen league on the live snapshot cannot make standings and games
 * disagree. The one point where "as of this game" and "today" must agree is a team's most recent
 * league final, so that is the anchor. Earlier finals must then never show more games than the
 * current standing has.
 */

import { createElement } from 'react';
import { renderToStaticMarkup } from 'react-dom/server';
import { afterAll, beforeAll, describe, expect, it, vi } from 'vitest';

import { divisionHeading } from '../../../../src/catalog/leagues/league-names';
import { corpusSnapshotPath } from '../../../support/helpers';
import { importSeason, type Season } from '../../../support/season';
import { importWords, type Words } from '../../../support/words';

type Data = Season;
type Model = typeof import('../../../../src/site/features/game/game-view') & typeof import('../../../../src/site/features/game/game-sides');
type Leagues = typeof import('../../../../src/catalog/leagues/leagues');
type Format = Words;

const priorEnv = process.env.SCVAL_SNAPSHOT;
let d: Data;
let m: Model;
let leagues: Leagues;
let fmt: Format;

beforeAll(async () => {
  process.env.SCVAL_SNAPSHOT = corpusSnapshotPath('all-2026-10-02');
  vi.resetModules();
  d = await importSeason();
  m = { ...(await import('../../../../src/site/features/game/game-view')), ...(await import('../../../../src/site/features/game/game-sides')) };
  leagues = await import('../../../../src/catalog/leagues/leagues');
  fmt = await importWords();
}, 600_000);

afterAll(() => {
  if (priorEnv === undefined) delete process.env.SCVAL_SNAPSHOT;
  else process.env.SCVAL_SNAPSHOT = priorEnv;
  vi.resetModules();
});

describe('recordAsOf', () => {
  it("equals the current standing on each team's latest league final", () => {
    let checked = 0;
    for (const team of d.getTeams()) {
      const form = d.getTeamForm(team.slug);
      const standing = d.getStandingFor(team.slug);
      const latest = form?.leagueGames.filter((g) => g.outcome !== null).at(-1);
      if (!latest || !standing) continue;
      const model = m.buildGameViewOf(latest.contestId);
      expect(model, latest.contestId).toBeDefined();
      if (!model) continue;
      const side = model.home.team?.slug === team.slug ? model.home : model.away;
      expect(side.team?.slug, team.slug).toBe(team.slug);
      const scope =
        divisionHeading(team.division) ?? leagues.leagueOfDivision(team.division).shortName;
      expect(side.sub, team.slug).toBe(`${fmt.recordString(standing.computed)} ${scope}`);
      checked += 1;
    }
    // The 2026-10-02 corpus has league results for most of the NorCal teams (the SoCal teams have none in it:
    // only their games against NorCal teams are there); a vacuous pass is a failure.
    const norcal = d.getTeams().filter((t) => leagues.regionOf(t.league) === 'norcal');
    expect(checked).toBeGreaterThan(norcal.length / 2);
  });

  it('counts this game on a final and leaves it out of a game still to play', () => {
    let checked = 0;
    for (const game of d.getGames({ leagueOnly: true })) {
      for (const side of [game.home, game.away]) {
        if (!side.slug) continue;
        const form = d.getTeamForm(side.slug);
        const entry = form?.leagueGames.find((g) => g.contestId === game.contestId);
        const record = m.recordAsOf(game, side);
        if (!form || !entry || !record) continue;
        const index = form.leagueGames.indexOf(entry);
        const before = form.leagueGames.slice(0, index).filter((g) => g.outcome !== null).length;
        expect(record.gp, game.contestId).toBe(before + (entry.outcome !== null ? 1 : 0));
        expect(record.w + record.l + record.t).toBe(record.gp);
        const current = d.getStandingFor(side.slug)?.computed.gp ?? 0;
        expect(record.gp).toBeLessThanOrEqual(current);
        checked += 1;
      }
    }
    expect(checked, 'a vacuous pass is a failure').toBeGreaterThan(d.getTeams().length);
  });

  it('never prints 0-0-0 — a side with no league result yet gets the honest line', () => {
    for (const game of d.getGames()) {
      const model = m.buildGameViewOf(game.contestId);
      for (const side of model ? [model.away, model.home] : []) {
        if (side.sub === null) continue;
        expect(side.sub.startsWith('0-0-0'), game.contestId).toBe(false);
      }
    }
  });

  it("keeps 'not reported' for teams with no results — a team with results never reads as a gap", () => {
    let checked = 0;
    for (const game of d.getGames()) {
      const model = m.buildGameViewOf(game.contestId);
      for (const side of model ? [model.away, model.home] : []) {
        if (side.sub === null || !side.standing?.hasReportedResults) continue;
        // DESIGN §8's missing-data line on a team that later posted a record read as a site gap.
        expect(side.sub.startsWith('No league results reported'), game.contestId).toBe(false);
        checked += 1;
      }
    }
    expect(checked, 'a vacuous pass is a failure').toBeGreaterThan(d.getTeams().length);
  });

  it('shows the current league record on a regular-season non-league game, captioned "to date"', () => {
    let checked = 0;
    for (const game of d.getGames()) {
      if (game.countsFor !== null || game.postseason !== null) continue;
      const model = m.buildGameViewOf(game.contestId);
      expect(model, game.contestId).toBeDefined();
      if (!model) continue;
      for (const side of [model.away, model.home]) {
        const computed = side.standing?.computed;
        if (!side.team || !computed || computed.gp === 0) continue;
        const scope =
          divisionHeading(side.team.division) ?? leagues.leagueOfDivision(side.team.division).shortName;
        // Never "No league results yet" beside an August non-league final.
        expect(side.sub, game.contestId).toBe(`${fmt.recordString(computed)} ${scope}`);
        checked += 1;
      }
      const records = [model.away, model.home].filter((side) => (side.standing?.computed.gp ?? 0) > 0).length;
      expect(model.recordsCaption, game.contestId).toBe([null, 'League record to date', 'League records to date'][records]);
    }
    expect(checked, 'a vacuous pass is a failure').toBeGreaterThan(d.getTeams().length);
  });

  it('the page says under the scoreboard when the records are from', async () => {
    const { GamePage } = await import('../../../../src/site/features/game/pages/GamePage');
    const pageOf = (wanted: (model: NonNullable<ReturnType<Model['buildGameView']>>) => boolean) => {
      const model = d.getGames().map((g) => m.buildGameViewOf(g.contestId)!).find(wanted)!;
      return renderToStaticMarkup(createElement(GamePage, { id: model.param }));
    };
    for (const caption of ['League records to date', 'League records after this game', 'League records going in']) {
      expect(pageOf((model) => model.recordsCaption === caption), caption).toContain(`<p class="sx-note mt-1">${caption}</p>`);
    }
    expect(pageOf((model) => model.recordsCaption === null)).not.toMatch(/League records? (to date|after|going in|as of)/);
  });
});
