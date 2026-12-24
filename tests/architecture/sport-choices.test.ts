/**
 * Every choice among sports names every sport (docs/sports/one-build-per-sport.md), so adding a sport to SPORT_IDS
 * cannot leave a choice silently falling into another sport's value.
 *
 * - A choice of a value is `bySport({...})` (src/catalog/sports/current.ts): its record must name every SportId, which
 *   the type checker holds. A multi-way chain of the IS_* flags (`IS_A ? a : IS_B ? b : c`) is not allowed, because its
 *   last branch is whatever sport no flag named.
 * - A choice of a bundled data file (src/store/bundled/) stays a literal `process.env.SCVAL_SPORT` chain, which the
 *   bundler folds so the other sports' files stay out of a build (scripts/checks/assert-budgets.ts). Each such chain
 *   must compare every sport but field hockey, the default, in that order of branches, and each branch must take its
 *   own sport's import.
 * - Every sport's data is under data/<sport>/; data/ itself holds only those folders and the cross-sport player
 *   registry (src/ingest/player-registry/registry-file.ts).
 */
import { readdirSync, readFileSync } from 'node:fs';
import path from 'node:path';

import { describe, expect, it } from 'vitest';

import { COMMITMENTS_FILE, PLAYER_ACCOUNTS_FILE, PLAYER_IDENTITY_FILE, PLAYERS_FILE } from '../../src/ingest/player-registry/registry-file';
import { DATA_DIR, SPORT_ID, SPORT_IDS, type SportId } from '../../src/catalog/sports/current';
import { REPO } from '../support/helpers';
import { ALL_ROOTS } from '../support/import-graph';

const SOURCES: ReadonlyArray<{ file: string; text: string }> = ALL_ROOTS.flatMap((root) =>
  (readdirSync(path.join(REPO, root), { recursive: true }) as string[])
    .filter((f) => /\.(ts|tsx|mts|mjs)$/.test(f) && !f.endsWith('.d.json.ts'))
    .map((f) => {
      const file = `${root}/${f.split(path.sep).join('/')}`;
      return { file, text: readFileSync(path.join(REPO, file), 'utf8') };
    }),
);

