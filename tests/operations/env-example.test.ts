/**
 * .env.example lists every variable the code reads, and none it does not: a variable is read as `process.env.X`, by
 * name through src/store/data-file.ts `readOverride`, or, one of this project's own, as `$SCVAL_X` in a shell script.
 */
import { readFileSync, readdirSync } from 'node:fs';
import path from 'node:path';
import { describe, expect, it } from 'vitest';

import { filesUnder } from '../support/docs';
import { REPO } from '../support/helpers';
import { ALL_ROOTS } from '../support/import-graph';

const FILES = [
  ...ALL_ROOTS.flatMap((root) => filesUnder(root, ['.ts', '.tsx', '.mts', '.mjs', '.sh'])),
  ...readdirSync(REPO).filter((f) => /\.(ts|mts|mjs)$/.test(f)),
];

/** `// …`, `# …` and block comments name variables without reading them. */
const uncommented = (file: string, text: string) =>
  file.endsWith('.sh') ? text.replace(/^\s*#.*$/gm, '') : text.replace(/\/\*[\s\S]*?\*\//g, '').replace(/^\s*\/\/.*$/gm, '');

const READS = [/process\.env\.([A-Z]\w*)/g, /readOverride\([^)]*?'(SCVAL_\w+)'/g];
const SHELL_READS = [/\$\{?(SCVAL_\w+)/g];

/** Set by the machine a script runs on, and nobody's to choose. */
const SET_BY_THE_SYSTEM = new Set(['TMPDIR', 'RUNNER_TEMP', 'GITHUB_ACTIONS', 'GITHUB_OUTPUT', 'GITHUB_REPOSITORY_OWNER']);

const read = new Set<string>();
for (const file of FILES) {
  const text = uncommented(file, readFileSync(path.join(REPO, file), 'utf8'));
  for (const pattern of file.endsWith('.sh') ? SHELL_READS : READS) {
    for (const [, name] of text.matchAll(pattern)) if (!SET_BY_THE_SYSTEM.has(name!)) read.add(name!);
  }
}

const EXAMPLE = readFileSync(path.join(REPO, '.env.example'), 'utf8');
/** The variables with a line of their own, commented out or not. */
const lines = [...EXAMPLE.matchAll(/^(?:# )?([A-Z][A-Z0-9_]+)=\S+$/gm)].map((m) => m[1]!);

describe('.env.example', () => {
  it('lists every variable the code reads, but SCVAL_HOME, which the builds set', () => {
    expect(read.size).toBeGreaterThan(20);
    expect([...read].filter((name) => !lines.includes(name))).toEqual(['SCVAL_HOME']);
    expect(EXAMPLE).toMatch(/\bSCVAL_HOME\b.*never set that one yourself/);
  });

  it('lists none the code does not read, and none twice', () => {
    expect(lines.filter((name) => !read.has(name))).toEqual([]);
    expect(new Set(lines).size).toBe(lines.length);
  });

  it('comments out every line but SITE_URL, so a copy of it changes nothing else', () => {
    expect([...EXAMPLE.matchAll(/^[^#\n].*$/gm)].map(([line]) => line)).toEqual([expect.stringMatching(/^SITE_URL=https:\/\/\S+$/)]);
  });
});
