/**
 * check-kept-pages.yml: field hockey's site built with earlier results and with today's, in one ID, and the pages the
 * second could have taken from the first compared; and the marker that turns kept pages off where deploy.yml looks.
 */
import { existsSync, readFileSync, rmSync } from 'node:fs';
import path from 'node:path';

import { describe, expect, it } from 'vitest';

import { compareKept, sayTheSame } from '../../../scripts/checks/assert-kept-pages';
import { putBack } from '../../../scripts/checks/earlier-results';
import { keepPages, keptPagesKey, resultsOf } from '../../../scripts/bundler/kept-pages';
import { SPORT_SITE_ORIGINS } from '../../../src/catalog/sports/sites';
import type { NitqSeasonFile } from '../../../src/domain/tournaments/nitq-schema';
import { REPO } from '../../support/helpers';
import { commitAll, git, gitInit, put, runShell, scratchDir } from '../../support/shell';
import { ifOf, readWorkflow, runBlock, stepBody, stepNames, uncommented } from '../../support/workflow';

const check = uncommented(readWorkflow('check-kept-pages.yml'));
const deploy = uncommented(readWorkflow('deploy.yml'));

describe('check-kept-pages.yml', () => {
  it('builds with the earlier results, leaving the pages, then as main is, drawing every page, and compares', () => {
    expect(stepNames(check).slice(2, 6)).toEqual(['Put one tournament\'s results back', 'Build with the earlier results, and leave the pages', 'Build as main is, and draw every page', 'Compare the pages']);
    expect(check).toMatch(/^ {6}SCVAL_PAGE_CACHE: \S/m);
    expect(stepBody(check, 'Build with the earlier results, and leave the pages')).toContain('run: pnpm build:cloudflare');
    expect(runBlock(stepBody(check, 'Build as main is, and draw every page'))).toBe('git reset -q --hard HEAD~1\nSCVAL_PAGE_CACHE=\'\' pnpm build:cloudflare\n');
    expect(check).toContain(`SITE_URL: ${SPORT_SITE_ORIGINS['field-hockey']}\n`);
    expect(check).toContain('SCVAL_SPORT: field-hockey\n');
  });

  it('has a history to look in, and holds no secret', () => {
    expect(stepBody(check, 'Check out')).toContain('fetch-depth: 0');
    expect(check).not.toContain('secrets.');
    expect(check).toMatch(/^permissions:\n {2}contents: read\n/m);
  });

  it('leaves the marker deploy.yml looks for, on main, when a page was wrong and not when a build failed', () => {
    expect(ifOf(check, 'Turn kept pages off')).toBe("failure() && steps.compare.outcome == 'failure' && github.ref == 'refs/heads/main'");
    expect(ifOf(check, 'Leave the marker')).toBe("failure() && steps.off.outcome == 'success'");
    // GitHub finds a cache by its path as well as its key.
    for (const line of [/^ +key: .+$/m, /^ +path: .+$/m]) {
      const [left, looked] = [stepBody(check, 'Leave the marker'), stepBody(deploy, 'See whether kept pages are turned off')].map((step) => line.exec(step)![0].trim());
      expect(left).toBe(looked);
    }
    expect(stepBody(check, 'Leave the marker')).toContain("hashFiles('scripts/bundler/kept-pages.ts')");
    const dir = scratchDir();
    const run = runShell(runBlock(stepBody(check, 'Turn kept pages off')), { env: { RUNNER_TEMP: dir, GITHUB_RUN_ID: '7' } });
    expect([run.status, readFileSync(path.join(dir, 'pages-off/run'), 'utf8')]).toEqual([0, '7\n']);
  });

  it('runs on a pull request that changes the rules or what they are about', () => {
    const paths = [...check.split('    paths:\n')[1]!.split('  workflow_dispatch:')[0]!.matchAll(/^ {6}- '(.+)'$/gm)].map((m) => m[1]!);
    expect(paths).toContain('scripts/bundler/kept-pages.ts');
    for (const p of paths.filter((x) => !x.includes('@'))) expect(existsSync(path.join(REPO, p.replace('/**', ''))), p).toBe(true);
  });
});

describe('putBack (scripts/checks/earlier-results.ts)', () => {
  const FILE = 'data/field-hockey/nitq.json';
  const now = JSON.parse(readFileSync(path.join(REPO, FILE), 'utf8')) as NitqSeasonFile;
  const [site, event] = Object.entries(now.sites)[0]!;
  const back = (changed: object) => putBack(FILE, now, `nitq/${site}`, { ...event, ...changed });

  it('puts one site’s results in today’s file, read when today’s were, and leaves the other sites', () => {
    const json = back({ sourceVersion: 'v6_earlier', fetchedAt: '2026-01-01T00:00:00Z' }) as NitqSeasonFile;
    expect(json.sites[site]).toEqual({ ...event, sourceVersion: 'v6_earlier' });
    expect({ ...json.sites, [site]: event }).toEqual(now.sites);
  });

  it('takes none that is the same, that would change the build ID, or that the site would refuse', () => {
    expect(back({})).toBeNull();
    expect(back({ teams: event.teams.slice(1) })).toBeNull();
    expect(back({ teams: event.teams.map((t) => ({ ...t, id: `${t.id}x` })) })).toBeNull();
    expect(back({ games: [{}] })).toBeNull();
    expect(putBack(FILE, now, 'nitq/nowhere', event)).toBeNull();
    expect(putBack(FILE, now, `nitq/${site}`, undefined)).toBeNull();
  });
});

