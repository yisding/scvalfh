/**
 * .env.example names every SCVAL_* variable the code reads, and none it does not: a variable is read as `process.env.X`,
 * by name through src/store/data-file.ts `readOverride`, or as `$X` in a shell script. SITE_URL is the one other the builds
 * read. Two places are not read here: src/ingest/sources and the plain-node script of scripts/refresh.
 */
import { readFileSync, readdirSync } from 'node:fs';
import path from 'node:path';
import { describe, expect, it } from 'vitest';

import { REPO } from '../support/helpers';

const NOT_READ = /^(src\/ingest\/sources\/|scripts\/refresh\/[^/]+\.mjs$)/;

function filesUnder(dir: string): string[] {
  return readdirSync(path.join(REPO, dir), { withFileTypes: true }).flatMap((entry) => {
    const file = `${dir}/${entry.name}`;
    if (NOT_READ.test(entry.isDirectory() ? `${file}/` : file)) return [];
    return entry.isDirectory() ? filesUnder(file) : [file];
  });
}

const FILES = [
  ...['src', 'scripts', 'app'].flatMap(filesUnder),
  ...readdirSync(REPO).filter((f) => /^[\w.-]+\.(ts|mts|mjs)$/.test(f)),
].filter((f) => /\.(ts|tsx|mts|mjs|sh)$/.test(f));

/** `// …`, `# …` and block comments name variables without reading them. */
const uncommented = (file: string, text: string) =>
  file.endsWith('.sh') ? text.replace(/^\s*#.*$/gm, '') : text.replace(/\/\*[\s\S]*?\*\//g, '').replace(/^\s*\/\/.*$/gm, '');

const READS = [/process\.env\.(SCVAL_\w+)/g, /readOverride\([^)]*?'(SCVAL_\w+)'/g];
const SHELL_READS = [/\$\{?(SCVAL_\w+)/g];

const readBy = new Map<string, string[]>();
for (const file of FILES) {
  const text = uncommented(file, readFileSync(path.join(REPO, file), 'utf8'));
  for (const pattern of file.endsWith('.sh') ? SHELL_READS : READS) {
    for (const [, name] of text.matchAll(pattern)) readBy.set(name!, [...(readBy.get(name!) ?? []), file]);
  }
}

const EXAMPLE = readFileSync(path.join(REPO, '.env.example'), 'utf8');
const listed = new Set([...EXAMPLE.matchAll(/\bSCVAL_[A-Z0-9_]+\b/g)].map((m) => m[0]));

describe('.env.example', () => {
  it('lists every SCVAL_* variable the code reads', () => {
    expect(readBy.size).toBeGreaterThan(15);
    for (const [name, files] of readBy) expect(listed, `${name}, read by ${files[0]}`).toContain(name);
  });

  it('lists none the code does not read', () => {
    for (const name of listed) expect([...readBy.keys()], name).toContain(name);
  });

  it('gives each one a line to uncomment, but SCVAL_HOME, which the builds set', () => {
    const lines = [...EXAMPLE.matchAll(/^# (SCVAL_[A-Z0-9_]+)=\S+$/gm)].map((m) => m[1]!);
    expect([...new Set(lines)].length).toBe(lines.length);
    expect([...lines, 'SCVAL_HOME'].sort()).toEqual([...listed].sort());
    expect(EXAMPLE).toMatch(/^SITE_URL=https:\/\/\S+$/m);
  });
});
