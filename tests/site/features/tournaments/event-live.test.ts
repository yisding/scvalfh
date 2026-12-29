/**
 * "Live" on the tournament pages (src/site/features/tournaments/event/live-window.ts, LiveWords.tsx,
 * EventLiveWindow.tsx): a game the feed has in progress is called live only while the
 * event's 10-minute refreshes are running (src/domain/tournaments/event-crons.ts shortRefreshWindows), by the reader's
 * clock. Here: the clock, driven with a fake browser; that every live word and in-progress score ships hidden behind
 * `data-fest-live-only`, beside the words that stand without it, on the event's pages and on a club's page; that the
 * stylesheet shows one or the other; and that the committed events, once over, carry no clock and no live word at all.
 */
import { readFileSync } from 'node:fs';
import path from 'node:path';

import { createElement } from 'react';
import { renderToStaticMarkup } from 'react-dom/server';
import { describe, expect, it } from 'vitest';

import ClubNextSection from '../../../../src/site/features/tournaments/clubs/ClubNextSection';
import EventGameList from '../../../../src/site/features/tournaments/event/EventGameList';
import { NowOrNext } from '../../../../src/site/features/tournaments/event/LiveWords';
import { PlacementBox } from '../../../../src/site/features/tournaments/event/PlacementBracket';
import TeamGameList from '../../../../src/site/features/tournaments/event/TeamGameList';
import { buildEventModel } from '../../../../src/site/features/tournaments/event/model/build-model';
import { byDayAndSlot, gameRow } from '../../../../src/site/features/tournaments/event/model/game-rows';
import { placementGame } from '../../../../src/site/features/tournaments/event/model/placement-bracket';
import { teamCard } from '../../../../src/site/features/tournaments/event/model/team-card';
import { teamGame } from '../../../../src/site/features/tournaments/event/model/team-games';
import { type EventModel } from '../../../../src/site/features/tournaments/event/model/event-model';
import {
  FEST_LIVE_ATTR,
  LIVE_RECHECK_MS,
  liveWindowState,
  watchLiveWindows,
  type LiveWindow,
  type LiveWindowEnv,
} from '../../../../src/site/features/tournaments/event/live-window';
import { liveWindowsOf } from '../../../../src/site/features/tournaments/event/live-windows-of';
import { shortRefreshWindows } from '../../../../src/domain/tournaments/event-crons';
import {
  getFestival,
  getFestivalClubsFile,
  nitqSites,
} from '../../../../src/store/tournaments/live-event-files';
import { resolveFestivalClubs } from '../../../../src/domain/tournaments/event-clubs';
import { type FestivalKey } from '../../../../src/domain/tournaments/event-keys';
import { FESTIVAL_EVENTS } from '../../../../src/domain/tournaments/live-events';
import { type FestivalFile } from '../../../../src/domain/tournaments/event-file-schema';
import { festivalSlots } from '../../../../src/domain/tournaments/event-slots';
import { REPO } from '../../../support/helpers';
import { stripTags } from '../../../support/html-text';
import EventChrome from '../../../../src/site/features/tournaments/event/EventChrome';

const FILE = getFestival();
const render = (node: React.ReactElement) => renderToStaticMarkup(node);

/** A copy of the committed file, edited, as a model. */
function edited(edit: (file: FestivalFile) => void): EventModel {
  const file = structuredClone(FILE) as FestivalFile;
  edit(file);
  return buildEventModel(file, resolveFestivalClubs(file, getFestivalClubsFile()));
}

/** The text a reader gets with the live words hidden (no stamp on `<html>`) or shown (stamped). */
function shown(html: string, live: boolean): string {
  const hide = live ? 'data-fest-live-off' : 'data-fest-live-only';
  return stripTags(html.replace(new RegExp(`<(span|small|div)\\b[^>]*\\s${hide}=""[^>]*>.*?</\\1>`, 'g'), ''));
}

