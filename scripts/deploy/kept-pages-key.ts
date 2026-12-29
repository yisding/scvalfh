/**
 * The name deploy.yml keeps field hockey's pages under (scripts/bundler/kept-pages.ts): the key a build made now would
 * have, so what is found under it is what the build can use. Prints it, and writes it to GITHUB_OUTPUT as `key`; an empty
 * one where git cannot vouch for the files, and the build's ID is a random one.
 *
 *   SITE_URL=https://ncfh.net tsx scripts/deploy/kept-pages-key.ts
 */

import { appendFileSync } from 'node:fs';

import { buildId } from '../bundler/build-id';
import { keptPagesKey } from '../bundler/kept-pages';
import { runCliIfMain } from '../lib/cli';

export function main(): number {
  const { SITE_URL = '', GITHUB_OUTPUT } = process.env;
  const root = process.cwd();
  const now = new Date().toISOString();
  const id = buildId(root, 'field-hockey', SITE_URL, now);
  const key = id === null ? '' : keptPagesKey(root, id, now);
  console.log(key || 'no key: something here is not committed');
  if (GITHUB_OUTPUT) appendFileSync(GITHUB_OUTPUT, `key=${key}\n`);
  return 0;
}

runCliIfMain(import.meta.url, main);
