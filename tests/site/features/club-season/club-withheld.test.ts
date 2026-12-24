/**
 * The day pages and the hub's league blocks over a copy of the committed file with results withheld (DESIGN §41.3,
 * §41.9; docs/design/club-season-plan.md, "Ready to build", item 5a): a day whose matches are all in hidden rounds is
 * named nowhere, and with the event's flag off no day, standing or place is. Its own file: each case reloads the league
 * modules, and sharing a worker with club-league.test.ts took it past the memory the machine gives one.
 */
import { readFileSync } from 'node:fs';
import path from 'node:path';
import { createElement } from 'react';
import { renderToStaticMarkup } from 'react-dom/server';
import { afterAll, describe, expect, it, vi } from 'vitest';

import { REPO } from '../../../support/helpers';
import { restoreBuild, stubBuild } from '../../../support/home-build';
import { renderAsync } from '../../../support/render-async';
import { NCVA_EVENTS } from '../../../../src/domain/club-season/ncva-events';
import { loadNcvaEvent } from '../../../../src/domain/club-season/ncva-event-schema';
import { pacificDay } from '../../../../src/domain/club-season/ncva-event-schema';
import { leagueViews } from '../../../support/club-league-views';

type Ncva = typeof import('../../../../src/store/club-season/ncva');
type Entry = import('../../../../src/domain/club-season/ncva-event-files').NcvaEventEntry;
// eslint-disable-next-line @typescript-eslint/no-explicit-any
type Raw = any;

