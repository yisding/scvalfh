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

const root = process.cwd();
const now = new Date().toISOString();
const id = buildId(root, 'field-hockey', process.env.SITE_URL ?? '', now);
const key = id === null ? '' : keptPagesKey(root, id, now);
console.log(key || 'no key: something here is not committed');
if (process.env.GITHUB_OUTPUT) appendFileSync(process.env.GITHUB_OUTPUT, `key=${key}\n`);
