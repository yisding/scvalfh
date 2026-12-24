/**
 * What a Worker loads when it starts (docs/deployment.md, "Cloudflare Workers", "Start-up"): its entry module and every
 * module that one imports statically, however many steps away. Cloudflare refuses an upload whose start-up takes more
 * than a second of CPU, so the season's data must be reached only through an `import()`.
 */

import fs from 'node:fs';
import path from 'node:path';

export interface StartupModule {
  /** Relative to the bundle directory, `/` separators. */
  file: string;
  bytes: number;
  /** The module that imports it first on the way from the entry; null for the entry itself. */
  importedBy: string | null;
}

/** The relative modules a built ES module imports or re-exports statically. An `import(…)` is not one. */
export function staticImports(code: string): string[] {
  return [...code.matchAll(/(?:^|[;}\n])\s*(?:import|export)\s*(?:[\w$*{}\s,]+?\bfrom\s*|[\w$*{}\s,]+?\}\s*from\s*)?"(\.{1,2}\/[^"\n]+)"/g)].map((m) => m[1]);
}

/**
 * Every module the Worker bundle in `bundleDir` loads at start, the entry first. Throws on an import that is not there.
 */
export function startupModules(bundleDir: string, entry = 'index.js'): StartupModule[] {
  const found = new Map<string, StartupModule>();
  const queue: Array<{ file: string; importedBy: string | null }> = [{ file: entry, importedBy: null }];
  for (let next = queue.shift(); next; next = queue.shift()) {
    const { file, importedBy } = next;
    if (found.has(file)) continue;
    const at = path.join(bundleDir, file);
    if (!fs.existsSync(at)) throw new Error(`worker-startup: ${importedBy ?? bundleDir} imports ${file}, which is not in the bundle`);
    const code = fs.readFileSync(at);
    found.set(file, { file, bytes: code.length, importedBy });
    if (!file.endsWith('.js')) continue;
    for (const rel of staticImports(code.toString('utf8'))) {
      queue.push({ file: path.posix.normalize(path.posix.join(path.posix.dirname(file), rel)), importedBy: file });
    }
  }
  return [...found.values()];
}

/** The largest of `modules`, one line each with how it is reached, for a failed check to print. */
export function largestStartupModules(modules: readonly StartupModule[], count = 5): string[] {
  const by = new Map(modules.map((m) => [m.file, m]));
  return [...modules]
    .sort((a, b) => b.bytes - a.bytes)
    .slice(0, count)
    .map((m) => {
      const chain = [m.file];
      for (let up = m.importedBy; up !== null; up = by.get(up)!.importedBy) chain.push(up);
      return `${(m.bytes / 1024).toFixed(0)} KB ${chain.join(' <- ')}`;
    });
}
