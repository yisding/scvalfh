/**
 * deploy.yml: a plan of the sites that are behind, then a job for each, one deploy of a site at a time, with the
 * Cloudflare token in the two steps that need it.
 */
import { existsSync } from 'node:fs';
import path from 'node:path';

import { describe, expect, it } from 'vitest';

import { names, NOT_READ_BY_ANY_BUILD } from '../../../scripts/bundler/site-paths.mjs';
import { REPO } from '../../support/helpers';
import { ifOf, jobsOf, readWorkflow, stepBody, stepNames, uncommented } from '../../support/workflow';

const deploy = uncommented(readWorkflow('deploy.yml'));
const [plan, site] = jobsOf('deploy.yml').map(uncommented) as [string, string];

describe('deploy.yml', () => {
  it('starts on a push, when a refresh or a person asks, and once a day', () => {
    expect([...deploy.split('\npermissions:')[0]!.matchAll(/^ {2}(\w+):$/gm)].map((m) => m[1])).toEqual(['push', 'workflow_dispatch', 'schedule']);
  });

  it('plans first, then has a job for each site the plan names, and none when it names none', () => {
    expect(stepNames(plan)).toEqual(['Check out', 'Compare each site with main']);
    expect(plan).toContain('sites: ${{ steps.plan.outputs.sites }}');
    expect(site).toContain("if: needs.plan.outputs.sites != '[]'\n");
    expect(site).toContain('include: ${{ fromJSON(needs.plan.outputs.sites) }}\n');
    for (const [name, key] of [['SCVAL_SPORT', 'sport'], ['SITE_URL', 'origin']]) expect(site).toContain(`${name}: \${{ matrix.${key} }}\n`);
  });

  it('gives only the daily run an age at which a site is built again', () => {
    expect(stepBody(plan, 'Compare each site with main')).toContain("MAX_AGE_HOURS: ${{ github.event_name == 'schedule' && '20' || '' }}");
  });

  it('builds main’s tip, one deploy of a site at a time, and never stops one halfway', () => {
    for (const job of [plan, site]) expect(stepBody(job, 'Check out')).toContain('ref: main\n');
    expect(site).toMatch(/concurrency:\n {6}group: deploy-\$\{\{ matrix\.sport \}\}\n {6}cancel-in-progress: false\n/);
  });

  it('gives the token to the plan and the upload alone, from the environment only main can use', () => {
    const holding = [plan, site].flatMap((job) => stepNames(job).filter((s) => stepBody(job, s).includes('secrets.')));
    expect(holding).toEqual(['Compare each site with main', 'Deploy']);
    expect([...deploy.matchAll(/secrets\.\w+/g)].map((m) => m[0])).toEqual(Array(2).fill('secrets.CLOUDFLARE_API_TOKEN'));
    for (const job of [plan, site]) expect(job).toMatch(/^ {4}environment:\n {6}name: cloudflare\n/m);
    expect(deploy).toMatch(/^permissions: \{\}\n/m);
    expect(plan).toMatch(/^ {4}permissions:\n {6}contents: read\n {4}\w/m);
    expect(site).toMatch(/^ {4}permissions:\n {6}contents: read\n {6}issues: write/m);
  });

  it('checks out all but files no build reads', () => {
    const [all, ...left] = stepBody(site, 'Check out').split('sparse-checkout: |\n')[1]!.trimEnd().split('\n').map((l) => l.trim());
    expect(all).toBe('/*');
    expect(left.length).toBeGreaterThan(2);
    for (const line of left) {
      const file = /^!\/(.+)$/.exec(line)![1]!;
      expect(names(NOT_READ_BY_ANY_BUILD, file), line).toBe(true);
      expect(existsSync(path.join(REPO, file)), line).toBe(true);
    }
  });

  it('can neither fail nor stop an upload over the file limit’s warning, which comes after it', () => {
    const steps = stepNames(site);
    expect(steps.indexOf('Warn of the file limit')).toBe(steps.indexOf('Deploy') + 1);
    expect(stepBody(site, 'Warn of the file limit')).toContain('continue-on-error: true');
  });

  it('looks for the images under the name it kept them by, and starts over with a new renderer', () => {
    const key = (step: string) => /^ +key: (.+)$/m.exec(stepBody(site, step))![1]!;
    expect(key('Fetch the images already drawn')).toBe(key('Keep the images'));
    const restore = /^ +restore-keys: (.+)$/m.exec(stepBody(site, 'Fetch the images already drawn'))![1]!;
    expect(key('Keep the images')).toBe(`${restore}\${{ github.run_id }}`);
    expect(restore).toContain('${{ matrix.sport }}');
    // @vercel/og, which draws them, is a dependency of a dependency: only the lockfile names its version.
    for (const file of ['pnpm-lock.yaml', 'src/site/metadata/draw-image.ts']) {
      expect(restore).toContain(`'${file}'`);
      expect(existsSync(path.join(REPO, file)), file).toBe(true);
    }
  });

  it('lets field hockey alone take pages from an earlier build, unless they are turned off or everything was asked for', () => {
    expect(ifOf(site, 'Name the pages this build can use')).toBe("matrix.sport == 'field-hockey' && steps.off.outputs.cache-hit != 'true' && !inputs.force");
    expect(stepBody(site, 'See whether kept pages are turned off')).toContain('lookup-only: true');
    // The step that names them hands the build their folder and its time (kept-pages-key.ts). Set here they would be empty
    // for the other sites, and an empty time counts.
    expect(deploy).not.toMatch(/^ +SCVAL_(BUILD_AT|PAGE_CACHE):/m);
    const key = (step: string) => /^ +key: (.+)$/m.exec(stepBody(site, step))![1]!;
    expect(key('Fetch the pages already drawn')).toBe('pages-field-hockey-${{ steps.pages.outputs.key }}');
    expect(key('Keep the pages')).toBe(key('Fetch the pages already drawn'));
    // Only the very pages: near ones would be another build's.
    expect(stepBody(site, 'Fetch the pages already drawn')).not.toContain('restore-keys');
  });
});