describe('the clock (liveWindowState, watchLiveWindows)', () => {
  const windows: LiveWindow[] = [
    [1_000, 2_000],
    [5_000, 6_000],
  ];

  it('is on inside a window (its end excluded) and names the next edge', () => {
    expect(liveWindowState(windows, 0)).toEqual({ on: false, changesAt: 1_000 });
    expect(liveWindowState(windows, 1_000)).toEqual({ on: true, changesAt: 2_000 });
    expect(liveWindowState(windows, 1_999)).toEqual({ on: true, changesAt: 2_000 });
    expect(liveWindowState(windows, 2_000)).toEqual({ on: false, changesAt: 5_000 });
    expect(liveWindowState(windows, 5_500)).toEqual({ on: true, changesAt: 6_000 });
    // After the last window: off, and nothing left to wait for.
    expect(liveWindowState(windows, 6_000)).toEqual({ on: false, changesAt: null });
    expect(liveWindowState([], 123)).toEqual({ on: false, changesAt: null });
  });

  /** A browser the watch can run in: `advance(ms)` moves the clock and fires a due timer. */
  function fakeBrowser(start: number) {
    const state = { now: start, on: null as boolean | null, timer: null as { fn: () => void; at: number } | null, visible: null as (() => void) | null };
    const waits: number[] = [];
    const env: LiveWindowEnv = {
      now: () => state.now,
      set: (on) => {
        state.on = on;
      },
      onVisible: (fn) => {
        state.visible = fn;
        return () => {
          state.visible = null;
        };
      },
      setTimeout: (fn, ms) => {
        waits.push(ms);
        state.timer = { fn, at: state.now + ms };
        return state.timer;
      },
      clearTimeout: (id) => {
        if (state.timer === id) state.timer = null;
      },
    };
    const advance = (ms: number) => {
      state.now += ms;
      const due = state.timer;
      if (due && due.at <= state.now) {
        state.timer = null;
        due.fn();
      }
    };
    return { env, state, waits, advance };
  }

  it('stamps at each edge, and leaves no timer once the last window is over', () => {
    const b = fakeBrowser(0);
    const stop = watchLiveWindows(windows, b.env);
    expect(b.state.on).toBe(false);
    b.advance(1_000);
    expect(b.state.on).toBe(true);
    b.advance(1_000);
    expect(b.state.on).toBe(false);
    b.advance(3_000);
    expect(b.state.on).toBe(true);
    b.advance(1_000);
    expect(b.state.on).toBe(false);
    expect(b.state.timer).toBeNull();
    expect(b.waits).toEqual([1_000, 1_000, 3_000, 1_000]);
    stop();
    expect(b.state.visible).toBeNull();
  });

  it('looks again when the tab is shown (a sleeping tab’s timer is late), and clears the stamp when stopped', () => {
    const b = fakeBrowser(1_500);
    const stop = watchLiveWindows(windows, b.env);
    expect(b.state.on).toBe(true);
    // The tab sleeps past the window's end without the timer firing.
    b.state.now = 3_000;
    b.state.visible!();
    expect(b.state.on).toBe(false);
    b.state.now = 5_200;
    b.state.visible!();
    expect(b.state.on).toBe(true);
    stop();
    expect(b.state.on).toBe(false);
    expect(b.state.timer).toBeNull();
  });

  it('never waits longer than LIVE_RECHECK_MS in one timer', () => {
    const b = fakeBrowser(0);
    watchLiveWindows([[10 * LIVE_RECHECK_MS, 11 * LIVE_RECHECK_MS]], b.env);
    expect(b.waits).toEqual([LIVE_RECHECK_MS]);
  });

  it('a page opened after the event: off at once, no timer', () => {
    const real = shortRefreshWindows(festivalSlots(FILE, FESTIVAL_EVENTS.festival.scheduleGameMinutes)).map((w) => [w.start, w.end] as const);
    expect(real.length).toBeGreaterThan(0);
    const b = fakeBrowser(Date.parse('2026-12-03T00:00:00Z'));
    watchLiveWindows(real, b.env);
    expect(b.state.on).toBe(false);
    expect(b.state.timer).toBeNull();
  });
});

