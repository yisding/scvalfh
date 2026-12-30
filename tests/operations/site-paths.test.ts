/**
 * scripts/bundler/site-paths.mjs, what each site is built from, held to the code: a path it leaves out must be one the
 * site never renders from, or a push that changes only that path would leave the site built from stale files.
 *
 * The build is walked from what it starts from (app/, proxy.ts, cloudflare.config.ts, next.config.ts with the script it
 * runs, and vite.config.ts) on the import graph the boundary tests walk (tests/support/import-graph.ts). Two things are held:
 * - no module it reaches imports a file under a path every site leaves out (docs/, tests/, src/ingest/, the player
 *   registry), whether the specifier names the file or a folder whose index it resolves to;
 * - every use of a value imported from a sport's data folder sits where only that sport's build evaluates it: under
 *   conditions on the literal `process.env.SCVAL_SPORT` (which each build replaces with its own sport) that leave
 *   that sport alone. The five-way chains (`=== 'basketball' ? … : … : fieldHockey`) and the field hockey fallback
 *   pass; an unconditional use of another sport's file fails.
 *
 * What this does not say: every build still bundles every sport's data files, because they are static imports (the
 * Worker gzip line in scripts/checks/assert-budgets.ts counts them), so an unreadable file in another sport's folder
 * would fail any build. Leaving a folder out changes only when a site rebuilds, never what it renders.
 */
import { existsSync, readFileSync } from 'node:fs';
import path from 'node:path';

import ts from 'typescript';
import { describe, expect, it } from 'vitest';

import { dataFolder, isBuiltFrom, names, NOT_READ_BY_ANY_BUILD, SITE_ORIGINS, SITE_SPORTS, WORKER_NAMES, type SiteSport } from '../../scripts/bundler/site-paths.mjs';
import { SPORT_SITE_ORIGINS } from '../../src/catalog/sports/sites';
import { REPO as ROOT } from '../support/helpers';
import { bannedChain, repoPath, resolveFile, runtimeImports, SITE_ROOTS, modulesUnder, specifierBase, type Target } from '../support/import-graph';

/** What the build starts from. */
const ENTRIES = [
  ...modulesUnder(SITE_ROOTS),
  ...['proxy.ts', 'cloudflare.config.ts', 'next.config.ts', 'scripts/bundler/print-redirects.ts', 'vite.config.ts'].map((f) => path.join(ROOT, f)),
].sort();

const excluded = (rel: string): boolean =>
  names(NOT_READ_BY_ANY_BUILD, rel) || names(NOT_READ_BY_ANY_BUILD, `${rel}/`) || names(NOT_READ_BY_ANY_BUILD.map((p) => p.replace(/\.(ts|js|mjs|mts|json)$/, '')), rel);

function resolveTo(spec: string, fromFile: string): string | null {
  const base = specifierBase(spec, fromFile, ROOT);
  return base === null ? null : resolveFile(base);
}

/** Every module the build reaches, by walking from the entries (a module once). */
function reachable(): string[] {
  const seen = new Set<string>();
  const stack = [...ENTRIES];
  while (stack.length > 0) {
    const file = stack.pop()!;
    if (seen.has(file)) continue;
    seen.add(file);
    if (!/\.(ts|tsx|js|mjs|jsx)$/.test(file)) continue;
    for (const spec of runtimeImports(readFileSync(file, 'utf8'))) {
      const target = resolveTo(spec, file);
      if (target && !seen.has(target)) stack.push(target);
    }
  }
  return [...seen].sort();
}

/** Whether a specifier excluded by every Worker is imported: by its own path, or by the file it resolves to. */
function classify(spec: string, fromFile: string): Target {
  const base = specifierBase(spec, fromFile, ROOT);
  if (base === null) return { kind: 'external' };
  const rel = repoPath(base, ROOT);
  if (excluded(rel)) return { kind: 'banned', name: rel };
  const file = resolveFile(base);
  if (!file) return { kind: 'external' };
  if (excluded(repoPath(file, ROOT))) return { kind: 'banned', name: repoPath(file, ROOT) };
  return { kind: 'file', file };
}

// ------------------------------------------------------------------ sport-data imports

const SPORT_FOLDER = new RegExp(`^data/(${SITE_SPORTS.join('|')})/`);

