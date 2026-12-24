/**
 * What the pages print of a game its host plays off campus (src/domain/off-campus/): the header, the row, the Next
 * card's line, the Details rail and the JSON-LD name the place the address is of, and never the host's campus. Over
 * built games, each entered in the table for this file only.
 */

import { createElement } from 'react';
import { renderToStaticMarkup } from 'react-dom/server';
import { afterAll, beforeAll, describe, expect, it } from 'vitest';

import { addressLine } from '../../../../src/domain/games/address-line';
import { schoolAddress } from '../../../../src/catalog/schools/schools';
import { getTeamBySlug } from '../../../../src/catalog/teams/teams';
import { OFF_CAMPUS } from '../../../../src/domain/off-campus/off-campus';
import type { OffCampusTable } from '../../../../src/domain/off-campus/shape';
import type { Game, GameSide } from '../../../../src/model/game';
import type { ContestId } from '../../../../src/model/ids';
import { gameJsonLd } from '../../../../src/site/features/game/game-json-ld';
import type { GameModel } from '../../../../src/site/features/game/game-view';
import { GameDetails } from '../../../../src/site/features/game/GameDetails';
import { GameFacts } from '../../../../src/site/features/game/ScoreBoard';
import type { Level } from '../../../../src/site/features/levels/level';
import type { LevelGameModel } from '../../../../src/site/features/levels/level-game-view';
import { LevelGameDetails } from '../../../../src/site/features/levels/LevelGameSections';
import { buildNextCard } from '../../../../src/site/features/teams/next-card';
import type { TeamLeagueCopy } from '../../../../src/site/features/teams/league-copy';
import { describeGame } from '../../../../src/site/shared/games/describe-game';
import { venueWords } from '../../../../src/site/shared/games/row-parts';
import { mapsSearchHref } from '../../../../src/site/words/maps-search-href';
import { game } from '../../../support/game-builder';
import { textOf } from '../../../support/html-text';

const built = (text: string | null): Game => {
  const g = game({ home: 'fremont', away: 'cupertino', date: '2026-09-29' });
  return { ...g, venue: { ...g.venue, text } };
};
const onCampus = built('Senior Night');
const atSchool = built(null);
const atPlace = built('@ Kezar Pavilion');
const nowhere = built('Los Altos Tournament');
const mistaken = built('Cupertino High School');

const GAMES = OFF_CAMPUS.games as Record<ContestId, OffCampusTable['games'][string]>;
const MISTAKEN = OFF_CAMPUS.mistakenNotes as Record<ContestId, OffCampusTable['mistakenNotes'][string]>;
const SOURCE = 'Fremont’s gym is closed this season';
const NOTE_SOURCE = 'The league has this game at Fremont; MaxPreps’ location note names the visitor’s school';

beforeAll(() => {
  GAMES[atSchool.contestId] = { at: 'los-altos', source: SOURCE, url: null };
  GAMES[atPlace.contestId] = { at: { place: 'Kezar Pavilion' }, source: SOURCE, url: null };
  GAMES[nowhere.contestId] = { at: null, source: SOURCE, url: null };
  MISTAKEN[mistaken.contestId] = { host: 'fremont', note: 'cupertino high school', source: NOTE_SOURCE, url: null };
});
afterAll(() => {
  for (const g of [atSchool, atPlace, nowhere]) delete GAMES[g.contestId];
  delete MISTAKEN[mistaken.contestId];
});

const FREMONT = schoolAddress('fremont');
const LOS_ALTOS = schoolAddress('los-altos');

describe('the header’s facts and the row', () => {
  const facts = (g: Game) => textOf(renderToStaticMarkup(createElement(GameFacts, { game: g }))).trim();
  const row = (g: Game) => venueWords(g, describeGame(g));

  it('name the school or the place the game is at, and nothing where nobody says', () => {
    expect(facts(onCampus)).toMatch(/ at Fremont, Sunnyvale$/);
    expect(facts(atSchool)).toMatch(/ at Los Altos$/);
    expect(facts(atPlace)).toMatch(/ at Kezar Pavilion$/);
    expect(facts(nowhere)).not.toMatch(/ at |Fremont/);
    expect([onCampus, atSchool, atPlace, nowhere].map(row)).toEqual(['at Fremont', 'at Los Altos', 'at Kezar Pavilion', null]);
  });

  it('a note that names the wrong school leaves the game at its host’s', () => {
    expect(facts(mistaken)).toMatch(/ at Fremont, Sunnyvale$/);
    expect(row(mistaken)).toBe('at Fremont');
  });
});

