/**
 * The NCVA league's pages in the volleyball build (DESIGN §41; docs/MULTI-SPORT.md, "Ready to build", item 5a): every
 * age group page, every round page and every team season page the build prerenders, rendered here from the committed
 * event file.
 *
 *   - one h1 a page; no heading level skipped;
 *   - the volleyball copy rule (scripts/checks/lib/copy/other-sport-words.ts) over what each page shows and its title and description, with
 *     the league's proper nouns the gate itself exempts;
 *   - the stamp on every page, and no "Live";
 *   - a team page's title and description name no player of its roster (every player the league roster names, DESIGN
 *     §43, not only the tracked ones), its players are headed "Roster", and it names no coach or work assignment;
 *   - every link to a team season page goes to a page the build makes;
 *   - every team page's title is its own, and a team with no match says so and promises none;
 *   - another build makes none of them.
 *
 * Then the committed file changed as the fetch would change it, the loader stubbed (each case its own describe):
 *
 *   - a round hidden that a later public round's seats name: no place or outcome of it on any page;
 *   - the event's flag off: every team page says its matches and standing are not shown, and promises none, and
 *   - one season with two events holding the same teams: one page a team, an h2 per event, the players once.
 *     with the event's flag off, the prerender gate (scripts/checks/lib/prerender/club-season-pages.ts) holds a team page to the
 *     not-shown note, not to a count it does not print.
 *
 * More states of the file, the pull request's review's, are tests/site/features/club-season/club-league-states.test.ts (a file of their own,
 * so one test worker does not hold every reshaped league at once).
 *
 * Structural only: no count of the file is pinned (tests/data/ncva-club-season-data.test.ts holds the file's invariants).
 */
import { readFileSync } from 'node:fs';
import path from 'node:path';
import { createElement } from 'react';
import { renderToStaticMarkup } from 'react-dom/server';
import { afterAll, beforeAll, describe, expect, it, vi } from 'vitest';

import { restoreBuild, stubBuild } from '../../../support/home-build';
import { REPO } from '../../../support/helpers';
import { renderAsync } from '../../../support/render-async';
import { NCVA_EVENTS } from '../../../../src/domain/club-season/ncva-events';
import { loadNcvaEvent } from '../../../../src/domain/club-season/ncva-event-schema';

type View = typeof import('../../../../src/site/features/club-season/league-view');

interface Rendered {
  path: string;
  html: string;
  title: string;
  description: string;
}

function headingLevels(html: string): number[] {
  return [...html.matchAll(/<h([1-6])[\s>]/g)].map((m) => Number(m[1]));
}

