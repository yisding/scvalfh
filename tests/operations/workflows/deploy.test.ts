/**
 * deploy.yml: it follows every workflow that pushes to main, knows every site, builds main's tip one deploy at a time,
 * and hands the Cloudflare token to the two steps that need it.
 */
import { describe, expect, it } from 'vitest';

import { SITE_SPORTS } from '../../../scripts/bundler/site-paths.mjs';
import { SPORT_SITE_ORIGINS } from '../../../src/catalog/sports/sites';
import { otherWorkflows, readWorkflow, stepBody, stepNames, uncommented } from '../../support/workflow';

const deploy = uncommented(readWorkflow('deploy.yml'));

describe('deploy.yml', () => {
  it('follows every workflow that pushes: a push made with a workflow’s own token starts no other', () => {
    const files = otherWorkflows('deploy.yml');
    const pushes = (file: string): boolean => {
      const text = uncommented(readWorkflow(file));
      return stepNames(text).includes('Push') || /\bgit push\b/.test(text) || [...text.matchAll(/uses: \.\/\.github\/workflows\/(\S+)/g)].some(([, called]) => pushes(called));
    };
    // A workflow that is only called ends with its caller, under the caller's name.
    const started = files.filter((f) => pushes(f) && /^ {2}(schedule|workflow_dispatch):/m.test(readWorkflow(f)));
    const names = started.map((f) => /^name: (.+)$/m.exec(readWorkflow(f))![1]);
    const followed = [...deploy.split('    workflows:\n')[1]!.split('    types:')[0]!.matchAll(/^ {6}- (.+)$/gm)].map((m) => m[1]);
    expect(names.length).toBeGreaterThanOrEqual(11);
    expect(followed.sort()).toEqual(names.sort());
  });

  it('has a job for each site, with the origin the other sites link to', () => {
    const matrix = [...deploy.matchAll(/^ {10}- sport: (\S+)\n {12}origin: (\S+)$/gm)].map((m) => [m[1], m[2]]);
    expect(Object.fromEntries(matrix)).toEqual(SPORT_SITE_ORIGINS);
    expect(matrix.map(([sport]) => sport)).toEqual(SITE_SPORTS);
  });

  it('builds main’s tip, one deploy of a site at a time, and never stops one halfway', () => {
    expect(stepBody(deploy, 'Check out')).toContain('ref: main');
    expect(deploy).toMatch(/concurrency:\n {6}group: deploy-\$\{\{ matrix\.sport \}\}\n {6}cancel-in-progress: false\n/);
  });

  it('decides before it installs, and does nothing more for a site that is up to date', () => {
    const steps = stepNames(deploy);
    expect(steps).toEqual(['Check out', 'Compare with the live site', 'Install dependencies', 'Build the Worker', 'Deploy']);
    for (const step of steps.slice(2)) expect(stepBody(deploy, step), step).toContain("if: steps.gate.outputs.deploy == 'true'");
  });

  it('gives the token to the gate and the upload alone, from the environment only main can use', () => {
    const holding = stepNames(deploy).filter((s) => stepBody(deploy, s).includes('secrets.'));
    expect(holding).toEqual(['Compare with the live site', 'Deploy']);
    expect([...deploy.matchAll(/secrets\.\w+/g)].map((m) => m[0])).toEqual(Array(2).fill('secrets.CLOUDFLARE_API_TOKEN'));
    expect(deploy).toMatch(/^ {4}environment:\n {6}name: cloudflare\n/m);
    expect(deploy).toMatch(/^permissions:\n {2}contents: read\n/m);
  });

  it('tags the version with the commit it was built from, for the next run to compare with', () => {
    const step = stepBody(deploy, 'Deploy');
    expect(step).toContain('--tag "$COMMIT"');
    expect(step).toContain('COMMIT: ${{ steps.gate.outputs.commit }}');
  });
});