const RAW_FILE = path.join(REPO, 'data/volleyball/ncva-power-league-2025-26.json');
const rawFile = (): Raw => JSON.parse(readFileSync(RAW_FILE, 'utf8'));
const textOf = (html: string) => html.replace(/<[^>]+>/g, ' ').replace(/&#x27;|&#39;/g, "'").replace(/&amp;/g, '&').replace(/\s+/g, ' ');

/**
 * Hides rounds as the fetch does: their matches lose sets, points, winner and loser; their age groups' standings go.
 */
function hideAsFetched(f: Raw, rounds: Set<number>, eventOff: boolean): Raw {
  if (eventOff) f.event.resultsPublic = false;
  for (const r of f.rounds) if (rounds.has(r.id)) r.resultsPublic = false;
  const pool = new Map(f.pools.map((p: Raw) => [p.id, p]));
  const group = new Map(f.groups.map((g: Raw) => [g.id, g]));
  const hiddenAgeGroups = new Set(f.rounds.filter((r: Raw) => eventOff || rounds.has(r.id)).map((r: Raw) => r.ageGroupId));
  for (const m of f.matches) {
    const roundId = (group.get((pool.get(m.poolId) as Raw).groupId) as Raw).roundId;
    if (eventOff || rounds.has(roundId)) Object.assign(m, { points: [], winner: null, loser: null, one: { ...m.one, sets: null }, two: { ...m.two, sets: null } });
  }
  f.standings = f.standings.filter((x: Raw) => !hiddenAgeGroups.has(x.ageGroupId));
  return f;
}

/** The volleyball build with the loader giving `make`'s entries; the league modules imported after it. */
async function withEntries(make: (ncva: Ncva) => Entry[]) {
  stubBuild('volleyball');
  const actual = await vi.importActual<Ncva>('../../../../src/store/club-season/ncva');
  const list = make(actual);
  vi.doMock('../../../../src/store/club-season/ncva', async (original) => ({
    ...(await original<Ncva>()),
    ncvaEvents: () => list,
    ncvaEventFile: (key: string, season: string) => list.find((e) => e.info.key === key && e.season === season),
  }));
  return {
    list,
    view: await leagueViews(),
    round: await import('../../../../src/site/features/club-season/pages/RoundPage'),
    team: await import('../../../../src/site/features/club-season/pages/TeamSeasonPage'),
    age: await import('../../../../src/site/features/club-season/pages/AgeGroupPage'),
  };
}

function restoreLoader() {
  vi.doUnmock('../../../../src/store/club-season/ncva');
  restoreBuild();
}

describe('the day pages and the hub with results withheld', () => {
  afterAll(restoreLoader);

  async function load(make: (f: Raw) => Raw) {
    const w = await withEntries(() => [
      { info: NCVA_EVENTS[0], season: '2025-26', fileName: 'x.json', file: loadNcvaEvent('withheld', make(rawFile())) },
    ]);
    return {
      ...w,
      hub: await import('../../../../src/site/features/club-season/league/hub-view'),
      yours: await import('../../../../src/site/features/club-season/league/your-teams-view'),
      hubParts: await import('../../../../src/site/features/club-season/league/HubParts'),
      day: await import('../../../../src/site/features/club-season/league/day-view'),
      dayPage: await import('../../../../src/site/features/club-season/pages/DayPage'),
      yourTeams: await import('../../../../src/site/features/club-season/pages/YourTeamsPage'),
    };
  }
  const hubText = async (w: Awaited<ReturnType<typeof load>>) =>
    w.list.map((e) => renderToStaticMarkup(createElement(w.hubParts.HubLeagueBlock, { league: w.hub.hubLeague(e) }))).join('') +
    renderToStaticMarkup(createElement(w.hubParts.HubYourTeams)) +
    (await renderAsync(createElement(w.yourTeams.YourTeamsPage)));

  it('names no day whose matches are all in hidden rounds, on any page or in the hub', async () => {
    // Hide every round that plays on the first day: that day then holds hidden matches only.
    let first = '';
    const w = await load((f) => {
      const pool = new Map(f.pools.map((p: Raw) => [p.id, p]));
      const group = new Map(f.groups.map((g: Raw) => [g.id, g]));
      first = f.matches.map((m: Raw) => pacificDay(m.start)).sort()[0];
      const rounds = new Set<number>();
      for (const m of f.matches) if (pacificDay(m.start) === first) rounds.add((group.get((pool.get(m.poolId) as Raw).groupId) as Raw).roundId);
      return hideAsFetched(f, rounds, false);
    });
    expect(w.day.dayParams().map((p) => p.date)).not.toContain(first);
    expect(w.day.buildDayView('2025-26', first)).toBeNull();
    const text = await hubText(w);
    expect(text).not.toContain(`/day/${first}`);
    const heading = w.view.dayHeading(first);
    expect(textOf(text)).not.toContain(heading);
    for (const p of w.day.dayParams()) {
      const t = textOf(renderToStaticMarkup(createElement(w.dayPage.DayPage, { season: p.season, date: p.date })));
      expect(t).not.toContain(heading);
    }
    // A card gives no place or standing in any wording: it has the fields of its team page's head and a day, nothing
    // else.
    const cards = w.yours.hubFollow(w.list).cards;
    expect(cards.length).toBeGreaterThan(0);
    for (const c of cards) expect(Object.keys(c).sort()).toEqual(['day', 'entry', 'facts', 'former', 'href', 'name', 'slug']);
    const yours = await renderAsync(createElement(w.yourTeams.YourTeamsPage));
    expect(textOf(yours)).not.toMatch(/\b\d+(st|nd|rd|th)\b|\bplace\b|standing/i);
    // Every card a team in a season, once; the line for a list of teams with no page ships hidden, with its stylesheet.
    const keys = [...yours.matchAll(/<li hidden="" data-club-card="([^"]+)"/g)].map((m) => m[1]);
    expect(keys).toHaveLength(cards.length);
    expect(new Set(keys).size).toBe(keys.length);
    expect(keys.every((k) => /^2025-26\/[a-z0-9-]+$/.test(k))).toBe(true);
    expect(yours).toMatch(/<p hidden="" data-club-stale=""[^>]*>None of the teams saved in this browser has a page on this site\./);
    expect(yours).toContain('[data-club-stale][hidden]{display:var(--sx-club-stale,none)!important}');
  }, 120_000);

  it('names no day, standing or place with the event’s flag off, and a team’s card says nothing of a match', async () => {
    const w = await load((f) => hideAsFetched(f, new Set(), true));
    expect(w.day.dayParams()).toEqual([]);
    const text = await hubText(w);
    expect(text).not.toContain('/day/');
    expect(textOf(text)).toContain('the NCVA had not made this league’s results public');
    expect(textOf(text)).not.toMatch(/\b\d+(st|nd|rd|th)\b|Final standings|Next day|Day of play|Most recent day|Last day/);
    expect(w.yours.hubFollow(w.list).cards.every((c) => c.day === null)).toBe(true);
  }, 120_000);

  it('says neither finished nor anything ahead when the last day’s rounds are withheld (a league that is past its shown days)', async () => {
    let last = '';
    const w = await load((f) => {
      const pool = new Map(f.pools.map((p: Raw) => [p.id, p]));
      const group = new Map(f.groups.map((g: Raw) => [g.id, g]));
      last = f.matches.map((m: Raw) => pacificDay(m.start)).sort().at(-1);
      const rounds = new Set<number>();
      for (const m of f.matches) if (pacificDay(m.start) === last) rounds.add((group.get((pool.get(m.poolId) as Raw).groupId) as Raw).roundId);
      return hideAsFetched(f, rounds, false);
    });
    const block = w.hub.hubLeague(w.list[0]);
    expect(block.state).toBe('partial');
    expect(block.status).not.toMatch(/finished/i);
    const text = textOf(await hubText(w));
    expect(text.match(/Final standings|Next day (of play|listed)|\bahead\b|The league is finished/)).toBeNull();
    expect(text).not.toContain(w.view.dayHeading(last));
    expect(text).not.toContain(`/day/${last}`);
  }, 120_000);
});
