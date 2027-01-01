/**
 * The home page's switch (src/catalog/sports/home-switch.ts SPORT_HOME, src/catalog/sports/home.ts; DESIGN §40;
 * docs/design/club-season-plan.md, "The home page and the high school season"). `/` is the score day view in every
 * build but volleyball's, where from December 2026 to the August rollover it is the club season's hub, and today's
 * score view is /schedule.
 *
 * The helpers as plain functions, for both homes; each build's committed value, named once (COMMITTED_HOME, the one
 * line that changes when the switch is set back); then the volleyball build with the home forced each way
 * (tests/support/home-build.ts), so what each state renders stays tested whichever way the switch stands; and field
 * hockey's build. Structural only: no team, count or date of a season.
 */
import { mkdtempSync, readFileSync, rmSync, writeFileSync } from 'node:fs';
import { tmpdir } from 'node:os';
import path from 'node:path';

import { createElement, type ReactElement } from 'react';
import { renderToStaticMarkup } from 'react-dom/server';
import { afterAll, beforeAll, describe, expect, it, vi } from 'vitest';

import { canonicalPath, homeExact, homePagePath, scoresDayHref } from '../../../src/catalog/sports/home';
import { SPORT_IDS, type SportId } from '../../../src/catalog/sports/current';
import { type SportHome } from '../../../src/catalog/sports/home-switch';
import type { Snapshot } from '../../../src/model/snapshot';
import { REPO } from '../../support/helpers';
import { restoreBuild, stubBuild } from '../../support/home-build';
import { repoPath, resolveFile, runtimeImports, SITE_ROOTS, modulesUnder, mustExist, specifierBase, stripComments } from '../../support/import-graph';
import { textOf } from '../../support/html-text';

/**
 * Each build's home as committed. Volleyball's entry is the one test line that changes with SPORT_HOME
 * (docs/season-rollover.md).
 */
const COMMITTED_HOME: Record<SportId, SportHome> = {
  'field-hockey': 'scores',
  soccer: 'scores',
  basketball: 'scores',
  volleyball: 'club-season',
  'val-soccer': 'scores',
};

describe('src/catalog/sports/home.ts, as plain functions', () => {
  it('names the own address of the page `/` renders', () => {
    expect(homePagePath('scores')).toBe('/schedule');
    expect(homePagePath('club-season')).toBe('/club-season');
  });

  it('makes that page canonically `/`, and every other its own address', () => {
    expect(canonicalPath('/schedule', 'scores')).toBe('/');
    expect(canonicalPath('/club-season', 'scores')).toBe('/club-season');
    expect(canonicalPath('/club-season', 'club-season')).toBe('/');
    expect(canonicalPath('/schedule', 'club-season')).toBe('/schedule');
    expect(canonicalPath('/standings', 'club-season')).toBe('/standings');
  });

  it('links the snapshot’s own day to today’s score view, and any other day to its own page', () => {
    expect(scoresDayHref('2026-11-28', '2026-11-28', 'scores')).toBe('/');
    expect(scoresDayHref('2026-11-28', '2026-11-28', 'club-season')).toBe('/schedule');
    for (const home of ['scores', 'club-season'] as const) {
      expect(scoresDayHref('2026-11-21', '2026-11-28', home)).toBe('/scores/2026-11-21');
    }
  });

  it('lights a link on `/` only when `/` is its page', () => {
    expect(homeExact('/schedule', 'scores')).toEqual(['/']);
    expect(homeExact('/schedule#2026-09-24', 'scores')).toEqual(['/']);
    expect(homeExact('/schedule', 'club-season')).toBeUndefined();
    expect(homeExact('/club-season', 'club-season')).toEqual(['/']);
    expect(homeExact('/club-season', 'scores')).toBeUndefined();
    expect(homeExact('/standings', 'scores')).toBeUndefined();
  });
});