describe('a game in progress on the pages', () => {
  // A pool game and a placement game put in progress, 1–0, on a copy of the file.
  const pool = FILE.games.find((g) => g.kind === 'pool')!;
  const final = FILE.games.find((g) => g.kind === 'placement' && g.sides.every((s) => s.teamId))!;
  const m = edited((f) => {
    for (const key of [pool.key, final.key]) {
      const g = f.games.find((x) => x.key === key)!;
      g.status = 'live';
      g.score = [1, 0];
    }
  });
  const livePool = m.file.games.find((g) => g.key === pool.key)!;
  const liveFinal = m.file.games.find((g) => g.key === final.key)!;
  const teamId = livePool.sides[0].teamId!;

  it('a schedule row: "Live" and the score so far are live-only; without them it is a game still to play', () => {
    const html = render(createElement(EventGameList, { games: [gameRow(m, livePool)] }));
    expect(html).toContain('<small data-fest-live-only="">Live</small>');
    expect(html.match(/class="sx-num sx-game-score"[^>]*data-fest-live-only=""/g)).toHaveLength(2);
    expect(shown(html, true)).toContain('Live');
    expect(shown(html, false)).not.toMatch(/Live|Final/);
    // A final's status and scores are never gated.
    const done = render(createElement(EventGameList, { games: [gameRow(m, FILE.games.find((g) => g.status === 'final' && g.key !== pool.key)!)] }));
    expect(done).toContain('<small>Final</small>');
    expect(done).not.toContain('data-fest-live');
  });

  it('a team’s row: the score so far while live, the start time otherwise; "Live" never in the note string', () => {
    const row = teamGame(m, livePool, teamId);
    expect(row.note ?? '').not.toContain('Live');
    const html = render(createElement(TeamGameList, { games: [row] }));
    expect(html).toContain(`<span class="sx-num"><span data-fest-live-only="">${row.score}</span> <span data-fest-live-off="">${row.time}</span></span>`);
    expect(html).toMatch(/<span data-fest-live-only="">Live( · )?<\/span>/);
    expect(shown(html, false)).not.toContain('Live');
    expect(shown(html, false)).toContain(row.time);
    expect(shown(html, true)).toContain('Live');
    expect(shown(html, true)).not.toContain(row.time);
  });

  it('a final’s box: "Live" and the score so far are live-only, and the box has no state until it is final', () => {
    const html = render(createElement(PlacementBox, { game: placementGame(m, liveFinal) }));
    expect(html).not.toContain('data-state');
    expect(html).toContain('<div class="sx-tie-note font-semibold text-ink" data-fest-live-only="">Live</div>');
    expect(html.match(/class="sx-num sx-tie-score" data-fest-live-only=""/g)).toHaveLength(2);
    expect(shown(html, false)).not.toContain('Live');
  });

  it('a team’s card says "Now" only while live, "Next" otherwise', () => {
    const card = teamCard(m, teamId);
    expect(card.next?.status).toBe('live');
    const html = render(createElement(NowOrNext, { live: true }));
    expect(html).toBe('<span data-fest-live-only="">Now</span><span data-fest-live-off="">Next</span>');
    expect([shown(html, true).trim(), shown(html, false).trim()]).toEqual(['Now', 'Next']);
    expect(render(createElement(NowOrNext, { live: false }))).toBe('Next');
  });

  it('a club’s page (its Next): the game is under its start time, and "Live" and the score so far are live-only', () => {
    const row = teamGame(m, livePool, teamId);
    const days = byDayAndSlot([livePool], () => row);
    const next = (windows: string | null) => ({
      kind: 'live' as const,
      key: m.base,
      anchor: 'festival-2026',
      event: m.event.id,
      name: m.event.title,
      href: m.base,
      when: 'Nov 26–28, 2026',
      place: null,
      start: m.file.tournament.startDate,
      status: 'Day 1 of 3',
      slugs: [row.team.slug],
      teams: [],
      games: 1,
      days,
      rows: [],
      fresh: { stamp: 's', url: `${m.base}/clubs`, read: 'Thu 3:42 PM ET', source: m.file.tournament.resultsUrl, windows },
    });
    const page = createElement(ClubNextSection, { club: row.team.clubName, next: { events: [next('0-1')], undated: [], datesRead: null } });
    const html = render(page);
    expect(html).toContain(`<span data-fest-live-only="">${row.score}</span>`);
    expect(shown(html, true)).toMatch(/\bLive\b/);
    expect(shown(html, false)).not.toMatch(/\bLive\b/);
    expect(shown(html, false)).not.toContain(row.score);
    expect(shown(html, false)).toContain(days[0]!.slots[0]!.clocks);
  });

  it('no component writes "Live" or "Now" from a status outside LiveWords and the gated spots', () => {
    const dir = path.join(REPO, 'src/site/features/tournaments');
    const source = (file: string) => readFileSync(path.join(dir, file), 'utf8');
    for (const file of ['event/TeamCard.tsx', 'event/pages/TeamPage.tsx']) {
      expect(source(file), file).not.toMatch(/'Now'/);
      expect(source(file), file).toContain('<NowOrNext live=');
    }
    // A club's page prints its games with the event's own list and starts the event's own clock.
    expect(source('clubs/ClubNextSection.tsx')).not.toMatch(/'(?:Now|Live)'|>\s*(?:Now|Live)\b/);
    expect(source('clubs/ClubNextSection.tsx')).toContain('<EventLiveWindow windows={e.fresh.windows} />');
    // The clock is each page's own, not the layout's, which a page left open across a refresh's deploy keeps.
    expect(source('event/EventChrome.tsx')).toContain('<EventLiveWindow windows={liveWindows} />');
    for (const page of ['ClubsPage', 'DivisionPage', 'HubPage', 'SchedulePage', 'TeamPage']) expect(source(`event/pages/${page}.tsx`), page).toContain('<EventChrome');
  });
});