describe('the Next card', () => {
  it('has the place and its Directions for the host as for the visitor, and the host’s campus for neither', () => {
    for (const slug of ['fremont', 'cupertino']) {
      const next = (g: Game) => {
        const card = buildNextCard(getTeamBySlug(slug)!, g, [], '2026-09-01', { id: 'scval' } as TeamLeagueCopy);
        if (card.kind !== 'game') throw new Error(`the card is ${card.kind}`);
        return [card.place, card.chips.find((c) => c.label === 'Directions')?.href];
      };
      expect(next(atSchool)).toEqual(['Los Altos', mapsSearchHref(LOS_ALTOS)]);
      expect(next(atPlace)).toEqual(['Kezar Pavilion', undefined]);
      expect(next(nowhere)).toEqual([null, undefined]);
      expect(next(onCampus)[1]).toBe(mapsSearchHref(FREMONT));
    }
  });
});

/** Every Details rail: varsity's, and the one the JV and freshman pages share. */
const countsAs = { label: 'Non-league', detail: 'Counts in the overall record only.', classificationNote: null };
const side = (s: GameSide) => ({ name: s.name, label: s.name, team: null, sbliveUrl: null, view: { weight: 'none' } });
const model = (g: Game) =>
  ({
    game: g, home: { ...side(g.home), team: getTeamBySlug('fremont') }, away: side(g.away), display: describeGame(g), countsAs, resultLinks: [], links: [],
    canonical: '/game/x', contextLabel: 'Non-league', whenLabel: 'Tue Sep 29', league: null, source: null,
  }) as unknown;
const varsity = (g: Game) => renderToStaticMarkup(createElement(GameDetails, { model: model(g) as GameModel }));
const level = { key: 'jv', word: 'JV', title: 'JV', hasTables: true, teamAnchor: 'jv', howShown: { href: '/about', label: () => 'How' } } as unknown as Level;
const jv = (g: Game) => renderToStaticMarkup(createElement(LevelGameDetails, { level, model: model(g) as LevelGameModel }));

describe.each([['varsity', varsity], ['JV and freshman', jv]] as const)('the Details rail: %s', (_, html) => {
  const directions = (g: Game) => html(g).includes(mapsSearchHref(schoolAddress('fremont')).replaceAll('&', '&amp;'));

  it('has the address and Directions of the school the game is at, and what says so', () => {
    const text = textOf(html(atSchool));
    expect(text).toContain(addressLine(LOS_ALTOS));
    expect(text).toContain(`${SOURCE}.`);
    expect(text).not.toContain(addressLine(FREMONT));
    expect(html(atSchool)).toContain(mapsSearchHref(LOS_ALTOS).replaceAll('&', '&amp;'));
    expect(directions(atSchool)).toBe(false);
  });

  it('has neither for a place that is no registry school, or that nobody names', () => {
    for (const g of [atPlace, nowhere]) {
      expect(html(g)).not.toContain('maps/search');
      expect(textOf(html(g))).not.toContain(addressLine(FREMONT));
      expect(textOf(html(g))).toContain(`${SOURCE}.`);
      expect(textOf(html(g))).toContain(g.venue.text!);
    }
  });

  it('beside the host’s address prints the citation, not the note, where the note names the wrong school', () => {
    const text = textOf(html(mistaken));
    expect(text).toContain(addressLine(FREMONT));
    expect(directions(mistaken)).toBe(true);
    expect(text).toContain(`${NOTE_SOURCE}.`);
    expect(text).not.toContain('Cupertino High School');
    expect(textOf(html(onCampus))).toContain('Senior Night');
  });
});

describe('the JSON-LD', () => {
  const location = (g: Game) => gameJsonLd(model(g) as GameModel).location as { name: string; address?: { streetAddress: string } } | undefined;

  it('gives the school with its street address, the place by its name alone, and no location where nobody says', () => {
    expect(location(atSchool)).toMatchObject({ name: 'Los Altos', address: { streetAddress: LOS_ALTOS.street } });
    expect(location(atPlace)).toEqual({ '@type': 'Place', name: 'Kezar Pavilion' });
    expect(location(nowhere)).toBeUndefined();
    expect(location(onCampus)).toMatchObject({ address: { streetAddress: FREMONT.street } });
  });
});
