#!/usr/bin/env node
/**
 * Whether a site has to be deployed: the first step of each job of .github/workflows/deploy.yml, before it installs
 * anything. It asks Cloudflare which commit the site's Worker was built from (the version's tag, which the deploy step
 * sets) and whether any file the site is built from has changed since (scripts/bundler/site-paths.mjs).
 *
 * It compares with what is LIVE, not with the push before, so a deploy that failed, was replaced in the queue or never
 * started is made up by the next one, whatever that one's own commit changed.
 *
 * What it cannot tell, it deploys: a version with no tag (a deploy by hand), a tag that is no commit on GitHub, traffic
 * split between versions, an answer from Cloudflare that is an error of its own. A token or an account Cloudflare
 * refuses fails here, in seconds, and not after the build.
 *
 *   SCVAL_SPORT=soccer CLOUDFLARE_API_TOKEN=… CLOUDFLARE_ACCOUNT_ID=… node scripts/deploy/deploy-gate.mjs
 *
 * FORCE=true deploys whatever has changed. MAX_AGE_HOURS=20 also deploys a version older than that.
 * Outputs (GITHUB_OUTPUT): `deploy` (true or false) and `commit` (what is checked out, the tag for the new version).
 */

import { execFileSync } from 'node:child_process';
import { appendFileSync } from 'node:fs';
import { pathToFileURL } from 'node:url';

import { isBuiltFrom, WORKER_NAMES } from '../bundler/site-paths.mjs';

const API = 'https://api.cloudflare.com/client/v4';
const COMMIT = /^[0-9a-f]{40}$/;

/** Cloudflare refused the token, the account or the Worker's name: a deploy would be refused too. */
export class Refused extends Error {}

/**
 * The version that serves a Worker, or null when more than one does.
 * @param {string} worker
 * @param {{ account: string, token: string }} auth
 * @returns {Promise<{ commit: string | null, builtAt: string } | null>}
 */
export async function liveVersion(worker, { account, token }) {
  /** @param {string} path */
  const get = async (path) => {
    const res = await fetch(`${API}/accounts/${account}/workers/${path}`, {
      headers: { Authorization: `Bearer ${token}` },
      signal: AbortSignal.timeout(20_000),
    });
    if (res.ok) return (await res.json()).result;
    const message = `Cloudflare answered ${res.status} for ${worker}: ${(await res.text()).slice(0, 300)}`;
    throw [400, 401, 403, 404].includes(res.status) ? new Refused(message) : new Error(message);
  };
  // The first deployment listed is the one serving.
  const { versions } = (await get(`scripts/${worker}/deployments`)).deployments[0];
  if (versions.length !== 1) return null;
  const version = await get(`workers/${worker}/versions/${versions[0].version_id}`);
  return { commit: version.annotations?.['workers/tag'] ?? null, builtAt: version.created_on };
}

/** @param {string[]} args */
const git = (...args) => execFileSync('git', args, { encoding: 'utf8', maxBuffer: 64 * 1024 * 1024, stdio: ['ignore', 'pipe', 'inherit'] });

/**
 * The files that differ between a commit and what is checked out, or null when the commit cannot be had. The checkout is
 * one commit deep; the other is fetched without its files' contents, which a list of names does not need.
 * @param {string | null} commit
 * @returns {string[] | null}
 */
export function changedSince(commit) {
  if (commit === null || !COMMIT.test(commit)) return null;
  try {
    if (git('rev-parse', 'HEAD').trim() === commit) return [];
    git('fetch', '--quiet', '--no-tags', '--depth=1', '--filter=blob:none', 'origin', commit);
    return git('diff', '--name-only', '--no-renames', '-z', commit, 'HEAD').split('\0').filter(Boolean);
  } catch {
    return null;
  }
}

/**
 * Whether to deploy, and why, in words for the run's summary.
 * @param {import('../bundler/site-paths.mjs').SiteSport} sport
 * @param {{ commit: string | null, builtAt: string } | null} live
 * @param {string[] | null} changed since the live commit
 * @param {{ force?: boolean, maxAgeHours?: number, now?: number }} [options]
 * @returns {{ deploy: boolean, why: string }}
 */
export function decide(sport, live, changed, { force = false, maxAgeHours = Infinity, now = Date.now() } = {}) {
  if (force) return { deploy: true, why: 'asked for by hand' };
  if (live === null) return { deploy: true, why: 'no one version is known to be live' };
  if (changed === null) return { deploy: true, why: `the live version names no commit to compare with (${live.commit ?? 'no tag'})` };
  const files = changed.filter((f) => isBuiltFrom(sport, f));
  const since = live.commit?.slice(0, 8);
  if (files.length > 0) {
    const more = files.length > 3 ? ` and ${files.length - 3} more` : '';
    return { deploy: true, why: `changed since ${since}: ${files.slice(0, 3).join(', ')}${more}` };
  }
  const age = (now - Date.parse(live.builtAt)) / 3_600_000;
  if (age > maxAgeHours) return { deploy: true, why: `built ${Math.floor(age)} hours ago, and its pages go by the day they are built` };
  return { deploy: false, why: `nothing it is built from has changed since ${since}` };
}

async function main() {
  const { SCVAL_SPORT: sport = '', CLOUDFLARE_API_TOKEN: token, CLOUDFLARE_ACCOUNT_ID: account, FORCE, MAX_AGE_HOURS } = process.env;
  if (!Object.hasOwn(WORKER_NAMES, sport)) throw new Error(`SCVAL_SPORT=${sport} has no Worker`);
  if (!token || !account) throw new Error(`${token ? 'CLOUDFLARE_ACCOUNT_ID' : 'CLOUDFLARE_API_TOKEN'} is not set (docs/deployment.md, "The token")`);
  const site = /** @type {import('../bundler/site-paths.mjs').SiteSport} */ (sport);

  const live = await liveVersion(WORKER_NAMES[site], { account, token }).catch((err) => {
    if (err instanceof Refused) throw err;
    console.warn(`::warning::${err.message}`);
    return null;
  });
  const options = { force: FORCE === 'true', maxAgeHours: MAX_AGE_HOURS ? Number(MAX_AGE_HOURS) : undefined };
  const { deploy, why } = decide(site, live, changedSince(live?.commit ?? null), options);

  const line = `${site}: ${deploy ? 'deploy' : 'leave as it is'}, ${why}`;
  console.log(line);
  const { GITHUB_OUTPUT, GITHUB_STEP_SUMMARY } = process.env;
  if (GITHUB_OUTPUT) appendFileSync(GITHUB_OUTPUT, `deploy=${deploy}\ncommit=${git('rev-parse', 'HEAD').trim()}\n`);
  if (GITHUB_STEP_SUMMARY) appendFileSync(GITHUB_STEP_SUMMARY, `${line}\n`);
}

if (process.argv[1] && import.meta.url === pathToFileURL(process.argv[1]).href) {
  main().catch((err) => {
    console.error(`::error::${err.message}`);
    process.exitCode = 1;
  });
}
