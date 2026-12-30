/**
 * scripts/bundler/shared-logos.ts, workers/logos/ and deploy-logos.yml: a site's build ships no logo, one Worker has
 * them all, at the addresses the pages use, and a change of a logo uploads them.
 */
import { existsSync, readdirSync, readFileSync } from 'node:fs';
import path from 'node:path';

import { describe, expect, it } from 'vitest';

import { LOGO_FOLDERS, logoAt, withoutLogos } from '../../scripts/bundler/shared-logos';
import { mascotFile } from '../../src/catalog/schools/mascots';
import { SPORT_SITE_ORIGINS } from '../../src/catalog/sports/sites';
import { clubLogoFile } from '../../src/domain/clubs/club-logos';
import { REPO } from '../support/helpers';
import { fakeCommands, put, runShell, scratchDir } from '../support/shell';
import { readWorkflow, runBlock, stepBody, uncommented } from '../support/workflow';

describe('a site’s build', () => {
  it('drops the logos once the pages are packed, and nothing else', async () => {
    const clientOutDir = scratchDir();
    const packed = (output: { root: string; clientOutDir: string }) => {
      for (const file of ['mascots/a-24.webp', 'club-logos/b-32.webp', 'maps/us-states.svg']) put(output.clientOutDir, file, '');
    };
    const wrapped = withoutLogos({ name: 'x', output: { finalizePrerenderOutput: packed } });
    expect(wrapped.name).toBe('x');
    await wrapped.output.finalizePrerenderOutput({ root: REPO, clientOutDir });
    expect(readdirSync(clientOutDir)).toEqual(['maps']);
  });

  it('is previewed with the logos of public/, by the addresses the pages use', () => {
    const [school, club] = [mascotFile('leland', 24), clubLogoFile('adk', 64)];
    expect(logoAt(REPO, school)).toBe(path.join(REPO, 'public', school));
    expect(logoAt(REPO, `${club}?v=2`)).toBe(path.join(REPO, 'public', club));
    for (const url of ['/mascots/none-24.webp', '/mascots/../../package.json', '/maps/us-states.svg', '/']) expect(logoAt(REPO, url)).toBeNull();
  });
});

describe('the logos’ Worker', () => {
  const config = JSON.parse(readFileSync(path.join(REPO, 'workers/logos/wrangler.jsonc'), 'utf8').replace(/^\s*\/\/.*$/gm, '')) as {
    name: string;
    main?: string;
    routes: { pattern: string; zone_name: string }[];
    assets: { directory: string };
  };

  it('has a route for each folder that every site’s origin matches, and no code', () => {
    expect(config.main).toBeUndefined();
    expect(config.routes.map((r) => r.pattern)).toEqual(LOGO_FOLDERS.map((folder) => `*ncfh.net/${folder}/*`));
    for (const origin of Object.values(SPORT_SITE_ORIGINS)) expect(origin).toMatch(/^https:\/\/([\w-]+\.)?ncfh\.net$/);
  });

  it('serves the folders of public/ under their own names', () => {
    const directory = path.join(REPO, 'workers/logos', config.assets.directory);
    expect(directory).toBe(path.join(REPO, 'public'));
    for (const folder of LOGO_FOLDERS) expect(existsSync(path.join(directory, folder)), folder).toBe(true);
  });

  it('is updated when a logo changes on main, with the routes left alone', () => {
    const workflow = uncommented(readWorkflow('deploy-logos.yml'));
    const paths = [...workflow.split('    paths:\n')[1]!.split('  workflow_dispatch:')[0]!.matchAll(/^ {6}- '(.+)'$/gm)].map((m) => m[1]);
    expect(paths).toEqual(LOGO_FOLDERS.map((folder) => `public/${folder}/**`));
    expect(workflow).toMatch(/^ {4}environment:\n {6}name: cloudflare\n/m);
    const dir = scratchDir();
    const npx = `echo "$*" >> "$CALLS"; case "$*" in *upload*) echo '{"type":"wrangler-session"}' >> "$WRANGLER_OUTPUT_FILE_PATH"; echo '{"type":"version-upload","version_id":"v-1"}' >> "$WRANGLER_OUTPUT_FILE_PATH" ;; esac`;
    const run = runShell(runBlock(stepBody(workflow, 'Deploy')), { bin: fakeCommands(dir, { npx, git: 'echo abc' }), env: { WRANGLER_OUTPUT_FILE_PATH: path.join(dir, 'out') } });
    expect(run.status, run.stderr).toBe(0);
    expect(run.calls).toEqual(['--yes wrangler@4.177.0 versions upload --tag abc', '--yes wrangler@4.177.0 versions deploy v-1@100% --yes']);
  });
});