describe('the NCVA league pages in the volleyball build', () => {
  let view: View;
  let rules: typeof import('../../../../scripts/checks/lib/built-html') & typeof import('../../../../scripts/checks/lib/copy/other-sport-words');
  let properNouns: string[];
  /** A page's text with every team's and club's name taken out: a name is the club's ('Live Wire 16', 'Coach Matt'). */
  let ownWords: (text: string) => string;
  const pages: Rendered[] = [];
  /** `players`: every name of the page's roster; `tracked`: those of them with a school. */
  const teamPages: (Rendered & { players: string[]; tracked: number })[] = [];

  beforeAll(async () => {
    stubBuild('volleyball');
    view = await import('../../../../src/site/features/club-season/league-view');
    rules = { ...(await import('../../../../scripts/checks/lib/built-html')), ...(await import('../../../../scripts/checks/lib/copy/other-sport-words')) };
    const age = await import('../../../../src/site/features/club-season/pages/AgeGroupPage');
    const round = await import('../../../../src/site/features/club-season/pages/RoundPage');
    const team = await import('../../../../src/site/features/club-season/pages/TeamSeasonPage');
    const day = await import('../../../../src/site/features/club-season/pages/DayPage');
    const dayView = await import('../../../../src/site/features/club-season/day-view');
    const { ncvaEvents } = await import('../../../../src/store/club-season/ncva');
    // The gate's own exemption (scripts/checks/lib/copy/printed-names.ts ncvaNames): a team or club name the rule would hit.
    // And its other one, since a tracked player's row prints what her school's roster does (DESIGN §43.6): her own
    // profile in another sport ("SportsRecruits basketball profile") is a fact about her, not this site's copy.
    const { everyAccount } = await import('../../../../src/store/players/player-index');
    const { profileLabel } = await import('../../../../src/site/shared/players/profile-links');
    properNouns = [
      ...ncvaEvents().flatMap((e) => e.file.teams.flatMap((t) => [t.name, t.club ?? ''])),
      ...everyAccount()
        .filter((x) => x.sport !== undefined)
        .map((x) => profileLabel(x)),
    ].filter((n) => n !== '' && rules.noTiesSportClaims(n, []).length > 0);

    const names = [
      ...new Set(ncvaEvents().flatMap((e) => e.file.teams.flatMap((t) => [t.name, t.club ?? '', ...t.rows.flatMap((r) => [r.name, r.club ?? ''])]))),
    ]
      .filter((n) => n !== '')
      .sort((a, b) => b.length - a.length);
    ownWords = (text) => names.reduce((t, n) => t.split(n).join(' '), text);

    for (const p of view.ageGroupParams()) {
      const meta = age.ageGroupMetadata(p.season, p.key, p.ageGroup);
      pages.push({
        path: `/club-season/${p.season}/${p.key}/${p.ageGroup}`,
        html: renderToStaticMarkup(createElement(age.AgeGroupPage, { season: p.season, keyParam: p.key, ageGroup: p.ageGroup })),
        title: String(meta.title),
        description: String(meta.description),
      });
    }
    for (const p of view.roundParams()) {
      const meta = round.roundMetadata(p.season, p.key, p.ageGroup, p.round);
      pages.push({
        path: `/club-season/${p.season}/${p.key}/${p.ageGroup}/${p.round}`,
        html: renderToStaticMarkup(createElement(round.RoundPage, { season: p.season, keyParam: p.key, ageGroup: p.ageGroup, round: p.round })),
        title: String(meta.title),
        description: String(meta.description),
      });
    }
    for (const p of dayView.dayParams()) {
      const meta = day.dayMetadata(p.season, p.date);
      pages.push({
        path: `/club-season/${p.season}/day/${p.date}`,
        html: renderToStaticMarkup(createElement(day.DayPage, { season: p.season, date: p.date })),
        title: String(meta.title),
        description: String(meta.description),
      });
    }
    // The followed teams' page (DESIGN §41.8): rendered like the others.
    const yours = await import('../../../../src/site/features/club-season/pages/YourTeamsPage');
    const yoursMeta = yours.yourTeamsMetadata();
    pages.push({
      path: '/club-season/your-teams',
      html: await renderAsync(createElement(yours.YourTeamsPage)),
      title: String(yoursMeta.title),
      description: String(yoursMeta.description),
    });
    for (const p of view.teamParams()) {
      const meta = team.teamSeasonMetadata(p.slug, p.season, p.team);
      const roster = view.buildTeamView(p.slug, p.season, p.team, 'varsity rosters and JV lists')!.roster;
      const players = roster.rows.map((x) => x.name);
      const rendered = {
        path: `/clubs/${p.slug}/${p.season}/${p.team}`,
        html: await renderAsync(createElement(team.TeamSeasonPage, { slug: p.slug, season: p.season, team: p.team })),
        title: String(meta.title),
        description: String(meta.description),
        players,
        tracked: roster.withSchool,
      };
      pages.push(rendered);
      teamPages.push(rendered);
    }
  }, 120_000);

  afterAll(restoreBuild);

  it('renders every page the build prerenders', () => {
    expect(view.ageGroupParams().length).toBeGreaterThan(0);
    expect(view.roundParams().length).toBeGreaterThan(0);
    expect(pages.some((p) => p.path.includes('/day/'))).toBe(true);
    expect(teamPages.length).toBeGreaterThan(0);
    for (const p of pages) expect(p.html.length, p.path).toBeGreaterThan(0);
  });

  it('has a followed teams’ page that is noindex, holds one hidden card for each team page and an empty state', async () => {
    const yours = pages.find((p) => p.path === '/club-season/your-teams')!;
    const meta = (await import('../../../../src/site/features/club-season/pages/YourTeamsPage')).yourTeamsMetadata();
    expect(meta.robots).toEqual({ index: false, follow: false });
    const cards = [...yours.html.matchAll(/<li hidden="" data-club-card="([^"]+)"/g)].map((m) => m[1]);
    expect(cards).toHaveLength(new Set(teamPages.map((p) => p.path)).size);
    expect(new Set(cards).size).toBe(cards.length);
    expect(yours.html).toContain('data-club-empty');
    // Every card links its team's page and a team of the build's pages is a card.
    for (const p of teamPages) expect(yours.html, p.path).toContain(`href="${p.path}"`);
  });

  it('ships a day page’s "Teams you follow" block hidden, so a reader who follows nothing sees none of it', () => {
    const days = pages.filter((p) => p.path.includes('/day/'));
    expect(days.length).toBeGreaterThan(0);
    for (const p of days) expect(p.html, p.path).toMatch(/<section hidden="" data-club-yours="" aria-labelledby="your-teams"/);
  });

  it('gives every page one h1 and skips no heading level', () => {
    for (const p of pages) {
      const levels = headingLevels(p.html);
      expect(levels.filter((l) => l === 1), p.path).toHaveLength(1);
      expect(levels[0], p.path).toBe(1);
      for (let i = 1; i < levels.length; i++) expect(levels[i] - levels[i - 1], `${p.path} h${levels[i]}`).toBeLessThanOrEqual(1);
    }
  });

  it('passes the volleyball copy rule on every page, its title and its description', () => {
    for (const p of pages) {
      const shown = `${rules.visibleText(p.html)}\n${rules.attributeText(p.html)}\n${p.title}\n${p.description}`;
      expect(rules.noTiesSportClaims(shown, properNouns), p.path).toEqual([]);
    }
  });

  it('prints no three-digit set score in any view or on any page (a mistyped set prints words, not points)', () => {
    const pointsOf = (v: unknown, out: string[]): string[] => {
      if (Array.isArray(v)) for (const x of v) pointsOf(x, out);
      else if (v && typeof v === 'object')
        for (const [k, x] of Object.entries(v)) {
          if (k === 'points' && typeof x === 'string') out.push(x);
          else pointsOf(x, out);
        }
      return out;
    };
    const shown: string[] = [];
    for (const p of view.roundParams()) pointsOf(view.buildRoundView(p.season, p.key, p.ageGroup, p.round), shown);
    for (const p of view.teamParams()) pointsOf(view.buildTeamView(p.slug, p.season, p.team, ''), shown);
    expect(shown.length).toBeGreaterThan(0);
    for (const s of shown) expect(s).toMatch(/^(?:\d{1,2}-\d{1,2}|score mistyped at the source)(?:, (?:\d{1,2}-\d{1,2}|score mistyped at the source))*$/);
    // A page's own words can hold three-digit ranges ('Seeds 96-128'): on the pages, look for the mistyped sets themselves.
    const mistyped = view
      .leagueEntries()
      .flatMap((e) => e.file.matches.flatMap((m) => m.points))
      .filter(([a, b]) => a > 99 || b > 99)
      .flatMap(([a, b]) => [`${a}-${b}`, `${b}-${a}`]);
    for (const p of pages) {
      const text = rules.visibleText(p.html);
      for (const set of mistyped) expect(text, `${p.path} ${set}`).not.toMatch(new RegExp(`(?<![\\d-])${set}(?![\\d-])`));
    }
  });

  it('says each match’s day on a round played on more than one day, and no day on a one-day round', () => {
    const matchesOf = (round: NonNullable<ReturnType<View['buildRoundView']>>) =>
      round.groups.flatMap((g) => g.pools.flatMap((p) => (p.kind === 'bracket' ? p.columns.flat() : p.matches)));
    const pacific = (iso: string) => new Intl.DateTimeFormat('en-US', { timeZone: 'America/Los_Angeles', month: 'short', day: 'numeric' }).format(new Date(iso));
    let multi = 0;
    let single = 0;
    let splitPools = 0;
    for (const p of view.roundParams()) {
      const round = view.buildRoundView(p.season, p.key, p.ageGroup, p.round)!;
      const matches = matchesOf(round);
      const days = new Set(matches.map((m) => pacific(m.dateTime)));
      const where = `${p.ageGroup}/${p.round}`;
      if (days.size > 1) {
        multi += 1;
        // Each row's day is its own start's Pacific day, not the round's first.
        for (const m of matches) expect(m.day, `${where} ${m.key}`).toBe(pacific(m.dateTime));
        for (const g of round.groups) for (const pool of g.pools) {
          const own = pool.kind === 'bracket' ? pool.columns.flat() : pool.matches;
          if (new Set(own.map((m) => m.day)).size > 1) splitPools += 1;
        }
        // And the page prints it: every day of the round is on the page beside a match.
        const page = pages.find((x) => x.path === `/club-season/${p.season}/${p.key}/${p.ageGroup}/${p.round}`)!;
        const text = rules.visibleText(page.html);
        const count = (needle: string) => text.split(needle).length - 1;
        for (const day of days) {
          const rows = matches.filter((m) => m.day === day).length;
          // A pool row prints 'Jan 10 · …' under the teams; a bracket box 'Jan 10, 9:00 AM PT' in its head.
          expect(count(`${day} ·`) + count(`${day}, `), `${where} ${day}`).toBeGreaterThanOrEqual(rows);
        }
      } else {
        single += 1;
        for (const m of matches) expect(m.day, `${where} ${m.key}`).toBeNull();
      }
    }
    // The committed league has both kinds, and pools whose own matches fall on two days (18/17 League, Qualifier Round 2).
    expect(multi).toBeGreaterThan(0);
    expect(single).toBeGreaterThan(0);
    expect(splitPools).toBeGreaterThan(0);
  });

  it('counts in an age group page’s description only the matches with a result', async () => {
    const { leagueOf } = await import('../../../../src/domain/club-season/club-season');
    let fewer = 0;
    for (const p of view.ageGroupParams()) {
      const page = pages.find((x) => x.path === `/club-season/${p.season}/${p.key}/${p.ageGroup}`)!;
      const entry = view.leagueEntries().find((e) => e.season === p.season && e.info.key === p.key)!;
      const ag = leagueOf(entry.file).ageGroups.find((a) => a.slug === p.ageGroup)!;
      const all = ag.rounds.filter((r) => r.shown).flatMap((r) => r.groups.flatMap((g) => g.pools.flatMap((x) => x.matches)));
      const played = all.filter((m) => m.one.sets !== null).length;
      if (played < all.length) fewer += 1;
      const said = /([\d,]+) match(?:es)? with results/.exec(page.description);
      if (played === 0) expect(said, page.path).toBeNull();
      else expect(said?.[1].replace(/,/g, ''), page.path).toBe(String(played));
    }
    // The 13s and the 14s of the archive have public matches with no result (6 in all on 2026-12-12).
    expect(fewer).toBeGreaterThan(0);
  });

  it('stamps every page with the read, and calls nothing live', () => {
    for (const p of pages) {
      const text = ownWords(rules.visibleText(p.html));
      expect(text, p.path).toMatch(/Scores as of [A-Z][a-z]{2} \d{1,2}, \d{4}, \d{1,2}:\d{2} [AP]M PT, from the NCVA’s results on TM2Sign/);
      expect(text, p.path).not.toMatch(/\bLive\b(?! Oak)/); // Live Oak is a school
    }
  });

  it('names no player in a team page’s title or description, heads its players “Roster”, and names no coach or work assignment', () => {
    let withPlayers = 0;
    let withSchools = 0;
    let more = 0;
    for (const p of teamPages) {
      if (p.players.length > 0) withPlayers += 1;
      if (p.tracked > 0) withSchools += 1;
      if (p.players.length > p.tracked) more += 1;
      for (const name of p.players) {
        expect(p.title, p.path).not.toContain(name);
        expect(p.description, p.path).not.toContain(name);
      }
      // The words of the page that are neither a team's or club's name nor a player's (a player can be named Coach).
      const text = [...p.players].sort((a, b) => b.length - a.length).reduce((t, n) => t.split(n).join(' '), ownWords(rules.visibleText(p.html)));
      expect(p.html, p.path).toMatch(/<h2[^>]*>(<[^>]+>)*Roster</);
      expect(text, p.path).not.toContain('Players from tracked high school rosters');
      expect(text, p.path).not.toContain('Not the team’s full list of players');
      expect(text, p.path).not.toMatch(/\b(coach|coaches|work team|works? match|referee|officials?)\b/i);
    }
    // The committed league: teams with a roster, teams with a tracked player, and teams that list more than those.
    expect(withPlayers).toBeGreaterThan(0);
    expect(withSchools).toBeGreaterThan(0);
    expect(more).toBeGreaterThan(withSchools);
  });

  it('gives every team page a title of its own, and a team with no match says so and promises none', () => {
    const titles = teamPages.map((p) => p.title);
    expect(new Set(titles).size).toBe(titles.length);
    for (const p of teamPages) {
      const text = rules.visibleText(p.html);
      if (!text.includes('On the NCVA’s team list for this event, with no match in it.')) continue;
      expect(p.description, p.path).not.toMatch(/day by day|sets|courts/);
      expect(text, p.path).not.toContain('No match with public results');
    }
  });

  it('links a team season page only where the build makes one', () => {
    const made = new Set(teamPages.map((p) => p.path));
    for (const p of pages) {
      for (const m of p.html.matchAll(/href="(\/clubs\/[^/"#]+\/[^/"#]+\/[^/"#]+)(?:#[^"]*)?"/g)) {
        expect(made.has(m[1]), `${p.path} → ${m[1]}`).toBe(true);
      }
    }
  });
});

// ---------------------------------------------------------------- the committed file, changed

type Ncva = typeof import('../../../../src/store/club-season/ncva');
type Entry = import('../../../../src/domain/club-season/ncva-event-files').NcvaEventEntry;
// eslint-disable-next-line @typescript-eslint/no-explicit-any
type Raw = any;

const RAW_FILE = path.join(REPO, 'data/volleyball/ncva-power-league-2025-26.json');
const rawFile = (): Raw => JSON.parse(readFileSync(RAW_FILE, 'utf8'));
const textOf = (html: string) => html.replace(/<[^>]+>/g, ' ').replace(/&#x27;|&#39;/g, "'").replace(/&amp;/g, '&').replace(/\s+/g, ' ');

/** Hides rounds as the fetch does: their matches lose sets, points, winner and loser; their age groups' standings go. */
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
    view: await import('../../../../src/site/features/club-season/league-view'),
    round: await import('../../../../src/site/features/club-season/pages/RoundPage'),
    team: await import('../../../../src/site/features/club-season/pages/TeamSeasonPage'),
    age: await import('../../../../src/site/features/club-season/pages/AgeGroupPage'),
  };
}