/** Every tournament with pages: the three events, and each NITQ site posted (DESIGN §49.8). */
const ALL_KEYS: FestivalKey[] = ['festival', 'shootingstar', 'winterescape', ...nitqSites().map((s) => s.key)];

describe('the stylesheet and the layout', () => {
  const css = readFileSync(path.join(REPO, 'app/globals.css'), 'utf8');

  it('hides the live words without the stamp, and their stand-ins with it', () => {
    expect(css).toContain(`html:not([${FEST_LIVE_ATTR}]) [data-fest-live-only] { display: none; }`);
    expect(css).toContain(`html[${FEST_LIVE_ATTR}] [data-fest-live-off] { display: none; }`);
  });

  it('an event with no game in progress carries no clock; one with a game in progress carries its windows', () => {
    for (const event of ALL_KEYS) {
      const file = getFestival(event);
      const live = file.games.some((g) => g.status === 'live');
      const windows = liveWindowsOf(event);
      if (!live) expect(windows, event).toBeNull();
      else expect(windows, event).toMatch(/^\d+-\d+(,\d+-\d+)*$/);
    }
  });

  it('the 2026 festival and Shooting Star are over: every game is final, so no page has a live word or a clock', async () => {
    // The last refresh of each event (2026-11-28 and 2026-11-29) left every game final. Should a later season's
    // refresh run through this suite mid-event, the structural tests above still hold; this one is the 2026 record.
    for (const event of ALL_KEYS) {
      const file = getFestival(event);
      if (file.tournament.endDate > '2026-11-29') continue;
      expect(file.games.filter((g) => g.status !== 'final'), event).toEqual([]);
      expect(liveWindowsOf(event), event).toBeNull();
    }
    for (const event of ['festival', 'shootingstar'] as const) {
      const html = render(createElement(EventChrome, { title: 'T', current: 'overview', event }));
      expect(html).toContain('data-fest-stamp');
      expect(html).not.toContain('data-fest-live');
    }
  });
});