/** The sport whose data folder a specifier imports from, or null. */
function sportOf(spec: string, fromFile: string): SiteSport | null {
  const target = resolveTo(spec, fromFile);
  if (!target) return null;
  return (SPORT_FOLDER.exec(repoPath(target, ROOT))?.[1] as SiteSport | undefined) ?? null;
}

const unwrap = (e: ts.Expression): ts.Expression => (ts.isParenthesizedExpression(e) ? unwrap(e.expression) : e);

/** `process.env.SCVAL_SPORT`, alone or as `(process.env.SCVAL_SPORT || 'field-hockey')`. */
function isSportRead(e: ts.Expression): boolean {
  const x = unwrap(e);
  if (ts.isPropertyAccessExpression(x)) return x.getText() === 'process.env.SCVAL_SPORT';
  return (
    ts.isBinaryExpression(x) &&
    x.operatorToken.kind === ts.SyntaxKind.BarBarToken &&
    isSportRead(x.left) &&
    ts.isStringLiteral(unwrap(x.right)) &&
    (unwrap(x.right) as ts.StringLiteral).text === 'field-hockey'
  );
}

/** A condition `<sport read> === 'x'` (or `!==`, either side): the sport and whether it is the equal branch. */
function sportTest(cond: ts.Expression): { sport: string; equal: boolean } | null {
  const c = unwrap(cond);
  if (!ts.isBinaryExpression(c)) return null;
  const op = c.operatorToken.kind;
  const equal = op === ts.SyntaxKind.EqualsEqualsEqualsToken || op === ts.SyntaxKind.EqualsEqualsToken;
  if (!equal && op !== ts.SyntaxKind.ExclamationEqualsEqualsToken && op !== ts.SyntaxKind.ExclamationEqualsToken) return null;
  const [l, r] = [unwrap(c.left), unwrap(c.right)];
  if (isSportRead(l) && ts.isStringLiteral(r)) return { sport: r.text, equal };
  if (isSportRead(r) && ts.isStringLiteral(l)) return { sport: l.text, equal };
  return null;
}

/**
 * The builds in which `node` is evaluated, from the sport conditions around it (a condition of another kind narrows
 * nothing).
 */
function buildsEvaluating(node: ts.Node): Set<SiteSport> {
  let builds = new Set<SiteSport>(SITE_SPORTS);
  const narrow = (cond: ts.Expression, taken: boolean) => {
    const t = sportTest(cond);
    if (!t) return;
    const keepEqual = t.equal === taken;
    builds = new Set([...builds].filter((s) => (s === t.sport) === keepEqual));
  };
  for (let child: ts.Node = node, p = node.parent; p; child = p, p = p.parent) {
    if (ts.isConditionalExpression(p) && child !== p.condition) narrow(p.condition, child === p.whenTrue);
    else if (ts.isIfStatement(p) && child !== p.expression) narrow(p.expression, child === p.thenStatement);
    else if (ts.isBinaryExpression(p) && p.operatorToken.kind === ts.SyntaxKind.AmpersandAmpersandToken && child === p.right) narrow(p.left, true);
  }
  return builds;
}

/**
 * Every place in a module where a sport's data is used outside that sport's build: a use of an imported binding, an
 * `import()`, or a re-export, each as "<sport file binding>: <the builds that evaluate it>".
 */
