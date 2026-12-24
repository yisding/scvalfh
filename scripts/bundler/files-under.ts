/**
 * The files of a folder, as paths relative to it with `/` separators.
 */

import fs from 'node:fs';
import path from 'node:path';

export function toPosix(p: string): string {
  return p.split(path.sep).join('/');
}

/** Every file under `dir`, relative and with `/` separators. */
export function filesUnder(dir: string): string[] {
  return (fs.readdirSync(dir, { recursive: true }) as string[])
    .filter((rel) => fs.statSync(path.join(dir, rel)).isFile())
    .map(toPosix);
}