describe('the committed switch', () => {
  it('keeps "Home is Scores" in every build but volleyball’s', () => {
    for (const sport of SPORT_IDS.filter((s) => s !== 'volleyball')) expect(COMMITTED_HOME[sport], sport).toBe('scores');
  });

  describe.each(SPORT_IDS)('the %s build, nothing forced', (sport) => {
    let features: typeof import('../../../src/catalog/sports/features');
    let committed: typeof import('../../../src/catalog/sports/home-switch');
    let home: typeof import('../../../src/catalog/sports/home');

    beforeAll(async () => {
      stubBuild(sport);
      features = await import('../../../src/catalog/sports/features');
      committed = await import('../../../src/catalog/sports/home-switch');
      home = await import('../../../src/catalog/sports/home');
    });

    afterAll(restoreBuild);

    it('has the committed home, and the hub only in volleyball’s', () => {
      expect(committed.SPORT_HOME).toBe(COMMITTED_HOME[sport]);
      expect(features.HAS_CLUB_HUB).toBe(sport === 'volleyball');
      if (committed.SPORT_HOME === 'club-season') expect(features.HAS_CLUB_HUB).toBe(true);
    });

    it('puts today’s score view at `/` where home is Scores, at /schedule where it is not', () => {
      expect(home.TODAY_SCORES_PATH).toBe(committed.SPORT_HOME === 'scores' ? '/' : '/schedule');
      expect(home.HOME_IS_SCORES).toBe(committed.SPORT_HOME === 'scores');
      expect(home.HOME_PAGE_PATH).toBe(committed.SPORT_HOME === 'scores' ? '/schedule' : '/club-season');
    });
  });

  describe('a build with no hub', () => {
    afterAll(restoreBuild);

    it('cannot be given the club season as its home', async () => {
      stubBuild('soccer', 'club-season');
      await expect(import('../../../src/catalog/sports/home')).rejects.toThrow(/SPORT_HOME is club-season in a build with no \/club-season page/);
    });
  });
});

interface Rendered {
  meta: import('next').Metadata;
  element: ReactElement<{ before?: unknown }>;
  html: string;
  privacy: string;
  /** The href of the "Scores" link on the 404 page and on the error page. */
  notFoundScores: string | undefined;
  errorScores: string | undefined;
  /** The sitemap's entry for a path, by its pathname. */
  listed: (path: string) => import('next').MetadataRoute.Sitemap[number] | undefined;
}

/**
 * The href of the link whose text is `label`, found by its text (the 404's links are `sx-action`, the error page's
 * `sx-btn`).
 */
function linkHref(html: string, label: string): string | undefined {
  return [...html.matchAll(/<a\b([^>]*)>([\s\S]*?)<\/a>/g)].find((m) => textOf(m[2]).trim() === label)?.[1].match(/ href="([^"]+)"/)?.[1];
}

/** /schedule's metadata, element and markup and /about's privacy paragraph, in the build the stubs set. */
async function renderScoreView(): Promise<Rendered> {
  const schedule = await import('../../../app/schedule/page');
  const { PrivacySection } = await import('../../../src/site/features/about/sections/PrivacySection');
  const element = (await schedule.default()) as ReactElement<{ before?: unknown }>;
  const NotFound = (await import('../../../app/not-found')).default;
  // A client module; it renders here because its effect does not run on the server.
  const ErrorPage = (await import('../../../app/error')).default;
  const entries = await (await import('../../../app/sitemap')).default();
  return {
    listed: (path) => entries.find((e) => new URL(e.url).pathname === path),
    meta: await schedule.generateMetadata(),
    element,
    html: renderToStaticMarkup(element),
    privacy: textOf(renderToStaticMarkup(createElement(PrivacySection))),
    notFoundScores: linkHref(renderToStaticMarkup(createElement(NotFound)), 'Scores'),
    errorScores: linkHref(renderToStaticMarkup(createElement(ErrorPage, { error: new Error('x'), reset: () => {} })), 'Scores'),
  };
}

/** The date bar's cells and step arrows: every link whose class is `sx-day` or `sx-iconbtn`. */
function dateBarLinks(html: string) {
  return [...html.matchAll(/<a\b([^>]*\bclass="(?:sx-day|sx-iconbtn)"[^>]*)>/g)].map((m) => ({
    href: m[1].match(/ href="([^"]+)"/)?.[1],
    today: m[1].includes(' data-today=""'),
  }));
}

