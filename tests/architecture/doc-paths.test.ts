/**
 * The documents and the comments name real things. A link in README.md or docs/ opens a file and a heading that are
 * there, and every path README.md and docs/ name exists, docs/research/ apart; the four pages a newcomer reads name only
 * commands that exist; a comment names only files that exist; a symbol cited with its file, in a comment or a document, is in that file; a `DESIGN §n` or `DATA-SOURCES §n`
 * in a comment is one section; and a heading of the old README that a record in data/ cites has a row in docs/README.md
 * saying where it went.
 *
 * When one fails, the document or the comment is what to fix. A path that is history is written `old/path` (gone).
 */
import { existsSync, readFileSync, statSync } from 'node:fs';
import path from 'node:path';

import { describe, expect, it } from 'vitest';

import {
  aliasTitles,
  brokenLinks,
  filesUnder,
  headingsOf,
  missingInComments,
  missingPaths,
  oldCitations,
  readRepo,
  scriptsNamed,
  sectionCitations,
  sectionsOf,
  symbolCitations,
  wrongSymbols,
  type NumberedDoc,
} from '../support/docs';
import { REPO } from '../support/helpers';
import { mustExist } from '../support/import-graph';

const DOCS = ['README.md', ...filesUnder('docs', ['.md'])];
/** Every document but the research notes, which record what was read on a day. */
const CURRENT = DOCS.filter((f) => !f.startsWith('docs/research/'));
/** What a newcomer reads first. Every command in them has to work today. */
const FRONT = mustExist(['README.md', 'docs/ARCHITECTURE.md', 'docs/development.md', 'docs/deployment.md']);
const SCRIPTS = Object.keys((JSON.parse(readRepo('package.json')) as { scripts: Record<string, string> }).scripts);

/** Where comments are read, by root folder. A recorded page of tests/fixtures/ is not this repository's prose. */
const COMMENTED = ['src', 'app', 'scripts', 'tests', '.github'];
const commented = (root: string): string[] =>
  filesUnder(root, ['.ts', '.tsx', '.mjs', '.sh', '.css', '.yml']).filter((f) => !f.startsWith('tests/fixtures/'));

const SECTIONS: Record<NumberedDoc, Map<string, number>> = {
  DESIGN: sectionsOf('docs/DESIGN.md'),
  'DATA-SOURCES': sectionsOf('docs/DATA-SOURCES.md'),
};
const wrongSections = (file: string, text: string): string[] =>
  sectionCitations(text)
    .filter(({ doc, section }) => SECTIONS[doc].get(section) !== 1)
    .map(({ doc, section }) => `${file}: ${doc} §${section} is ${SECTIONS[doc].get(section) ?? 0} sections`);

describe('links', () => {
  it('every relative link in README.md and docs/ opens a file, and a heading of it', () => {
    expect(DOCS.length).toBeGreaterThan(60);
    expect(DOCS.flatMap((f) => brokenLinks(f, readRepo(f)))).toEqual([]);
  });

  it('fails on a file or a heading that is not there', () => {
    const page = '# A page\n\n[a](ARCHITECTURE.md) [b](#a-page) [c](https://example.com/x)\n`[d](nowhere.md)`\n';
    expect(brokenLinks('docs/x.md', page)).toEqual([]);
    expect(brokenLinks('docs/x.md', `${page}[e](nowhere.md)`)).toEqual(['docs/x.md:5 nowhere.md: no such file']);
    expect(brokenLinks('docs/x.md', `${page}[f](#another)`)).toEqual(['docs/x.md:5 #another: no such heading']);
    expect(brokenLinks('docs/x.md', '[g](ARCHITECTURE.md#nothing-like-it)')).toHaveLength(1);
  });

  it("gives a heading GitHub's anchor", () => {
    const md = '## The seam: `src/x/`\n```\n# not one\n```\n## 7.15 A — B\'s\n## 7.15 A — B\'s\n';
    expect(headingsOf(md).map((h) => h.anchor)).toEqual(['the-seam-srcx', '715-a--bs', '715-a--bs-1']);
  });
});