describe('compareKept (scripts/checks/assert-kept-pages.ts)', () => {
  const DAY = '2027-01-02T20:00:00Z';
  const EVENT = { fetchedAt: '2027-01-02T18:00:00Z', teams: [] };
  const ROUTES = [
    { route: '/game/:id', path: '/game/a', status: 'rendered', router: 'app' },
    { route: '/tournaments/:series/:edition', path: '/tournaments/festival/2026', status: 'rendered', router: 'app' },
    { route: '/tournaments/:series/:edition', path: '/tournaments/nitq-ithaca/2027', status: 'rendered', router: 'app' },
  ];
  function builds() {
    const root = path.join(scratchDir(), 'site');
    const folder = path.join(root, '..', 'kept');
    gitInit(root);
    put(root, '.gitignore', 'dist/\n');
    put(root, 'public/x', '1');
    for (const name of ['festival', 'shootingstar', 'winterescape']) put(root, `data/field-hockey/${name}.json`, JSON.stringify(EVENT));
    const results = (score: number) => {
      put(root, 'data/field-hockey/nitq.json', JSON.stringify({ sites: { ithaca: { ...EVENT, score } } }));
      commitAll(root, `score ${score}`);
    };
    const build = (words: Record<string, string>) => {
      // As vinext does: a page left for another build is the same file, not a copy.
      rmSync(path.join(root, 'dist'), { recursive: true, force: true });
      put(root, 'dist/server/BUILD_ID', 'one');
      put(root, 'dist/server/vinext-prerender.json', JSON.stringify({ routes: ROUTES }));
      for (const { path: page } of ROUTES) for (const extension of ['html', 'rsc']) put(root, `dist/server/prerendered-routes${page}.${extension}`, words[page] ?? 'same');
    };
    results(1);
    build({});
    keepPages(folder, keptPagesKey(root, 'one', DAY), resultsOf(root), path.join(root, 'dist/server'));
    return { root, folder, results, build };
  }

  it('passes when the pages of the event that changed are the only ones that differ', () => {
    const { root, folder, results, build } = builds();
    results(2);
    build({ '/tournaments/nitq-ithaca/2027': 'other' });
    expect(compareKept(folder, root, DAY)).toEqual({ changed: ['/tournaments/nitq-ithaca/2027', '/tournaments/nitq/2026-27'], taken: 2, drawn: 3, wrong: [] });
  });

  it('names a page that differs and would have been taken', () => {
    const { root, folder, results, build } = builds();
    results(2);
    build({ '/tournaments/festival/2026': 'other' });
    expect(compareKept(folder, root, DAY).wrong).toEqual(['/tournaments/festival/2026']);
  });

  it('refuses two builds that show nothing: the same results, or another ID, day or public files', () => {
    const { root, folder, results } = builds();
    expect(() => compareKept(folder, root, DAY)).toThrow('the same results');
    results(2);
    expect(() => compareKept(folder, root, '2027-01-03T20:00:00Z')).toThrow('not from a build with this one');
    put(root, 'dist/server/BUILD_ID', 'two');
    expect(() => compareKept(folder, root, DAY)).toThrow('not from a build with this one');
    expect(git(root, 'status', '--porcelain')).toBe('');
  });

  it('takes a page whose data came in another order for the same page, and one with another score for another', () => {
    // A text row says its length, in bytes, and nothing ends it.
    const text = 'c:T5,né\n1';
    const page = (...rows: string[]) => Buffer.from(rows.join(''));
    const [score, name] = ['a:["td",3]\n', 'b:["td","Viper"]\n'];
    expect(sayTheSame('x.rsc', page(score, text, name), page(text, name, score))).toBe(true);
    expect(sayTheSame('x.rsc', page(score, text, name), page(text, name, 'a:["td",2]\n'))).toBe(false);
    // The same characters, with the two teams' scores changed about.
    expect(sayTheSame('x.rsc', page('a:[3]\n', 'b:[1]\n'), page('a:[1]\n', 'b:[3]\n'))).toBe(false);
    expect(sayTheSame('x.html', page('<b>3</b>', score, name), page('<b>3</b>', name, score))).toBe(true);
    expect(sayTheSame('x.html', page('<b>3</b>', score), page('<b>2</b>', score))).toBe(false);
  });
});