describe.each(['club-season', 'scores'] as const)('the volleyball build with home forced to %s', (home) => {
  let r: Rendered;
  const dir = mkdtempSync(path.join(tmpdir(), 'scvalfh-home-'));

  beforeAll(async () => {
    // On the season's middle game day: once it is over the score view has no Today cell (season-over.test.ts).
    const committed = JSON.parse(readFileSync(path.join(REPO, 'data/volleyball/snapshot.json'), 'utf8')) as Snapshot;
    const days = committed.games.map((g) => g.dateKey).sort();
    const file = path.join(dir, 'snapshot.json');
    writeFileSync(file, JSON.stringify({ ...committed, fetchedAt: `${days[Math.floor(days.length / 2)]}T20:00:00.000Z` }));
    stubBuild('volleyball', home);
    vi.stubEnv('SCVAL_SNAPSHOT', file);
    r = await renderScoreView();
  }, 600_000);

  afterAll(() => {
    restoreBuild();
    rmSync(dir, { recursive: true, force: true });
  });

  const ownAddress = home === 'scores' ? '/' : '/schedule';

  it(`gives /schedule the canonical and Open Graph address ${ownAddress}`, () => {
    expect(r.meta.alternates?.canonical).toBe(ownAddress);
    expect(r.meta.openGraph?.url).toBe(ownAddress);
  });

  it('keeps /schedule the score view: one h1, "Scores, <date>"', () => {
    expect(r.html.split('<h1').length - 1).toBe(1);
    expect(textOf(r.html.match(/<h1[^>]*>[\s\S]*?<\/h1>/)![0]).trim()).toMatch(/^Scores, /);
  });

  it(`links the date bar’s Today cell to ${ownAddress}`, () => {
    const links = dateBarLinks(r.html);
    const today = links.filter((l) => l.today);
    expect(today.length).toBeGreaterThan(0);
    for (const l of today) expect(l.href).toBe(ownAddress);
    if (home === 'club-season') expect(links.filter((l) => l.href === '/')).toEqual([]);
  });

  it(home === 'club-season' ? 'carries the first-visit block on /schedule' : 'leaves the first-visit block to `/`', () => {
    expect(r.element.props.before === undefined).toBe(home === 'scores');
    expect(r.html.split('id="find-your-team"').length - 1).toBe(home === 'scores' ? 0 : 1);
  });

  it(`sends the 404 page's Scores to ${ownAddress} and the error page's to /schedule`, () => {
    expect(r.notFoundScores).toBe(ownAddress);
    expect(r.errorScores).toBe('/schedule');
  });

  it(
    home === 'club-season'
      ? 'stamps `/` in the sitemap as the hub is: its day and its weekly rate, not the snapshot’s'
      : 'stamps `/` in the sitemap as the score view is: the snapshot’s day, daily',
    () => {
      const [root, hub, scores] = ['/', '/club-season', '/schedule'].map((p) => r.listed(p)!);
      const stampedAs = home === 'club-season' ? hub : scores;
      expect(root.lastModified).toEqual(stampedAs.lastModified);
      expect(root.changeFrequency).toBe(stampedAs.changeFrequency);
      expect(root.priority).toBe(1);
      // The hub's own entry does not move with the switch.
      expect(hub.changeFrequency).toBe('weekly');
      expect(scores.changeFrequency).toBe('daily');
    },
  );

  it('says on /about where the league choice is seen', () => {
    if (home === 'scores') {
      expect(r.privacy).toContain('the league you chose to see on the home page');
    } else {
      expect(r.privacy).toContain('the league you chose to see on the scores pages');
      expect(r.privacy).not.toContain('home page');
    }
  });
});

describe('the field hockey build (nothing stubbed): Home is Scores, as before', () => {
  let r: Rendered;

  beforeAll(async () => {
    restoreBuild();
    r = await renderScoreView();
  }, 600_000);

  it('keeps /schedule canonically `/`, with no first-visit block of its own', () => {
    expect(r.meta.alternates?.canonical).toBe('/');
    expect(r.meta.openGraph?.url).toBe('/');
    expect(r.element.props.before).toBeUndefined();
    expect(r.html).not.toContain('id="find-your-team"');
  });

  it("sends the 404 page's Scores to `/`, and the error page's to /schedule, today's score view in every build", () => {
    expect(r.notFoundScores).toBe('/');
    expect(r.errorScores).toBe('/schedule');
  });

  it('says on /about that the league choice is seen on the home page', () => {
    expect(r.privacy).toContain('the league you chose to see on the home page');
  });

  it('stamps `/` in the sitemap by the snapshot, daily, and lists no hub', () => {
    expect(r.listed('/')!.lastModified).toEqual(r.listed('/schedule')!.lastModified);
    expect(r.listed('/')!.changeFrequency).toBe('daily');
    expect(r.listed('/club-season')).toBeUndefined();
  });
});

describe('the links that meant today’s scores', () => {
  it('are built by src/catalog/sports/home.ts scoresDayHref, never by hand as `x === today ? \'/\' : …`', () => {
    const files = modulesUnder(SITE_ROOTS);
    expect(files.length).toBeGreaterThan(300);
    const byHand = files.filter((f) => /=== \w+(\(\))? \? '\/' :/.test(readFileSync(f, 'utf8')));
    expect(byHand.map((f) => path.relative(REPO, f))).toEqual([]);
  });
});

/**
 * Next counts a client module that a route's server modules import statically as that route's, rendered or not, so a
 * static import of the first-visit block put its script (+9,517 B in field hockey) on every build's `/schedule`. The
 * budget row cannot see it (`standings` + 24 KB is above the leaked weight), so the import itself is held here.
 */