function restoreLoader() {
  vi.doUnmock('../../../../src/store/club-season/ncva');
  restoreBuild();
}

/** A team page's HTML by its gate path ('clubs/<club>/<season>/<team>'), rendered (the page is async); null for any other page. */
async function teamReader(team: { TeamSeasonPage: (p: { slug: string; season: string; team: string }) => unknown }, pagesToRead: ReadonlySet<string>) {
  const html = new Map<string, string>();
  for (const page of pagesToRead) {
    const [, slug, season, t] = page.split('/');
    html.set(page, await renderAsync(createElement(team.TeamSeasonPage as never, { slug, season, team: t })));
  }
  return (page: string): string | null => html.get(page) ?? null;
}

describe('a round hidden that a later public round’s seats name (the 14s’ first round)', () => {
  afterAll(restoreLoader);

  it('puts no place or outcome of it on any page, only its name', async () => {
    const f = rawFile();
    const ag = f.ageGroups.find((a: Raw) => a.name === '14');
    const hidden = f.rounds.filter((r: Raw) => r.ageGroupId === ag.id).sort((a: Raw, b: Raw) => a.order - b.order)[0];
    const { view, round, team, age } = await withEntries(() => [
      { info: NCVA_EVENTS[0], season: '2025-26', fileName: 'x.json', file: loadNcvaEvent('hidden', hideAsFetched(f, new Set([hidden.id]), false)) },
    ]);
    const leak = new RegExp(`\\b\\d+(st|nd|rd|th) in ${hidden.name}\\b|\\b(Winner|Loser) of ${hidden.name}\\b`);
    const texts: string[] = [];
    for (const p of view.roundParams().filter((x) => x.ageGroup === '14')) {
      texts.push(textOf(renderToStaticMarkup(createElement(round.RoundPage, { season: p.season, keyParam: p.key, ageGroup: p.ageGroup, round: p.round }))));
    }
    expect(texts.length).toBeGreaterThan(0);
    const rows14 = new Set(f.teams.filter((t: Raw) => t.rows.some((r: Raw) => r.ageGroupId === ag.id)).map((t: Raw) => t.slug));
    for (const p of view.teamParams().filter((x) => rows14.has(x.team))) {
      texts.push(textOf(await renderAsync(createElement(team.TeamSeasonPage, { slug: p.slug, season: p.season, team: p.team }))));
    }
    texts.push(textOf(renderToStaticMarkup(createElement(age.AgeGroupPage, { season: '2025-26', keyParam: 'power-league', ageGroup: '14' }))));
    for (const t of texts) expect(t).not.toMatch(leak);
    expect(texts.some((t) => t.includes(`From ${hidden.name}`))).toBe(true);
  }, 120_000);
});