export function unguardedUses(source: string, fileName: string, sportOfSpec: (spec: string) => SiteSport | null): string[] {
  const sf = ts.createSourceFile(fileName, source, ts.ScriptTarget.Latest, true, fileName.endsWith('x') ? ts.ScriptKind.TSX : ts.ScriptKind.TS);
  const bindings = new Map<string, SiteSport>();
  const found: string[] = [];
  const report = (node: ts.Node, sport: SiteSport, what: string) => {
    const builds = buildsEvaluating(node);
    if ([...builds].some((b) => b !== sport)) found.push(`${what} (${sport}): evaluated in ${[...builds].join(', ')}`);
  };
  for (const st of sf.statements) {
    if (ts.isImportDeclaration(st) && ts.isStringLiteral(st.moduleSpecifier) && !st.importClause?.isTypeOnly) {
      const sport = sportOfSpec(st.moduleSpecifier.text);
      if (!sport) continue;
      const clause = st.importClause;
      if (!clause) found.push(`import '${st.moduleSpecifier.text}' (${sport}): a side-effect import, evaluated in every build`);
      if (clause?.name) bindings.set(clause.name.text, sport);
      const nb = clause?.namedBindings;
      if (nb && ts.isNamespaceImport(nb)) bindings.set(nb.name.text, sport);
      if (nb && ts.isNamedImports(nb)) for (const el of nb.elements) if (!el.isTypeOnly) bindings.set(el.name.text, sport);
    } else if (ts.isExportDeclaration(st) && st.moduleSpecifier && ts.isStringLiteral(st.moduleSpecifier) && !st.isTypeOnly) {
      const sport = sportOfSpec(st.moduleSpecifier.text);
      if (sport) found.push(`export from '${st.moduleSpecifier.text}' (${sport}): a re-export, read in every build`);
    }
  }
  const visit = (node: ts.Node) => {
    if (ts.isImportDeclaration(node)) return;
    if (ts.isCallExpression(node) && node.expression.kind === ts.SyntaxKind.ImportKeyword && node.arguments[0] && ts.isStringLiteral(node.arguments[0])) {
      const sport = sportOfSpec(node.arguments[0].text);
      if (sport) report(node, sport, `import('${node.arguments[0].text}')`);
    }
    if (ts.isIdentifier(node) && bindings.has(node.text)) {
      const p = node.parent;
      const isName = (ts.isPropertyAccessExpression(p) && p.name === node) || (ts.isPropertyAssignment(p) && p.name === node);
      if (!isName) report(node, bindings.get(node.text)!, node.text);
    }
    ts.forEachChild(node, visit);
  };
  visit(sf);
  return found;
}

const REACHED = reachable();

