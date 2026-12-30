/**
 * deploy.yml: it follows every workflow that pushes to main, knows every site, builds main's tip one deploy at a time,
 * and hands the Cloudflare token to the two steps that need it.
 */
import { existsSync, mkdirSync, readFileSync, utimesSync } from 'node:fs';
import path from 'node:path';

import { describe, expect, it } from 'vitest';

import { names, NOT_READ_BY_ANY_BUILD, SITE_SPORTS } from '../../../scripts/bundler/site-paths.mjs';
import { SPORT_SITE_ORIGINS } from '../../../src/catalog/sports/sites';
import { REPO } from '../../support/helpers';
import { fakeCommands, put, runShell, scratchDir } from '../../support/shell';
import { ifOf, otherWorkflows, readWorkflow, runBlock, stepBody, stepNames, uncommented } from '../../support/workflow';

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
    expect(steps).toEqual([
      'Check out',
      'Compare with the live site',
      'Install dependencies',
      'Fetch the images already drawn',
      'See whether kept pages are turned off',
      'Name the pages this build can use',
      'Fetch the pages already drawn',
      'Build the Worker',
      'Deploy',
      'Say that the files run out',
      'Sort out the images',
      'Keep the images',
      'Keep the pages',
    ]);
    // Set only by a step that a site up to date skips.
    const later = { 'Fetch the pages already drawn': "steps.pages.outputs.key != ''", 'Keep the images': "steps.images.outputs.keep == 'true'", 'Keep the pages': "steps.pages.outputs.key != '' && steps.kept.outputs.cache-hit != 'true'" };
    for (const [step, condition] of Object.entries(later)) expect(ifOf(deploy, step), step).toBe(condition);
    for (const step of steps.slice(2).filter((s) => !Object.hasOwn(later, s))) expect(ifOf(deploy, step), step).toMatch(/^steps\.gate\.outputs\.deploy == 'true'/);
  });

  it('gives the token to the gate and the upload alone, from the environment only main can use', () => {
    const holding = stepNames(deploy).filter((s) => stepBody(deploy, s).includes('secrets.'));
    expect(holding).toEqual(['Compare with the live site', 'Deploy']);
    expect([...deploy.matchAll(/secrets\.\w+/g)].map((m) => m[0])).toEqual(Array(2).fill('secrets.CLOUDFLARE_API_TOKEN'));
    expect(deploy).toMatch(/^ {4}environment:\n {6}name: cloudflare\n/m);
    expect(deploy).toMatch(/^permissions:\n {2}contents: read\n {2}issues: write\n\n/m);
  });

  it('tags the version with the commit it was built from, for the next run to compare with', () => {
    const step = stepBody(deploy, 'Deploy');
    expect(step).toContain('--tag "$COMMIT"');
    expect(step).toContain('COMMIT: ${{ steps.gate.outputs.commit }}');
  });

  it('checks out all but files no build reads', () => {
    const [all, ...left] = stepBody(deploy, 'Check out').split('sparse-checkout: |\n')[1]!.trimEnd().split('\n').map((l) => l.trim());
    expect(all).toBe('/*');
    expect(left.length).toBeGreaterThan(2);
    for (const line of left) {
      const file = /^!\/(.+)$/.exec(line)![1]!;
      expect(names(NOT_READ_BY_ANY_BUILD, file), line).toBe(true);
      expect(existsSync(path.join(REPO, file)), line).toBe(true);
    }
  });

  it('uploads eight batches at once, and once more at cf’s own three when that fails', () => {
    const script = runBlock(stepBody(deploy, 'Deploy'));
    const args = 'exec cf deploy --prebuilt --mode cloudflare --tag abc';
    const upload = (pnpm: string) => runShell(script, { env: { COMMIT: 'abc' }, bin: fakeCommands(scratchDir(), { pnpm: `echo "$* at \${SCVAL_UPLOADS_AT_ONCE:-3}"; ${pnpm}` }) });
    expect(upload('exit 0')).toMatchObject({ status: 0, stdout: `${args} at 8\n` });
    expect(upload('[ -z "$SCVAL_UPLOADS_AT_ONCE" ]')).toMatchObject({ status: 0, stdout: `${args} at 8\n${args} at 3\n` });
    expect(upload('exit 1').status).toBe(1);
    // The patch that reads it: cf has no such setting of its own.
    expect(readFileSync(path.join(REPO, 'node_modules/cf/dist/containers-BY8pinEV.mjs'), 'utf8')).toContain('=Number(process.env.SCVAL_UPLOADS_AT_ONCE)||3,');
  });

  it('keeps the images the build used, and stores them again only when it drew many', () => {
    const script = runBlock(stepBody(deploy, 'Sort out the images'));
    const sort = (drawn: number) => {
      const dir = scratchDir();
      const images = path.join(dir, 'images');
      mkdirSync(images);
      put(dir, 'package.json', '{}');
      put(images, 'gone', '');
      put(images, 'used', '');
      utimesSync(path.join(images, 'gone'), 1_000, 1_000);
      utimesSync(path.join(dir, 'package.json'), 2_000, 2_000);
      put(dir, 'images-before', 'gone\nused\n');
      for (let i = 0; i < drawn; i++) put(images, `drawn-${i}`, '');
      const run = runShell(script, { cwd: dir, env: { RUNNER_TEMP: dir, GITHUB_WORKSPACE: dir } });
      expect(existsSync(path.join(images, 'gone'))).toBe(false);
      expect(existsSync(path.join(images, 'used'))).toBe(true);
      return [run.stdout.trim(), run.outputs.keep];
    };
    expect(sort(2)).toEqual(['3 images, 2 of them drawn by this build', 'false']);
    expect(sort(25)).toEqual(['26 images, 25 of them drawn by this build', 'true']);
  });

  it('looks for the images under the name it kept them by, and starts over with a new renderer', () => {
    const key = (step: string) => /^ +key: (.+)$/m.exec(stepBody(deploy, step))![1]!;
    expect(key('Fetch the images already drawn')).toBe(key('Keep the images'));
    const restore = /^ +restore-keys: (.+)$/m.exec(stepBody(deploy, 'Fetch the images already drawn'))![1]!;
    expect(key('Keep the images')).toBe(`${restore}\${{ github.run_id }}`);
    expect(restore).toContain('${{ matrix.sport }}');
    // @vercel/og, which draws them, is a dependency of a dependency: only the lockfile names its version.
    for (const file of ['pnpm-lock.yaml', 'src/site/metadata/draw-image.ts']) {
      expect(restore).toContain(`'${file}'`);
      expect(existsSync(path.join(REPO, file)), file).toBe(true);
    }
  });

  it('lets field hockey alone take pages from an earlier build, unless they are turned off or everything was asked for', () => {
    expect(ifOf(deploy, 'Name the pages this build can use')).toBe("steps.gate.outputs.deploy == 'true' && matrix.sport == 'field-hockey' && steps.off.outputs.cache-hit != 'true' && !inputs.force");
    expect(stepBody(deploy, 'See whether kept pages are turned off')).toContain('lookup-only: true');
    // An empty one where there is no key: the build then draws every page and leaves none.
    expect(stepBody(deploy, 'Build the Worker')).toContain("SCVAL_PAGE_CACHE: ${{ steps.pages.outputs.key != '' && format('{0}/pages', runner.temp) || '' }}");
    // The step that names them hands the build its time (kept-pages-key.ts). Set here it would be empty for the other sites,
    // and an empty one counts.
    expect(deploy).not.toMatch(/^ +SCVAL_BUILD_AT:/m);
    const key = (step: string) => /^ +key: (.+)$/m.exec(stepBody(deploy, step))![1]!;
    expect(key('Fetch the pages already drawn')).toBe('pages-field-hockey-${{ steps.pages.outputs.key }}');
    expect(key('Keep the pages')).toBe(key('Fetch the pages already drawn'));
    // Only the very pages: near ones would be another build's.
    expect(stepBody(deploy, 'Fetch the pages already drawn')).not.toContain('restore-keys');
  });

  it('is started by a tournament’s refresh as soon as it has pushed, on main, and a start that fails costs nothing', () => {
    for (const file of ['update-data-tournament.yml', 'update-data-nitq.yml']) {
      const text = uncommented(readWorkflow(file));
      const steps = stepNames(text);
      expect(steps.indexOf('Start the deploy'), file).toBe(steps.indexOf('Push') + 1);
      const step = stepBody(text, 'Start the deploy');
      expect(step).toContain("if: steps.commit.outputs.changed == 'true' && github.ref_name == 'main'");
      expect(step).toContain('continue-on-error: true');
      expect(step).toContain('run: gh workflow run deploy.yml --ref main');
      expect(text).toMatch(/^permissions:\n {2}contents: write\n {2}actions: write\n/m);
      // What only warns comes after it.
      for (const later of ['Copy check', 'Schedule drift check']) if (steps.includes(later)) expect(steps.indexOf(later), later).toBeGreaterThan(steps.indexOf('Start the deploy'));
    }
  });
});
