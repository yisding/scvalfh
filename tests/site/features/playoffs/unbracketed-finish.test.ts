/**
 * unbracketedFinish (src/site/features/playoffs/unbracketed-view.ts): a team's last result in an event that publishes no
 * bracket, over built games of the volleyball build's one such league, the AAA, whose City playoffs these are the four
 * dates of: a first round, two semifinals and the final on the event's last day.
 */
import { afterAll, beforeAll, describe, expect, it, vi } from 'vitest';

import type { Game, PostseasonTag } from '../../../../src/model/game';

const NAME = 'AAA/CIF San Francisco City Section playoffs';
const TAG: PostseasonTag = { kind: 'league-postseason', leagueId: 'aaa', via: 'league-postseason-window' };

let played: (home: string, away: string, hs: number | null, as: number, date: string) => Game;
let finish: (slug: string, games: readonly Game[]) => { label: string; sentence: string } | null;
let games: Game[];

beforeAll(async () => {
  vi.stubEnv('SCVAL_SPORT', 'volleyball');
  vi.resetModules();
  const { game } = await import('../../../support/game-builder');
  const { unbracketedFinish } = await import('../../../../src/site/features/playoffs/unbracketed-view');
  const { getLeague } = await import('../../../../src/catalog/leagues/leagues');
  const { getTeamBySlug } = await import('../../../../src/catalog/teams/teams');
  const ps = getLeague('aaa').postseason;
  if (ps.kind !== 'unbracketed-tournament') throw new Error('the AAA’s City playoffs publish no bracket');
  expect([ps.name, ps.dates, ps.bracket]).toEqual([NAME, { first: '2026-10-28', last: '2026-11-03' }, null]);
  played = (home, away, hs, as, date) =>
    game({ home, away, ...(hs === null ? { status: 'scheduled' as const } : { hs, as }), date, league: false, official: null, postseason: TAG });
  finish = (slug, list) => unbracketedFinish(ps, 'aaa', list, getTeamBySlug(slug)!);
  games = [
    played('balboa-sf', 'wallenberg', 3, 0, '2026-10-28'),
    played('lowell', 'washington-sf', 1, 3, '2026-10-30'),
    played('lincoln-sf', 'balboa-sf', 3, 0, '2026-10-30'),
    played('lincoln-sf', 'washington-sf', 2, 3, '2026-11-03'),
  ];
}, 60_000);

afterAll(() => {
  vi.unstubAllEnvs();
  vi.resetModules();
});

describe('unbracketedFinish', () => {
  it('gives the event to the winner of the last day’s one game, and the runner-up its place', () => {
    const sentence = expect.stringMatching(new RegExp(`^${NAME} final, Tue Nov 3: Lincoln .*2, Washington 3, final\\. Washington won the title\\.$`));
    expect(finish('washington-sf', games)).toEqual({ label: `Won the ${NAME}`, sentence });
    expect(finish('lincoln-sf', games)).toEqual({ label: `Runner-up in the ${NAME}`, sentence });
  });

  it('gives a team that went out earlier its last result, not its first', () => {
    expect(finish('balboa-sf', games)).toEqual({
      label: `Lost in the ${NAME}`,
      sentence: expect.stringMatching(new RegExp(`^${NAME}, Fri Oct 30: Lincoln .*3, Balboa 0, final\\.$`)),
    });
    expect(finish('lowell', games)?.sentence).toBe(`${NAME}, Fri Oct 30: Lowell 1, Washington 3, final.`);
  });

  it('claims no title before the final has a result, nor from a last day with two games', () => {
    const before = [...games.slice(0, 3), played('lincoln-sf', 'washington-sf', null, 0, '2026-11-03')];
    expect(finish('washington-sf', before)).toEqual({ label: `In the ${NAME}`, sentence: `${NAME}, Fri Oct 30: Lowell 1, Washington 3, final.` });
    const two = finish('washington-sf', [...games, played('balboa-sf', 'lowell', 3, 1, '2026-11-03')]);
    expect(two?.label).toBe(`In the ${NAME}`);
    expect(two?.sentence).not.toMatch(/title| final, /);
  });

  it('is null for a team with no result in the event, and for another league’s or another week’s game', () => {
    expect(finish('galileo', games)).toBeNull();
    const elsewhere = games.map((g) => ({ ...g, postseason: { ...TAG, leagueId: 'psal' } as PostseasonTag }));
    expect(finish('lowell', elsewhere)).toBeNull();
    expect(finish('lowell', [played('lowell', 'washington-sf', 1, 3, '2026-10-26')])).toBeNull();
  });

  it('prints no bracket word and no seed', () => {
    for (const slug of ['washington-sf', 'lincoln-sf', 'balboa-sf', 'lowell', 'wallenberg']) {
      const words = finish(slug, games)!;
      expect(`${words.label} ${words.sentence}`, slug).not.toMatch(/bracket|seed|eliminat/i);
    }
  });
});