describe('the paths and commands a page names', () => {
  it('every path in README.md and docs/ exists, docs/research/ apart', () => {
    expect(CURRENT.flatMap((f) => missingPaths(f, readRepo(f)))).toEqual([]);
  });

  it.each(FRONT)('%s names only commands that exist', (file) => {
    expect(scriptsNamed(readRepo(file)).filter((s) => !SCRIPTS.includes(s))).toEqual([]);
  });

  it('fails on a path or a command that does not exist', () => {
    expect(missingPaths('x', '`src/domain/standings/engine.ts`, `data/<sport>/snapshot.json`, `tests/{domain,site}`')).toEqual([]);
    expect(missingPaths('x', '`src/domain/standings/motor.ts` (gone), and `src/domain/`.')).toEqual([]);
    expect(missingPaths('x', "`data/no-such.json`'s (gone; now `data/players.json`), and app/teams/page")).toEqual([]);
    expect(missingPaths('x', 'a\n`src/domain/standings/motor.ts`')).toEqual(['x:2 src/domain/standings/motor.ts']);
    expect(missingPaths('x', 'see `data/<sport>/no-such.json`')).toHaveLength(1);
    expect(missingPaths('x', '`tests/{domain,nowhere}`')).toHaveLength(1);
    expect(scriptsNamed('Run `pnpm test`, then\n```bash\nSCVAL_SPORT=soccer pnpm fly   # x\npnpm install\n```\n')).toEqual(['fly', 'test']);
  });

  it('README.md stays short', () => {
    expect(readRepo('README.md').split('\n').length).toBeLessThanOrEqual(250);
  });
});

describe('the files and symbols a comment names', () => {
  it.each(COMMENTED)('every file a comment in %s/ names is there', (root) => {
    expect(commented(root).flatMap((f) => missingInComments(f, readRepo(f)))).toEqual([]);
  });

  it('fails on a file or a folder that is not there', () => {
    const missing = (comment: string): string[] => missingInComments('src/core/x.ts', `const a = 1;\n// ${comment}\n`);
    expect(missing('src/core/dates.ts, src/core/dates, src/core/, tests/core/format, app/layout.tsx')).toEqual([]);
    expect(missing('src/core/calendar.ts (gone), app/github-actions, data/soccer/no-such.json')).toEqual([]);
    expect(missing('src/ingest/sources/maxpreps.ts, now a folder')).toEqual([]);
    expect(missing('src/core/calendar.ts')).toEqual(['src/core/x.ts:2 src/core/calendar.ts']);
    expect(missing('app/no-such/page.tsx')).toHaveLength(1);
    expect(missing('no module under components/ may')).toEqual(['src/core/x.ts:2 components/']);
    // Only a comment is read, and a URL or a glob in a string opens none.
    expect(missingInComments('src/core/x.ts', "const u = 'https://x.org/a'; const p = 'src/**/calendar.ts';\n")).toEqual([]);
    expect(missingInComments('scripts/x.sh', 'a=1\n# see scripts/no-such.sh\necho "scripts/no-such.sh"\n')).toEqual(['scripts/x.sh:2 scripts/no-such.sh']);
  });

  const PAGES = [...CURRENT, ...COMMENTED.flatMap(commented)];

  it('every symbol cited with its file is in that file', () => {
    expect(PAGES.flatMap((f) => symbolCitations(f, readRepo(f))).length).toBeGreaterThan(850);
    expect(PAGES.flatMap((f) => wrongSymbols(f, readRepo(f)))).toEqual([]);
  });

  it('reads a citation however it is written, and fails on a symbol another file holds', () => {
    const wrong = (prose: string): string[] => wrongSymbols('docs/x.md', prose).map((w) => w.replace(/^docs\/x\.md:/, ''));
    const elsewhere = 'src/core/words.ts has no shiftDateKey: see src/core/dates.ts';
    expect(wrong('src/core/dates.ts shiftDateKey, `shiftDateKey` (`src/core/dates.ts`), shiftDateKey in dates.ts')).toEqual([]);
    expect(wrong('a\nsrc/core/words.ts shiftDateKey')).toEqual([`2 ${elsewhere}`]);
    expect(wrong('`src/core/words.ts`, `shiftDateKey()`')).toEqual([`1 ${elsewhere}`]);
    expect(wrong('`src/core/words.ts` `plural`, `ordinalWord` and `shiftDateKey`')).toEqual([`1 ${elsewhere}`]);
    expect(wrong('`shiftDateKey` (`src/core/words.ts`)')).toEqual([`1 ${elsewhere}`]);
    expect(wrong('(shiftDateKey, src/core/words.ts)')).toEqual([`1 ${elsewhere}`]);
    expect(wrong('shiftDateKey in core/words.ts')).toEqual(['1 core/words.ts has no shiftDateKey: see src/core/dates.ts']);
    expect(wrong('src/core/words.ts noSuchName')).toEqual(['1 src/core/words.ts has no noSuchName']);
    expect(wrongSymbols('src/core/x.ts', '/**\n * As src/core/words.ts\n * shiftDateKey says.\n */\n')).toEqual([`src/core/x.ts:2 ${elsewhere}`]);
    expect(wrongSymbols('src/core/x.ts', '// ./words.ts shiftDateKey\n')).toHaveLength(1);
    // Each name goes with the file it stands next to, and an environment variable is held by whoever reads it.
    expect(wrong('`lastWeek` (src/core/dates.ts shiftDateKey, src/core/words.ts)')).toEqual([]);
    expect(wrong('src/catalog/sports/current.ts SCVAL_SPORT, or SCVAL_SPORT=soccer in front')).toEqual([]);
  });
});