describe('the event’s flag off', () => {
  afterAll(restoreLoader);

  it('says on every team page that its matches and standing are not shown, and promises none', async () => {
    const { view, team, list } = await withEntries(() => [
      { info: NCVA_EVENTS[0], season: '2025-26', fileName: 'x.json', file: loadNcvaEvent('off', hideAsFetched(rawFile(), new Set(), true)) },
    ]);
    const { checkLeaguePages } = await import('../../../../scripts/checks/lib/prerender/club-season-pages');
    expect(view.roundParams()).toEqual([]);
    const params = view.teamParams();
    expect(params.length).toBeGreaterThan(0);
    for (const p of params.slice(0, 40)) {
      const meta = team.teamSeasonMetadata(p.slug, p.season, p.team);
      expect(String(meta.description)).not.toMatch(/day by day|sets|courts|and its standing/);
      expect(String(meta.description)).toContain('not shown until the NCVA makes the results public');
      const t = textOf(await renderAsync(createElement(team.TeamSeasonPage, { slug: p.slug, season: p.season, team: p.team })));
      expect(t).toContain('the NCVA has not made this event’s results public');
      expect(t).not.toMatch(/\b0 matches\b/);
      expect(t).toContain('No standings yet: the NCVA publishes an age group’s standings only once every one of its rounds has public results.');
    }
    // The prerender gate holds these pages to the note, not to a count they do not print.
    const read = new Set(params.slice(0, 40).map((p) => `clubs/${p.slug}/${p.season}/${p.team}`));
    const failures: string[] = [];
    expect(checkLeaguePages(list, await teamReader(team, read), (m) => failures.push(m))).toBe(read.size);
    expect(failures).toEqual([]);
  }, 120_000);
});

