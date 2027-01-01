#!/usr/bin/env node
/**
 * Which sites to deploy: the first job of .github/workflows/deploy.yml. For each one it asks Cloudflare which commit the
 * site's Worker was built from (the version's tag, which deploy.sh sets) and whether any file the site is built from has
 * changed since (scripts/bundler/site-paths.mjs). Some pages go by the day they are built, so a site built on an earlier day,
 * Pacific, is deployed again too.
 *
 * It compares with what is LIVE, not with the push before, so a deploy that failed, was replaced in the queue or never
 * started is made up by the next one, whatever that one's own commit changed.
 *
 * What it cannot tell, it deploys: a version with no tag (a deploy by hand), a tag that is no commit on GitHub, traffic
 * split between versions, an error of Cloudflare's own. Only when Cloudflare refuses every question, as it does with a
 * token that has expired, is there no plan: each deploy would be refused too, after its build.
 *
 *   CLOUDFLARE_API_TOKEN=… CLOUDFLARE_ACCOUNT_ID=… node scripts/deploy/plan.mjs
 *
 * FORCE=true deploys every site. Writes the sites to deploy to GITHUB_OUTPUT as `sites`, the rows of the next job's matrix,
 * and why for each site to the run's summary.
 */

import { execFileSync } from 'node:child_process';
import { appendFileSync } from 'node:fs';
import { pathToFileURL } from 'node:url';

import { isBuiltFrom, SITE_ORIGINS, SITE_SPORTS, WORKER_NAMES } from '../bundler/site-paths.mjs';

const API = 'https://api.cloudflare.com/client/v4';
const COMMIT = /^[0-9a-f]{40}$/;

/** Cloudflare refused the token, the account or the Worker's name, and would refuse a deploy too. */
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
 * one commit deep and holds few files' contents; the other is fetched without them, as a list of names needs none.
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

/** @param {string | number} at */
const pacificDay = (at) => new Date(at).toLocaleDateString('en-CA', { timeZone: 'America/Los_Angeles' });

/**
 * Whether to deploy, and why, in words for the run's summary.
 * @param {import('../bundler/site-paths.mjs').SiteSport} sport
 * @param {{ commit: string | null, builtAt: string } | null} live
 * @param {string[] | null} changed since the live commit
 * @param {{ force?: boolean, now?: number }} [options]
 * @returns {{ deploy: boolean, why: string }}
 */
export function decide(sport, live, changed, { force = false, now = Date.now() } = {}) {
  if (force) return { deploy: true, why: 'asked for by hand' };
  if (live === null) return { deploy: true, why: 'no one version is known to be live' };
  if (changed === null) return { deploy: true, why: `the live version names no commit to compare with (${live.commit ?? 'no tag'})` };
  const files = changed.filter((f) => isBuiltFrom(sport, f));
  const since = live.commit?.slice(0, 8);
  if (files.length > 0) {
    const more = files.length > 3 ? ` and ${files.length - 3} more` : '';
    return { deploy: true, why: `changed since ${since}: ${files.slice(0, 3).join(', ')}${more}` };
  }
  const builtOn = pacificDay(live.builtAt);
  if (builtOn !== pacificDay(now)) return { deploy: true, why: `built on ${builtOn}, and its pages go by the day they are built` };
  return { deploy: false, why: `nothing it is built from has changed since ${since}` };
}

/** What one site's row of the summary says. */
const row = (/** @type {string} */ sport, /** @type {{ deploy: boolean, why: string }} */ { deploy, why }) => `| ${sport} | ${deploy ? '**deploy**' : 'up to date'} | ${why} |\n`;

async function main() {
  const { CLOUDFLARE_API_TOKEN: token, CLOUDFLARE_ACCOUNT_ID: account, FORCE, GITHUB_OUTPUT, GITHUB_STEP_SUMMARY } = process.env;
  if (!token || !account) throw new Error(`${token ? 'CLOUDFLARE_ACCOUNT_ID' : 'CLOUDFLARE_API_TOKEN'} is not set (docs/deployment.md, "The token")`);

  const answers = await Promise.allSettled(SITE_SPORTS.map((sport) => liveVersion(WORKER_NAMES[sport], { account, token })));
  const failures = answers.flatMap((a) => (a.status === 'rejected' ? [/** @type {Error} */ (a.reason)] : []));
  if (failures.length === SITE_SPORTS.length && failures.every((err) => err instanceof Refused)) throw failures[0];
  for (const err of failures) console.warn(`::warning::${err.message}`);

  const options = { force: FORCE === 'true' };
  const plan = SITE_SPORTS.map((sport, i) => {
    const answer = answers[i];
    const live = answer?.status === 'fulfilled' ? answer.value : null;
    return { sport, ...decide(sport, live, changedSince(live?.commit ?? null), options) };
  });

  const sites = plan.filter(({ deploy }) => deploy).map(({ sport }) => ({ sport, origin: SITE_ORIGINS[sport] }));
  for (const { sport, deploy, why } of plan) console.log(`${sport}: ${deploy ? 'deploy' : 'up to date'}, ${why}`);
  if (GITHUB_OUTPUT) appendFileSync(GITHUB_OUTPUT, `sites=${JSON.stringify(sites)}\n`);
  if (GITHUB_STEP_SUMMARY) appendFileSync(GITHUB_STEP_SUMMARY, `| Site | | Why |\n| --- | --- | --- |\n${plan.map((site) => row(site.sport, site)).join('')}`);
}

if (process.argv[1] && import.meta.url === pathToFileURL(process.argv[1]).href) {
  main().catch((err) => {
    console.error(`::error::${err.message}`);
    process.exitCode = 1;
  });
}