describe('numbered sections', () => {
  it('DESIGN and DATA-SOURCES are whole: a number is one section', () => {
    for (let n = 1; n <= 73; n++) expect([n, SECTIONS.DESIGN.get(String(n))]).toEqual([n, 1]);
    for (let n = 1; n <= 7; n++) expect([n, SECTIONS['DATA-SOURCES'].get(String(n))]).toEqual([n, 1]);
    for (const [doc, sections] of Object.entries(SECTIONS)) {
      expect([doc, [...sections].filter(([, count]) => count !== 1)]).toEqual([doc, []]);
    }
  });

  it.each(COMMENTED)('every section cited in %s/ exists', (root) => {
    // The planted citations of this file are the one place that names a section which is not there.
    const files = commented(root).filter((f) => f !== 'tests/architecture/doc-paths.test.ts');
    expect(files.flatMap((f) => wrongSections(f, readRepo(f)))).toEqual([]);
  });

  it('reads a citation however it is written, and fails on a number no section has', () => {
    const cited = (text: string): string[] => sectionCitations(text).map((c) => `${c.doc} ${c.section}`);
    expect(cited('(DESIGN §24.9, §24.10; docs/DATA-SOURCES.md §1.1j2)')).toEqual(['DESIGN 24.9', 'DESIGN 24.10', 'DATA-SOURCES 1.1j2']);
    expect(cited(' * as DESIGN\n * §17.2 and §21.2 say, DATA-SOURCES §1.1 (b)')).toEqual(['DESIGN 17.2', 'DESIGN 21.2', 'DATA-SOURCES 1.1b']);
    expect(cited('DESIGN-socal §2.1')).toEqual([]);
    expect(wrongSections('x', 'DESIGN §17.2')).toEqual([]);
    expect(wrongSections('x', 'DESIGN §999')).toEqual(['x: DESIGN §999 is 0 sections']);
    const twice = sectionsOf('docs/I.md', (f) => (f === 'docs/I.md' ? '[a](a.md) [b](b.md)' : '## 4. One\n\n1. first\n'));
    expect([twice.get('4'), twice.get('4.1')]).toEqual([2, 1]);
    const lettered = sectionsOf('docs/I.md', (f) => (f === 'docs/I.md' ? '[a](a.md)' : '# Rosters (§1.1j-§1.1m)\n\n**(j) Teams**\n\n## 2. Two\n9. Gates. (a) one\n'));
    expect([...lettered.keys()].sort()).toEqual(['1.1j', '2', '2.9', '2.9a']);
  });
});

describe('old citations in data/', () => {
  const ALIASES = aliasTitles(readRepo('docs/README.md'));

  it('every heading of the old README a record cites has a row in docs/README.md', () => {
    const missing = new Map<string, string>();
    let cited = 0;
    for (const file of filesUnder('data', ['.json'])) {
      const bytes = readFileSync(path.join(REPO, file));
      if (!bytes.includes('README') && !bytes.includes('MULTI-SPORT')) continue;
      for (const title of oldCitations(bytes.toString('utf8'))) {
        cited++;
        if (!ALIASES.has(title)) missing.set(title, file);
      }
    }
    expect(cited).toBeGreaterThan(500);
    expect(Object.fromEntries(missing)).toEqual({});
  });

  it('reads each form a record writes, and fails on a heading with no row', () => {
    expect(oldCitations('"basis": "(README, \\"Clubs\\") and README (“The 2026-12-03 round”)"')).toEqual(['Clubs', 'The 2026-12-03 round']);
    expect(oldCitations(`README, \\"Club players' high schools\\"), x`)).toEqual(["Club players' high schools"]);
    expect(oldCitations("README, 'Club rosters'; kept in x")).toEqual(['Club rosters']);
    expect(oldCitations('README, the 2026-12-18 club entry): x')).toEqual(['the 2026-12-18 club entry']);
    expect(ALIASES.has('Clubs')).toBe(true);
    expect(ALIASES.has('A heading no README had')).toBe(false);
    expect(() => aliasTitles('# Docs')).toThrow(/Where an old citation points/);
  });
});

describe('old folders', () => {
  it('every folder the table sends a reader to exists', () => {
    const table = readRepo('docs/README.md').split('### Folders of the old tree')[1]!;
    const now = [...table.matchAll(/`((?:src|scripts|tests)\/[\w/-]+)\/`/g)].map((m) => m[1]!);
    expect(now.length).toBeGreaterThan(50);
    expect(now.filter((d) => !existsSync(path.join(REPO, d)) || !statSync(path.join(REPO, d)).isDirectory())).toEqual([]);
  });
});