describe("/schedule's first-visit block", () => {
  const PAGE = path.join(REPO, 'app/schedule/page.tsx');
  const BLOCK = mustExist(['src/site/features/home/FindYourTeam.tsx', 'src/site/features/home/ScheduleFindYourTeam.tsx']);
  /** A module's static runtime imports: its dynamic `import('…')` and `require('…')` calls removed first. */
  const staticImports = (src: string) => runtimeImports(src.replace(/\b(?:import|require)\s*\(\s*['"][^'"]+['"]\s*\)/g, 'null'));

  it('is not reached by the page’s static imports', () => {
    const seen = new Set<string>();
    const queue = [PAGE];
    while (queue.length > 0) {
      const file = queue.shift()!;
      if (seen.has(file)) continue;
      seen.add(file);
      for (const spec of staticImports(readFileSync(file, 'utf8'))) {
        const base = specifierBase(spec, file, REPO);
        const next = base && resolveFile(base);
        if (next) queue.push(next);
      }
    }
    expect(seen.size).toBeGreaterThan(1);
    const reached = [...seen].map((f) => repoPath(f, REPO));
    for (const banned of BLOCK) expect(reached).not.toContain(banned);
  });

  it('is imported only with `await import()` inside the volleyball branch', () => {
    const code = stripComments(readFileSync(PAGE, 'utf8'));
    const refs = [...code.matchAll(/features\/home\/(?:Schedule)?FindYourTeam/g)];
    expect(refs).toHaveLength(1);
    const open = code.indexOf("if (process.env.SCVAL_SPORT === 'volleyball') {");
    expect(open).toBeGreaterThan(-1);
    // The branch's body: from its opening brace to the brace that closes it.
    let depth = 0;
    let close = -1;
    for (let i = code.indexOf('{', open); i < code.length; i++) {
      if (code[i] === '{') depth++;
      else if (code[i] === '}' && --depth === 0) {
        close = i;
        break;
      }
    }
    expect(close).toBeGreaterThan(open);
    const at = refs[0].index!;
    expect(at > open && at < close).toBe(true);
    expect(code.slice(open, close)).toMatch(/await import\(\s*'\.\.\/\.\.\/src\/site\/features\/home\/ScheduleFindYourTeam'\s*\)/);
  });
});

/**
 * The same leak on `/`: app/page.tsx imported the score view and its first-visit block statically, so the volleyball
 * build's `/`, the club season's hub, carried the block's script (first-load JS 492,358 B against /club-season's
 * 481,661 B, the same page; 2026-12-06). It imports them only with `await import()` inside the branch folded on the
 * literal `process.env.SCVAL_HOME`, which both build configs inline from SPORT_HOME.
 */
describe("`/`'s score view", () => {
  const PAGE = path.join(REPO, 'app/page.tsx');
  const BLOCK = mustExist([
    'src/site/features/home/HomeScoreDay.tsx',
    'src/site/features/home/FindYourTeam.tsx',
    'src/site/features/home/EventNotice.tsx',
    'src/site/features/home/AwardsNotice.tsx',
    'src/site/features/schedule/ScoreDay.tsx',
  ]);
  const staticImports = (src: string) => runtimeImports(src.replace(/\b(?:import|require)\s*\(\s*['"][^'"]+['"]\s*\)/g, 'null'));

  it('is not reached by the page’s static imports', () => {
    const seen = new Set<string>();
    const queue = [PAGE];
    while (queue.length > 0) {
      const file = queue.shift()!;
      if (seen.has(file)) continue;
      seen.add(file);
      for (const spec of staticImports(readFileSync(file, 'utf8'))) {
        const base = specifierBase(spec, file, REPO);
        const next = base && resolveFile(base);
        if (next) queue.push(next);
      }
    }
    expect(seen.size).toBeGreaterThan(1);
    const reached = [...seen].map((f) => repoPath(f, REPO));
    for (const banned of BLOCK) expect(reached).not.toContain(banned);
  });

  it('is imported only with `await import()` inside the branch on SCVAL_HOME', () => {
    const code = stripComments(readFileSync(PAGE, 'utf8'));
    const open = code.indexOf("if (process.env.SCVAL_HOME !== 'club-season') {");
    expect(open).toBeGreaterThan(-1);
    const at = code.search(/await import\(\s*'\.\.\/src\/site\/features\/home\/HomeScoreDay'\s*\)/);
    expect(at).toBeGreaterThan(open);
    let depth = 0;
    let close = -1;
    for (let i = code.indexOf('{', open); i < code.length; i++) {
      if (code[i] === '{') depth++;
      else if (code[i] === '}' && --depth === 0) {
        close = i;
        break;
      }
    }
    expect(at).toBeLessThan(close);
  });

  it('is told what `/` is by both build configs, from SPORT_HOME', () => {
    expect(readFileSync(path.join(REPO, 'next.config.ts'), 'utf8')).toMatch(/env: \{[^}]*\bSCVAL_HOME: SPORT_HOME\b/);
    expect(readFileSync(path.join(REPO, 'vite.config.ts'), 'utf8')).toMatch(
      /'process\.env\.SCVAL_HOME': JSON\.stringify\(SPORT_HOMES\[/,
    );
  });
});
