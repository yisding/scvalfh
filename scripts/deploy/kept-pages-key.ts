/**
 * The name deploy.yml keeps field hockey's pages under (scripts/bundler/kept-pages.ts): the key a build made now would
 * have, so what is found under it is what the build can use. Prints it, and writes it to GITHUB_OUTPUT as `key`; an empty
 * one where git cannot vouch for the files, and the build's ID is a random one.
 *
 * The build learns the rest from GITHUB_ENV: the folder its pages are in (SCVAL_PAGE_CACHE), and the moment the key went
 * by (SCVAL_BUILD_AT), as one that read the clock again after midnight, Pacific, would leave the new day's pages under the
 * old day's name.
 *
 *   SITE_URL=https://ncfh.net tsx scripts/deploy/kept-pages-key.ts
 */

import { appendFileSync } from 'node:fs';

import { buildId } from '../bundler/build-id';
import { keptPagesKey } from '../bundler/kept-pages';
import { runCliIfMain } from '../lib/cli';

export function main(): number {
  const { SITE_URL = '', RUNNER_TEMP, GITHUB_OUTPUT, GITHUB_ENV } = process.env;
  const root = process.cwd();
  const now = new Date().toISOString();
  const id = buildId(root, 'field-hockey', SITE_URL, now);
  const key = id === null ? '' : keptPagesKey(root, id, now);
  console.log(key || 'no key: something here is not committed');
  if (GITHUB_OUTPUT) appendFileSync(GITHUB_OUTPUT, `key=${key}\n`);
  if (GITHUB_ENV && key) appendFileSync(GITHUB_ENV, `SCVAL_BUILD_AT=${now}\nSCVAL_PAGE_CACHE=${RUNNER_TEMP}/pages\n`);
  return 0;
}

runCliIfMain(import.meta.url, main);
