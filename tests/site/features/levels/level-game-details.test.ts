/**
 * The DETAILS block of a JV or freshman game's page (src/site/features/levels/LevelGameSections.tsx) says on whose word
 * the game has another host or another day than MaxPreps gives it, over a page of the bundled file given each in turn.
 */
import { createElement } from 'react';
import { renderToStaticMarkup } from 'react-dom/server';
import { describe, expect, it } from 'vitest';

import type { Game } from '../../../../src/model/game';
import { JV } from '../../../../src/site/features/levels/jv';
import { buildLevelGame, levelGameParams } from '../../../../src/site/features/levels/level-game-view';
import { LevelGameDetails } from '../../../../src/site/features/levels/LevelGameSections';
import { stripTags } from '../../../support/html-text';

const model = buildLevelGame(JV, levelGameParams(JV)[0].id)!;
const { hostCorrection: _host, dateCorrection: _date, ...plain } = model.game.provenance;
void _host;
void _date;

/** The block's text with `provenance` on the game. */
function details(provenance: Partial<Game['provenance']>): string {
  const game: Game = { ...model.game, provenance: { ...plain, ...provenance } };
  return stripTags(renderToStaticMarkup(createElement(LevelGameDetails, { level: JV, model: { ...model, game } })), '');
}

describe('LevelGameDetails', () => {
  it('cites the better source of the host, as a sentence', () => {
    const source = 'The stream is on Alpha’s NFHS channel; MaxPreps lists it at Beta';
    expect(details({ hostCorrection: { maxprepsHome: 'beta', source, url: null } })).toContain(`${source}.`);
    expect(details({})).not.toContain('MaxPreps lists it');
  });

  it('cites the better source of the day beside the day MaxPreps gives', () => {
    const html = details({ dateCorrection: { maxprepsDateLocal: '2026-09-09T16:00:00', maxprepsTimeTba: false, source: 'Alpha’s own schedule has it on Oct 8' } });
    expect(html).toContain('Date corrected from MaxPreps’ Sep 9 — Alpha’s own schedule has it on Oct 8.');
    expect(details({})).not.toContain('Date corrected');
  });
});
