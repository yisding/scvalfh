/**
 * How many files a site's Worker ships, against Cloudflare's limit: 20,000 a Worker on the free plan (docs/deployment.md,
 * "The file limit"). An upload over it is refused, so the site would go on serving its last version, scores and all.
 *
 *   node scripts/deploy/file-count.mjs     after `pnpm build:cloudflare`
 *
 * Prints the count, and gives deploy.yml the thousand it has passed (`passed`: 18000 or 19000, empty below that).
 * scripts/checks/assert-vinext-prerender.ts --cloudflare counts with it too, on every pull request.
 */
import fs from 'node:fs';
import path from 'node:path';
import { fileURLToPath } from 'node:url';

export const FILE_LIMIT = 20_000;
/** From here on a deploy opens an issue, and the check warns. */
export const WARN_FROM = 18_000;
/** From here on the check fails: what is left is for the games that refreshes add, which no pull request checks. */
export const FAIL_FROM = 19_500;

/** Where the build puts a Worker's Static Assets. */
const ASSETS = '.cloudflare/output/v0/workers/default/assets';

/** The top-level names .assetsignore keeps out of the upload. vinext writes bare names; the file itself never goes up. */
export function keptOut(assets) {
  const file = path.join(assets, '.assetsignore');
  const lines = fs.existsSync(file) ? fs.readFileSync(file, 'utf8').split(/\r?\n/) : [];
  const names = lines.map((line) => line.trim()).filter((line) => line && !line.startsWith('#'));
  return new Set(['.assetsignore', ...names.map((name) => name.replace(/^\/|\/$/g, ''))]);
}

/** The files of a Static Assets directory that count: not what .assetsignore names, nor the rules in `_headers`. */
export function countFiles(assets) {
  const out = keptOut(assets).add('_headers').add('_redirects');
  return fs
    .readdirSync(assets, { recursive: true, withFileTypes: true })
    .filter((entry) => entry.isFile() && !out.has(path.relative(assets, path.join(entry.parentPath, entry.name)).split(path.sep)[0])).length;
}

/** The last thousand a count has passed, from WARN_FROM up; null below it. */
export const passed = (count) => (count < WARN_FROM ? null : Math.floor(count / 1000) * 1000);

export const say = (count) => `${count.toLocaleString('en-US')} of the ${FILE_LIMIT.toLocaleString('en-US')} files a Worker may have`;

if (process.argv[1] === fileURLToPath(import.meta.url)) {
  const count = countFiles(ASSETS);
  console.log(say(count));
  const { GITHUB_OUTPUT } = process.env;
  if (GITHUB_OUTPUT) fs.appendFileSync(GITHUB_OUTPUT, `count=${count}\npassed=${passed(count) ?? ''}\n`);
}
