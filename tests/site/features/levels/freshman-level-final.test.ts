/**
 * A freshman final MaxPreps lists level in a sport with no ties (basketball): the score is withheld
 * (src/domain/levels/tied-scores.ts), and the freshman pages must say why wherever the game is shown. The game page puts
 * the sentence among its notes and leaves out the status line that would contradict it; a team page's "Freshman
 * games" prints it under the row, as the JV list does.
 *
 * No committed file need hold such a game: the file here is the committed basketball file's teams with one built
 * game, read through the loader's own override (`SCVAL_FRESHMAN`).
 */
import { mkdtempSync, readFileSync, rmSync, writeFileSync } from 'node:fs';
import { tmpdir } from 'node:os';
import path from 'node:path';

import { createElement } from 'react';
import { renderToStaticMarkup } from 'react-dom/server';
import { afterAll, beforeAll, describe, expect, it, vi } from 'vitest';

import { REPO } from '../../../support/helpers';

const NOTE = /^MaxPreps lists this game as a 40-40 final, which a basketball game cannot be, and no other source has a score/;

describe('a level freshman final in basketball', () => {
  let dir: string;
  let view: typeof import('../../../../src/site/features/levels/freshman-view');
  let fr: typeof import('../../../../src/store/levels/freshman');
  let TeamFreshmanGames: typeof import('../../../../src/site/features/levels/TeamFreshmanGames').default;
  let gamePage: typeof import('../../../../src/site/features/levels/level-game-view');
  let FRESHMAN: typeof import('../../../../src/site/features/levels/freshman').FRESHMAN;
  let contestId: string;
  let homeSlug: string;

  beforeAll(async () => {
    vi.stubEnv('SCVAL_SPORT', 'basketball');
    vi.resetModules();
    const { TEAMS } = await import('../../../../src/catalog/teams/teams');
    const { game } = await import('../../../support/game-builder');
    const { countJv } = await import('../../../../src/domain/levels/level-file-schema');
    const committed = JSON.parse(readFileSync(path.join(REPO, 'data', 'basketball', 'freshman.json'), 'utf8')) as {
      teams: Parameters<typeof countJv>[0];
      [key: string]: unknown;
    };
    // Two schools of one league, level at 40 on a day long before the file was read, as MaxPreps would file it.
    const home = TEAMS[0];
    const away = TEAMS.find((t) => t.league === home.league && t.slug !== home.slug)!;
    const built = game({ home: home.slug, away: away.slug, date: '2026-11-20', hs: 40, as: 40, league: false, official: null });
    const level = { ...built, countsFor: null, postseason: null, provenance: { ...built.provenance, scores: 'maxpreps-api' as const } };
    const file = { ...committed, games: [level], counts: countJv(committed.teams, [level], []) };
    dir = mkdtempSync(path.join(tmpdir(), 'freshman-level-'));
    writeFileSync(path.join(dir, 'freshman.json'), JSON.stringify(file));
    vi.stubEnv('SCVAL_FRESHMAN', path.join(dir, 'freshman.json'));
    vi.resetModules();
    view = await import('../../../../src/site/features/levels/freshman-view');
    fr = await import('../../../../src/store/levels/freshman');
    TeamFreshmanGames = (await import('../../../../src/site/features/levels/TeamFreshmanGames')).default;
    gamePage = await import('../../../../src/site/features/levels/level-game-view');
    FRESHMAN = (await import('../../../../src/site/features/levels/freshman')).FRESHMAN;
    contestId = level.contestId;
    homeSlug = home.slug;
  }, 120_000);

  afterAll(() => {
    vi.unstubAllEnvs();
    vi.resetModules();
    rmSync(dir, { recursive: true, force: true });
  });

  it('is listed as a played game with no score', () => {
    const game = fr.getFreshmanGames().find((g) => g.contestId === contestId)!;
    expect(game.status).toBe('score-pending');
    expect([game.home.score, game.away.score]).toEqual([null, null]);
    expect(fr.getFreshmanLevelScoreNote(game)).toMatch(NOTE);
  });

  it('says why on the game’s page, once, and drops the status line that says no source has a score', () => {
    const model = gamePage.buildLevelGame(FRESHMAN, fr.getFreshmanGameSlug(contestId)!)!;
    expect(model.notes.filter((n) => NOTE.test(n))).toHaveLength(1);
    expect(model.scoreWithheld).toBe(true);
  });

  it('says why under the row of a team page’s freshman games', () => {
    const section = view.buildTeamFreshmanView(homeSlug)!;
    expect(section.rows).toHaveLength(1);
    expect(section.rows[0].differsNote).toMatch(NOTE);
    expect([section.played, section.noScore, section.toCome]).toEqual([0, 1, 0]);
    const html = renderToStaticMarkup(createElement(TeamFreshmanGames, { view: section, slug: homeSlug }));
    expect(html.match(/MaxPreps lists this game as a 40-40 final/g)).toHaveLength(1);
  });
});

describe('a freshman game whose score is not withheld', () => {
  it('keeps its status line, and its row carries no sentence', async () => {
    vi.stubEnv('SCVAL_SPORT', 'soccer');
    vi.resetModules();
    const view = await import('../../../../src/site/features/levels/freshman-view');
    const { FRESHMAN } = await import('../../../../src/site/features/levels/freshman');
    const { buildLevelGame, levelGameParams } = await import('../../../../src/site/features/levels/level-game-view');
    const fr = await import('../../../../src/store/levels/freshman');
    // Soccer has ties, so no level final is withheld, whatever the committed file holds.
    for (const { id } of levelGameParams(FRESHMAN)) expect(buildLevelGame(FRESHMAN, id)!.scoreWithheld, id).toBe(false);
    for (const team of fr.getFreshmanFile()?.teams ?? []) {
      for (const row of view.buildTeamFreshmanView(team.slug)?.rows ?? []) expect(row.differsNote, row.game.contestId).toBeNull();
    }
    vi.unstubAllEnvs();
    vi.resetModules();
  }, 120_000);
});
