/**
 * The literal guard of the pages: app/ and src/site/ read league and division ids from config instead of spelling them,
 * and link a game through gameHref.
 *
 * Over every source file of the two, parsed with the TypeScript compiler (so a comment never counts):
 *  1. no league or division id of any sport as a string literal: ids come from src/catalog/leagues/leagues.ts or
 *     src/store/season/snapshot.ts (src/store/history/history.ts for which leagues have an archived season);
 *  2. no `/game/${…}` template literal: game links go through gameHref (a `sblive:` id would 404).
 */

import { readFileSync, readdirSync } from 'node:fs';
import path from 'node:path';

import ts from 'typescript';
import { describe, expect, it } from 'vitest';

import { REPO } from '../support/helpers';
import { SITE_ROOTS, modulesUnder } from '../support/import-graph';

/** The ids of every sport's leagues and divisions, read out of their configs: importing LEAGUES gives one sport's. */
const ID_LITERALS = new Set(
  modulesUnder(['src/catalog/leagues/config']).flatMap((file) =>
    [...readFileSync(file, 'utf8').matchAll(/\bid: '([a-z0-9-]+)', (?:sectionId|leagueId):/g)].map((m) => m[1]!),
  ),
);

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
        at(node, `league/division id literal '${node.text}' (read ids from src/catalog/leagues/leagues.ts or src/store/season/snapshot.ts)`);
      }
    }
    if (ts.isTemplateExpression(node) && /\/game\/\$\{/.test(node.getText(sf))) {
      at(node, 'builds a `/game/${…}` URL by hand (use gameHref from src/domain/games/game-id.ts)');
    }
    ts.forEachChild(node, visit);
  }
  visit(sf);
  return findings;
}

const FILES = SITE_ROOTS.flatMap(listFiles);

describe('id literals and hand-built game URLs in the pages', () => {
  it('knows the ids of every sport', () => {
    // Field hockey's, the winter builds' and the VAL's.
    for (const id of ['scval', 'de-anza', 'north-county', 'psal-bay', 'ccs-independents', 'val']) expect(ID_LITERALS).toContain(id);
    expect(ID_LITERALS.size).toBeGreaterThan(45);
  });

  it('scans a non-trivial tree', () => {
    expect(FILES.filter((f) => f.startsWith('app/')).length).toBeGreaterThan(55);
    expect(FILES.filter((f) => f.startsWith('src/site/')).length).toBeGreaterThan(480);
  });

  it('the scanner itself catches each banned form (synthetic sources)', () => {
    const bad = [
      "const l = 'mcal';",
      'const d = <div data-scope="de-anza" />;',
      'const h = `/game/${id}`;',
      "const s = { league: 'north-county' };",
      'const t = `sunset`;',
    ].join('\n');
    const found = scanSource('src/site/probe.tsx', bad).map((f) => f.line);
    expect(found).toEqual([1, 2, 3, 4, 5]);
    // Allowed: ids in comments, a literal type, the helper itself, a module specifier.
    const good = [
      "import { LEAGUE_IDS } from '../catalog/leagues/leagues';",
      "// 'scval' in a comment, and `/game/${id}` too",
      "import { gameHref } from '../domain/games/game-id';",
      "type Where = Pick<Team, 'city' | 'division'>;",
      'const h = gameHref(game);',
    ].join('\n');
    expect(scanSource('src/site/probe.tsx', good)).toEqual([]);
  });

  for (const root of SITE_ROOTS) {
    it(`${root}/: no id literal, no /game/\${…} template`, () => {
      const findings = FILES.filter((f) => f.startsWith(`${root}/`)).flatMap(scan);
      expect(findings.map((f) => `${f.file}:${f.line}: ${f.what}`)).toEqual([]);
    });
  }
});
