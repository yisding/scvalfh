/** Which cells the date bar shows, and its words for a day's games (src/site/features/schedule/scores-page-view.ts). */

import { describe, expect, it } from 'vitest';

import { dateBarView, dayCountWords } from '../../../../src/site/features/schedule/scores-page-view';

describe('the date bar’s cells (dateBarView, DESIGN §33)', () => {
  const DATES = ['2026-09-01', '2026-09-03', '2026-09-05', '2026-09-08', '2026-09-10', '2026-09-12', '2026-09-15', '2026-09-17', '2026-09-19'];

  it('shows the selected day and the six game days nearest to it, three each side, in date order', () => {
    const view = dateBarView(DATES, '2026-09-10', '2026-09-10');
    expect(view.cells.map((c) => c.date)).toEqual(DATES.slice(1, 8));
    expect(view.cells.map((c) => c.far)).toEqual([2, 1, null, null, null, 1, 2]);
    expect(view.cells.filter((c) => c.current).map((c) => c.date)).toEqual(['2026-09-10']);
    expect(view.cells.filter((c) => c.today).map((c) => c.date)).toEqual(['2026-09-10']);
    expect([view.previous, view.next]).toEqual(['2026-09-08', '2026-09-12']);
  });

  it('slides toward the side that has days left at either end of the season', () => {
    const first = dateBarView(DATES, '2026-09-01', '2026-09-10');
    expect(first.cells.map((c) => c.date)).toEqual(DATES.slice(0, 7));
    expect(first.previous).toBeNull();
    // The nearest two are the ones a phone shows beside the selected cell.
    expect(first.cells.map((c) => c.far)).toEqual([null, null, null, 1, 1, 2, 2]);
    const last = dateBarView(DATES, '2026-09-19', '2026-09-10');
    expect(last.cells.map((c) => c.date)).toEqual(DATES.slice(2));
    expect(last.next).toBeNull();
    expect(last.cells.map((c) => c.far)).toEqual([2, 2, 1, 1, null, null, null]);
  });

  it('keeps the selected day as a cell when it is not a game day (today on an off day)', () => {
    const view = dateBarView(DATES, '2026-09-11', '2026-09-11');
    expect(view.cells.map((c) => c.date)).toEqual(['2026-09-05', '2026-09-08', '2026-09-10', '2026-09-11', '2026-09-12', '2026-09-15', '2026-09-17']);
    expect(view.cells.find((c) => c.current)).toMatchObject({ date: '2026-09-11', today: true, far: null });
  });

  it('is the last seven game days once the season is over, with none selected and the arrow back to the last', () => {
    const view = dateBarView(DATES, '2026-09-28', '2026-09-28', true);
    expect(view.cells.map((c) => c.date)).toEqual(DATES.slice(2));
    expect(view.cells.some((c) => c.current || c.today)).toBe(false);
    expect(view.cells.map((c) => c.far)).toEqual([2, 2, 1, 1, null, null, null]);
    expect([view.previous, view.next]).toEqual(['2026-09-19', null]);
  });

  it('counts a day’s games in words, a game in progress at the last refresh among them (there is no live count)', () => {
    expect(dayCountWords([])).toBe('No games');
    expect(dayCountWords([{ status: 'final' }])).toBe('1 game');
    expect(dayCountWords([{ status: 'final' }, { status: 'scheduled' }])).toBe('2 games');
    expect(dayCountWords([{ status: 'live' }, { status: 'live' }, { status: 'final' }])).toBe('3 games');
  });
});
