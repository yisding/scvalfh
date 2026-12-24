/**
 * Games between two levels (src/domain/games/cross-level.ts): MaxPreps' "Non Varsity Opponent" in a varsity schedule
 * and "Non JV Opponent" in a JV schedule (and "Non Freshman Opponent" in a freshman one) are named in words, explained
 * on the game page, never a series, and count in no table or rating; and so is "Varsity Opponent", a varsity team
 * MaxPreps does not name.
 */
import { describe, expect, it } from 'vitest';

import {
  CROSS_LEVEL_SUB,
  NON_FRESHMAN_OPPONENT_ID,
  NON_JV_OPPONENT_ID,
  NON_VARSITY_OPPONENT_ID,
  VARSITY_OPPONENT_ID,
  crossLevelNote,
  crossLevelOpponentOf,
  crossLevelSub,
  isCrossLevelGame,
  withCrossLevelNames,
} from '../../../src/domain/games/cross-level';
import { buildJvGameView } from '../../../src/site/features/levels/jv-game-view';
import { levelGameTitle } from '../../../src/site/features/levels/level-game-view';
import { getSnapshot } from '../../../src/store/season/snapshot';
import { getJvClassification, getJvGameSlug, getJvGames } from '../../../src/store/levels/jv';
import { ratingGames } from '../../../src/domain/ratings/ratings';
import { TEAMS } from '../../../src/catalog/teams/teams';
import { game } from '../../support/game-builder';

describe('the cross-level placeholders', () => {
  it('are recognised by MaxPreps id, never by name', () => {
    expect(crossLevelOpponentOf(NON_VARSITY_OPPONENT_ID)?.kind).toBe('non-varsity');
    expect(crossLevelOpponentOf(NON_JV_OPPONENT_ID)?.kind).toBe('non-jv');
    expect(crossLevelOpponentOf(NON_FRESHMAN_OPPONENT_ID)?.kind).toBe('non-freshman');
    expect(crossLevelOpponentOf(VARSITY_OPPONENT_ID)?.kind).toBe('varsity-unnamed');
    expect(crossLevelOpponentOf('b6e1f3f8-f345-4829-80a4-0653a9a36a1d')).toBeUndefined(); // Tournament Opponent
    expect(crossLevelOpponentOf(null)).toBeUndefined();
  });

  it('renames only the placeholder side, and leaves every other game as it is', () => {
    const plain = game({ home: 'cupertino', away: 'los-gatos' });
    const cross = game({ home: 'cupertino', away: 'los-gatos', league: false });
    const placed = { ...cross, away: { ...cross.away, slug: null, teamId: NON_JV_OPPONENT_ID, name: 'Non JV Opponent' } };
    const [a, b] = withCrossLevelNames([plain, placed]);
    expect(a).toBe(plain);
    expect(b.away.name).toBe('Non-JV team');
    expect(b.home).toEqual(placed.home);
    expect(isCrossLevelGame(b)).toBe(true);
    expect(crossLevelNote(b, 'Cupertino')).toMatch(/^MaxPreps lists the opponent only as “Non JV Opponent”: Cupertino’s JV played/);
    expect(crossLevelNote(plain, 'Cupertino')).toBeNull();
    expect(CROSS_LEVEL_SUB).not.toBe('');
  });

  it('says which school a corrected side is from, and why the game is not its JV’s', () => {
    const source = 'The school’s own JV schedule does not list this game: its freshman team played it';
    const cross = game({ home: 'cupertino', away: 'los-gatos', league: false });
    const placed = {
      ...cross,
      away: { ...cross.away, slug: null, teamId: NON_JV_OPPONENT_ID, name: 'Non JV Opponent' },
      provenance: { ...cross.provenance, levelCorrection: { maxprepsName: 'Los Gatos', source } },
    };
    const [b] = withCrossLevelNames([placed]);
    expect(b.away.name).toBe('Non-JV team');
    expect(crossLevelSub(b)).toBe('From Los Gatos');
    expect(crossLevelSub(cross)).toBe(CROSS_LEVEL_SUB);
    expect(crossLevelNote(b, 'Cupertino')).toBe(
      `MaxPreps names the opponent as the JV team of Los Gatos. ${source}. The game counts in Cupertino’s JV record, but in no JV table.`,
    );
  });

  it('names a freshman schedule’s placeholder and says the game counts in the freshman record', () => {
    const cross = game({ home: 'cupertino', away: 'los-gatos', league: false });
    const placed = { ...cross, away: { ...cross.away, slug: null, teamId: NON_FRESHMAN_OPPONENT_ID, name: 'Non Freshman Opponent' } };
    const [b] = withCrossLevelNames([placed]);
    expect(b.away.name).toBe('Non-freshman team');
    expect(crossLevelNote(b, 'Cupertino')).toBe(
      'MaxPreps lists the opponent only as “Non Freshman Opponent”: Cupertino’s freshman team played a varsity, JV or ' +
        'club side it does not name. The game counts in Cupertino’s freshman record, as on MaxPreps.',
    );
  });

  it('names a varsity opponent MaxPreps does not as “Opponent not named”, never as a team of another level', () => {
    const plain = game({ home: 'cupertino', away: 'los-gatos', hs: 53, as: 72, league: false });
    const placed = { ...plain, away: { ...plain.away, slug: null, teamId: VARSITY_OPPONENT_ID, name: 'Varsity Opponent' } };
    const [b] = withCrossLevelNames([placed]);
    expect(b).toEqual({ ...placed, away: { ...placed.away, name: 'Opponent not named' } });
    expect(isCrossLevelGame(b), 'never one season series: another team each time').toBe(true);
    expect(crossLevelNote(b, 'Cupertino')).toBe(
      'MaxPreps lists the opponent only as “Varsity Opponent”: another varsity team, which it does not name. ' +
        'The game counts in Cupertino’s overall record, as on MaxPreps, but in no league table and no rating.',
    );
  });
});

describe('over the bundled files', () => {
  const varsity = getSnapshot().games.filter(isCrossLevelGame);
  const jv = getJvGames().filter(isCrossLevelGame);

  it('no placeholder is printed under MaxPreps’ name', () => {
    for (const g of [...varsity, ...jv]) {
      for (const side of [g.home, g.away]) expect(side.name).not.toMatch(/^(Non )?(Varsity|JV) Opponent$/);
    }
  });

  it('a cross-level game counts in no league table, no JV table and no rating', () => {
    for (const g of varsity) {
      expect(g.countsFor).toBeNull();
      expect(g.postseason).toBeNull();
    }
    for (const g of jv) expect(getJvClassification(g.contestId)?.kind).not.toBe('league');
    const rated = new Set(ratingGames(TEAMS, getSnapshot().games).map((g) => g.contestId));
    for (const g of varsity) expect(rated.has(g.contestId)).toBe(false);
  });

  it('a JV game page’s title says JV only of the JV side, never of the placeholder', () => {
    for (const g of jv) {
      const model = buildJvGameView(getJvGameSlug(g.contestId)!)!;
      const title = levelGameTitle(model);
      expect(title).not.toMatch(/Non-JV team JV/);
      const school = model.away.team ? model.away : model.home;
      expect(title).toContain(`${school.label} JV`);
    }
  });
});
