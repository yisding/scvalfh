/**
 * The league config and the registry of teams are checked whenever they are read. Each table stands in a module of its
 * own; the public module beside it runs the assertion as it loads and only then hands the table out. So no module may
 * import a table except the ones that check it: anything else would read a config nobody has checked.
 *
 * What the assertions hold is tests/catalog/leagues/league-config-invariants.test.ts and
 * tests/catalog/teams/teams.test.ts.
 */
import { readFileSync } from 'node:fs';
import path from 'node:path';

import ts from 'typescript';
import { describe, expect, it } from 'vitest';

import { REPO as ROOT } from '../support/helpers';
import { ALL_ROOTS, modulesUnder, mustExist, repoPath, resolveFile, runtimeImports, specifierBase } from '../support/import-graph';

const importsOf = (rel: string): string[] =>
  runtimeImports(readFileSync(path.join(ROOT, rel), 'utf8')).flatMap((spec) => {
    const base = specifierBase(spec, path.join(ROOT, rel), ROOT);
    const file = base === null ? null : resolveFile(base);
    return file === null ? [] : [repoPath(file, ROOT)];
  });

const MODULES = modulesUnder(ALL_ROOTS).map((f) => repoPath(f, ROOT));
const importersOf = (rel: string): string[] => MODULES.filter((m) => importsOf(m).includes(rel));

/** The functions a module calls at its top level, by name. */
function topLevelCalls(rel: string): string[] {
  const sf = ts.createSourceFile(rel, readFileSync(path.join(ROOT, rel), 'utf8'), ts.ScriptTarget.ES2022, true);
  return sf.statements.flatMap((s) => (ts.isExpressionStatement(s) && ts.isCallExpression(s.expression) ? [s.expression.expression.getText(sf)] : []));
}

const [LEAGUES, LEAGUE_TABLE, ASSERT_LEAGUES] = mustExist([
  'src/catalog/leagues/leagues.ts', 'src/catalog/leagues/table.ts', 'src/catalog/leagues/assert-leagues.ts',
]);
const [TEAMS, TEAM_TABLE, ASSERT_REGISTRY, ALIAS_INDEX, RESOLVE_TEAM] = mustExist([
  'src/catalog/teams/teams.ts', 'src/catalog/teams/table.ts', 'src/catalog/teams/assert-registry.ts',
  'src/catalog/teams/alias-index.ts', 'src/catalog/teams/resolve-team.ts',
]);

describe('the leagues are checked before anything reads them', () => {
  it('leagues.ts runs the assertion as it loads', () => {
    expect(topLevelCalls(LEAGUES)).toEqual(['assertLeagues']);
  });

  it('only leagues.ts and the assertion import the table', () => {
    expect(importersOf(LEAGUE_TABLE).sort()).toEqual([ASSERT_LEAGUES, LEAGUES].sort());
    expect(importersOf(ASSERT_LEAGUES)).toEqual([LEAGUES]);
  });

  it('the modules that name the leagues and read their rules take them from leagues.ts', () => {
    for (const m of mustExist(['src/catalog/leagues/league-names.ts', 'src/catalog/leagues/league-rules.ts', 'src/catalog/leagues/official-documents.ts'])) {
      expect(importsOf(m), m).toContain(LEAGUES);
    }
  });
});

describe('the registry of teams is checked before anything reads it', () => {
  it('teams.ts runs the assertion as it loads', () => {
    expect(topLevelCalls(TEAMS)).toEqual(['assertRegistry']);
  });

  it('only teams.ts, the assertion and the alias index import the table', () => {
    expect(importersOf(TEAM_TABLE).sort()).toEqual([ALIAS_INDEX, ASSERT_REGISTRY, TEAMS].sort());
    expect(importersOf(ASSERT_REGISTRY)).toEqual([TEAMS]);
  });

  it('loading any team builds the alias index, whose collisions throw, and resolving a name checks the registry', () => {
    expect(importsOf(ASSERT_REGISTRY)).toContain(ALIAS_INDEX);
    expect(importersOf(ALIAS_INDEX).sort()).toEqual([ASSERT_REGISTRY, RESOLVE_TEAM].sort());
    expect(importsOf(RESOLVE_TEAM)).toContain(TEAMS);
  });
});
