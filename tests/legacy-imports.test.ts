/**
 * The literal guard of the pages (SPEC §12.2): app/ and components/ read league and division ids from config instead
 * of spelling them, and link a game through gameHref.
 *
 * Over every .ts/.tsx/.mts/.mjs file under app/ and components/, parsed with the TypeScript compiler (so comments and
 * strings in comments never count):
 *  1. no league or division id as a string literal ('scval', 'bval', 'pcal', 'mcal', 'de-anza',
 *     'el-camino', 'mt-hamilton', 'santa-teresa', 'marin-county'): ids come from lib/leagues.ts or
 *     lib/data.ts (lib/history/history.ts for which leagues have a 2025-26 archive);
 *  2. no `/game/${…}` template literal: game links go through gameHref (a `sblive:` id would 404).
 *
 * Each failure names the file and line, so it routes to that file's owner (SPEC §13.2).
 *
 * (The file's name is from its first rule, since removed: no import of a name SPEC §0.4 deleted from lib/season,
 * lib/standings, lib/teams or lib/types. None of those names is exported any more, so `pnpm typecheck` holds it.)
 */

import { readFileSync, readdirSync } from 'node:fs';
import path from 'node:path';

import ts from 'typescript';
import { describe, expect, it } from 'vitest';

import { REPO } from './helpers';

const ID_LITERALS = new Set([
  'scval',
  'bval',
  'pcal',
  'mcal',
  'eal',
  'de-anza',
  'el-camino',
  'mt-hamilton',
  'santa-teresa',
  'marin-county',
  // The Southern California amendment (DESIGN-socal §2.1.8): four leagues, eight divisions ('sunset' is both).
  'sunset',
  'city',
  'north-county',
  'metro',
  'city-western',
  'city-eastern',
  'avocado',
  'palomar',
  'valley',
  'metro-mesa',
  'metro-south-bay',
]);

const ROOTS = ['app', 'components'];
const EXT = /\.(ts|tsx|mts|mjs|js)$/;

function listFiles(root: string): string[] {
  const out: string[] = [];
  for (const rel of readdirSync(path.join(REPO, root), { recursive: true }) as string[]) {
    const file = `${root}/${rel.split(path.sep).join('/')}`;
    if (!EXT.test(file) || file.endsWith('.d.ts')) continue;
    if (file.includes('/node_modules/')) continue;
    out.push(file);
  }
  return out.sort();
}

interface Finding {
  file: string;
  line: number;
  what: string;
}

function scan(file: string): Finding[] {
  return scanSource(file, readFileSync(path.join(REPO, file), 'utf8'));
}

function scanSource(file: string, text: string): Finding[] {
  const kind = file.endsWith('.tsx') ? ts.ScriptKind.TSX : file.endsWith('.ts') || file.endsWith('.mts') ? ts.ScriptKind.TS : ts.ScriptKind.JS;
  const sf = ts.createSourceFile(file, text, ts.ScriptTarget.Latest, true, kind);
  const findings: Finding[] = [];
  const at = (node: ts.Node, what: string) =>
    findings.push({ file, line: sf.getLineAndCharacterOfPosition(node.getStart(sf)).line + 1, what });

  function visit(node: ts.Node): void {
    if ((ts.isStringLiteral(node) || ts.isNoSubstitutionTemplateLiteral(node)) && ID_LITERALS.has(node.text)) {
      // A module specifier is not a literal id (no such module exists, but be exact). Nor is a literal TYPE:
      // `Pick<Team, 'city'>` names Team's `city` field, and the league id 'city' only ever arrives as data.
      if (!(node.parent && (ts.isImportDeclaration(node.parent) || ts.isExportDeclaration(node.parent) || ts.isLiteralTypeNode(node.parent)))) {
        at(node, `league/division id literal '${node.text}' (read ids from lib/leagues.ts or lib/data.ts)`);
      }
    }
    if (ts.isTemplateExpression(node) && /\/game\/\$\{/.test(node.getText(sf))) {
      at(node, 'builds a `/game/${…}` URL by hand (use gameHref from lib/game-id.ts)');
    }
    ts.forEachChild(node, visit);
  }
  visit(sf);
  return findings;
}

const FILES = ROOTS.flatMap(listFiles);

describe('id literals and hand-built game URLs in the pages (SPEC §12.2)', () => {
  it('scans a non-trivial tree', () => {
    expect(FILES.filter((f) => f.startsWith('app/')).length).toBeGreaterThan(10);
    expect(FILES.filter((f) => f.startsWith('components/')).length).toBeGreaterThan(20);
  });

  it('the scanner itself catches each banned form (synthetic sources)', () => {
    const bad = [
      "const l = 'mcal';",
      'const d = <div data-scope="de-anza" />;',
      'const h = `/game/${id}`;',
      "const s = { league: 'north-county' };",
      'const t = `sunset`;',
    ].join('\n');
    const found = scanSource('components/probe.tsx', bad).map((f) => f.line);
    expect(found).toEqual([1, 2, 3, 4, 5]);
    // Allowed: ids in comments, a literal type, the helper itself, a module specifier.
    const good = [
      "import { LEAGUE_IDS, leagueStandingsUrl } from '../lib/leagues';",
      "// 'scval' in a comment, and `/game/${id}` too",
      "import { gameHref } from '../lib/game-id';",
      "type Where = Pick<Team, 'city' | 'division'>;",
      'const h = gameHref(game);',
    ].join('\n');
    expect(scanSource('components/probe.tsx', good)).toEqual([]);
  });

  for (const root of ROOTS) {
    it(`${root}/: no id literal, no /game/\${…} template`, () => {
      const findings = FILES.filter((f) => f.startsWith(`${root}/`)).flatMap(scan);
      expect(findings.map((f) => `${f.file}:${f.line}: ${f.what}`)).toEqual([]);
    });
  }
});
