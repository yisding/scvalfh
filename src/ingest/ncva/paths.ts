/**
 * Whether two paths of a command line name one place on disk. scripts/refresh/fetch-ncva.ts asks before it reads
 * anything, so that a capture, a status file or a replay never lands on an event file, however its path is spelled.
 */

import { lstatSync, readlinkSync } from 'node:fs';
import path from 'node:path';

/** The most links one path may pass through: past it the path is a loop, or a chain too long to say where it lands. */
const MAX_LINKS = 40;

/**
 * Where a write to `p` would land: the path walked a name at a time from the root, every link followed whether or not
 * its target exists yet (a folder this run makes later turns a dangling link, or a link to a folder not yet there, into
 * a live one), a name that is not there kept as it is. Throws when it passes through more than `MAX_LINKS` links, so a
 * path that cannot be placed is refused, never taken as written.
 */
function realPath(p: string): string {
  const parts = (abs: string) => abs.slice(path.parse(abs).root.length).split(path.sep);
  const from = path.isAbsolute(p) ? p : `${process.cwd()}${path.sep}${p}`;
  let at = path.parse(from).root;
  const rest = parts(from);
  let links = 0;
  while (rest.length > 0) {
    const name = rest.shift()!;
    if (name === '' || name === '.') continue;
    if (name === '..') {
      at = path.dirname(at);
      continue;
    }
    const next = path.join(at, name);
    let link: string | null = null;
    try {
      if (lstatSync(next).isSymbolicLink()) link = readlinkSync(next);
    } catch {
      // Not there (yet): a plain name.
    }
    if (link === null) {
      at = next;
      continue;
    }
    links += 1;
    if (links > MAX_LINKS) throw new Error(`${p} passes through more than ${MAX_LINKS} links: where it lands cannot be told`);
    if (path.isAbsolute(link)) at = path.parse(link).root;
    rest.unshift(...parts(path.isAbsolute(link) ? link : `${path.sep}${link}`));
  }
  return at;
}

/** Whether two paths name one file (resolved, and as realpaths). */
export function samePath(a: string, b: string): boolean {
  return path.resolve(a) === path.resolve(b) || realPath(a) === realPath(b);
}

/** Whether `p` is the folder `dir` or inside it (resolved, and as realpaths). */
export function isInside(p: string, dir: string): boolean {
  const within = (a: string, d: string) => {
    const rel = path.relative(d, a);
    return rel === '' || (rel !== '..' && !rel.startsWith(`..${path.sep}`) && !path.isAbsolute(rel));
  };
  return within(path.resolve(p), path.resolve(dir)) || within(realPath(p), realPath(dir));
}
