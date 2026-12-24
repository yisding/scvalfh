/**
 * scripts/bundler/build-watch-paths.ts, the record of each Worker's Cloudflare build watch paths, held to the code: a
 * path a Worker leaves out must be one its site never renders from, or a push that changes only that path would leave
 * the site built from stale files.
 *
 * The build is walked from what it starts from (app/, proxy.ts, cloudflare.config.ts, next.config.ts with the script it
 * runs, and vite.config.ts) on the import graph the boundary tests walk (tests/support/import-graph.ts). Two things are held:
 * - no module it reaches imports a file under a path every Worker leaves out (docs/, tests/, .github/, the root's
 *   Markdown), whether the specifier names the file or a folder whose index it resolves to;
 * - every use of a value imported from a sport's data folder sits where only that sport's build evaluates it: under
 *   conditions on the literal `process.env.SCVAL_SPORT` (which each build replaces with its own sport) that leave
 *   that sport alone. The five-way chains (`=== 'basketball' ? … : … : fieldHockey`) and the field hockey fallback
 *   pass; an unconditional use of another sport's file fails.
 *
 * What this does not say: every build still bundles every sport's data files, because they are static imports (the
 * Worker gzip line in scripts/checks/assert-budgets.ts counts them), so an unreadable file in another sport's folder
 * would fail any build. Leaving a folder out changes only when a site rebuilds, never what it renders.
 */
import { readFileSync } from 'node:fs';
import path from 'node:path';

import ts from 'typescript';
import { describe, expect, it } from 'vitest';

import { NOT_READ_BY_ANY_BUILD, WATCH_SPORTS, WORKER_NAMES, dataFolder, watchPaths, type WatchSport } from '../../scripts/bundler/build-watch-paths';
import { REPO as ROOT } from '../support/helpers';
import { bannedChain, repoPath, resolveFile, runtimeImports, SITE_ROOTS, modulesUnder, specifierBase, type Target } from '../support/import-graph';

/** What the build starts from. */
const ENTRIES = [
  ...modulesUnder(SITE_ROOTS),
  ...['proxy.ts', 'cloudflare.config.ts', 'next.config.ts', 'scripts/bundler/print-redirects.ts', 'vite.config.ts'].map((f) => path.join(ROOT, f)),
].sort();

/** A watch path as a test of a repo-relative path: `dir/*` is the folder itself and everything under it. */
function matches(pattern: string, rel: string): boolean {
  if (!pattern.endsWith('/*')) return rel === pattern;
  const dir = pattern.slice(0, -2);
  return rel === dir || rel.startsWith(`${dir}/`);
}

const excluded = (rel: string): boolean =>
  NOT_READ_BY_ANY_BUILD.some((p) => matches(p, rel) || matches(p, rel.replace(/\.(ts|tsx|js|mjs|jsx|json)$/, '')));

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

const SPORT_FOLDER = new RegExp(`^data/(${WATCH_SPORTS.join('|')})/`);

/** The sport whose data folder a specifier imports from, or null. */
function sportOf(spec: string, fromFile: string): WatchSport | null {
  const target = resolveTo(spec, fromFile);
  if (!target) return null;
  return (SPORT_FOLDER.exec(repoPath(target, ROOT))?.[1] as WatchSport | undefined) ?? null;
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
function buildsEvaluating(node: ts.Node): Set<WatchSport> {
  let builds = new Set<WatchSport>(WATCH_SPORTS);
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
export function unguardedUses(source: string, fileName: string, sportOfSpec: (spec: string) => WatchSport | null): string[] {
  const sf = ts.createSourceFile(fileName, source, ts.ScriptTarget.Latest, true, fileName.endsWith('x') ? ts.ScriptKind.TSX : ts.ScriptKind.TS);
  const bindings = new Map<string, WatchSport>();
  const found: string[] = [];
  const report = (node: ts.Node, sport: WatchSport, what: string) => {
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

describe('build watch paths (scripts/bundler/build-watch-paths.ts)', () => {
  it('names the Workers cloudflare.config.ts declares, each under its sport', () => {
    const config = readFileSync(path.join(ROOT, 'cloudflare.config.ts'), 'utf8');
    const block = /const WORKER_NAMES[^{]*\{([^}]*)\}/.exec(config)?.[1] ?? '';
    const declared = Object.fromEntries([...block.matchAll(/'?([\w-]+)'?:\s*'([\w-]+)'/g)].map((m) => [m[1], m[2]]));
    expect(declared).toEqual(WORKER_NAMES);
  });

  it('each Worker builds on everything but the shared exclusions and the other four sports’ data folders', () => {
    for (const sport of WATCH_SPORTS) {
      const { include, exclude } = watchPaths(sport);
      expect(include).toEqual(['*']);
      expect(exclude).toEqual([
        ...NOT_READ_BY_ANY_BUILD,
        ...WATCH_SPORTS.filter((s) => s !== sport).map((s) => `data/${s}/*`),
      ]);
      // Never its own folder, nor the data every build shares.
      expect(exclude.some((p) => matches(p, `${dataFolder(sport)}/snapshot.json`))).toBe(false);
      for (const shared of ['data/players.json', 'data/commitments.json', 'data/player-accounts.json']) {
        expect(exclude.some((p) => matches(p, shared))).toBe(false);
      }
    }
  });

  it('walks the build: the entries, src/, the data files', () => {
    const rels = REACHED.map((f) => repoPath(f, ROOT));
    expect(ENTRIES.length).toBeGreaterThan(50);
    expect(ENTRIES).toContain(path.join(ROOT, 'cloudflare.config.ts'));
    expect(rels).toContain('src/catalog/sports/current.ts');
    expect(rels).toContain('data/commitments.json');
    for (const sport of WATCH_SPORTS) expect(rels.some((r) => r.startsWith(`${dataFolder(sport)}/`))).toBe(true);
  });

  it('no module the build reaches imports a path every Worker leaves out', () => {
    const offenders = ENTRIES.flatMap((file) => {
      const chain = bannedChain(file, ROOT, classify);
      return chain ? [chain.join(' → ')] : [];
    });
    expect(offenders).toEqual([]);
  });

  it('the exclusion rule catches a file, a folder by its own name, and a folder’s index', () => {
    const lib = path.join(ROOT, 'src', 'x.ts');
    expect(classify('../tests/support/helpers', lib)).toEqual({ kind: 'banned', name: 'tests/support/helpers' });
    expect(classify('@/docs/notes.json', path.join(ROOT, 'app', 'x.ts'))).toEqual({ kind: 'banned', name: 'docs/notes.json' });
    expect(classify('../tests', lib)).toEqual({ kind: 'banned', name: 'tests' });
    expect(classify('../docs', lib)).toEqual({ kind: 'banned', name: 'docs' });
    expect(matches('tests/*', 'tests')).toBe(true);
    expect(matches('tests/*', 'testsuite/x')).toBe(false);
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
    const SPEC = (sport: WatchSport) => `../data/${sport}/x.json`;
    const sportOfSpec = (spec: string) => (WATCH_SPORTS.find((s) => spec === SPEC(s)) ?? null) as WatchSport | null;
    const imports = WATCH_SPORTS.map((s, i) => `import d${i} from '${SPEC(s)}';`).join('\n');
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