/** The source without comments, so a chain quoted in a comment is not read as code. */
const code = (text: string): string => text.replace(/\/\*[\s\S]*?\*\//g, '').replace(/(^|[^:'"`])\/\/.*$/gm, '$1');

/** 'volleyball' → 'Volleyball', 'field-hockey' → 'FieldHockey': the suffix of a sport's bundled import. */
const suffix = (sport: SportId): string => sport.split('-').map((w) => w.charAt(0).toUpperCase() + w.slice(1)).join('');

const OTHER_SPORTS = SPORT_IDS.filter((s) => s !== 'field-hockey');

/**
 * The leaves of src/store/bundled/ whose file some sports have not, with the sports that have it; every other leaf has
 * all of them.
 */
const PARTIAL: Readonly<Record<string, readonly SportId[]>> = {
  'club-events.ts': ['field-hockey', 'volleyball'],
  'freshman.ts': ['basketball', 'soccer'],
};

describe('choices among sports', () => {
  it('no multi-way chain of the IS_* flags (use bySport)', () => {
    const chains = SOURCES.flatMap(({ file, text }) =>
      [...code(text).matchAll(/\bIS_[A-Z_]+\s*\?[^;]*?:\s*IS_[A-Z_]+\s*\?/g)].map((m) => `${file}: ${m[0].replace(/\s+/g, ' ').slice(0, 120)}`),
    );
    expect(chains).toEqual([]);
  });

  const allChains = SOURCES.flatMap(({ file, text }) =>
    [...code(text).matchAll(/=\s*(process\.env\.SCVAL_SPORT === '[^']+' \? \w+ :[^;]*);/g)]
      .map((m) => ({ file, chain: m[1] })),
  );
  // A chain that ends in null is a file some sports have not: which ones is held below (PARTIAL).
  const chains = allChains.filter((c) => !c.chain.endsWith(': null'));

  it('only a leaf listed as a file some sports have not ends its chain in null', () => {
    const leaves = Object.keys(PARTIAL).map((name) => `src/store/bundled/${name}`);
    for (const c of allChains.filter((x) => !chains.includes(x))) expect(leaves).toContain(c.file);
  });

  it('finds the bundled-data chains', () => {
    // Every leaf of src/store/bundled/ whose file each sport has. No count is held here: the check below reads whatever
    // chains there are, and the block after it holds each leaf to its own.
    expect(chains.length).toBeGreaterThan(0);
  });

  it.each(chains.map((c) => [c.file, c.chain] as const))('%s: names every sport, each branch its own file', (_file, chain) => {
    const branches = [...chain.matchAll(/process\.env\.SCVAL_SPORT === '([^']+)' \? (\w+) :/g)].map((m) => ({ sport: m[1], value: m[2] }));
    expect([...branches.map((b) => b.sport)].sort()).toEqual([...OTHER_SPORTS].sort());
    for (const b of branches) expect(b.value.endsWith(suffix(b.sport as SportId)), `${b.sport} → ${b.value}`).toBe(true);
    const last = chain.slice(chain.lastIndexOf(':') + 1).trim();
    expect(last.endsWith(suffix('field-hockey')), `the default → ${last}`).toBe(true);
  });

  // A file only field hockey has (the festival's) has no chain to sit in, and a gate on an imported flag
  // (IS_FIELD_HOCKEY) is not folded: the file then ships in every other sport's Worker. Its loader tests the literal as
  // well, `(process.env.SCVAL_SPORT || 'field-hockey') === 'field-hockey'`.
  it('every module that imports a field hockey data file chooses on the literal process.env.SCVAL_SPORT', () => {
    const ungated = SOURCES.filter(({ text }) => {
      const c = code(text);
      return /from '[^']*data\/field-hockey\/[^']+\.json'/.test(c) && !c.includes('process.env.SCVAL_SPORT');
    }).map((s) => s.file);
    expect(ungated).toEqual([]);
  });
});

/**
 * src/store/bundled/: one leaf per file of data/<sport>/ that the site bundles. Each holds one choice and nothing else,
 * so what a build carries of a dataset is read off one line.
 */
describe('src/store/bundled/', () => {
  const LEAVES = SOURCES.filter((s) => s.file.startsWith('src/store/bundled/')).map((s) => ({ name: path.basename(s.file), text: code(s.text).trim() }));

  it('has a leaf for each file named here', () => {
    expect(LEAVES.length).toBeGreaterThan(Object.keys(PARTIAL).length);
    for (const name of Object.keys(PARTIAL)) expect(LEAVES.map((l) => l.name)).toContain(name);
  });

  it.each(LEAVES.map((l) => [l.name, l.text] as const))('%s is its imports and one chain over the sports that have the file', (name, text) => {
    const lines = text.split('\n').filter((l) => l !== '');
    const choice = lines.pop() ?? '';
    const imports = lines.map((l) => /^import (\w+) from '\.\.\/\.\.\/\.\.\/data\/([a-z-]+)\/([^'/]+)\.json';$/.exec(l));
    expect(imports.every((m) => m !== null), `only imports of data/<sport>/ above the choice:\n${lines.join('\n')}`).toBe(true);
    const files = imports.map((m) => ({ local: m![1], sport: m![2] as SportId, stem: m![3].replace(/-\d{4}(?:-\d{2})?$/, '') }));
    expect(files.map((f) => f.sport).sort()).toEqual([...(PARTIAL[name] ?? SPORT_IDS)].sort());
    expect([...new Set(files.map((f) => f.stem))]).toEqual([path.basename(name, '.ts')]);

    const stem = path.basename(name, '.ts').split('-').map((w) => w.charAt(0).toUpperCase() + w.slice(1)).join('');
    for (const f of files) expect(f.local).toBe(`bundled${stem}${suffix(f.sport)}`);
    const chain = new RegExp(`^export const bundled${stem}: unknown = (.+);$`).exec(choice)?.[1] ?? '';
    // Each branch's test names the sport whose import it takes. Field hockey is the default, so it is the last branch
    // where every sport has the file, and tests for the unset variable where they do not.
    const tested = [...chain.matchAll(/(?:process\.env\.SCVAL_SPORT|\(process\.env\.SCVAL_SPORT \|\| 'field-hockey'\)) === '([^']+)' \? (\w+) : /g)];
    const last = chain.slice(tested.map((m) => m[0]).join('').length);
    expect(tested.map((m) => m[0]).join('') + last, 'nothing but the branches').toBe(chain);
    const taken = tested.map((m) => ({ sport: m[1], local: m[2] }));
    if (name in PARTIAL) expect(last).toBe('null');
    else taken.push({ sport: 'field-hockey', local: last });
    expect(taken.map((t) => `${t.sport} ${t.local}`).sort()).toEqual(files.map((f) => `${f.sport} ${f.local}`).sort());
  });

  it('nothing else imports a file of data/<sport>/ that every sport has', () => {
    const elsewhere = SOURCES.filter((s) => s.file.startsWith('src/') || s.file.startsWith('app/'))
      .filter((s) => !s.file.startsWith('src/store/bundled/'))
      .flatMap((s) => [...code(s.text).matchAll(/from '[^']*data\/([a-z-]+)\/([^'/]+\.json)'/g)].map((m) => ({ file: s.file, sport: m[1], name: m[2] })));
    expect(elsewhere.filter((e) => e.sport !== 'field-hockey')).toEqual([]);
    for (const e of elsewhere) {
      const others = SPORT_IDS.filter((s) => s !== 'field-hockey' && readdirSync(path.join(REPO, 'data', s)).includes(e.name));
      expect(others, `${e.file} imports ${e.name}, which other sports have too`).toEqual([]);
    }
  });
});

describe('data/<sport>/', () => {
  it('DATA_DIR is data/<sport>', () => {
    expect(DATA_DIR).toBe(`data/${SPORT_ID}`);
  });

  it('data/ holds one folder per sport, the cross-sport player registry and files filed by person, and the broken links, nothing else', () => {
    const entries = readdirSync(path.join(REPO, 'data')).sort();
    expect(entries).toEqual(
      [
        ...SPORT_IDS,
        path.basename(PLAYER_IDENTITY_FILE),
        path.basename(PLAYERS_FILE),
        path.basename(PLAYER_ACCOUNTS_FILE),
        path.basename(COMMITMENTS_FILE),
        'broken-links.json',
        // The two a build imports, typed `unknown` for tsc (tests/architecture/json-sidecars.test.ts).
        'broken-links.d.json.ts',
        'commitments.d.json.ts',
      ].sort(),
    );
    expect(path.dirname(PLAYERS_FILE)).toBe('data');
    expect(path.dirname(PLAYER_IDENTITY_FILE)).toBe('data');
  });
});