describe('one season with two events holding the same teams', () => {
  afterAll(restoreLoader);

  it('makes one page a team, with an h2 per event and the players once', async () => {
    const f = rawFile();
    const g = structuredClone(f);
    g.key = 'premier-league';
    for (const t of g.teams) if (t.byRow) t.slug = t.slug.replace('power-league-', 'premier-league-');
    g.teams.sort((a: Raw, b: Raw) => (a.slug < b.slug ? -1 : a.slug > b.slug ? 1 : 0));
    const { view, team, list } = await withEntries(() => [
      { info: NCVA_EVENTS[0], season: '2025-26', fileName: 'a.json', file: loadNcvaEvent('a', f) },
      { info: { ...NCVA_EVENTS[0], key: 'premier-league', title: 'Girls Premier League' }, season: '2025-26', fileName: 'b.json', file: loadNcvaEvent('b', g) },
    ] as Entry[]);
    const params = view.teamParams();
    const keys = params.map((p) => `${p.slug}/${p.season}/${p.team}`);
    expect(new Set(keys).size).toBe(keys.length);
    // A coded team is in both events: one page, both events on it, each an h2 with its own h3 Standing and Matches.
    const coded = list[0].file.teams.find((t) => t.clubSlug !== null && !t.byRow && view.teamPlayers(list[0], t).length > 0)!;
    const html = await renderAsync(createElement(team.TeamSeasonPage, { slug: coded.clubSlug!, season: '2025-26', team: coded.slug }));
    const h2 = [...html.matchAll(/<h2[^>]*>(.*?)<\/h2>/g)].map((m) => textOf(m[1]).trim());
    expect(h2).toEqual(expect.arrayContaining(['NCVA Girls Power League 2025-26', 'NCVA Girls Premier League 2025-26']));
    expect([...html.matchAll(/<h3[^>]*>Standing<\/h3>/g)]).toHaveLength(2);
    const levels = [...html.matchAll(/<h([1-6])[\s>]/g)].map((m) => Number(m[1]));
    for (let i = 1; i < levels.length; i++) expect(levels[i] - levels[i - 1]).toBeLessThanOrEqual(1);
    // The players: the union over the events, each once (the two events cite the same rows, so the one event's list).
    const both = view.teamSeasonPlayers(coded.clubSlug!, '2025-26', coded.slug).map((p) => p.key);
    expect(both).toEqual(view.teamPlayers(list[0], coded).map((p) => p.key));
    expect(new Set(both).size).toBe(both.length);
  }, 120_000);
});

describe.each(['field-hockey', 'soccer'] as const)('the NCVA league pages in the %s build', (sport) => {
  afterAll(restoreBuild);

  it('are not made', async () => {
    stubBuild(sport);
    const view = await import('../../../../src/site/features/club-season/league-view');
    expect(view.ageGroupParams()).toEqual([]);
    expect(view.roundParams()).toEqual([]);
    expect(view.teamParams()).toEqual([]);
    expect((await import('../../../../src/site/features/club-season/hub-view')).hubLeagues()).toEqual([]);
    expect((await import('../../../../src/site/features/club-season/day-view')).dayParams()).toEqual([]);
  });
});
