/**
 * scripts/checks/lib/vinext-first-load.ts: first-load JS of a vinext page (scripts/checks/assert-budgets.ts `--vinext`), the
 * counterpart of Next's firstLoadUncompressedJsBytes: the scripts the page loads and their static imports, each once.
 */

import { mkdirSync, mkdtempSync, rmSync, writeFileSync } from 'node:fs';
import { tmpdir } from 'node:os';
import path from 'node:path';
import { afterAll, describe, expect, it } from 'vitest';

import { firstLoadMeter, pageScripts, routePages, staticImports } from '../../scripts/checks/lib/vinext-first-load';

const dir = mkdtempSync(path.join(tmpdir(), 'vinext-first-load-'));
afterAll(() => rmSync(dir, { recursive: true, force: true }));
const write = (rel: string, text: string) => {
  mkdirSync(path.dirname(path.join(dir, rel)), { recursive: true });
  writeFileSync(path.join(dir, rel), text);
};

describe('pageScripts', () => {
  it('reads module scripts and modulepreload links in any case, each once, and nothing else', () => {
    const html =
      '<link rel="modulepreload" fetchPriority="low" href="/_next/static/chunks/A.js" crossorigin=""/>' +
      '<link rel="stylesheet" href="/_next/static/css/x.css"/>' +
      '<link rel="preload" as="script" href="/_next/static/chunks/Lazy.js"/>' +
      '<script src="/_next/static/chunks/B.js" type="module" async=""></script>' +
      '<script type="module" src="/_next/static/chunks/A.js" id="_R_" async=""></script>' +
      '<script>self.x=1</script><script src="https://example.com/x.js"></script>' +
      '<SCRIPT SRC="/_next/static/chunks/Upper.js" type="module"></SCRIPT><LINK REL="modulepreload" HREF="/_next/static/chunks/UpperLink.js"/>';
    expect(pageScripts(html)).toEqual([
      '/_next/static/chunks/A.js',
      '/_next/static/chunks/B.js',
      '/_next/static/chunks/Upper.js',
      '/_next/static/chunks/UpperLink.js',
    ]);
  });
});

describe('staticImports', () => {
  it('follows import and from, relative to the chunk, never a dynamic import()', () => {
    const code = 'import"./C.js";import{a as b}from"./D.js";export{x}from "../shared/E.js";const l=()=>import("./Lazy.js");';
    expect(staticImports('/_next/static/chunks/A.js', code)).toEqual([
      '/_next/static/chunks/C.js',
      '/_next/static/chunks/D.js',
      '/_next/static/shared/E.js',
    ]);
  });
});

describe('firstLoadMeter', () => {
  write('_next/static/chunks/A.js', 'import"./C.js";const l=()=>import("./Lazy.js");'); // 47 B
  write('_next/static/chunks/B.js', 'import{c}from"./C.js";'); // 22 B
  write('_next/static/chunks/C.js', 'export const c=1;'); // 17 B
  write('_next/static/chunks/Lazy.js', 'x'.repeat(1000));
  const page = '<script type="module" src="/_next/static/chunks/A.js"></script><link rel="modulepreload" href="/_next/static/chunks/B.js"/>';

  it('sums the page scripts and their static imports, a shared chunk once, a lazy one never', () => {
    const meter = firstLoadMeter(dir);
    expect(meter.bytes(page)).toBe(47 + 22 + 17);
    expect(meter.missing.size).toBe(0);
  });

  it('names a script the client output does not have', () => {
    const meter = firstLoadMeter(dir);
    expect(meter.bytes('<script src="/_next/static/chunks/Gone.js" type="module"></script>')).toBe(0);
    expect([...meter.missing]).toEqual(['/_next/static/chunks/Gone.js']);
  });
});

describe('routePages', () => {
  const routes = [
    { route: '/', status: 'rendered' },
    { route: '/teams', status: 'rendered' },
    { route: '/teams/:slug', path: '/teams/b', status: 'rendered' },
    { route: '/teams/:slug', path: '/teams/a', status: 'rendered' },
    { route: '/teams/:slug', path: '/teams/gone', status: 'skipped' },
    { route: '/tournaments/:series/:edition/schedule', path: '/tournaments/festival/2026/schedule', status: 'rendered' },
    { route: '/tournaments/:series/:edition/:division', path: '/tournaments/festival/2026/u14', status: 'rendered' },
    { route: '/club-season/:season/day/:date', path: '/club-season/2025-26/day/2026-05-09', status: 'rendered' },
  ];

  it('maps a route as Next names it to the pages vinext rendered for it', () => {
    expect(routePages('/', routes)).toEqual(['index.html']);
    expect(routePages('/teams', routes)).toEqual(['teams.html']);
    expect(routePages('/teams/[slug]', routes)).toEqual(['teams/a.html', 'teams/b.html']);
    expect(routePages('/club-season/[season]/day/[date]', routes)).toEqual(['club-season/2025-26/day/2026-05-09.html']);
    expect(routePages('/leaders', routes)).toEqual([]);
  });

  it('never counts a static page beside a dynamic route as the dynamic route\'s', () => {
    expect(routePages('/tournaments/[series]/[edition]/[division]', routes)).toEqual(['tournaments/festival/2026/u14.html']);
    expect(routePages('/tournaments/[series]/[edition]/schedule', routes)).toEqual(['tournaments/festival/2026/schedule.html']);
  });
});