describe('what each site is built from (scripts/bundler/site-paths.mjs)', () => {
  it('names the Workers cloudflare.config.ts declares, each under its sport', () => {
    const config = readFileSync(path.join(ROOT, 'cloudflare.config.ts'), 'utf8');
    const block = /const WORKER_NAMES[^{]*\{([^}]*)\}/.exec(config)?.[1] ?? '';
    const declared = Object.fromEntries([...block.matchAll(/'?([\w-]+)'?:\s*'([\w-]+)'/g)].map((m) => [m[1], m[2]]));
    expect(declared).toEqual(WORKER_NAMES);
  });

  it('serves each site where the other sites link to', () => {
    expect(SITE_ORIGINS).toEqual(SPORT_SITE_ORIGINS);
  });

  it('a site is built from its own data and what the sites share, and from no other sport’s data', () => {
    for (const sport of SITE_SPORTS) {
      for (const other of SITE_SPORTS) expect(isBuiltFrom(sport, `${dataFolder(other)}snapshot.json`), `${sport} from ${other}`).toBe(other === sport);
      for (const shared of ['data/commitments.json', 'data/broken-links.json', 'src/site/shell/RootShell.tsx', 'app/page.tsx', 'public/x.webp', 'package.json', 'pnpm-lock.yaml', 'patches/x.patch', 'scripts/bundler/fold-by-sport.ts', 'a-new-folder/x.ts'])
        expect(isBuiltFrom(sport, shared), shared).toBe(true);
      for (const unread of ['docs/deployment.md', 'tests/x.test.ts', '.github/workflows/ci.yml', 'src/ingest/x.ts', 'scripts/refresh/x.sh', 'workers/refresh-timer/index.ts', 'data/players.json', 'README.md'])
        expect(isBuiltFrom(sport, unread), unread).toBe(false);
    }
  });

  it('leaves out only paths that are there', () => {
    for (const p of [...NOT_READ_BY_ANY_BUILD, ...SITE_SPORTS.map(dataFolder)]) expect(existsSync(path.join(ROOT, p)), p).toBe(true);
  });

  it('walks the build: the entries, src/, the data files', () => {
    const rels = REACHED.map((f) => repoPath(f, ROOT));
    expect(ENTRIES.length).toBeGreaterThan(50);
    expect(ENTRIES).toContain(path.join(ROOT, 'cloudflare.config.ts'));
    expect(rels).toContain('src/catalog/sports/current.ts');
    expect(rels).toContain('data/commitments.json');
    for (const sport of SITE_SPORTS) expect(rels.some((r) => r.startsWith(dataFolder(sport)))).toBe(true);
  });

  it('no module the build reaches is one every site leaves out, or imports one', () => {
    const offenders = ENTRIES.flatMap((file) => {
      const chain = bannedChain(file, ROOT, classify);
      return chain ? [chain.join(' → ')] : [];
    });
    expect(offenders).toEqual([]);
    expect(REACHED.map((f) => repoPath(f, ROOT)).filter(excluded)).toEqual([]);
  });

  it('the exclusion rule catches a file, a folder by its own name, and a folder’s index', () => {
    const lib = path.join(ROOT, 'src', 'x.ts');
    expect(classify('../tests/support/helpers', lib)).toEqual({ kind: 'banned', name: 'tests/support/helpers' });
    expect(classify('@/docs/notes.json', path.join(ROOT, 'app', 'x.ts'))).toEqual({ kind: 'banned', name: 'docs/notes.json' });
    expect(classify('../tests', lib)).toEqual({ kind: 'banned', name: 'tests' });
    expect(classify('../docs', lib)).toEqual({ kind: 'banned', name: 'docs' });
    expect(classify('@/data/players.json', path.join(ROOT, 'app', 'x.ts'))).toEqual({ kind: 'banned', name: 'data/players.json' });
    expect(excluded('testsuite/x')).toBe(false);
  });

  it('every use of a sport’s data is evaluated only in that sport’s build', () => {
    const importers: string[] = [];
    const offenders = REACHED.filter((f) => /\.(ts|tsx|js|mjs|jsx)$/.test(f)).flatMap((file) => {
      const source = readFileSync(file, 'utf8');
      const sportOfSpec = (spec: string) => sportOf(spec, file);
      if (!runtimeImports(source).some((spec) => sportOfSpec(spec))) return [];
      importers.push(repoPath(file, ROOT));
      return unguardedUses(source, file, sportOfSpec).map((u) => `${repoPath(file, ROOT)}: ${u}`);
    });
    expect(importers.length).toBeGreaterThan(10);
    expect(offenders).toEqual([]);
  });

  describe('the guard rule itself', () => {
    const SPEC = (sport: SiteSport) => `../data/${sport}/x.json`;
    const sportOfSpec = (spec: string) => (SITE_SPORTS.find((s) => spec === SPEC(s)) ?? null) as SiteSport | null;
    const imports = SITE_SPORTS.map((s, i) => `import d${i} from '${SPEC(s)}';`).join('\n');
    const check = (body: string) => unguardedUses(`${imports}\n${body}`, 'm.ts', sportOfSpec);

    it('passes a five-way chain with the field hockey fallback, and a field hockey branch by default', () => {
      expect(
        check(
          "const a = process.env.SCVAL_SPORT === 'soccer' ? d1 : process.env.SCVAL_SPORT === 'basketball' ? d2 : process.env.SCVAL_SPORT === 'volleyball' ? d3 : process.env.SCVAL_SPORT === 'val-soccer' ? d4 : d0;",
        ),
      ).toEqual([]);
      expect(check("const b = (process.env.SCVAL_SPORT || 'field-hockey') === 'field-hockey' ? load(d0) : null;")).toEqual([]);
      expect(check("if (process.env.SCVAL_SPORT === 'volleyball') use(d3);")).toEqual([]);
    });

    it('fails an unconditional use, a wrong branch, a missing sport in the chain, a comment-only marker and a side-effect import', () => {
      expect(check('// process.env.SCVAL_SPORT\nconst a = d1;')).toHaveLength(1);
      expect(check("const a = process.env.SCVAL_SPORT === 'soccer' ? d2 : null;")).toHaveLength(1);
      // basketball is not tested, so the fallback runs in its build too
      expect(check("const a = process.env.SCVAL_SPORT === 'soccer' ? d1 : process.env.SCVAL_SPORT === 'volleyball' ? d3 : process.env.SCVAL_SPORT === 'val-soccer' ? d4 : d0;")).toHaveLength(1);
      expect(unguardedUses(`import '${SPEC('soccer')}';`, 'm.ts', sportOfSpec)).toHaveLength(1);
      expect(unguardedUses(`export { default } from '${SPEC('soccer')}';`, 'm.ts', sportOfSpec)).toHaveLength(1);
    });
  });
});
