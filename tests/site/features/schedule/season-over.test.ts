/**
 * The Scores page once the season is over (src/store/season/phase.ts isSeasonOver). The refreshes stop then, so the
 * snapshot's day is the day they stopped, and a reader comes weeks later: no page may call that day "Today". On
 * 2026-12-30 the home page still read "Today, Nov 28" and "No games today."
 */
import type { ReactElement } from 'react';
import { renderToStaticMarkup } from 'react-dom/server';
import { beforeAll, describe, expect, it } from 'vitest';

import { stubFinal2026Snapshot } from '../../../support/helpers';
import { textOf } from '../../../support/html-text';
import { importSeason, type Season } from '../../../support/season';
import { seasonWindowBounds } from '../../../../src/catalog/leagues/league-rules';

stubFinal2026Snapshot();

/** Noon in California on the last day the refreshes run, and the day after it. */
const LAST_REFRESHES = `${seasonWindowBounds().end}T20:00:00.000Z`;
const AFTER = new Date(Date.parse(LAST_REFRESHES) + 86_400_000).toISOString();

let data: Season;
let header: (now: string) => string;
let home: string;
let schedule: string;
let lastDay: string;
let league: string;

beforeAll(async () => {
  data = await importSeason();
  const { default: HomeScoreDay } = await import('../../../../src/site/features/home/HomeScoreDay');
  const { ScoreDay } = await import('../../../../src/site/features/schedule/ScoreDay');
  const { LeagueSchedulePage } = await import('../../../../src/site/features/schedule/pages/LeagueSchedulePage');
  const { SiteHeader } = await import('../../../../src/site/shell/SiteHeader');
  const html = (element: ReactElement) => renderToStaticMarkup(element);
  header = (now) => html(SiteHeader({ snapshotAt: '2026-11-20T20:00:00.000Z', now }));
  home = html(HomeScoreDay());
  schedule = html(ScoreDay({ date: data.getToday() }));
  lastDay = html(ScoreDay({ date: data.getGameDates().at(-1)! }));
  league = html(LeagueSchedulePage({ league: 'scval' }));
}, 600_000);

const cells = (html: string) => [...html.matchAll(/<a\b[^>]*\bclass="sx-day"[^>]*>/g)].map((m) => m[0]);

describe('while the refreshes still run', () => {
  // Between two rounds of the State playoffs no game is listed, though every league is done: volleyball, Nov 18-21, 2026.
  it('the season is not over, though every league is done and no game is left', () => {
    expect(data.getSitePhase()).toBe('complete');
    expect(data.getGameDates().at(-1)! < data.getToday()).toBe(true);
    expect(data.isSeasonOver(LAST_REFRESHES)).toBe(false);
  });

  it('the header warns of old scores', () => {
    expect(header(LAST_REFRESHES)).toContain('aria-label="Data freshness"');
  });
});

describe('once the season is over', () => {
  it('is what the frozen season is, from the day after the last refreshes', () => {
    expect(data.isSeasonOver(AFTER)).toBe(true);
  });

  it('the header warns of nothing: the updates stopped on purpose', () => {
    expect(header(AFTER)).not.toContain('Data freshness');
  });

  it('no page says "today", or carries the days that would move it', () => {
    for (const html of [home, schedule, lastDay, league]) {
      expect(textOf(html)).not.toMatch(/\btoday\b/i);
      expect(html).not.toMatch(/data-today|data-ahead-day|data-day-current-only|data-day-behind-only|sxDay/);
    }
  });

  it('today’s view says so, over the latest results', () => {
    for (const html of [home, schedule]) {
      expect(html).toContain('<p class="sx-empty">The Fall 2026 season is over.</p>');
      expect(html).toContain('>Latest results');
      expect(html).not.toContain('Next up');
    }
    expect(textOf(schedule.match(/<h1[^>]*>[\s\S]*?<\/h1>/)![0]).trim()).toBe('Final scores');
  });

  it('its date bar has the last game days, each linking its own page, and none selected', () => {
    expect(cells(schedule).length).toBeGreaterThan(7);
    for (const cell of cells(schedule)) {
      expect(cell).toMatch(/ href="\/scores\/\d{4}-\d{2}-\d{2}"/);
      expect(cell).not.toContain('aria-current');
    }
    expect(cells(schedule).some((cell) => cell.includes(`/scores/${data.getGameDates().at(-1)}"`))).toBe(true);
  });

  it('a game day’s own page is as it was, with that day selected', () => {
    expect(cells(lastDay).filter((cell) => cell.includes('aria-current="date"')).length).toBeGreaterThan(0);
  });
});
